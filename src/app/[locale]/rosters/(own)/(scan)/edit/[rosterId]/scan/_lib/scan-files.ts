import type { ReportAttachment } from "@kikoe/react";
import { downloadZip } from "client-zip";
import type { RosterReading } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";

// What Kikoe takes for one report
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 25 * 1024 * 1024;

const RESERVED_JSON_BYTES = 1024 * 1024;
const ZIP_ENTRY_BYTES = 512;

const RIFF_HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;

export type SelectedScan = {
  reading: RosterReading;
  label: string;
  image: Promise<Blob | null>;
};

type ZipEntry = {
  name: string;
  input: Blob;
};

type ScanZip = {
  name: string;
  bytes: number;
  entries: ZipEntry[];
};

/** Browsers may encode a lossy image, or a PNG, without saying so. */
async function isLosslessWebp(image: Blob) {
  if (image.type !== "image/webp") {
    return false;
  }

  const view = new DataView(await image.arrayBuffer());

  let offset = RIFF_HEADER_BYTES;

  while (offset + CHUNK_HEADER_BYTES <= view.byteLength) {
    const name = String.fromCharCode(...new Uint8Array(view.buffer, offset, 4));

    if (name === "VP8L") {
      return true;
    }

    const size = view.getUint32(offset + 4, true);

    offset += CHUNK_HEADER_BYTES + size + (size % 2);
  }

  return false;
}

async function encodeWebp(image: Blob) {
  const bitmap = await createImageBitmap(image);

  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);

    canvas.getContext("2d")?.drawImage(bitmap, 0, 0);

    return await canvas.convertToBlob({
      type: "image/webp",
      quality: 1,
    });
  } finally {
    bitmap.close();
  }
}

/** Keeps every pixel, because the scanner may have failed on a small detail. */
async function compress(image: Blob) {
  if (image.type === "image/jpeg") {
    return image;
  }

  try {
    const webp = await encodeWebp(image);

    return webp.size < image.size && (await isLosslessWebp(webp))
      ? webp
      : image;
  } catch {
    return image;
  }
}

function describeReading(
  { name, scan, studentId, edits }: RosterReading,
  image: string | undefined,
) {
  const files = {
    image: image ?? null,
    source: name,
  };

  if (!scan) {
    return {
      ...files,
      unreadable: true,
    };
  }

  return {
    ...files,
    language: scan.language,
    student: scan.studentId,
    read: scan.values,
    uncertain: scan.uncertain,
    corrected: {
      ...edits,
      ...(studentId !== scan.studentId && {
        student: studentId,
      }),
    },
  };
}

async function packImages(
  scans: readonly SelectedScan[],
  maxZips: number,
  maxBytes: number,
) {
  const zips: ScanZip[] = [];
  const paths = new Map<SelectedScan, string>();

  let bytesLeft = maxBytes;

  for (const [index, scan] of scans.entries()) {
    const original = await scan.image;

    if (!original) {
      continue;
    }

    const image = await compress(original);
    const bytes = image.size + ZIP_ENTRY_BYTES;

    if (bytes > MAX_FILE_BYTES) {
      continue;
    }

    let zip = zips.find((other) => other.bytes + bytes <= MAX_FILE_BYTES);

    if (bytes > bytesLeft || (!zip && zips.length === maxZips)) {
      break;
    }

    if (!zip) {
      zip = {
        name: `scans-${zips.length + 1}.zip`,
        bytes: 0,
        entries: [],
      };

      zips.push(zip);
    }

    const name = `${index + 1}.${image.type.split("/")[1]}`;

    zip.entries.push({
      name,
      input: image,
    });

    zip.bytes += bytes;
    bytesLeft -= bytes;

    paths.set(scan, `${zip.name}/${name}`);
  }

  return {
    zips,
    paths,
  };
}

function toAttachment(name: string, file: Blob): ReportAttachment {
  return {
    id: name,
    kind: "file",
    name,
    file,
  };
}

export async function createScanFiles(
  scans: readonly SelectedScan[],
  others: readonly ReportAttachment[],
): Promise<ReportAttachment[]> {
  if (scans.length === 0) {
    return [];
  }

  const otherBytes = others.reduce((sum, { file }) => sum + file.size, 0);

  const { zips, paths } = await packImages(
    scans,
    MAX_FILES - others.length - 1,
    MAX_TOTAL_BYTES - otherBytes - RESERVED_JSON_BYTES,
  );

  const json = JSON.stringify(
    scans.map((scan) => describeReading(scan.reading, paths.get(scan))),
    null,
    2,
  );

  return [
    toAttachment(
      "scans.json",
      new Blob(
        [
          json,
        ],
        {
          type: "application/json",
        },
      ),
    ),
    ...(await Promise.all(
      zips.map(async ({ name, entries }) =>
        toAttachment(name, await downloadZip(entries).blob()),
      ),
    )),
  ];
}
