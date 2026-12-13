"use client";

import { Authenticated, useMutation } from "convex/react";
import html2canvas from "html2canvas-pro";
import { ChevronsUpDownIcon, ImportIcon, PlusIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { v4 as uuid } from "uuid";
import {
  FormationPreview,
  type StudentItem,
} from "@/app/[locale]/formation-display/_components/formation-preview";
import { FormationRowsStack } from "@/app/[locale]/formation-display/_components/formation-row-label";
import { StarterOrderPanel } from "@/app/[locale]/formation-display/_components/starter-order-panel";
import { useFormationRowsEditor } from "@/app/[locale]/formation-display/_hooks/use-formation-rows-editor";
import { MessageBox } from "@/components/common/message-box";
import { SaveStatus } from "@/components/common/save-status";
import { StudentPicker } from "@/components/common/student-picker";
import { ParseEchelonDataDialog } from "@/components/dialogs/parse-echelon-data-dialog";
import { SaveDialog } from "@/components/dialogs/save-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useDirtyStateTracker } from "@/hooks/use-dirty-state-tracker";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { useUserPreferences } from "@/hooks/use-preferences";
import { useStudents } from "@/hooks/use-students";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateFormation } from "@/lib/cache";
import { useQueryWithStatus } from "@/lib/convex";
import { DndZoomContext } from "@/lib/dnd-mobile";
import type { EchelonData, EchelonItem } from "@/lib/echelon-parser";
import {
  compareFormationRows,
  createDefaultFormationRowLabel,
  createEmptyFormationRow,
  DEFAULT_FORMATIONATION_ROW_LABEL,
  type FormationEditorRow,
  type FormationRowLabel,
  type FormationRowLabelDefaults,
  type FormationRowLabelSide,
  formationDocToRows,
  formationRowsToPayload,
} from "@/lib/formation-display-utils";
import { type FormationType, inferFormationType } from "@/lib/formation-type";
import { clamp } from "@/lib/math";
import { prepareCdnImagesForScreenshot } from "@/lib/screenshot";
import { sleep } from "@/lib/sleep";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const DEFAULT_ROW_GAP = 8;

type RowLabelPatch = Partial<FormationRowLabel> | null;

type ClampedNumberFieldProps = {
  id: string;
  label: string;
  min: number;
  max: number;
  value: number;
  disabled?: boolean;
  onValueChange: (value: number) => void;
};

type ColorFieldProps = {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onValueChange: (value: string) => void;
};

type RowLabelSettingsProps = {
  label: FormationRowLabel | undefined;
  onChange: (patch: RowLabelPatch) => void;
};

// Echelon imports drop repeated students; empty slots are kept.
function echelonItemsToStudentItems(
  items: EchelonItem[],
  seenStudentIds: Set<string>,
): StudentItem[] {
  const output: StudentItem[] = [];

  for (const item of items) {
    if (!item) {
      output.push({
        id: uuid(),
      });

      continue;
    }

    if (seenStudentIds.has(item.student.id)) {
      continue;
    }

    seenStudentIds.add(item.student.id);

    output.push({
      id: uuid(),
      student: item.student,
      level: item.level,
      starLevel: item.starLevel,
      ueLevel: item.ueLevel,
      starter: item.starter,
      starterOrder: item.starterOrder,
      borrowed: item.borrowed,
    });
  }

  return output;
}

function withLabelDefaults(
  label: FormationRowLabel | undefined,
): FormationRowLabelDefaults {
  if (!label) {
    return DEFAULT_FORMATIONATION_ROW_LABEL;
  }

  const defined = Object.fromEntries(
    Object.entries(label).filter(([, value]) => value !== undefined),
  ) as Partial<FormationRowLabel>;

  return {
    ...DEFAULT_FORMATIONATION_ROW_LABEL,
    ...defined,
  };
}

function ClampedNumberField({
  id,
  label,
  min,
  max,
  value,
  disabled,
  onValueChange,
}: ClampedNumberFieldProps) {
  return (
    <div className="flex gap-2 items-center">
      <Label className="shrink-0" htmlFor={id}>
        {label}
      </Label>

      <Input
        id={id}
        type="number"
        className="w-20"
        min={min}
        max={max}
        disabled={disabled}
        value={value.toString()}
        onChange={(e) => {
          const n = Number.parseInt(e.target.value, 10);

          if (!Number.isNaN(n)) {
            onValueChange(clamp(n, min, max));
          }
        }}
      />
    </div>
  );
}

function ColorField({
  id,
  label,
  value,
  disabled,
  onValueChange,
}: ColorFieldProps) {
  return (
    <div className="flex gap-2 items-center">
      <Label className="shrink-0" htmlFor={id}>
        {label}
      </Label>

      <Input
        id={id}
        type="color"
        disabled={disabled}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className="w-12 h-9 p-1 cursor-pointer"
      />
    </div>
  );
}

function RowLabelSettings({ label, onChange }: RowLabelSettingsProps) {
  const t = useTranslations();

  const enabled = label !== undefined;
  const controls = withLabelDefaults(label);
  const shadowDisabled = !enabled || !controls.shadowEnabled;

  return (
    <div className="flex flex-col gap-4 items-center border-t pt-4">
      <div className="flex gap-2 items-center">
        <Switch
          id="row-label-enabled"
          checked={enabled}
          onCheckedChange={(checked) => onChange(checked ? {} : null)}
        />

        <Label htmlFor="row-label-enabled">
          {t("tools.formationDisplay.rowLabel.enabled")}
        </Label>
      </div>

      <div
        className={cn("flex flex-col gap-4 w-full max-w-xl items-center", {
          "opacity-50 pointer-events-none": !enabled,
        })}
      >
        <div className="flex flex-col gap-2 w-full">
          <Label htmlFor="row-label-text">
            {t("tools.formationDisplay.rowLabel.text")}
          </Label>

          <Textarea
            id="row-label-text"
            value={controls.text}
            disabled={!enabled}
            onChange={(e) =>
              onChange({
                text: e.target.value,
              })
            }
            placeholder={t("tools.formationDisplay.rowLabel.textPlaceholder")}
            rows={2}
          />
        </div>

        <div className="flex flex-wrap gap-4 items-center justify-center">
          <div className="flex gap-2 items-center">
            <Label className="shrink-0">
              {t("tools.formationDisplay.rowLabel.side")}
            </Label>

            <Select
              value={controls.side}
              disabled={!enabled}
              onValueChange={(val) =>
                onChange({
                  side: val as FormationRowLabelSide,
                })
              }
            >
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                <SelectItem value="left">
                  {t("tools.formationDisplay.rowLabel.sideLeft")}
                </SelectItem>

                <SelectItem value="right">
                  {t("tools.formationDisplay.rowLabel.sideRight")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <ClampedNumberField
            id="row-label-font-size"
            label={t("tools.formationDisplay.rowLabel.fontSize")}
            min={8}
            max={128}
            disabled={!enabled}
            value={controls.fontSize}
            onValueChange={(fontSize) =>
              onChange({
                fontSize,
              })
            }
          />

          <ColorField
            id="row-label-color"
            label={t("tools.formationDisplay.rowLabel.color")}
            disabled={!enabled}
            value={controls.color}
            onValueChange={(color) =>
              onChange({
                color,
              })
            }
          />

          <ClampedNumberField
            id="row-label-distance"
            label={t("tools.formationDisplay.rowLabel.distance")}
            min={0}
            max={200}
            disabled={!enabled}
            value={controls.distance}
            onValueChange={(distance) =>
              onChange({
                distance,
              })
            }
          />
        </div>

        <div className="flex flex-col gap-4 w-full items-center">
          <div className="flex gap-2 items-center">
            <Switch
              id="row-label-shadow"
              checked={controls.shadowEnabled}
              disabled={!enabled}
              onCheckedChange={(checked) =>
                onChange({
                  shadowEnabled: checked,
                })
              }
            />

            <Label htmlFor="row-label-shadow">
              {t("tools.formationDisplay.rowLabel.shadow")}
            </Label>
          </div>

          <div
            className={cn(
              "flex flex-wrap gap-4 items-center justify-center w-full",
              {
                "opacity-50 pointer-events-none": !controls.shadowEnabled,
              },
            )}
          >
            <ColorField
              id="row-label-shadow-color"
              label={t("tools.formationDisplay.rowLabel.shadowColor")}
              disabled={shadowDisabled}
              value={controls.shadowColor}
              onValueChange={(shadowColor) =>
                onChange({
                  shadowColor,
                })
              }
            />

            <div className="flex gap-2 items-center min-w-48">
              <Label className="shrink-0" htmlFor="row-label-shadow-opacity">
                {t("tools.formationDisplay.rowLabel.shadowOpacity")}
              </Label>

              <Slider
                id="row-label-shadow-opacity"
                min={0}
                max={100}
                step={1}
                disabled={shadowDisabled}
                value={[
                  controls.shadowOpacity,
                ]}
                onValueChange={([value]) =>
                  onChange({
                    shadowOpacity: value,
                  })
                }
              />

              <span className="text-sm text-muted-foreground w-10 tabular-nums">
                {controls.shadowOpacity}%
              </span>
            </div>

            <div className="flex gap-4 items-center shrink-0 max-md:flex-wrap max-md:justify-center max-md:shrink">
              <ClampedNumberField
                id="row-label-shadow-offset-x"
                label={t("tools.formationDisplay.rowLabel.shadowOffsetX")}
                min={-50}
                max={50}
                disabled={shadowDisabled}
                value={controls.shadowOffsetX}
                onValueChange={(shadowOffsetX) =>
                  onChange({
                    shadowOffsetX,
                  })
                }
              />

              <ClampedNumberField
                id="row-label-shadow-offset-y"
                label={t("tools.formationDisplay.rowLabel.shadowOffsetY")}
                min={-50}
                max={50}
                disabled={shadowDisabled}
                value={controls.shadowOffsetY}
                onValueChange={(shadowOffsetY) =>
                  onChange({
                    shadowOffsetY,
                  })
                }
              />
            </div>

            <ClampedNumberField
              id="row-label-shadow-blur"
              label={t("tools.formationDisplay.rowLabel.shadowBlur")}
              min={0}
              max={50}
              disabled={shadowDisabled}
              value={controls.shadowBlur}
              onValueChange={(shadowBlur) =>
                onChange({
                  shadowBlur,
                })
              }
            />

            <ClampedNumberField
              id="row-label-shadow-spread"
              label={t("tools.formationDisplay.rowLabel.shadowSpread")}
              min={0}
              max={20}
              disabled={shadowDisabled}
              value={controls.shadowSpread}
              onValueChange={(shadowSpread) =>
                onChange({
                  shadowSpread,
                })
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FormationEditor() {
  const t = useTranslations();

  const { students: allStudents } = useStudents();

  const { hasUnsavedChanges, useSaveableState, markAsSaved } =
    useDirtyStateTracker();

  const [requestInProgress, setRequestInProgress] = useState(false);

  const navigationGuard = useNavigationGuard({
    enabled: hasUnsavedChanges && !requestInProgress,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const previewZoomRef = useRef<HTMLDivElement>(null);

  const { preferences } = useUserPreferences();

  const [name, setName, setNameUnchecked] = useSaveableState("");

  const [rows, setRows, setRowsUnchecked] = useSaveableState<
    FormationEditorRow[]
  >(
    () => [
      createEmptyFormationRow(),
    ],
    compareFormationRows,
  );

  const [rowGap, setRowGap, setRowGapUnchecked] = useSaveableState(
    preferences.formationDisplay.defaultRowGap ?? DEFAULT_ROW_GAP,
  );

  const [formationType, setFormationType, setFormationTypeUnchecked] =
    useSaveableState<FormationType | undefined>(undefined);

  const [scale, setScale] = useState(preferences.formationDisplay.defaultScale);

  const scaleTouchedRef = useRef(false);

  const [displayOverline, setDisplayOverline, setDisplayOverlineUnchecked] =
    useSaveableState(preferences.formationDisplay.defaultDisplayOverline);

  const [displayRoleIcon, setDisplayRoleIcon, setDisplayRoleIconUnchecked] =
    useSaveableState(!preferences.formationDisplay.defaultNoDisplayRole);

  const [groupsVertical, setGroupsVertical, setGroupsVerticalUnchecked] =
    useSaveableState(preferences.formationDisplay.defaultGroupsVertical);

  const [generationInProgress, setGenerationInProgress] = useState(false);

  const router = useRouter();

  const searchParams = useSearchParams();

  const formationId = searchParams.get("id");

  const query = useQueryWithStatus(
    api.formation.getById,
    formationId && formationId.length > 0
      ? {
          id: formationId as Id<"formation">,
        }
      : "skip",
  );

  const createMutation = useMutation(api.formation.create);
  const updateMutation = useMutation(api.formation.update);

  const {
    activeRowIndex,
    setActiveRowIndex,
    addStudent,
    updateItem,
    addEmptyCard,
    addFormationRow,
    removeFormationRow,
    editableConfigByRow,
  } = useFormationRowsEditor({
    rows,
    setRows,
    formationType,
    formationId,
  });

  function updateActiveRowLabel(patch: RowLabelPatch) {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== activeRowIndex) {
          return row;
        }

        if (patch === null) {
          const { label: _label, ...rest } = row;

          return rest;
        }

        return {
          ...row,
          label: createDefaultFormationRowLabel({
            ...row.label,
            ...patch,
          }),
        };
      }),
    );
  }

  async function getFormationImage() {
    if (!containerRef.current || generationInProgress) {
      return;
    }

    setGenerationInProgress(true);

    // Let React apply generationInProgress (which drops the mobile zoom) before
    // taking the screenshot.
    await sleep(50);

    const canvas = await html2canvas(containerRef.current, {
      backgroundColor: null,
      scale,
      useCORS: true,
      onclone: prepareCdnImagesForScreenshot,
    });

    const a = document.createElement("a");

    a.href = canvas.toDataURL("image/png");
    a.download = "formation.png";
    a.click();

    track("formation_image_exported", {
      source: "formation_display",
      scale,
    });

    setGenerationInProgress(false);
  }

  async function createOrUpdateCloudFormation() {
    const hasAnyStudent = rows.some(
      (row) =>
        row.strikers.length > 0 ||
        row.specials.length > 0 ||
        (formationType === "tacticalRelay" && row.tcs.length > 0),
    );

    if (!hasAnyStudent) {
      toast.error(t("tools.formationDisplay.toasts.noStudents"));
      return;
    }

    if (requestInProgress) {
      return;
    }

    setRequestInProgress(true);

    const rowsPayload = formationRowsToPayload(rows, formationType);

    const firstRow = rowsPayload[0] ?? {
      strikers: [],
      specials: [],
    };

    const data = {
      name: name.length > 0 ? name : undefined,
      ...(formationType !== undefined
        ? {
            type: formationType,
          }
        : {}),
      strikers: firstRow.strikers,
      specials: firstRow.specials,
      rows: rowsPayload,
      rowGap,
      displayOverline,
      noDisplayRole: !displayRoleIcon,
      groupsVertical,
    };

    const savedEventProperties = {
      source: "formation_display" as const,
      formation_type: formationType ?? null,
      row_count: rows.length,
      student_count: rows.reduce(
        (count, row) =>
          count +
          [
            ...row.strikers,
            ...row.specials,
            ...(formationType === "tacticalRelay" ? row.tcs : []),
          ].filter((item) => item.student).length,
        0,
      ),
    };

    if (formationId) {
      await updateMutation({
        id: formationId as Id<"formation">,
        ...data,
      });

      markAsSaved();

      if (navigationGuard.active) {
        navigationGuard.accept();
      }

      await revalidateFormation(formationId);

      track("formation_saved", {
        ...savedEventProperties,
        is_new: false,
      });

      toast.success(t("tools.formationDisplay.toasts.updateSuccess"));
    } else {
      const newFormation = await createMutation(data);

      if (newFormation) {
        markAsSaved();

        track("formation_saved", {
          ...savedEventProperties,
          is_new: true,
        });

        toast.success(t("tools.formationDisplay.toasts.createSuccess"));

        if (navigationGuard.active) {
          navigationGuard.accept();
        } else {
          router.push(`/formation-display?id=${newFormation._id}`);
        }
      } else {
        toast.error(t("tools.formationDisplay.toasts.createFail"));
      }
    }

    setRequestInProgress(false);
  }

  function handleEchelonDataParsed(data: EchelonData) {
    const studentIds = new Set<string>();
    const newStrikers = echelonItemsToStudentItems(data.strikers, studentIds);
    const newSpecials = echelonItemsToStudentItems(data.specials, studentIds);

    setRows((prev) =>
      prev.map((row, i) =>
        i === activeRowIndex
          ? {
              ...row,
              strikers: newStrikers,
              specials: newSpecials,
            }
          : row,
      ),
    );

    track("formation_echelon_imported", {
      striker_count: newStrikers.filter((item) => item.student).length,
      special_count: newSpecials.filter((item) => item.student).length,
    });
  }

  useEffect(() => {
    if (!formationId) {
      setNameUnchecked("");

      setRowsUnchecked([
        createEmptyFormationRow(),
      ]);

      setRowGapUnchecked(
        preferences.formationDisplay.defaultRowGap ?? DEFAULT_ROW_GAP,
      );

      setFormationTypeUnchecked(undefined);
      setActiveRowIndex(0);
      setDisplayOverlineUnchecked(false);
      setDisplayRoleIconUnchecked(true);
      setGroupsVerticalUnchecked(false);

      return;
    }

    if (query.status === "success") {
      const loadedRows = formationDocToRows(query.data, allStudents);

      setNameUnchecked(query.data.name || "");
      setRowsUnchecked(loadedRows);
      setRowGapUnchecked(query.data.rowGap ?? DEFAULT_ROW_GAP);
      setFormationTypeUnchecked(query.data.type);
      setActiveRowIndex(0);
      setDisplayOverlineUnchecked(query.data.displayOverline || false);
      setDisplayRoleIconUnchecked(!query.data.noDisplayRole);
      setGroupsVerticalUnchecked(query.data.groupsVertical || false);
    }

    if (query.status === "error") {
      toast.error("Echelon load fail");
      router.push("/formation-display");
    }
  }, [
    formationId,
    query.status,
  ]);

  useEffect(() => {
    if (scaleTouchedRef.current) {
      return;
    }

    setScale(preferences.formationDisplay.defaultScale);
  }, [
    preferences.formationDisplay.defaultScale,
  ]);

  useEffect(() => {
    const rosterEmpty = rows.every(
      (row) => row.strikers.length === 0 && row.specials.length === 0,
    );

    if (!rosterEmpty) {
      return;
    }

    setDisplayOverlineUnchecked(
      preferences.formationDisplay.defaultDisplayOverline,
    );

    setDisplayRoleIconUnchecked(
      !preferences.formationDisplay.defaultNoDisplayRole,
    );

    setGroupsVerticalUnchecked(
      preferences.formationDisplay.defaultGroupsVertical,
    );

    setRowGapUnchecked(
      preferences.formationDisplay.defaultRowGap ?? DEFAULT_ROW_GAP,
    );
  }, [
    preferences,
    rows,
  ]);

  const totalSlotCount = useMemo(
    () =>
      rows.reduce(
        (acc, row) =>
          acc +
          row.strikers.length +
          row.specials.length +
          (formationType === "tacticalRelay" ? row.tcs.length : 0),
        0,
      ),
    [
      rows,
      formationType,
    ],
  );

  const hasAnyCard = totalSlotCount > 0;

  const effectiveType = useMemo(
    () => formationType ?? inferFormationType(rows),
    [
      formationType,
      rows,
    ],
  );

  if (formationId && query.status === "pending") {
    return (
      <MessageBox>{t("tools.formationDisplay.loadingFormation")}</MessageBox>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <div
        className={cn("-mt-6 flex flex-col gap-4", {
          hidden: hasAnyCard,
        })}
      >
        <p>{t("tools.formationDisplay.descriptionLong")}</p>

        <p className="md:hidden text-muted-foreground">
          {t.rich("tools.formationDisplay.mobileNotice", {
            strong: (children) => <strong>{children}</strong>,
          })}
        </p>

        <p className="text-muted-foreground">
          {t.rich("tools.formationDisplay.renderNotice", {
            strong: (children) => <strong>{children}</strong>,
          })}
        </p>
      </div>

      {hasAnyCard && (
        <p className="text-center text-sm text-muted-foreground">
          {t("tools.timeline.clickToEditPreview")}
        </p>
      )}

      <div className="flex items-center justify-center gap-2 max-md:flex-col max-md:items-stretch">
        <Label>{t("tools.formationDisplay.formationType")}</Label>

        <Select
          value={formationType ?? "auto"}
          onValueChange={(val) =>
            setFormationType(
              val === "auto" ? undefined : (val as FormationType),
            )
          }
        >
          <SelectTrigger className="w-[280px] max-md:w-full">
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="auto">
              {t("tools.formationDisplay.formationTypeAuto", {
                detected: t(
                  `tools.formationDisplay.formationType_${effectiveType}`,
                ),
              })}
            </SelectItem>

            <SelectItem value="normal">
              {t("tools.formationDisplay.formationType_normal")}
            </SelectItem>

            <SelectItem value="finalRestrictionRelease">
              {t(
                "tools.formationDisplay.formationType_finalRestrictionRelease",
              )}
            </SelectItem>

            <SelectItem value="tacticalRelay">
              {t("tools.formationDisplay.formationType_tacticalRelay")}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {hasAnyCard ? (
        <div className="flex w-full justify-center max-md:justify-center-safe max-md:overflow-x-auto">
          <div
            ref={previewZoomRef}
            className={cn(
              "max-md:shrink-0",
              !generationInProgress && "max-md:[zoom:0.75]",
            )}
          >
            <DndZoomContext value={previewZoomRef}>
              <FormationRowsStack
                ref={containerRef}
                className="max-md:w-max max-md:max-w-none max-md:shrink-0"
                rowGap={rowGap ?? DEFAULT_ROW_GAP}
                items={rows.map((row, rowIndex) => ({
                  key: row.id,
                  label: row.label,
                  children: (
                    <FormationPreview
                      strikers={row.strikers}
                      specials={row.specials}
                      tcs={row.tcs}
                      displayOverline={displayOverline}
                      noDisplayRole={!displayRoleIcon}
                      groupsVertical={groupsVertical}
                      formationType={effectiveType}
                      editableConfig={editableConfigByRow[rowIndex]}
                    />
                  ),
                }))}
              />
            </DndZoomContext>
          </div>
        </div>
      ) : (
        <div className="border rounded-md px-4 py-10 text-center text-xl text-muted-foreground">
          {t("tools.formationDisplay.noStudentsInFormation")}
        </div>
      )}

      <Card>
        <CardContent>
          <Tabs defaultValue="items" className="gap-4">
            <TabsList className="place-self-center">
              <TabsTrigger value="items">
                {t("tools.formationDisplay.tabs.items")}
              </TabsTrigger>

              <TabsTrigger value="appearance">
                {t("tools.formationDisplay.tabs.appearance")}
              </TabsTrigger>

              <Authenticated>
                <TabsTrigger value="cloud">
                  {t("tools.formationDisplay.tabs.cloud")}
                </TabsTrigger>
              </Authenticated>
            </TabsList>

            <TabsContent value="items">
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-4 items-center justify-center">
                  <div className="flex flex-wrap gap-2 items-center justify-center">
                    <Label className="shrink-0">
                      {t("tools.formationDisplay.activeRow")}
                    </Label>

                    <Select
                      value={activeRowIndex.toString()}
                      onValueChange={(val) =>
                        setActiveRowIndex(Number.parseInt(val, 10))
                      }
                    >
                      <SelectTrigger className="w-[140px]">
                        <SelectValue />
                      </SelectTrigger>

                      <SelectContent>
                        {rows.map((row, i) => (
                          <SelectItem key={row.id} value={i.toString()}>
                            {t("tools.formationDisplay.rowNumber", {
                              number: i + 1,
                            })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addFormationRow}
                    >
                      <PlusIcon className="size-4" />
                      {t("tools.formationDisplay.addRow")}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={removeFormationRow}
                      disabled={rows.length <= 1}
                    >
                      {t("tools.formationDisplay.removeRow")}
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4 items-center justify-center max-md:flex-wrap max-md:gap-2">
                  <StudentPicker
                    onStudentSelected={addStudent}
                    className="w-[200px] md:w-[250px]"
                  >
                    <Button
                      variant="outline"
                      className="w-[200px] md:w-[250px] justify-between"
                    >
                      {t("tools.formationDisplay.selectStudent")}
                      <ChevronsUpDownIcon />
                    </Button>
                  </StudentPicker>

                  <Button
                    variant="outline"
                    onClick={() => addEmptyCard("striker")}
                  >
                    <PlusIcon />
                    {t("tools.formationDisplay.emptyStriker")}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => addEmptyCard("special")}
                  >
                    <PlusIcon />
                    {t("tools.formationDisplay.emptySpecial")}
                  </Button>

                  <ParseEchelonDataDialog onParse={handleEchelonDataParsed}>
                    <Button variant="outline">
                      <ImportIcon />
                      {t("tools.formationDisplay.bulkImport")}
                    </Button>
                  </ParseEchelonDataDialog>
                </div>

                <StarterOrderPanel
                  row={rows[activeRowIndex]}
                  formationType={effectiveType}
                  onUpdateItem={updateItem}
                />

                <RowLabelSettings
                  label={rows[activeRowIndex]?.label}
                  onChange={updateActiveRowLabel}
                />
              </div>
            </TabsContent>

            <TabsContent value="appearance">
              <div className="flex flex-col md:flex-row gap-6 md:gap-12 items-center justify-center flex-wrap">
                <ClampedNumberField
                  id="formation-row-gap"
                  label={t("tools.formationDisplay.rowSpacing")}
                  min={0}
                  max={200}
                  value={rowGap ?? DEFAULT_ROW_GAP}
                  onValueChange={setRowGap}
                />

                <div className="flex gap-2 items-center">
                  <Label className="shrink-0">{t("common.scale")}</Label>

                  <Select
                    value={scale.toString()}
                    onValueChange={(val) => {
                      scaleTouchedRef.current = true;
                      setScale(Number.parseInt(val, 10));
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="1">1x</SelectItem>
                      <SelectItem value="2">2x</SelectItem>
                      <SelectItem value="3">3x</SelectItem>
                      <SelectItem value="4">4x</SelectItem>
                      <SelectItem value="5">5x</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex gap-2 items-center">
                  <Switch
                    id="display-overline"
                    checked={displayOverline}
                    onCheckedChange={setDisplayOverline}
                  />

                  <Label htmlFor="display-overline">
                    {t("tools.formationDisplay.displayOverline")}
                  </Label>
                </div>

                <div className="flex gap-2 items-center">
                  <Switch
                    id="display-role-icon"
                    checked={displayRoleIcon}
                    onCheckedChange={setDisplayRoleIcon}
                  />

                  <Label htmlFor="display-role-icon">
                    {t("tools.formationDisplay.displayRoleIcon")}
                  </Label>
                </div>

                <div className="flex gap-2 items-center">
                  <Switch
                    id="groups-vertical"
                    checked={groupsVertical}
                    onCheckedChange={setGroupsVertical}
                  />

                  <Label htmlFor="groups-vertical">
                    {t("tools.formationDisplay.verticalGroups")}
                  </Label>
                </div>
              </div>
            </TabsContent>

            <Authenticated>
              <TabsContent value="cloud">
                <div className="flex gap-6 items-center justify-center max-md:flex-col max-md:gap-4">
                  <div className="flex gap-2 items-center shrink-0 w-full max-w-md">
                    <Label className="shrink-0">
                      {t("tools.formationDisplay.formationName")}
                    </Label>

                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t("common.untitledFormation")}
                    />
                  </div>

                  <Button
                    onClick={createOrUpdateCloudFormation}
                    disabled={generationInProgress}
                  >
                    {formationId
                      ? t("tools.formationDisplay.updateFormation")
                      : t("tools.formationDisplay.saveFormation")}
                  </Button>
                </div>
              </TabsContent>
            </Authenticated>
          </Tabs>

          <Authenticated>
            <div className="mt-4 flex items-center justify-center">
              <SaveStatus
                isDirty={hasUnsavedChanges}
                isSaving={requestInProgress}
              />
            </div>
          </Authenticated>
        </CardContent>
      </Card>

      <div className="flex gap-4 items-center justify-center">
        <Button
          onClick={getFormationImage}
          disabled={!hasAnyCard || generationInProgress}
        >
          {t("common.downloadImage")}
        </Button>
      </div>

      <Authenticated>
        <SaveDialog
          open={navigationGuard.active}
          closeOnSave={false}
          title={t("tools.formationDisplay.saveDialog.title")}
          description={t("tools.formationDisplay.saveDialog.description")}
          onYes={createOrUpdateCloudFormation}
          onNo={navigationGuard.accept}
          onCancel={navigationGuard.reject}
        />
      </Authenticated>
    </div>
  );
}
