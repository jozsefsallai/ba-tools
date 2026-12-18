import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import { type Browser, chromium, type Page, type Route } from "playwright";

import type { ExtractedImage, SyncLogger } from "@/lib/game-data/contract";
import { createPublishedReader } from "@/lib/game-data/upload-assets.server";
import {
  LOBBY_STILL_HEIGHT,
  LOBBY_STILL_MANIFEST_KEY,
  LOBBY_STILL_WIDTH,
  type LobbyStillManifest,
  lobbyStillKey,
} from "@/lib/memorial-lobby/still-manifest";

// Raise to render the stills again after changing how they're drawn.
const STILL_VERSION = 2;

const MANIFEST_VERSION = 1;

const JPEG_QUALITY = 0.85;

// Far enough into the idle loop for effects like falling petals to build up.
const SECONDS = 3;

const CONCURRENCY = 3;

const RENDER_TIMEOUT_MS = 120_000;

// SwiftShader renders on the CPU, so stills look the same on any machine.
const BROWSER_ARGS = [
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
];

// Playwright serves the page and its "CDN" here, so it sees the lobbies just
// extracted.
const ORIGIN = "http://lobby-stills.localhost";

const PAGE_ENTRY = fileURLToPath(
  new URL("./lobby-still-page.ts", import.meta.url),
);

const LOBBY_DIR = "v2/images/students/memorial-lobby";

const LOBBY_MANIFEST_RE =
  /^v2\/images\/students\/memorial-lobby\/([^/]+)\/manifest\.json$/;

type Still = {
  studentId: string;
  hash: string;
};

type RenderLobbyStillsOptions = {
  files: ExtractedImage[];
  outDir: string;
  all: boolean;
  logger: SyncLogger;
};

export type LobbyStillsResult = {
  files: ExtractedImage[];
  manifest: ExtractedImage | null;
  failed: string[];
};

type RenderRun = {
  browser: Browser;
  serve: (route: Route) => Promise<void>;
  queue: Still[];
  manifest: LobbyStillManifest;
  outDir: string;
  files: ExtractedImage[];
  failed: string[];
  logger: SyncLogger;
};

async function readPublishedManifest(): Promise<LobbyStillManifest> {
  const text = await createPublishedReader()(LOBBY_STILL_MANIFEST_KEY);

  return text
    ? JSON.parse(text)
    : {
        version: MANIFEST_VERSION,
        stills: {},
      };
}

// The files count too: the manifest stays the same when only the art changes.
async function hashLobby(outDir: string, studentId: string) {
  const dir = join(outDir, LOBBY_DIR, studentId);
  const manifest = JSON.parse(
    await readFile(join(dir, "manifest.json"), "utf8"),
  );

  const lobby = manifest.lobbies?.[0];

  if (!lobby) {
    return null;
  }

  const hash = createHash("sha1")
    .update(`${STILL_VERSION}\n`)
    .update(JSON.stringify(lobby));

  const entries = await readdir(dir, {
    recursive: true,
    withFileTypes: true,
  });

  const paths = entries
    .filter((entry) => entry.isFile() && entry.name !== "manifest.json")
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();

  for (const path of paths) {
    hash.update(`\n${relative(dir, path)}\n`).update(await readFile(path));
  }

  return hash.digest("hex");
}

async function bundlePage() {
  const result = await build({
    entryPoints: [
      PAGE_ENTRY,
    ],
    bundle: true,
    write: false,
    format: "esm",
    platform: "browser",
    target: "es2022",
    minify: true,
    logLevel: "warning",
    loader: {
      ".glsl": "text",
    },
    define: {
      "process.env.NEXT_PUBLIC_IMAGE_CDN_URL": JSON.stringify(ORIGIN),
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
  });

  return result.outputFiles[0].text;
}

// The whole folder, since the sync doesn't list the effect textures of lobbies
// it reused.
function findLocalFile(outDir: string, studentIds: Set<string>, key: string) {
  const [studentId] = key.slice(LOBBY_DIR.length + 1).split("/");

  if (!key.startsWith(`${LOBBY_DIR}/`) || !studentIds.has(studentId)) {
    return null;
  }

  const dir = resolve(outDir, LOBBY_DIR, studentId);
  const path = resolve(outDir, key);

  return path.startsWith(`${dir}${sep}`) && existsSync(path) ? path : null;
}

function createServer(script: string, outDir: string, studentIds: Set<string>) {
  const cdn = process.env.NEXT_PUBLIC_IMAGE_CDN_URL?.replace(/\/+$/, "");

  async function respond(route: Route) {
    const { pathname } = new URL(route.request().url());

    if (pathname === "/") {
      await route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><script type="module" src="/still.js"></script>',
      });

      return;
    }

    if (pathname === "/still.js") {
      await route.fulfill({
        contentType: "text/javascript",
        body: script,
      });

      return;
    }

    const path = findLocalFile(
      outDir,
      studentIds,
      decodeURIComponent(pathname.slice(1)),
    );

    if (path) {
      await route.fulfill({
        path,
      });

      return;
    }

    if (!cdn) {
      await route.fulfill({
        status: 404,
      });

      return;
    }

    await route.fulfill({
      response: await route.fetch({
        url: `${cdn}${pathname}`,
      }),
    });
  }

  // The page of a timed out render may be closed before it can be answered.
  return async function serve(route: Route) {
    try {
      await respond(route);
    } catch {
      await route.abort().catch(() => {});
    }
  };
}

async function openPage({ browser, serve }: RenderRun) {
  const page = await browser.newPage();

  try {
    await page.route(`${ORIGIN}/**`, serve);
    await page.goto(`${ORIGIN}/`);
    await page.waitForFunction(() => "renderLobbyStill" in window);
  } catch (error) {
    await page.close().catch(() => {});

    throw error;
  }

  return page;
}

async function renderStill(page: Page, studentId: string) {
  const dataUrl = await page.evaluate(
    (options) =>
      (
        window as unknown as {
          renderLobbyStill: (o: typeof options) => Promise<string | null>;
        }
      ).renderLobbyStill(options),
    {
      studentId,
      width: LOBBY_STILL_WIDTH,
      height: LOBBY_STILL_HEIGHT,
      seconds: SECONDS,
      quality: JPEG_QUALITY,
    },
  );

  if (!dataUrl) {
    return null;
  }

  return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
}

function timeout() {
  return new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("timed out")), RENDER_TIMEOUT_MS).unref(),
  );
}

async function work(run: RenderRun) {
  let page: Page | null = null;

  for (let still = run.queue.shift(); still; still = run.queue.shift()) {
    const { studentId, hash } = still;

    try {
      page ??= await openPage(run);

      const jpeg = await Promise.race([
        renderStill(page, studentId),
        timeout(),
      ]);

      if (!jpeg) {
        run.failed.push(studentId);
        run.logger.warn(`lobby still ${studentId}: the lobby couldn't load`);
        continue;
      }

      const key = lobbyStillKey(studentId);
      const path = join(run.outDir, key);

      await mkdir(dirname(path), {
        recursive: true,
      });

      await writeFile(path, jpeg);

      run.files.push({
        key,
        path,
      });

      run.manifest.stills[studentId] = hash;
      run.logger.info(`lobby still ${studentId}`);
    } catch (error) {
      run.failed.push(studentId);
      run.logger.warn(`lobby still ${studentId}: ${(error as Error).message}`);

      await page?.close().catch(() => {});
      page = null;
    }
  }

  await page?.close();
}

async function renderPending(
  pending: Still[],
  manifest: LobbyStillManifest,
  { outDir, logger }: RenderLobbyStillsOptions,
) {
  const script = await bundlePage();

  const browser = await chromium.launch({
    args: BROWSER_ARGS,
  });

  const run: RenderRun = {
    browser,
    serve: createServer(
      script,
      outDir,
      new Set(pending.map((still) => still.studentId)),
    ),
    queue: [
      ...pending,
    ],
    manifest,
    outDir,
    files: [],
    failed: [],
    logger,
  };

  try {
    await Promise.all(
      Array.from(
        {
          length: CONCURRENCY,
        },
        () => work(run),
      ),
    );
  } finally {
    await browser.close();
  }

  return run;
}

export async function renderLobbyStills(
  options: RenderLobbyStillsOptions,
): Promise<LobbyStillsResult> {
  const { files, outDir, all, logger } = options;

  const studentIds = files.flatMap(
    (file) => file.key.match(LOBBY_MANIFEST_RE)?.[1] ?? [],
  );

  if (studentIds.length === 0) {
    return {
      files: [],
      manifest: null,
      failed: [],
    };
  }

  const manifest = await readPublishedManifest();
  const pending: Still[] = [];

  for (const studentId of studentIds) {
    const hash = await hashLobby(outDir, studentId);

    if (hash && (all || manifest.stills[studentId] !== hash)) {
      pending.push({
        studentId,
        hash,
      });
    }
  }

  if (pending.length === 0) {
    return {
      files: [],
      manifest: null,
      failed: [],
    };
  }

  logger.info(`Rendering ${pending.length} lobby stills`);

  const run = await renderPending(pending, manifest, options);

  if (run.files.length === 0) {
    return {
      files: [],
      manifest: null,
      failed: run.failed,
    };
  }

  const manifestPath = join(outDir, LOBBY_STILL_MANIFEST_KEY);

  await writeFile(manifestPath, JSON.stringify(manifest));

  return {
    files: run.files,
    manifest: {
      key: LOBBY_STILL_MANIFEST_KEY,
      path: manifestPath,
    },
    failed: run.failed,
  };
}
