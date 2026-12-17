import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  DeviceSave,
  InventorySave,
  SaveLocation,
  SaveRef,
  Snapshot,
} from "@/app/[locale]/inventory-management/_lib/saves";
import { inventoryManagementSavesStorage } from "@/lib/storage/inventory-management-saves";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

const STORAGE_KEY = "jbat_inventory_management_saves";

function fromAccount(doc: Doc<"inventoryManagementSave">): InventorySave {
  return {
    id: doc._id,
    location: "account",
    name: doc.name,
    updatedAt: doc.updatedAt,
    presetId: doc.presetId ?? null,
    roundIndex: doc.roundIndex,
    board: doc.board as Snapshot["board"],
  };
}

function fromDevice(save: DeviceSave): InventorySave {
  return {
    ...save,
    location: "device",
  };
}

function boardFields({ presetId, roundIndex, board }: Snapshot) {
  return {
    presetId: presetId ?? undefined,
    roundIndex,
    board,
  };
}

export function useInventorySaves() {
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();

  const accountSaves = useQuery(
    api.inventoryManagement.getOwn,
    isAuthenticated ? {} : "skip",
  );

  const createMutation = useMutation(api.inventoryManagement.create);
  const importMutation = useMutation(api.inventoryManagement.importSaves);

  const updateBoardMutation = useMutation(
    api.inventoryManagement.updateBoard,
  ).withOptimisticUpdate((store, { id, ...fields }) => {
    const current = store.getQuery(api.inventoryManagement.getOwn, {});

    if (current) {
      store.setQuery(
        api.inventoryManagement.getOwn,
        {},
        current.map((doc) =>
          doc._id === id
            ? {
                ...doc,
                ...fields,
                updatedAt: Date.now(),
              }
            : doc,
        ),
      );
    }
  });

  const renameMutation = useMutation(
    api.inventoryManagement.rename,
  ).withOptimisticUpdate((store, { id, name }) => {
    const current = store.getQuery(api.inventoryManagement.getOwn, {});

    if (current) {
      store.setQuery(
        api.inventoryManagement.getOwn,
        {},
        current.map((doc) =>
          doc._id === id
            ? {
                ...doc,
                name: name.trim(),
              }
            : doc,
        ),
      );
    }
  });

  const removeMutation = useMutation(
    api.inventoryManagement.remove,
  ).withOptimisticUpdate((store, { id }) => {
    const current = store.getQuery(api.inventoryManagement.getOwn, {});

    if (current) {
      store.setQuery(
        api.inventoryManagement.getOwn,
        {},
        current.filter((doc) => doc._id !== id),
      );
    }
  });

  const [deviceSaves, setDeviceSaves] = useState<DeviceSave[] | null>(null);
  const [moving, setMoving] = useState(false);

  const movingRef = useRef(false);

  const saves = useMemo(
    () =>
      [
        ...(accountSaves ?? []).map(fromAccount),
        ...(deviceSaves ?? []).map(fromDevice),
      ].sort((a, b) => b.updatedAt - a.updatedAt),
    [
      accountSaves,
      deviceSaves,
    ],
  );

  const loading =
    deviceSaves === null ||
    authLoading ||
    (isAuthenticated && accountSaves === undefined);

  const newSaveLocation: SaveLocation = isAuthenticated ? "account" : "device";

  useEffect(() => {
    setDeviceSaves(inventoryManagementSavesStorage.list());

    function onStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) {
        setDeviceSaves(inventoryManagementSavesStorage.list());
      }
    }

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function writeDevice(save: DeviceSave) {
    inventoryManagementSavesStorage.put(save);
    setDeviceSaves(inventoryManagementSavesStorage.list());
  }

  async function createSave(
    name: string,
    snapshot: Snapshot,
  ): Promise<SaveRef> {
    if (newSaveLocation === "account") {
      const id = await createMutation({
        name,
        ...boardFields(snapshot),
      });

      return {
        id,
        location: "account",
      };
    }

    const id = crypto.randomUUID();

    writeDevice({
      id,
      name: name.trim(),
      updatedAt: Date.now(),
      ...snapshot,
    });

    return {
      id,
      location: "device",
    };
  }

  async function writeBoard(ref: SaveRef, snapshot: Snapshot) {
    if (ref.location === "account") {
      await updateBoardMutation({
        id: ref.id as Id<"inventoryManagementSave">,
        ...boardFields(snapshot),
      });

      return;
    }

    const saved = inventoryManagementSavesStorage
      .list()
      .find((save) => save.id === ref.id);

    if (!saved) {
      throw new Error("Save not found");
    }

    writeDevice({
      ...saved,
      ...snapshot,
      updatedAt: Date.now(),
    });
  }

  async function renameSave(ref: SaveRef, name: string) {
    if (ref.location === "account") {
      await renameMutation({
        id: ref.id as Id<"inventoryManagementSave">,
        name,
      });

      return;
    }

    const saved = inventoryManagementSavesStorage
      .list()
      .find((save) => save.id === ref.id);

    if (saved) {
      writeDevice({
        ...saved,
        name: name.trim(),
      });
    }
  }

  async function deleteSave(ref: SaveRef) {
    if (ref.location === "account") {
      await removeMutation({
        id: ref.id as Id<"inventoryManagementSave">,
      });

      return;
    }

    inventoryManagementSavesStorage.remove(ref.id);
    setDeviceSaves(inventoryManagementSavesStorage.list());
  }

  // Returns the account ids of the moved saves, by their old device ids.
  async function moveDeviceSavesToAccount() {
    if (movingRef.current) {
      return new Map<string, string>();
    }

    movingRef.current = true;
    setMoving(true);

    try {
      const moving = inventoryManagementSavesStorage.list();

      const ids = await importMutation({
        saves: moving.map((save) => ({
          name: save.name,
          updatedAt: save.updatedAt,
          ...boardFields(save),
        })),
      });

      inventoryManagementSavesStorage.removeUnchanged(moving);

      const remaining = inventoryManagementSavesStorage.list();

      setDeviceSaves(remaining);

      const kept = new Set(remaining.map((save) => save.id));

      return new Map(
        moving.flatMap((save, index) =>
          kept.has(save.id)
            ? []
            : [
                [
                  save.id,
                  ids[index] as string,
                ] as const,
              ],
        ),
      );
    } finally {
      movingRef.current = false;
      setMoving(false);
    }
  }

  return {
    saves,
    loading,
    moving,
    isAuthenticated,
    newSaveLocation,
    deviceSaveCount: deviceSaves?.length ?? 0,
    createSave,
    writeBoard,
    renameSave,
    deleteSave,
    moveDeviceSavesToAccount,
  };
}
