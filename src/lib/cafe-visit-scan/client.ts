import type { CafeVisitScreenshotScan } from "@/lib/cafe-visit-scan/types";
import type {
  CafeVisitScanRequest,
  CafeVisitScanResponse,
} from "@/lib/cafe-visit-scan/worker-types";
import { loadPvpIconCatalog } from "@/lib/pvp/icon-matcher";

type Job = {
  resolve: (scan: CafeVisitScreenshotScan | null) => void;
  reject: (error: Error) => void;
};

function canceled() {
  return new DOMException("Scan canceled", "AbortError");
}

export class CafeVisitScanClient {
  private loading: Promise<void> | null = null;
  private worker: Worker | null = null;
  private jobs = new Map<number, Job>();
  private nextId = 0;
  private disposed = false;

  load() {
    this.loading ??= this.start().catch((error) => {
      this.loading = null;
      throw error;
    });

    return this.loading;
  }

  private async start() {
    const { catalog, templates } = await loadPvpIconCatalog();

    if (this.disposed) {
      throw canceled();
    }

    this.worker = new Worker(
      new URL("../../workers/cafe-visit-scan.ts", import.meta.url),
    );

    this.worker.onmessage = ({ data }: MessageEvent<CafeVisitScanResponse>) => {
      const job = this.jobs.get(data.id);
      this.jobs.delete(data.id);

      if (data.error !== undefined) {
        job?.reject(new Error(data.error));
      } else {
        job?.resolve(data.result);
      }
    };

    this.worker.onerror = (event) => {
      for (const job of this.jobs.values()) {
        job.reject(new Error(event.message || "Scan failed"));
      }

      this.jobs.clear();

      this.worker?.terminate();
      this.worker = null;
      this.loading = null;
    };

    this.worker.postMessage(
      {
        kind: "init",
        templates: {
          ids: catalog.students.map(({ id }) => id),
          pixels: templates,
        },
      } satisfies CafeVisitScanRequest,
      [
        templates.buffer,
      ],
    );
  }

  async read(file: Blob): Promise<CafeVisitScreenshotScan | null> {
    await this.load();

    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(canceled());
        return;
      }

      const id = this.nextId++;

      this.jobs.set(id, {
        resolve,
        reject,
      });

      this.worker.postMessage({
        kind: "scan",
        id,
        file,
      } satisfies CafeVisitScanRequest);
    });
  }

  dispose() {
    this.disposed = true;
    this.worker?.terminate();
    this.worker = null;

    for (const job of this.jobs.values()) {
      job.reject(canceled());
    }

    this.jobs.clear();
  }
}
