import {
  type AccountLayoutContent,
  isSameContent,
  type LayoutContent,
} from "@/lib/cafe-planner/saved-layout";

export type LocalLayout = LayoutContent & {
  /** Also the `clientId` in the account, so saving twice can't make two. */
  id: string;
  updatedAt: number;
  /** Whose account it belongs to; null for layouts that are only on this device. */
  owner: string | null;
  docId: string | null;
  syncedRevision: number | null;
  /** Whether the account's version is public, which `visibility` may be ahead of. */
  isShared: boolean;
  dirty: boolean;
  /** Deleted here, but not in the account yet. */
  deleted: boolean;
};

type AccountLayout = AccountLayoutContent & {
  clientId: string;
  docId: string;
  revision: number;
  updatedAt: number;
};

type MergeOptions = {
  userId: string;
  /** Layouts being sent right now, which are left alone. */
  busyIds: ReadonlySet<string>;
  createId: () => string;
  copyName: (name: string) => string;
};

function fromAccount(
  layout: AccountLayout,
  id: string,
  userId: string,
): LocalLayout {
  return {
    id,
    name: layout.name,
    visibility: layout.visibility,
    showCreator: layout.showCreator,
    room: layout.room,
    pieces: layout.pieces,
    characterIds: layout.characterIds ?? [],
    disabledInteractions: layout.disabledInteractions ?? [],
    updatedAt: layout.updatedAt,
    owner: userId,
    docId: layout.docId,
    syncedRevision: layout.revision,
    isShared: layout.visibility === "public",
    dirty: false,
    deleted: false,
  };
}

/** Revisions start over when a deleted layout is saved again, so they don't say enough alone. */
function isUpToDate(local: LocalLayout, saved: AccountLayout) {
  return saved.docId === local.docId && saved.revision === local.syncedRevision;
}

function mergeLayout(
  local: LocalLayout,
  saved: AccountLayout | undefined,
  { userId, createId, copyName }: MergeOptions,
): LocalLayout[] {
  // Its first save may still be on its way, or have arrived without an answer
  const isUnconfirmed = local.syncedRevision === null && saved?.revision === 1;

  if (local.deleted && (!saved || isUnconfirmed)) {
    return [
      local,
    ];
  }

  if (!saved) {
    if (!local.dirty && local.syncedRevision !== null) {
      return [];
    }

    // Deleted on another device but changed here: the change wins
    return [
      local.syncedRevision === null
        ? local
        : {
            ...local,
            docId: null,
            syncedRevision: null,
            isShared: false,
          },
    ];
  }

  if (isUpToDate(local, saved)) {
    return [
      local,
    ];
  }

  const updated = fromAccount(saved, local.id, userId);

  // A deletion doesn't win over changes made elsewhere since
  if (!local.dirty || local.deleted || isSameContent(local, saved)) {
    return [
      updated,
    ];
  }

  // Changed in both places: neither is lost
  return [
    updated,
    {
      ...local,
      id: createId(),
      name: copyName(local.name),
      visibility: "private",
      docId: null,
      syncedRevision: null,
      isShared: false,
    },
  ];
}

export function mergeLayouts(
  local: LocalLayout[],
  account: AccountLayout[],
  options: MergeOptions,
) {
  const { userId, busyIds } = options;

  const accountById = new Map(
    account.map((layout) => [
      layout.clientId,
      layout,
    ]),
  );

  const localIds = new Set(local.map(({ id }) => id));

  const merged = local.flatMap((layout) =>
    layout.owner !== userId || busyIds.has(layout.id)
      ? [
          layout,
        ]
      : mergeLayout(layout, accountById.get(layout.id), options),
  );

  const added = account
    .filter(({ clientId }) => !localIds.has(clientId))
    .map((layout) => fromAccount(layout, layout.clientId, userId));

  return [
    ...merged,
    ...added,
  ];
}
