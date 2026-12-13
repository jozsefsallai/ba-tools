import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type CORSRule,
  GetBucketCorsCommand,
  HeadObjectCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { deploymentEnvironment } from "@/lib/deployment";
import {
  ITEM_ICON_CATALOG_FORMAT,
  type ItemIconCatalog,
} from "@/lib/inventory-scan/catalog-format";
import {
  PVP_ICON_CATALOG_FORMAT,
  PVP_ICON_TEMPLATE_BYTES,
  type PvpIconCatalog,
} from "@/lib/pvp/icon-match";
import {
  getPvpIconAssetBaseUrl,
  getPvpOcrAssetBaseUrl,
  getPvpOcrAssetFilenames,
} from "@/lib/pvp/ocr-asset-url";
import config from "@/lib/pvp/ocr-assets.json";

const CACHE_CONTROL = "public, max-age=31536000, immutable";
const CORS_RULE_ID = "pvp-ocr-assets";

type UploadFile = {
  filename: string;
  key: string;
  body: Buffer;
};

type PlannedUpload = UploadFile & {
  md5: Buffer;
};

// Only production deployments publish to the bucket; previews have no R2
// credentials and reuse the assets production already uploaded
const environment = deploymentEnvironment();

if (environment && environment !== "production") {
  console.log(`Skipping OCR asset upload for ${environment} build`);
  process.exit(0);
}

function required(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required for OCR asset uploads`);
  }

  return value;
}

const bucket = required("R2_BUCKET_NAME");

const client = new S3Client({
  region: "auto",
  endpoint: `https://${required("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: required("R2_ACCESS_KEY_ID"),
    secretAccessKey: required("R2_SECRET_ACCESS_KEY"),
  },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

const root = fileURLToPath(new URL("../", import.meta.url));
const assetUrl = getPvpOcrAssetBaseUrl();
const directory = join(root, ".cache/pvp-ocr/v2/ocr", config.version);
const iconDirectory = join(root, ".cache/pvp-ocr/v2/ocr/pvp-icons");
const itemIconDirectory = join(root, ".cache/pvp-ocr/v2/ocr/item-icons");

function contentType(filename: string) {
  if (filename.endsWith(".js")) {
    return "application/javascript";
  }

  if (filename.endsWith(".wasm")) {
    return "application/wasm";
  }

  if (filename.endsWith(".json")) {
    return "application/json";
  }

  if (filename.endsWith(".gz") || filename.endsWith(".bin")) {
    return "application/octet-stream";
  }

  return "text/plain; charset=utf-8";
}

function catalogVersion(entries: unknown, templates: Buffer) {
  return createHash("sha256")
    .update(JSON.stringify(entries))
    .update(templates)
    .digest("hex")
    .slice(0, 16);
}

async function readOcrFiles() {
  const manifest = JSON.parse(
    await readFile(join(directory, "manifest.json"), "utf8"),
  );

  if (JSON.stringify(manifest) !== JSON.stringify(config)) {
    throw new Error("OCR export is outdated; run pnpm run ocr:assets first");
  }

  const filenames = getPvpOcrAssetFilenames().sort((a, b) => {
    // Publish the manifest only after all runtime/language files are uploaded
    if (a === "manifest.json") {
      return 1;
    }

    if (b === "manifest.json") {
      return -1;
    }

    return a.localeCompare(b);
  });

  // Require a complete export before contacting R2
  const bodies = await Promise.all(
    filenames.map((filename) => readFile(join(directory, filename))),
  );

  return filenames.map(
    (filename, index): UploadFile => ({
      filename,
      key: `v2/ocr/${config.version}/${filename}`,
      body: bodies[index],
    }),
  );
}

async function readStudentIconFiles(): Promise<UploadFile[]> {
  const manifest = await readFile(join(iconDirectory, "manifest.json"));
  const catalog: PvpIconCatalog = JSON.parse(manifest.toString());

  if (
    catalog.format !== PVP_ICON_CATALOG_FORMAT ||
    !Array.isArray(catalog.students) ||
    !/^[a-f0-9]{16}\.bin$/.test(catalog.asset)
  ) {
    throw new Error("Invalid student icon export; run pnpm run ocr:assets");
  }

  const templates = await readFile(join(iconDirectory, catalog.asset));
  const version = catalogVersion(catalog.students, templates);

  if (
    templates.length !== catalog.students.length * PVP_ICON_TEMPLATE_BYTES ||
    catalog.asset !== `${version}.bin`
  ) {
    throw new Error("Student icon export is incomplete or has an invalid hash");
  }

  return [
    {
      filename: catalog.asset,
      key: `v2/ocr/pvp-icons/${catalog.asset}`,
      body: templates,
    },
    // Every build pins this immutable catalog, published after its binary
    {
      filename: `${version}.json`,
      key: `v2/ocr/pvp-icons/${version}.json`,
      body: manifest,
    },
  ];
}

async function readItemIconFiles(): Promise<UploadFile[]> {
  const manifest = await readFile(join(itemIconDirectory, "manifest.json"));
  const catalog: ItemIconCatalog = JSON.parse(manifest.toString());

  if (
    catalog.format !== ITEM_ICON_CATALOG_FORMAT ||
    !Array.isArray(catalog.icons) ||
    !/^[a-f0-9]{16}\.bin$/.test(catalog.asset)
  ) {
    throw new Error("Invalid item icon export; run pnpm run ocr:assets");
  }

  const templates = await readFile(join(itemIconDirectory, catalog.asset));
  const version = catalogVersion(catalog.icons, templates);

  if (catalog.asset !== `${version}.bin`) {
    throw new Error("Item icon export has an invalid hash");
  }

  return [
    {
      filename: catalog.asset,
      key: `v2/ocr/item-icons/${catalog.asset}`,
      body: templates,
    },
    {
      filename: `${version}.json`,
      key: `v2/ocr/item-icons/${version}.json`,
      body: manifest,
    },
  ];
}

async function findUploaded(key: string) {
  try {
    return await client.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );
  } catch (error) {
    if (
      error instanceof S3ServiceException &&
      error.$metadata.httpStatusCode === 404
    ) {
      return null;
    }

    throw error;
  }
}

// Preflight the whole version before writing anything. Never replace an
// immutable URL's contents, even on a retry after a partial upload
async function planUploads(files: UploadFile[]) {
  const uploads: PlannedUpload[] = [];

  for (const file of files) {
    const md5 = createHash("md5").update(file.body).digest();
    const existing = await findUploaded(file.key);

    if (!existing) {
      uploads.push({
        ...file,
        md5,
      });

      continue;
    }

    const identical =
      existing.ETag === `"${md5.toString("hex")}"` &&
      existing.CacheControl === CACHE_CONTROL &&
      existing.ContentType === contentType(file.filename) &&
      !existing.ContentEncoding;

    if (!identical) {
      throw new Error(
        `Refusing to change immutable asset ${file.key}; publish a new asset version`,
      );
    }

    console.log(`Already uploaded: ${file.key}`);
  }

  return uploads;
}

async function readCorsRules() {
  try {
    const existing = await client.send(
      new GetBucketCorsCommand({
        Bucket: bucket,
      }),
    );

    return existing.CORSRules ?? [];
  } catch (error) {
    if (
      error instanceof S3ServiceException &&
      error.name === "NoSuchCORSConfiguration"
    ) {
      return [];
    }

    throw error;
  }
}

async function configureCors() {
  const rules: CORSRule[] = await readCorsRules();

  await client.send(
    new PutBucketCorsCommand({
      Bucket: bucket,
      CORSConfiguration: {
        CORSRules: [
          ...rules.filter((rule) => rule.ID !== CORS_RULE_ID),
          {
            ID: CORS_RULE_ID,
            AllowedOrigins: [
              "*",
            ],
            AllowedMethods: [
              "GET",
              "HEAD",
            ],
            MaxAgeSeconds: 86400,
          },
        ],
      },
    }),
  );

  console.log("Configured OCR CORS rule; preserved other bucket rules");
}

try {
  const uploads = await planUploads([
    ...(await readOcrFiles()),
    ...(await readStudentIconFiles()),
    ...(await readItemIconFiles()),
  ]);

  if (process.argv.includes("--configure-cors")) {
    await configureCors();
  }

  for (const { filename, key, body, md5 } of uploads) {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: contentType(filename),
        ContentMD5: md5.toString("base64"),
        CacheControl: CACHE_CONTROL,
        IfNoneMatch: "*",
      }),
    );

    console.log(`Uploaded: ${key}`);
  }

  console.log(`OCR assets published at ${assetUrl.href}`);

  console.log(
    `Student icon assets published at ${getPvpIconAssetBaseUrl().href}`,
  );
} finally {
  client.destroy();
}
