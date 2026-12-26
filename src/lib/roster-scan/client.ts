import type { RosterScanCatalog } from "@/app/api/roster-scan/catalog/route";
import { loadItemIconCatalog } from "@/lib/inventory-scan/catalog";
import { ITEM_ICON_BYTES } from "@/lib/inventory-scan/catalog-format";
import type {
  GearIcon,
  StudentEquipment,
  StudentNames,
} from "@/lib/roster-scan/types";
import type {
  RosterScanRequest,
  RosterScanResult,
} from "@/lib/roster-scan/worker-types";
import {
  closeImage,
  type ScanImage,
  ScanWorkerPool,
} from "@/lib/scan-worker-pool";
import { ROSTER_EXCLUDED_DEV_NAME } from "@/lib/student-utils";
import type { EquipmentKind } from "~prisma";

type ScannableStudent = RosterScanCatalog["students"][number];

type NameColumn = Extract<keyof ScannableStudent, `name${string}`>;

/** Both modes of a dual-form student have the same page, named without a mode. */
function displayedName(name: string) {
  return name.split(" / ")[0];
}

async function loadCatalog(): Promise<RosterScanCatalog> {
  const response = await fetch("/api/roster-scan/catalog");

  if (!response.ok) {
    throw new Error("Failed to load the students' names");
  }

  const { students, equipment }: RosterScanCatalog = await response.json();

  return {
    students: students.filter(
      ({ devName }) => devName !== ROSTER_EXCLUDED_DEV_NAME,
    ),
    equipment,
  };
}

function toStudentNames(students: ScannableStudent[]): StudentNames {
  function namesIn(column: NameColumn) {
    return students.map((student) => ({
      id: student.id,
      name: displayedName(student[column]),
    }));
  }

  return {
    en: namesIn("name"),
    jp: namesIn("nameJP"),
    kr: namesIn("nameKR"),
    tw: namesIn("nameTW"),
    th: namesIn("nameTH"),
  };
}

function toStudentEquipment(students: ScannableStudent[]): StudentEquipment {
  return Object.fromEntries(
    students.map(({ id, equipment }) => [
      id,
      equipment,
    ]),
  );
}

async function loadGearIcons(
  equipment: RosterScanCatalog["equipment"],
): Promise<GearIcon[]> {
  const { catalog, templates } = await loadItemIconCatalog();
  const itemsById = new Map(
    equipment.map((item) => [
      item.itemId,
      item,
    ]),
  );

  return catalog.icons.flatMap(({ parcelType, itemIds }, index) => {
    const item =
      parcelType === "Equipment" ? itemsById.get(itemIds[0]) : undefined;

    return item
      ? [
          {
            kind: item.equipmentCategory as EquipmentKind,
            tier: item.tier ?? 0,
            pixels: templates.slice(
              index * ITEM_ICON_BYTES,
              (index + 1) * ITEM_ICON_BYTES,
            ),
          },
        ]
      : [];
  });
}

export class RosterScanClient {
  private loading: Promise<void> | null = null;
  private pool = new ScanWorkerPool<RosterScanResult>();

  /** Only loads once, but a failed attempt can be repeated. */
  load() {
    this.loading ??= this.start().catch((error) => {
      this.loading = null;
      throw error;
    });

    return this.loading;
  }

  private async start() {
    const { students, equipment } = await loadCatalog();
    const gearIcons = await loadGearIcons(equipment).catch(() => []);

    this.pool.start({
      createWorker: () =>
        new Worker(new URL("../../workers/roster-scan.ts", import.meta.url)),
      init: {
        kind: "init",
        names: toStudentNames(students),
        equipment: toStudentEquipment(students),
        gearIcons,
        origin: window.location.origin,
      } satisfies RosterScanRequest,
      onCrash: () => {
        this.loading = null;
      },
    });
  }

  /** Takes over the file when it's a frame of a video. */
  async scan(file: ScanImage, keepImage = false) {
    try {
      await this.load();
    } catch (error) {
      closeImage(file);
      throw error;
    }

    return this.pool.scan(file, keepImage);
  }

  dispose() {
    this.pool.dispose();
  }
}
