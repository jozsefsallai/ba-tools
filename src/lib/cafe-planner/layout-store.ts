import type { LocalLayout } from "@/lib/cafe-planner/merge-layouts";
import type { LayoutContent } from "@/lib/cafe-planner/saved-layout";
import {
  CAFE_LAYOUTS_STORAGE_KEY,
  type CafeLayoutsData,
  readCafeLayouts,
  writeCafeLayouts,
} from "@/lib/storage/cafe-layouts";

const EMPTY: CafeLayoutsData = {
  userId: null,
  currentId: null,
  layouts: [],
};

type Listener = () => void;

function newestOf(stored: LocalLayout[], unsaved: LocalLayout[]) {
  const storedById = new Map(
    stored.map((layout) => [
      layout.id,
      layout,
    ]),
  );

  const unsavedIds = new Set(unsaved.map(({ id }) => id));

  return [
    ...unsaved.map((layout) => {
      const other = storedById.get(layout.id);

      return other && other.updatedAt > layout.updatedAt ? other : layout;
    }),
    ...stored.filter(({ id }) => !unsavedIds.has(id)),
  ];
}

/** Always later than the last change, even when the clock isn't: `LayoutSync` compares them. */
function changeTime(previous: LocalLayout | undefined) {
  return Math.max(Date.now(), (previous?.updatedAt ?? 0) + 1);
}

/** The layouts on this device. `LayoutSync` keeps the account's copy up to date. */
class LayoutStore {
  private data: CafeLayoutsData | null = null;
  private storageFailed = false;
  private readonly listeners = new Set<Listener>();

  readonly getSnapshot = () => {
    this.data ??= this.read();

    return this.data;
  };

  readonly getServerSnapshot = () => EMPTY;

  readonly hasStorageFailed = () => this.storageFailed;

  readonly subscribe = (listener: Listener) => {
    if (this.listeners.size === 0) {
      // Another tab may have changed them while nobody listened
      this.data = this.read();
      window.addEventListener("storage", this.onStorage);
    }

    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);

      if (this.listeners.size === 0) {
        window.removeEventListener("storage", this.onStorage);
      }
    };
  };

  /** Changes what's stored now rather than what this tab last saw, so tabs don't undo each other. */
  update(change: (data: CafeLayoutsData) => CafeLayoutsData) {
    const current = this.read();
    const next = change(current);

    if (next === current) {
      return;
    }

    this.data = next;

    try {
      writeCafeLayouts(next);
      this.storageFailed = false;
    } catch {
      this.storageFailed = true;
    }

    this.notify();
  }

  /** Creates the layout when it's new, for `owner` or else whoever is signed in. */
  save(id: string, content: LayoutContent, owner?: string | null) {
    this.update((data) => {
      const existing = data.layouts.find((layout) => layout.id === id);

      const layout: LocalLayout = {
        docId: null,
        syncedRevision: null,
        isShared: false,
        owner: owner === undefined ? data.userId : owner,
        ...existing,
        ...content,
        id,
        updatedAt: changeTime(existing),
        dirty: true,
        deleted: false,
      };

      return {
        ...data,
        currentId: id,
        layouts: [
          ...data.layouts.filter((other) => other.id !== id),
          layout,
        ],
      };
    });
  }

  remove(id: string) {
    this.update((data) => {
      const layouts = data.layouts.flatMap((layout) => {
        if (layout.id !== id) {
          return layout;
        }

        // One that was never saved in the account may be on its way there
        return layout.owner === null
          ? []
          : {
              ...layout,
              deleted: true,
              updatedAt: changeTime(layout),
            };
      });

      const next = {
        ...data,
        layouts,
      };

      return data.currentId === id
        ? {
            ...next,
            currentId: visibleLayouts(next).at(0)?.id ?? null,
          }
        : next;
    });
  }

  open(id: string) {
    this.update((data) =>
      data.currentId === id
        ? data
        : {
            ...data,
            currentId: id,
          },
    );
  }

  /**
   * Remembers who's signed in. Signing out takes the account's layouts off the device,
   * except for changes that weren't sent yet: they wait for the same user to come back.
   */
  setUser(userId: string | null) {
    this.update((data) =>
      data.userId === userId
        ? data
        : {
            ...data,
            userId,
            layouts: data.layouts.filter(
              ({ owner, dirty, deleted }) =>
                owner === null || owner === userId || dirty || deleted,
            ),
          },
    );
  }

  moveToAccount(id?: string) {
    this.update((data) =>
      data.userId === null
        ? data
        : {
            ...data,
            layouts: data.layouts.map((layout) =>
              layout.owner === null && (id === undefined || layout.id === id)
                ? {
                    ...layout,
                    owner: data.userId,
                    dirty: true,
                  }
                : layout,
            ),
          },
    );
  }

  /** What's stored, except for the open layout, which is up to each tab, and unsaved changes. */
  private read(): CafeLayoutsData {
    const stored = readCafeLayouts();

    if (!this.data) {
      return stored;
    }

    if (this.storageFailed) {
      return {
        ...this.data,
        layouts: newestOf(stored.layouts, this.data.layouts),
      };
    }

    return {
      ...stored,
      currentId: this.data.currentId,
    };
  }

  private readonly onStorage = (event: StorageEvent) => {
    if (event.key === CAFE_LAYOUTS_STORAGE_KEY || event.key === null) {
      this.data = this.read();
      this.notify();
    }
  };

  private notify() {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const layoutStore = new LayoutStore();

export function visibleLayouts({ layouts, userId }: CafeLayoutsData) {
  return layouts
    .filter(
      ({ owner, deleted }) => !deleted && (owner === null || owner === userId),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
