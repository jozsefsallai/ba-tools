import { abortError } from "@/lib/scan-video/video";

const MAX_WORKERS = 6;

// Devices with this many GB of memory or less get fewer workers
const LOW_MEMORY = 4;

export type ScanImage = Blob | ImageBitmap;

export type ScanJobRequest = {
  kind: "scan";
  id: number;
  file: ScanImage;
  /** Whether to send back the image */
  keepImage: boolean;
};

export type ScanJobResponse<Result> =
  | {
      id: number;
      result: Result;
      error?: never;
    }
  | {
      id: number;
      error: string;
      result?: never;
    };

type Job<Result> = Omit<ScanJobRequest, "kind"> & {
  resolve: (result: Result) => void;
  reject: (error: Error) => void;
};

type StartOptions = {
  createWorker: () => Worker;
  init: unknown;
  /** Called when every worker has crashed */
  onCrash: () => void;
};

export function closeImage(file: ScanImage) {
  if (file instanceof ImageBitmap) {
    file.close();
  }
}

/** Every worker has its own copy of what it matches against. */
function workerCount() {
  const { hardwareConcurrency = 2, deviceMemory } = navigator as Navigator & {
    deviceMemory?: number;
  };

  const most =
    deviceMemory !== undefined && deviceMemory <= LOW_MEMORY ? 2 : MAX_WORKERS;

  return Math.max(1, Math.min(most, hardwareConcurrency - 2));
}

export class ScanWorkerPool<Result> {
  private workers: Worker[] = [];
  private running = new Map<Worker, Job<Result>>();
  private queue: Job<Result>[] = [];
  private nextId = 0;
  private disposed = false;

  start({ createWorker, init, onCrash }: StartOptions) {
    if (this.disposed) {
      throw abortError();
    }

    for (let i = workerCount(); i > 0; i--) {
      const worker = createWorker();

      worker.onmessage = ({ data }: MessageEvent<ScanJobResponse<Result>>) => {
        const job = this.running.get(worker);

        this.running.delete(worker);

        if (data.error !== undefined) {
          job?.reject(new Error(data.error));
        } else {
          job?.resolve(data.result);
        }

        this.runNext();
      };

      worker.onerror = (event) => {
        this.drop(worker, new Error(event.message || "Scan failed"));

        if (this.workers.length === 0) {
          onCrash();
        }
      };

      worker.postMessage(init);
      this.workers.push(worker);
    }
  }

  /** Takes over the file when it's a frame. */
  scan(file: ScanImage, keepImage: boolean) {
    return new Promise<Result>((resolve, reject) => {
      if (this.disposed) {
        closeImage(file);
        reject(abortError());

        return;
      }

      this.queue.push({
        id: this.nextId++,
        file,
        keepImage,
        resolve,
        reject,
      });

      this.runNext();
    });
  }

  /** A worker that crashed may not have loaded at all, so it isn't used again. */
  private drop(worker: Worker, error: Error) {
    const job = this.running.get(worker);

    worker.terminate();
    this.running.delete(worker);
    this.workers = this.workers.filter((other) => other !== worker);
    job?.reject(error);

    if (this.workers.length === 0) {
      this.rejectQueue(error);
    } else {
      this.runNext();
    }
  }

  private rejectQueue(error: Error) {
    for (const { file, reject } of this.queue) {
      closeImage(file);
      reject(error);
    }

    this.queue = [];
  }

  private runNext() {
    for (const worker of this.workers) {
      if (this.running.has(worker)) {
        continue;
      }

      const job = this.queue.shift();

      if (!job) {
        return;
      }

      const { id, file, keepImage } = job;

      this.running.set(worker, job);

      worker.postMessage(
        {
          kind: "scan",
          id,
          file,
          keepImage,
        } satisfies ScanJobRequest,
        file instanceof ImageBitmap
          ? [
              file,
            ]
          : [],
      );
    }
  }

  dispose() {
    this.disposed = true;

    for (const worker of this.workers) {
      worker.terminate();
    }

    for (const { reject } of this.running.values()) {
      reject(abortError());
    }

    this.rejectQueue(abortError());
    this.workers = [];
    this.running.clear();
  }
}
