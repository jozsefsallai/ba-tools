import type { ConvexReactClient } from "convex/react";
import { ConvexError } from "convex/values";
import { createKey } from "@/lib/cafe-planner/layout";
import { layoutStore } from "@/lib/cafe-planner/layout-store";
import {
  type LocalLayout,
  mergeLayouts,
} from "@/lib/cafe-planner/merge-layouts";
import { api } from "~convex/api";

const LOCK_NAME = "jbat-cafe-layout-sync";

// Dragging pieces around saves often
const PUSH_DELAY_MS = 1200;

const RETRY_DELAY_MS = 5000;
const MAX_RETRY_DELAY_MS = 5 * 60 * 1000;

type SyncOptions = {
  copyName: (name: string) => string;
  onConflict: () => void;
  onFailuresChange: (failedIds: ReadonlySet<string>) => void;
};

type Failure = {
  /** The change that failed. */
  updatedAt: number;
  attempts: number;
  /** Not to be sent again, or not yet. */
  blocked: boolean;
};

function baseOf({ docId, syncedRevision }: LocalLayout) {
  return docId !== null && syncedRevision !== null
    ? {
        docId,
        revision: syncedRevision,
      }
    : undefined;
}

function errorCode(error: unknown): unknown {
  return error instanceof ConvexError ? error.data?.code : undefined;
}

/**
 * Keeps the layouts in `layoutStore` and the account's the same, in one tab at a time. When
 * that fails or there's no connection, they stay marked as changed until it works.
 */
export class LayoutSync {
  private readonly abort = new AbortController();
  private readonly busyIds = new Set<string>();
  private readonly failures = new Map<string, Failure>();
  private readonly watch;
  private readonly unsubscribes: (() => void)[] = [];
  private timer = 0;

  constructor(
    private readonly convex: ConvexReactClient,
    private readonly options: SyncOptions,
  ) {
    this.watch = convex.watchQuery(api.cafeLayouts.getOwn, {});
  }

  start() {
    const { signal } = this.abort;

    if (!navigator.locks) {
      this.run();

      return;
    }

    navigator.locks
      .request(
        LOCK_NAME,
        {
          signal,
        },
        () => {
          this.run();

          return new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve());
          });
        },
      )
      .catch(() => {});
  }

  stop() {
    this.abort.abort();
    window.clearTimeout(this.timer);

    for (const unsubscribe of this.unsubscribes) {
      unsubscribe();
    }
  }

  private run() {
    if (this.abort.signal.aborted) {
      return;
    }

    this.unsubscribes.push(
      this.watch.onUpdate(() => this.pull()),
      layoutStore.subscribe(() => this.schedulePush()),
    );

    this.pull();
  }

  private account() {
    try {
      return this.watch.localQueryResult();
    } catch {
      return undefined;
    }
  }

  private pull() {
    const account = this.account();

    if (!account || this.abort.signal.aborted) {
      return;
    }

    let conflicts = 0;

    layoutStore.setUser(account.userId);

    layoutStore.update((data) => {
      const layouts = mergeLayouts(
        data.layouts,
        account.layouts.map((layout) => ({
          ...layout,
          docId: layout._id,
        })),
        {
          userId: account.userId,
          busyIds: this.busyIds,
          createId: createKey,
          copyName: (name) => {
            conflicts++;

            return this.options.copyName(name);
          },
        },
      );

      const isSame =
        layouts.length === data.layouts.length &&
        layouts.every((layout, index) => layout === data.layouts[index]);

      return isSame
        ? data
        : {
            ...data,
            layouts,
          };
    });

    if (conflicts > 0) {
      this.options.onConflict();
    }

    this.schedulePush();
  }

  private schedulePush() {
    window.clearTimeout(this.timer);

    this.timer = window.setTimeout(() => {
      void this.push();
    }, PUSH_DELAY_MS);
  }

  private isBlocked({ id, updatedAt }: LocalLayout) {
    const failure = this.failures.get(id);

    return failure?.blocked === true && failure.updatedAt === updatedAt;
  }

  private async push() {
    const account = this.account();

    if (!account || this.abort.signal.aborted) {
      return;
    }

    const waiting = layoutStore
      .getSnapshot()
      .layouts.filter(
        (layout) =>
          layout.owner === account.userId &&
          (layout.dirty || layout.deleted) &&
          !this.busyIds.has(layout.id) &&
          !this.isBlocked(layout),
      );

    await Promise.all(waiting.map((layout) => this.send(layout)));
  }

  private async send(layout: LocalLayout) {
    this.busyIds.add(layout.id);

    try {
      if (layout.deleted) {
        await this.sendRemoval(layout);
      } else {
        await this.sendContent(layout);
      }

      this.clearFailure(layout);
    } catch (error) {
      const code = errorCode(error);

      // The merge below settles conflicts
      if (code === "CONFLICT") {
        this.clearFailure(layout);
      } else {
        this.addFailure(layout, code !== "INVALID_REQUEST");
      }
    } finally {
      this.busyIds.delete(layout.id);
      this.pull();
    }
  }

  private async sendRemoval(removed: LocalLayout) {
    const { id } = removed;

    await this.convex.mutation(api.cafeLayouts.remove, {
      clientId: id,
      base: baseOf(removed),
    });

    layoutStore.update((data) => ({
      ...data,
      layouts: data.layouts.filter(
        (layout) => layout.id !== id || !layout.deleted,
      ),
    }));
  }

  private async sendContent(sent: LocalLayout) {
    const { id: docId, revision } = await this.convex.mutation(
      api.cafeLayouts.save,
      {
        clientId: sent.id,
        base: baseOf(sent),
        name: sent.name,
        visibility: sent.visibility,
        showCreator: sent.showCreator,
        room: sent.room,
        pieces: sent.pieces,
        characterIds: sent.characterIds,
        disabledInteractions: sent.disabledInteractions,
      },
    );

    layoutStore.update((data) => ({
      ...data,
      layouts: data.layouts.map((layout) =>
        layout.id === sent.id
          ? {
              ...layout,
              docId,
              syncedRevision: revision,
              isShared: sent.visibility === "public",
              dirty: layout.dirty && layout.updatedAt !== sent.updatedAt,
            }
          : layout,
      ),
    }));
  }

  private addFailure({ id, updatedAt }: LocalLayout, canRetry: boolean) {
    const failure: Failure = {
      updatedAt,
      attempts: (this.failures.get(id)?.attempts ?? 0) + 1,
      blocked: true,
    };

    this.failures.set(id, failure);
    this.reportFailures();

    if (canRetry) {
      window.setTimeout(
        () => {
          failure.blocked = false;
          this.schedulePush();
        },
        Math.min(
          MAX_RETRY_DELAY_MS,
          RETRY_DELAY_MS * 2 ** (failure.attempts - 1),
        ),
      );
    }
  }

  private clearFailure({ id }: LocalLayout) {
    if (this.failures.delete(id)) {
      this.reportFailures();
    }
  }

  private reportFailures() {
    if (!this.abort.signal.aborted) {
      this.options.onFailuresChange(new Set(this.failures.keys()));
    }
  }
}
