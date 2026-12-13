"use client";

import { useUser } from "@clerk/nextjs";
import { Authenticated, Unauthenticated, useMutation } from "convex/react";
import {
  AlertCircleIcon,
  ChevronsUpDownIcon,
  ScanLineIcon,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { BondInputs } from "@/app/[locale]/bond/_components/bond-inputs";
import { BondProgress } from "@/app/[locale]/bond/_components/bond-progress";
import { GiftAllocationCard } from "@/app/[locale]/bond/_components/gift-allocation-card";
import { GiftBreakdown } from "@/app/[locale]/bond/_components/gift-breakdown";
import { GiftChoiceBoxCard } from "@/app/[locale]/bond/_components/gift-choice-box-card";
import { GiftPreferenceFilter } from "@/app/[locale]/bond/_components/gift-preference-filter";
import {
  InventoryRow,
  TargetRow,
} from "@/app/[locale]/bond/_components/inventory-controls";
import { RemainingExpBreakdownCard } from "@/app/[locale]/bond/_components/remaining-exp-breakdown-card";
import { ScanGiftsDialog } from "@/app/[locale]/bond/_components/scan-gifts-dialog";
import type {
  BondViewProps,
  StudentWithGifts,
} from "@/app/[locale]/bond/_lib/types";
import { SaveStatus } from "@/components/common/save-status";
import { StudentPicker } from "@/components/common/student-picker";
import { SaveDialog } from "@/components/dialogs/save-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useDirtyStateTracker } from "@/hooks/use-dirty-state-tracker";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { useUserPreferences } from "@/hooks/use-preferences";
import { useStudents } from "@/hooks/use-students";
import { track } from "@/lib/analytics/posthog.client";
import {
  boxAllocationsEqual,
  buildTargetAllocationsFromDoc,
  computeTargetProjectedExp,
  type GiftCounts,
  getGiftBoxExpPerUnit,
  getGiftExpValue,
  isGiftPreferredByStudent,
  normalizeTargetGiftBoxCount,
  serializeTargetAllocations,
  sortGiftsByStudentPreference,
  type TargetAllocations,
  type TargetBoxAllocations,
  targetAllocationsEqual,
} from "@/lib/bond/gift-utils";
import {
  clampBondExp,
  getRemainingExpBreakdown,
  getTargetBondRank,
  MAX_BOND_RANK,
  type RemainingExpBreakdown,
} from "@/lib/bond/progress";
import type { ScannedGifts } from "@/lib/bond/scanned-gifts";
import { useQueryWithStatus } from "@/lib/convex";
import type { LayoutStudent } from "@/lib/data/layout-students";
import {
  type FavorTableEntry,
  favorTable,
  favorTableMap,
  getBondLevelFromTotalExp,
} from "@/lib/favor-table";
import { studentStorage } from "@/lib/storage/students";
import { buildStudentPortraitUrl } from "@/lib/url";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

export type {
  BondViewProps,
  GiftWithStudents,
  StudentWithGifts,
} from "@/app/[locale]/bond/_lib/types";

import { clamp } from "@/lib/math";

function zeroGiftCounts(giftIds: number[]): GiftCounts {
  return Object.fromEntries(
    giftIds.map((giftId) => [
      giftId,
      0,
    ]),
  );
}

function unionKeys<K extends string>(
  a: Record<K, unknown>,
  b: Record<K, unknown>,
) {
  return [
    ...new Set([
      ...Object.keys(a),
      ...Object.keys(b),
    ]),
  ] as K[];
}

function withoutKey<K extends string, V>(record: Record<K, V>, key: K) {
  const next = {
    ...record,
  };

  delete next[key];

  return next;
}

function rankEntryAtExp(exp: number) {
  const nextEntry =
    favorTable.find((entry) => entry.totalExp > exp) ??
    favorTableMap[MAX_BOND_RANK];

  return favorTableMap[nextEntry.level - 1];
}

function bondRankAtExp(exp: number) {
  return favorTable.findLast((entry) => entry.totalExp <= exp)?.level ?? 1;
}

export function BondView({ students, gifts, scanItems }: BondViewProps) {
  const t = useTranslations();

  const { isSignedIn } = useUser();

  const { studentMap } = useStudents();

  const { preferences } = useUserPreferences();

  const giftIds = useMemo(
    () => gifts.map((gift) => gift.id),
    [
      gifts,
    ],
  );

  const studentWithGiftsMap = useMemo(
    () =>
      new Map(
        students.map((student) => [
          student.id,
          student,
        ]),
      ),
    [
      students,
    ],
  );

  const [showAllGifts, setShowAllGifts] = useState(true);

  const [filterStudentIds, setFilterStudentIds] = useState<Set<string>>(
    new Set(),
  );

  const [onlyDisplayRelevantGifts, setOnlyDisplayRelevantGifts] =
    useState(false);

  const [sortMethod, setSortMethod] = useState<string>("default");

  const [selectedInventoryId, setSelectedInventoryId] =
    useState<Id<"giftInventory"> | null>(null);

  const [selectedTargetId, setSelectedTargetId] =
    useState<Id<"giftTarget"> | null>(null);

  const { hasUnsavedChanges, useSaveableState, markAsSaved } =
    useDirtyStateTracker({
      enabled: !!selectedInventoryId,
    });

  const navigationGuard = useNavigationGuard({
    enabled: hasUnsavedChanges,
  });

  const [selectedStudent, setSelectedStudent] =
    useState<StudentWithGifts | null>(null);

  const [giftCounts, setGiftCounts, setGiftCountsUnchecked] =
    useSaveableState<GiftCounts>(
      zeroGiftCounts(giftIds),
      useCallback(
        (a: GiftCounts, b: GiftCounts) => {
          for (const gift of gifts) {
            if ((a[gift.id] || 0) !== (b[gift.id] || 0)) {
              return false;
            }
          }

          return true;
        },
        [
          gifts,
        ],
      ),
      "giftCounts",
    );

  const [
    targetAllocations,
    setTargetAllocations,
    setTargetAllocationsUnchecked,
  ] = useSaveableState<TargetAllocations>(
    {},
    useCallback(
      (a: TargetAllocations, b: TargetAllocations) =>
        targetAllocationsEqual(a, b, unionKeys(a, b), giftIds),
      [
        giftIds,
      ],
    ),
    "targetAllocations",
  );

  const [
    targetBoxAllocations,
    setTargetBoxAllocations,
    setTargetBoxAllocationsUnchecked,
  ] = useSaveableState<TargetBoxAllocations>(
    {},
    useCallback(
      (a: TargetBoxAllocations, b: TargetBoxAllocations) =>
        boxAllocationsEqual(a, b, unionKeys(a, b)),
      [],
    ),
    "targetBoxAllocations",
  );

  const [currentBondExp, setCurrentBondExp, setCurrentBondExpUnchecked] =
    useSaveableState<number>(0, undefined, "currentBondExp");

  const [targetBondExp, setTargetBondExp, setTargetBondExpUnchecked] =
    useSaveableState<number | null>(null, undefined, "targetBondExp");

  const [currentBondStr, setCurrentBondStr] = useState("1");
  const [targetBondStr, setTargetBondStr] = useState("");
  const [currentBondExpStr, setCurrentBondExpStr] = useState("0");
  const [targetBondExpStr, setTargetBondExpStr] = useState("");

  const [giftBoxesUsed, setGiftBoxesUsed, setGiftBoxesUsedUnchecked] =
    useSaveableState(0, undefined, "giftBoxesUsed");

  const [busy, setBusy] = useState(false);

  const createInventoryMutation = useMutation(api.gifts.createInventory);
  const createTargetMutation = useMutation(api.gifts.createTarget);
  const updateInventoryMutation = useMutation(api.gifts.updateInventory);
  const updateTargetMutation = useMutation(api.gifts.updateTarget);
  const destroyInventoryMutation = useMutation(api.gifts.destroyInventory);
  const destroyTargetMutation = useMutation(api.gifts.destroyTarget);

  const inventoriesQuery = useQueryWithStatus(
    api.gifts.getOwn,
    isSignedIn ? {} : "skip",
  );

  const searchParams = useSearchParams();
  const linkedInventoryId = searchParams.get("inventory");

  const linkedInventoryHandled = useRef(false);

  useEffect(() => {
    if (
      !linkedInventoryId ||
      linkedInventoryHandled.current ||
      inventoriesQuery.status !== "success"
    ) {
      return;
    }

    linkedInventoryHandled.current = true;

    const linked = inventoriesQuery.data?.find(
      (inventory) => inventory._id === linkedInventoryId,
    );

    if (linked) {
      setSelectedInventoryId(linked._id);
      setSelectedTargetId(null);
    }

    window.history.replaceState(null, "", window.location.pathname);
  }, [
    linkedInventoryId,
    inventoriesQuery.status,
    inventoriesQuery.data,
  ]);

  const inventoryQuery = useQueryWithStatus(
    api.gifts.getOwnById,
    selectedInventoryId
      ? {
          id: selectedInventoryId,
        }
      : "skip",
  );

  const inventoryTargets = useMemo(
    () => inventoryQuery.data?.targets ?? [],
    [
      inventoryQuery.data?.targets,
    ],
  );

  const filterTargetOptions = useMemo(
    () =>
      inventoryTargets.map((target) => ({
        targetId: target._id,
        studentId: target.studentId,
        studentName:
          studentWithGiftsMap.get(target.studentId)?.name ??
          studentMap[target.studentId]?.name ??
          t("tools.bond.inventory.target.unknown", {
            studentId: target.studentId,
          }),
      })),
    [
      inventoryTargets,
      studentWithGiftsMap,
      studentMap,
      t,
    ],
  );

  const sortTargetOptions = useMemo(() => {
    if (filterTargetOptions.length > 0) {
      return filterTargetOptions;
    }

    if (selectedStudent) {
      return [
        {
          studentId: selectedStudent.id,
          studentName: selectedStudent.name,
        },
      ];
    }

    return [];
  }, [
    filterTargetOptions,
    selectedStudent,
  ]);

  const showTargetRows = isSignedIn && !!selectedInventoryId;

  const activeTargetId = useMemo(() => {
    if (selectedTargetId) {
      return selectedTargetId;
    }

    if (!selectedStudent) {
      return null;
    }

    return (
      inventoryTargets.find((target) => target.studentId === selectedStudent.id)
        ?._id ?? null
    );
  }, [
    selectedTargetId,
    selectedStudent,
    inventoryTargets,
  ]);

  const allocatedGiftCounts = useMemo(() => {
    if (!showTargetRows) {
      return giftCounts;
    }

    if (!activeTargetId) {
      return zeroGiftCounts(giftIds);
    }

    return targetAllocations[activeTargetId] ?? {};
  }, [
    showTargetRows,
    giftCounts,
    activeTargetId,
    targetAllocations,
    giftIds,
  ]);

  const allocatedBoxCount = useMemo(() => {
    if (!showTargetRows) {
      return giftBoxesUsed;
    }

    if (!activeTargetId) {
      return 0;
    }

    return targetBoxAllocations[activeTargetId] ?? 0;
  }, [
    showTargetRows,
    giftBoxesUsed,
    activeTargetId,
    targetBoxAllocations,
  ]);

  const displayedGifts = useMemo(() => {
    if (!showTargetRows) {
      if (!onlyDisplayRelevantGifts || !selectedStudent) {
        return gifts;
      }

      return gifts.filter((gift) =>
        isGiftPreferredByStudent(gift, selectedStudent),
      );
    }

    if (showAllGifts) {
      return gifts;
    }

    const filterStudents = inventoryTargets
      .filter((target) => filterStudentIds.has(target.studentId))
      .map((target) => studentWithGiftsMap.get(target.studentId))
      .filter((student): student is StudentWithGifts => !!student);

    if (filterStudents.length === 0) {
      return [];
    }

    return gifts.filter((gift) =>
      filterStudents.some((student) => isGiftPreferredByStudent(gift, student)),
    );
  }, [
    showTargetRows,
    onlyDisplayRelevantGifts,
    selectedStudent,
    showAllGifts,
    gifts,
    inventoryTargets,
    filterStudentIds,
    studentWithGiftsMap,
  ]);

  const sortedGifts = useMemo(() => {
    if (sortMethod === "default") {
      return displayedGifts;
    }

    const student = studentWithGiftsMap.get(sortMethod);

    if (!student) {
      return displayedGifts;
    }

    return sortGiftsByStudentPreference(displayedGifts, student);
  }, [
    displayedGifts,
    sortMethod,
    studentWithGiftsMap,
  ]);

  const totalExp = useMemo(() => {
    if (!selectedStudent) {
      return 0;
    }

    let total = currentBondExp;

    for (const gift of gifts) {
      const count = allocatedGiftCounts[gift.id] ?? 0;

      if (count === 0) {
        continue;
      }

      total += count * getGiftExpValue(gift, selectedStudent);
    }

    if (allocatedBoxCount > 0) {
      total += allocatedBoxCount * getGiftBoxExpPerUnit(selectedStudent);
    }

    return total;
  }, [
    allocatedGiftCounts,
    allocatedBoxCount,
    selectedStudent,
    currentBondExp,
    gifts,
  ]);

  const targetProjectedRanks = useMemo(() => {
    const ranks: Record<Id<"giftTarget">, number> = {};

    if (!showTargetRows) {
      return ranks;
    }

    for (const target of inventoryTargets) {
      const student = studentWithGiftsMap.get(target.studentId);

      if (!student) {
        continue;
      }

      const currentExp =
        target._id === selectedTargetId ? currentBondExp : target.currentExp;

      const projectedExp = computeTargetProjectedExp(
        target._id,
        student,
        gifts,
        targetAllocations,
        targetBoxAllocations,
        currentExp,
      );

      ranks[target._id] = getBondLevelFromTotalExp(projectedExp);
    }

    return ranks;
  }, [
    showTargetRows,
    inventoryTargets,
    studentWithGiftsMap,
    selectedTargetId,
    currentBondExp,
    gifts,
    targetAllocations,
    targetBoxAllocations,
  ]);

  const hasIrrelevantGifts = useMemo(() => {
    if (!selectedStudent) {
      return false;
    }

    if (!showTargetRows) {
      if (!onlyDisplayRelevantGifts) {
        return false;
      }

      return gifts.some((gift) => {
        if ((giftCounts[gift.id] ?? 0) === 0) {
          return false;
        }

        return !isGiftPreferredByStudent(gift, selectedStudent);
      });
    }

    if (showAllGifts || !activeTargetId) {
      return false;
    }

    const allocations = targetAllocations[activeTargetId] ?? {};

    const displayedIds = new Set(displayedGifts.map((gift) => gift.id));

    return gifts.some((gift) => {
      if ((allocations[gift.id] ?? 0) === 0) {
        return false;
      }

      return !displayedIds.has(gift.id);
    });
  }, [
    showTargetRows,
    onlyDisplayRelevantGifts,
    selectedStudent,
    giftCounts,
    showAllGifts,
    activeTargetId,
    targetAllocations,
    displayedGifts,
    gifts,
  ]);

  const remainingExpBreakdown = useMemo<RemainingExpBreakdown | null>(() => {
    if (targetBondExp === null || !selectedStudent) {
      return null;
    }

    const difference = targetBondExp - totalExp;

    if (difference <= 0) {
      return null;
    }

    return getRemainingExpBreakdown(difference, selectedStudent);
  }, [
    targetBondExp,
    totalExp,
    selectedStudent,
  ]);

  const targetAlreadyExists = useMemo(() => {
    if (!selectedStudent || !inventoryQuery.data) {
      return false;
    }

    return inventoryQuery.data.targets.some(
      (target) => target.studentId === selectedStudent.id,
    );
  }, [
    selectedStudent,
    inventoryQuery.data,
  ]);

  function updateCount(giftId: number, count: number) {
    setGiftCounts((prev) => ({
      ...prev,
      [giftId]: count,
    }));

    if (
      preferences.bond.autoPopulateSingleTargetGifts &&
      inventoryTargets.length === 1
    ) {
      const soleTarget = inventoryTargets[0];

      setTargetAllocations((prev) => ({
        ...prev,
        [soleTarget._id]: {
          ...(prev[soleTarget._id] ?? {}),
          [giftId]: count,
        },
      }));
    }
  }

  const currentGiftCounts = {
    gifts: giftCounts,
    giftBoxes: giftBoxesUsed,
    inInventory: selectedInventoryId !== null,
  };

  function applyScannedGifts(scanned: ScannedGifts) {
    for (const [giftId, count] of scanned.gifts) {
      updateCount(giftId, count);
    }

    if (scanned.giftBoxes !== null) {
      updateGiftBoxesUsed(scanned.giftBoxes);
    }

    toast.success(
      t(
        selectedInventoryId
          ? "tools.bond.scan.appliedToInventory"
          : "tools.bond.scan.applied",
      ),
    );

    track("gift_inventory_scan_applied", {
      gift_type_count: scanned.gifts.size,
      gift_boxes_found: scanned.giftBoxes !== null,
      into_inventory: selectedInventoryId !== null,
    });
  }

  function updateAllocation(
    targetId: Id<"giftTarget">,
    giftId: number,
    value: number,
  ) {
    setTargetAllocations((prev) => ({
      ...prev,
      [targetId]: {
        ...(prev[targetId] ?? {}),
        [giftId]: value,
      },
    }));
  }

  function updateBoxAllocation(targetId: Id<"giftTarget">, value: number) {
    setTargetBoxAllocations((prev) => ({
      ...prev,
      [targetId]: value,
    }));
  }

  function updateGiftBoxesUsed(count: number) {
    setGiftBoxesUsed(count);

    if (
      preferences.bond.autoPopulateSingleTargetGifts &&
      inventoryTargets.length === 1
    ) {
      const soleTarget = inventoryTargets[0];

      setTargetBoxAllocations((prev) => ({
        ...prev,
        [soleTarget._id]: count,
      }));
    }
  }

  function handleShowAllGiftsChange(checked: boolean) {
    setShowAllGifts(checked);

    if (checked) {
      setFilterStudentIds(
        new Set(inventoryTargets.map((target) => target.studentId)),
      );
    }
  }

  function handleFilterStudentToggle(studentId: string, checked: boolean) {
    setFilterStudentIds((prev) => {
      const next = new Set(prev);

      if (checked) {
        next.add(studentId);
      } else {
        next.delete(studentId);
      }

      return next;
    });
  }

  const updateCurrentBond = useCallback(
    (raw: string, unchecked = false) => {
      setCurrentBondStr(raw);

      if (raw === "") {
        return;
      }

      const value = Number.parseInt(raw, 10);

      if (Number.isNaN(value)) {
        return;
      }

      const clampedValue = clamp(value, 1, MAX_BOND_RANK);
      const entry = favorTableMap[clampedValue];

      if (!entry) {
        return;
      }

      if (unchecked) {
        setCurrentBondExpUnchecked(entry.totalExp);
      } else {
        setCurrentBondExp(entry.totalExp);
      }

      if (!selectedStudent) {
        return;
      }

      studentStorage.addOrUpdateStudent({
        id: selectedStudent.id,
        bondExp: entry.totalExp,
      });

      setCurrentBondExpStr(entry.totalExp.toString());
      setCurrentBondStr(clampedValue.toString());
    },
    [
      selectedStudent,
      setCurrentBondExp,
      setCurrentBondExpUnchecked,
    ],
  );

  const updateCurrentBondExp = useCallback(
    (raw: string, unchecked = false) => {
      setCurrentBondExpStr(raw);

      const value = Number.parseInt(raw, 10);

      if (Number.isNaN(value)) {
        return;
      }

      const clampedValue = clampBondExp(value);
      const entry = rankEntryAtExp(clampedValue);

      if (!entry) {
        return;
      }

      if (unchecked) {
        setCurrentBondExpUnchecked(clampedValue);
      } else {
        setCurrentBondExp(clampedValue);
      }

      setCurrentBondStr(entry.level.toString());
      setCurrentBondExpStr(clampedValue.toString());

      if (!selectedStudent) {
        return;
      }

      studentStorage.addOrUpdateStudent({
        id: selectedStudent.id,
        bondExp: clampedValue,
      });
    },
    [
      selectedStudent,
      setCurrentBondExp,
      setCurrentBondExpUnchecked,
    ],
  );

  const updateTargetBond = useCallback(
    (raw: string, unchecked = false) => {
      setTargetBondStr(raw);

      const setter = unchecked ? setTargetBondExpUnchecked : setTargetBondExp;
      const value = Number.parseInt(raw, 10);

      if (Number.isNaN(value)) {
        setter(null);

        return;
      }

      const clampedValue = clamp(value, 1, MAX_BOND_RANK);
      const entry = favorTableMap[clampedValue];

      if (!entry) {
        setter(null);

        return;
      }

      setter(entry.totalExp);
      setTargetBondExpStr(entry.totalExp.toString());
      setTargetBondStr(clampedValue.toString());
    },
    [
      setTargetBondExp,
      setTargetBondExpUnchecked,
    ],
  );

  const updateTargetBondExp = useCallback(
    (raw: string, unchecked = false) => {
      setTargetBondExpStr(raw);

      const setter = unchecked ? setTargetBondExpUnchecked : setTargetBondExp;
      const value = Number.parseInt(raw, 10);

      if (Number.isNaN(value)) {
        setter(null);

        return;
      }

      const clampedValue = clampBondExp(value);

      setter(clampedValue);
      setTargetBondStr(getTargetBondRank(clampedValue).toString());
      setTargetBondExpStr(clampedValue.toString());
    },
    [
      setTargetBondExp,
      setTargetBondExpUnchecked,
    ],
  );

  function updateStudent(baseStudent: LayoutStudent) {
    const student = students.find((s) => s.id === baseStudent.id);

    if (!student) {
      return;
    }

    setSelectedStudent(student);

    const storedStudent = studentStorage.getStudent(student.id);

    let bondUpdated = false;

    if (typeof storedStudent?.bondExp !== "undefined") {
      const bondExp = storedStudent.bondExp;
      const entry = rankEntryAtExp(bondExp);

      if (entry) {
        setCurrentBondExp(bondExp);
        setCurrentBondStr(entry.level.toString());
        setCurrentBondExpStr(bondExp.toString());
        bondUpdated = true;
      }
    } else if (storedStudent?.bond) {
      const entry = favorTableMap[storedStudent.bond];

      if (entry) {
        setCurrentBondExp(entry.totalExp);
        setCurrentBondStr(entry.level.toString());
        setCurrentBondExpStr(entry.totalExp.toString());
        bondUpdated = true;
      }
    }

    if (!bondUpdated) {
      setCurrentBondExp(0);
      setCurrentBondStr("1");
      setCurrentBondExpStr("0");
    }

    track("bond_student_selected", {
      student_id: student.id,
      prefilled_from_roster: bondUpdated,
    });
  }

  const startingLevel = useMemo(() => {
    let result: FavorTableEntry | undefined;

    for (const entry of favorTable) {
      if (entry.totalExp > currentBondExp) {
        break;
      }

      result = entry;
    }

    if (result?.level === 101) {
      return favorTable[99];
    }

    return result ?? favorTable[0];
  }, [
    currentBondExp,
  ]);

  const nextLevel = useMemo(() => {
    let result: FavorTableEntry | undefined;

    for (const entry of favorTable) {
      result = entry;

      if (entry.totalExp > totalExp) {
        break;
      }
    }

    return result ?? favorTable[0];
  }, [
    totalExp,
  ]);

  const currentLevel = useMemo(
    () =>
      favorTable.find((entry) => entry.level === nextLevel.level - 1) ??
      favorTable[0],
    [
      nextLevel,
    ],
  );

  function finishSave() {
    markAsSaved();

    if (navigationGuard.active) {
      navigationGuard.accept();
    }
  }

  async function handleCreateInventory(name?: string) {
    if (busy) {
      return;
    }

    setBusy(true);

    try {
      const id = await createInventoryMutation({
        name,
        gifts: serializeTargetAllocations(giftCounts),
        giftBoxes: giftBoxesUsed,
      });

      finishSave();

      setSelectedInventoryId(id);

      track("gift_inventory_created", {
        gift_type_count: Object.values(giftCounts).filter((count) => count > 0)
          .length,
        gift_boxes_used: giftBoxesUsed,
      });
    } catch (err) {
      console.error(err);
      toast.error(t("tools.bond.toasts.inventoryCreateFail"));
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateInventory(name?: string) {
    if (busy || !selectedInventoryId) {
      return;
    }

    await updateInventoryMutation({
      id: selectedInventoryId,
      name,
      gifts: serializeTargetAllocations(giftCounts),
      giftBoxes: giftBoxesUsed,
    });
  }

  async function handleCreateTarget() {
    if (busy || !selectedInventoryId || !selectedStudent) {
      return;
    }

    setBusy(true);

    const targetStudentId = selectedStudent.id;

    try {
      const id = await createTargetMutation({
        giftInventoryId: selectedInventoryId,
        studentId: selectedStudent.id,
        currentExp: currentBondExp,
        targetExp: targetBondExp ?? undefined,
        gifts: gifts.map((gift) => ({
          id: gift.id,
          count: 0,
        })),
        giftBoxCount: 0,
      });

      setSelectedTargetId(id);

      setTargetAllocations((prev) => ({
        ...prev,
        [id]: zeroGiftCounts(giftIds),
      }));

      setTargetBoxAllocations((prev) => ({
        ...prev,
        [id]: 0,
      }));

      setFilterStudentIds(
        (prev) =>
          new Set([
            ...prev,
            selectedStudent.id,
          ]),
      );

      finishSave();

      track("gift_target_created", {
        student_id: targetStudentId,
        current_rank: bondRankAtExp(currentBondExp),
        target_rank:
          targetBondExp === null
            ? bondRankAtExp(currentBondExp)
            : getTargetBondRank(targetBondExp),
      });
    } catch (err) {
      console.error(err);
      toast.error(t("tools.bond.toasts.targetCreateFail"));
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    if (busy) {
      return;
    }

    setBusy(true);

    const saveSource = navigationGuard.active ? "leave_prompt" : "button";

    try {
      if (selectedInventoryId) {
        await handleUpdateInventory();
      }

      if (inventoryQuery.data) {
        for (const target of inventoryQuery.data.targets) {
          await updateTargetMutation({
            id: target._id,
            gifts: serializeTargetAllocations(
              targetAllocations[target._id] ?? {},
            ),
            giftBoxCount: targetBoxAllocations[target._id] ?? 0,
            ...(target._id === selectedTargetId && {
              studentId: selectedStudent?.id,
              currentExp: currentBondExp,
              targetExp: targetBondExp ?? undefined,
            }),
          });
        }
      }

      finishSave();

      track("gift_inventory_saved", {
        target_count: inventoryQuery.data?.targets.length ?? 0,
        source: saveSource,
      });
    } catch (err) {
      console.error(err);
      toast.error(t("tools.bond.toasts.inventoryUpdateFail"));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteInventory() {
    if (busy || !selectedInventoryId) {
      return;
    }

    setBusy(true);

    try {
      await destroyInventoryMutation({
        id: selectedInventoryId,
      });

      toast.success(t("tools.bond.toasts.inventoryDeleteSuccess"));

      track("gift_inventory_deleted", {
        target_count: inventoryTargets.length,
      });

      resetInventory(false);
      finishSave();
    } catch (err) {
      console.error(err);
      toast.error(t("tools.bond.toasts.inventoryDeleteFail"));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTarget() {
    if (busy || !selectedTargetId) {
      return;
    }

    setBusy(true);

    try {
      await destroyTargetMutation({
        id: selectedTargetId,
      });

      toast.success(t("tools.bond.toasts.targetDeleteSuccess"));

      track("gift_target_deleted", {
        student_id: selectedStudent?.id ?? null,
      });

      setTargetAllocations((prev) => withoutKey(prev, selectedTargetId));
      setTargetBoxAllocations((prev) => withoutKey(prev, selectedTargetId));

      setSelectedTargetId(null);
      clearStudent();

      finishSave();
    } catch (err) {
      console.error(err);
      toast.error(t("tools.bond.toasts.targetDeleteFail"));
    } finally {
      setBusy(false);
    }
  }

  function clearStudent() {
    updateCurrentBondExp("0", true);
    updateTargetBondExp("", true);
    setSelectedStudent(null);
  }

  // Unchecked setters also take the new value as the saved one
  function resetInventory(unchecked: boolean) {
    setSelectedInventoryId(null);
    setSelectedTargetId(null);
    clearStudent();

    if (unchecked) {
      setGiftCountsUnchecked(zeroGiftCounts(giftIds));
      setTargetAllocationsUnchecked({});
      setTargetBoxAllocationsUnchecked({});
    } else {
      setGiftCounts(zeroGiftCounts(giftIds));
      setTargetAllocations({});
      setTargetBoxAllocations({});
    }

    setFilterStudentIds(new Set());
    setShowAllGifts(true);
  }

  function handleInventoryChange(id: Id<"giftInventory"> | null) {
    if (id === null) {
      resetInventory(true);

      return;
    }

    if (id === selectedInventoryId) {
      return;
    }

    setSelectedInventoryId(id);
    setSelectedTargetId(null);
  }

  function handleTargetChange(id: Id<"giftTarget"> | null) {
    if (id === null) {
      setSelectedTargetId(null);
      clearStudent();

      return;
    }

    if (id === selectedTargetId) {
      return;
    }

    setSelectedTargetId(id);
  }

  useEffect(() => {
    if (inventoryQuery.status !== "success" || !inventoryQuery.data) {
      return;
    }

    const inventoryCounts: GiftCounts = {};

    for (const gift of inventoryQuery.data.inventory.gifts) {
      inventoryCounts[gift.id] = gift.count;
    }

    setGiftCountsUnchecked((prev) => ({
      ...prev,
      ...inventoryCounts,
    }));

    if (typeof inventoryQuery.data.inventory.giftBoxes === "number") {
      setGiftBoxesUsedUnchecked(inventoryQuery.data.inventory.giftBoxes);
    }

    const newTargetAllocations: TargetAllocations = {};
    const newBoxAllocations: TargetBoxAllocations = {};

    for (const target of inventoryQuery.data.targets) {
      newTargetAllocations[target._id] = buildTargetAllocationsFromDoc(
        target,
        giftIds,
        inventoryCounts,
      );

      newBoxAllocations[target._id] = normalizeTargetGiftBoxCount(
        target,
        inventoryQuery.data.inventory.giftBoxes ?? 0,
      );
    }

    setTargetAllocationsUnchecked(newTargetAllocations);
    setTargetBoxAllocationsUnchecked(newBoxAllocations);

    setFilterStudentIds(
      new Set(inventoryQuery.data.targets.map((target) => target.studentId)),
    );
  }, [
    inventoryQuery.status,
    inventoryQuery.data?.inventory._id,
    giftIds,
  ]);

  useEffect(() => {
    if (!inventoryQuery.data || !selectedTargetId) {
      return;
    }

    const target = inventoryQuery.data.targets.find(
      (entry) => entry._id === selectedTargetId,
    );

    if (!target) {
      return;
    }

    setSelectedStudent(
      students.find((student) => student.id === target.studentId) || null,
    );

    updateCurrentBondExp(target.currentExp.toString(), true);
    updateTargetBondExp(target.targetExp?.toString() ?? "", true);
  }, [
    selectedTargetId,
    inventoryQuery.data,
    students,
  ]);

  return (
    <div className="flex flex-col-reverse md:flex-row gap-6">
      <div className="md:basis-2/3">
        <Authenticated>
          <TooltipProvider>
            <div className="flex flex-col gap-4 mb-6">
              <InventoryRow
                inventories={inventoriesQuery.data}
                selectedInventoryId={selectedInventoryId}
                inventoryName={inventoryQuery.data?.inventory.name ?? ""}
                busy={busy}
                scanItems={scanItems}
                currentGiftCounts={currentGiftCounts}
                onSelect={handleInventoryChange}
                onCreate={handleCreateInventory}
                onRename={handleUpdateInventory}
                onScanApply={applyScannedGifts}
                onSave={handleSave}
                onDelete={handleDeleteInventory}
              />

              <TargetRow
                targets={filterTargetOptions}
                selectedTargetId={selectedTargetId}
                selectedStudentName={selectedStudent?.name}
                disabled={!selectedInventoryId}
                canCreate={
                  !!selectedInventoryId &&
                  !!selectedStudent &&
                  !targetAlreadyExists
                }
                busy={busy}
                onSelect={handleTargetChange}
                onCreate={handleCreateTarget}
                onDelete={handleDeleteTarget}
              />
            </div>
          </TooltipProvider>
        </Authenticated>

        <div className="flex flex-wrap items-center gap-2 mb-6">
          <Label className="shrink-0">{t("tools.bond.sort.label")}</Label>

          <Select value={sortMethod} onValueChange={setSortMethod}>
            <SelectTrigger className="min-w-[180px]">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="default">
                {t("tools.bond.sort.default")}
              </SelectItem>

              {sortTargetOptions.map((target) => (
                <SelectItem key={target.studentId} value={target.studentId}>
                  {t("tools.bond.sort.relevance.student", {
                    studentName: target.studentName,
                  })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {showTargetRows && filterTargetOptions.length > 0 && (
            <>
              <Label className="shrink-0">{t("tools.bond.filter.label")}</Label>

              <GiftPreferenceFilter
                showAllGifts={showAllGifts}
                filterStudentIds={filterStudentIds}
                targets={filterTargetOptions}
                onShowAllGiftsChange={handleShowAllGiftsChange}
                onFilterStudentToggle={handleFilterStudentToggle}
              />
            </>
          )}

          <Unauthenticated>
            <div className="ml-auto">
              <ScanGiftsDialog
                items={scanItems}
                current={currentGiftCounts}
                onApply={applyScannedGifts}
              >
                <Button variant="outline">
                  <ScanLineIcon />
                  {t("tools.bond.scan.button")}
                </Button>
              </ScanGiftsDialog>
            </div>
          </Unauthenticated>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sortedGifts.map((gift) => (
            <GiftAllocationCard
              key={gift.id}
              gift={gift}
              inventoryTotal={giftCounts[gift.id] ?? 0}
              targets={showTargetRows ? inventoryTargets : []}
              studentMap={studentWithGiftsMap}
              targetAllocations={targetAllocations}
              onInventoryTotalChange={(value) => updateCount(gift.id, value)}
              onAllocationChange={updateAllocation}
              onTargetSelect={setSelectedTargetId}
              selectedStudent={showTargetRows ? null : selectedStudent}
              targetProjectedRanks={targetProjectedRanks}
            />
          ))}

          <GiftChoiceBoxCard
            inventoryTotal={giftBoxesUsed}
            targets={showTargetRows ? inventoryTargets : []}
            studentMap={studentWithGiftsMap}
            boxAllocations={targetBoxAllocations}
            onInventoryTotalChange={updateGiftBoxesUsed}
            onAllocationChange={updateBoxAllocation}
            onTargetSelect={setSelectedTargetId}
            targetProjectedRanks={targetProjectedRanks}
          />
        </div>
      </div>

      <div className="flex flex-col gap-8 items-center md:basis-1/3">
        <Authenticated>
          <div className="flex items-center justify-center">
            <SaveStatus isDirty={hasUnsavedChanges} isSaving={busy} />
          </div>
        </Authenticated>

        <StudentPicker
          onStudentSelected={updateStudent}
          className="w-[90vw] md:w-[450px]"
        >
          <Button variant="outline" className="w-full justify-between">
            {selectedStudent
              ? selectedStudent.name
              : t("tools.bond.student.select")}

            <ChevronsUpDownIcon />
          </Button>
        </StudentPicker>

        {!selectedStudent && (
          <div className="text-sm text-muted-foreground border rounded-md w-full p-6 text-center">
            {t("tools.bond.student.notice")}
          </div>
        )}

        {selectedStudent && (
          <>
            <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row items-center gap-4">
              <img
                src={buildStudentPortraitUrl(selectedStudent)}
                alt={selectedStudent.name}
                className="shrink-0 w-30 md:w-40"
              />

              <div className="flex-1 flex flex-col gap-4">
                {!showTargetRows && (
                  <div className="flex gap-2 items-center">
                    <Switch
                      id="only-relevant-gifts"
                      checked={onlyDisplayRelevantGifts}
                      onCheckedChange={setOnlyDisplayRelevantGifts}
                    />

                    <Label htmlFor="only-relevant-gifts">
                      {t("tools.bond.student.onlyFavorite")}
                    </Label>
                  </div>
                )}

                <BondInputs
                  currentRank={currentBondStr}
                  targetRank={targetBondStr}
                  currentExp={currentBondExpStr}
                  targetExp={targetBondExpStr}
                  onCurrentRankChange={(raw) => updateCurrentBond(raw)}
                  onTargetRankChange={(raw) => updateTargetBond(raw)}
                  onCurrentExpChange={(raw) => updateCurrentBondExp(raw)}
                  onTargetExpChange={(raw) => updateTargetBondExp(raw)}
                  onAddExp={(exp) =>
                    updateCurrentBondExp((currentBondExp + exp).toString())
                  }
                />
              </div>
            </div>

            {hasIrrelevantGifts && (
              <Alert>
                <AlertCircleIcon />

                <AlertTitle>
                  {t("tools.bond.student.irrelevantGifts.title")}
                </AlertTitle>

                <AlertDescription>
                  {t(
                    showTargetRows
                      ? "tools.bond.student.irrelevantGifts.description"
                      : "tools.bond.student.irrelevantGifts.onlyFavoriteDescription",
                  )}
                </AlertDescription>
              </Alert>
            )}

            <BondProgress
              startingLevel={startingLevel}
              currentLevel={currentLevel}
              exp={totalExp}
              targetBond={targetBondStr}
              currentExp={currentBondExp}
              onCurrentExpChange={(exp) => updateCurrentBondExp(exp.toString())}
            />

            <GiftBreakdown
              gifts={gifts}
              allocatedCounts={allocatedGiftCounts}
              allocatedBoxCount={allocatedBoxCount}
              selectedStudent={selectedStudent}
              exp={totalExp}
            >
              <Button variant="outline">
                {t("tools.bond.student.breakdown")}
              </Button>
            </GiftBreakdown>

            {remainingExpBreakdown && targetBondExp && (
              <RemainingExpBreakdownCard
                currentBond={currentLevel.level.toString()}
                targetBond={targetBondStr}
                expNeeded={targetBondExp - totalExp}
                breakdown={remainingExpBreakdown}
              />
            )}
          </>
        )}
      </div>

      <Authenticated>
        <SaveDialog
          open={navigationGuard.active}
          closeOnSave={false}
          title={t("tools.bond.dialogs.save.title")}
          description={t("tools.bond.dialogs.save.description")}
          onYes={handleSave}
          onNo={navigationGuard.accept}
          onCancel={navigationGuard.reject}
        />
      </Authenticated>
    </div>
  );
}
