"use client";

import { useMutation } from "convex/react";
import type { FunctionArgs } from "convex/server";
import { FileJsonIcon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type DragEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { STRIKER_SLOTS } from "@/app/[locale]/pvp/_lib/team";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { useStudents } from "@/hooks/use-students";
import type { Translate } from "@/i18n/types";
import { track } from "@/lib/analytics/posthog.client";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const IMPORT_BATCH_SIZE = 100;
const TEAM_SIZE = 6;
const ROWS_PER_YIELD = 10;

type ImportedMatch = FunctionArgs<
  typeof api.pvp.bulkImportMatches
>["matches"][number];

type ImportedTeam = ImportedMatch["attackTeam"];

type ImportValidation = {
  errors: string[];
  unresolved: Map<string, Set<number>>;
  duplicateRows: Set<number>;
  matches: ImportedMatch[];
};

export type PVPBulkImportDialogProps = {
  seasonId: Id<"pvpSeason">;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function resolveStudent(
  students: LayoutStudent[],
  query: string,
  combatClass: LayoutStudent["combatClass"],
) {
  return query
    ? orderStudentsByFuzzyNameQuery(
        students.filter((student) => student.combatClass === combatClass),
        query,
      ).ordered[0]
    : undefined;
}

function createStudentResolver(students: LayoutStudent[]) {
  const cache = new Map<string, LayoutStudent | undefined>();

  return function resolveImportedStudent(
    value: string,
    combatClass: LayoutStudent["combatClass"],
  ) {
    const query = value.trim().split(".").join("");
    const cacheKey = `${combatClass}:${query}`;

    if (!cache.has(cacheKey)) {
      cache.set(cacheKey, resolveStudent(students, query, combatClass));
    }

    return cache.get(cacheKey);
  };
}

function yieldToBrowser() {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

async function validateImport(
  file: File,
  students: LayoutStudent[],
  t: Translate,
): Promise<ImportValidation> {
  const validation: ImportValidation = {
    errors: [],
    unresolved: new Map(),
    duplicateRows: new Set(),
    matches: [],
  };

  const { errors, unresolved, duplicateRows } = validation;
  const resolveImportedStudent = createStudentResolver(students);

  function resolveTeam(values: unknown[], label: string, row: number) {
    const team: ImportedTeam = [];
    const ids = new Set<string>();

    let hasStriker = false;
    let valid = true;

    for (const [slot, item] of values.entries()) {
      if (item === null) {
        team.push({});
        continue;
      }

      if (typeof item !== "string" || !item.trim()) {
        errors.push(
          t("tools.pvp.bulkImport.invalidStudentValue", {
            row,
            slot: slot + 1,
          }),
        );

        valid = false;
        team.push({});
        continue;
      }

      const isStriker = slot < STRIKER_SLOTS;

      const student = resolveImportedStudent(
        item,
        isStriker ? "Main" : "Support",
      );

      if (!student) {
        const key = item.trim();
        const rows = unresolved.get(key) ?? new Set<number>();

        rows.add(row);
        unresolved.set(key, rows);
        valid = false;
        team.push({});
        continue;
      }

      if (isStriker) {
        hasStriker = true;
      }

      if (ids.has(student.id)) {
        duplicateRows.add(row);
        valid = false;
      }

      ids.add(student.id);

      team.push({
        studentId: student.id,
      });
    }

    if (!hasStriker) {
      errors.push(
        t("tools.pvp.bulkImport.missingStriker", {
          row,
          label,
        }),
      );

      valid = false;
    }

    return {
      team,
      valid,
    };
  }

  try {
    const parsed: unknown = JSON.parse(await file.text());

    if (!Array.isArray(parsed)) {
      errors.push(t("tools.pvp.bulkImport.rootMustBeArray"));

      return validation;
    }

    for (const [index, value] of parsed.entries()) {
      if (index > 0 && index % ROWS_PER_YIELD === 0) {
        await yieldToBrowser();
      }

      const row = index + 1;

      if (!isRecord(value)) {
        errors.push(
          t("tools.pvp.bulkImport.invalidRow", {
            row,
          }),
        );

        continue;
      }

      const { attack, defense, attackWins, videoUrl } = value;

      if (
        !Array.isArray(attack) ||
        attack.length !== TEAM_SIZE ||
        !Array.isArray(defense) ||
        defense.length !== TEAM_SIZE
      ) {
        errors.push(
          t("tools.pvp.bulkImport.invalidFormation", {
            row,
          }),
        );

        continue;
      }

      if (typeof attackWins !== "boolean") {
        errors.push(
          t("tools.pvp.bulkImport.invalidResult", {
            row,
          }),
        );

        continue;
      }

      if (videoUrl !== undefined && typeof videoUrl !== "string") {
        errors.push(
          t("tools.pvp.bulkImport.invalidVideoUrl", {
            row,
          }),
        );

        continue;
      }

      const attackTeam = resolveTeam(attack, "attack", row);
      const defenseTeam = resolveTeam(defense, "defense", row);

      if (attackTeam.valid && defenseTeam.valid) {
        validation.matches.push({
          attackTeam: attackTeam.team,
          defenseTeam: defenseTeam.team,
          attackWins,
          videoUrl: videoUrl || undefined,
        });
      }
    }
  } catch {
    errors.push(t("tools.pvp.bulkImport.invalidJson"));
  }

  return validation;
}

function WarningList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-md border border-amber-400/60 bg-amber-400/10 p-3 text-sm text-foreground">
      <p className="font-semibold text-amber-200">{title}</p>

      <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5 text-foreground/90">
        {items.map((item, index) => (
          <li key={`${item}-${index}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function PVPBulkImportDialog({ seasonId }: PVPBulkImportDialogProps) {
  const t = useTranslations();

  const { students } = useStudents();

  const importMatches = useMutation(api.pvp.bulkImportMatches);
  const clearSeasonMatches = useMutation(api.pvp.clearSeasonMatches);

  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState<string>();
  const [matches, setMatches] = useState<ImportedMatch[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [unresolvedStudents, setUnresolvedStudents] = useState<string[]>([]);
  const [ignoredDuplicateRows, setIgnoredDuplicateRows] = useState(0);
  const [processed, setProcessed] = useState(0);
  const [isValidating, setIsValidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  function reset() {
    setFileName(undefined);
    setMatches([]);
    setValidationErrors([]);
    setUnresolvedStudents([]);
    setIgnoredDuplicateRows(0);
    setProcessed(0);
    setIsValidating(false);
    setIsImporting(false);
    setIsClearing(false);
    setReplaceExisting(false);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) {
      return;
    }

    setFileName(file.name);
    setMatches([]);
    setValidationErrors([]);
    setUnresolvedStudents([]);
    setIgnoredDuplicateRows(0);
    setProcessed(0);
    setIsValidating(true);

    if (students.length === 0) {
      setValidationErrors([
        t("tools.pvp.bulkImport.studentsUnavailable"),
      ]);

      setIsValidating(false);

      return;
    }

    const {
      errors,
      unresolved,
      duplicateRows,
      matches: validMatches,
    } = await validateImport(file, students, t);

    setValidationErrors(errors);

    setUnresolvedStudents(
      [
        ...unresolved.entries(),
      ].map(([value, rows]) =>
        t("tools.pvp.bulkImport.unresolvedStudent", {
          value,
          rows: [
            ...rows,
          ].join(", "),
        }),
      ),
    );

    setIgnoredDuplicateRows(duplicateRows.size);

    setMatches(
      errors.length === 0 && unresolved.size === 0 ? validMatches : [],
    );

    setIsValidating(false);
  }

  function chooseFile() {
    if (!isValidating && !isImporting) {
      inputRef.current?.click();
    }
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();

    if (!isValidating && !isImporting) {
      void handleFile(event.dataTransfer.files[0]);
    }
  }

  async function handleImport() {
    if (matches.length === 0 || isImporting) {
      return;
    }

    if (
      replaceExisting &&
      !window.confirm(t("tools.pvp.bulkImport.confirmReplaceExisting"))
    ) {
      return;
    }

    setIsImporting(true);
    setProcessed(0);

    try {
      if (replaceExisting) {
        setIsClearing(true);

        let cursor: string | undefined;

        do {
          const page = await clearSeasonMatches({
            seasonId,
            cursor,
          });

          cursor = page.isDone ? undefined : page.continueCursor;
        } while (cursor);

        setIsClearing(false);
      }

      for (let index = 0; index < matches.length; index += IMPORT_BATCH_SIZE) {
        const batch = matches.slice(index, index + IMPORT_BATCH_SIZE);

        await importMatches({
          seasonId,
          matches: batch,
        });

        setProcessed(Math.min(index + batch.length, matches.length));
      }

      track("pvp_matches_bulk_imported", {
        match_count: matches.length,
        replace_existing: replaceExisting,
      });

      toast.success(
        t("tools.pvp.bulkImport.completed", {
          count: matches.length,
        }),
      );

      setOpen(false);
      reset();
    } catch (error) {
      console.error(error);
      toast.error(t("tools.pvp.bulkImport.failed"));
    } finally {
      setIsClearing(false);
      setIsImporting(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (isImporting) {
      return;
    }

    setOpen(nextOpen);

    if (!nextOpen) {
      reset();
    }
  }

  const progress = matches.length > 0 ? (processed / matches.length) * 100 : 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("tools.pvp.bulkImport.open")}
          title={t("tools.pvp.bulkImport.open")}
        >
          <FileJsonIcon />
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("tools.pvp.bulkImport.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.pvp.bulkImport.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <input
            ref={inputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            disabled={isValidating || isImporting}
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />

          <button
            type="button"
            disabled={isValidating || isImporting}
            className="flex w-full cursor-pointer items-center gap-4 rounded-xl border border-dashed bg-muted/30 p-4 text-left transition-colors hover:border-primary hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
            onClick={chooseFile}
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileJsonIcon className="size-6" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {fileName ?? t("tools.pvp.bulkImport.chooseFile")}
              </p>

              <p className="text-xs text-muted-foreground">
                {fileName
                  ? t("tools.pvp.bulkImport.replaceFile")
                  : t("tools.pvp.bulkImport.dropFile")}
              </p>
            </div>

            <UploadIcon className="size-5 shrink-0 text-muted-foreground" />
          </button>

          {isValidating && <p>{t("tools.pvp.bulkImport.validating")}</p>}

          {validationErrors.length > 0 && (
            <WarningList
              title={t("tools.pvp.bulkImport.validationFailed")}
              items={validationErrors}
            />
          )}

          {unresolvedStudents.length > 0 && (
            <WarningList
              title={t("tools.pvp.bulkImport.unresolvedTitle")}
              items={unresolvedStudents}
            />
          )}

          {ignoredDuplicateRows > 0 && (
            <p className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-200">
              {t("tools.pvp.bulkImport.duplicatesIgnored", {
                count: ignoredDuplicateRows,
              })}
            </p>
          )}

          {matches.length > 0 && !isImporting && (
            <p className="text-sm text-muted-foreground">
              {t("tools.pvp.bulkImport.ready", {
                count: matches.length,
              })}
            </p>
          )}

          {matches.length > 0 && !isImporting && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-4">
              <Checkbox
                id="pvp-replace-existing"
                className="mt-0.5"
                checked={replaceExisting}
                onCheckedChange={(checked) =>
                  setReplaceExisting(checked === true)
                }
              />

              <Label
                htmlFor="pvp-replace-existing"
                className="min-w-0 flex-1 cursor-pointer flex-col items-start gap-1 text-left text-sm font-normal leading-normal"
              >
                <span className="font-semibold leading-5">
                  {t("tools.pvp.bulkImport.replaceExisting")}
                </span>

                <span className="text-xs leading-5 text-muted-foreground">
                  {t("tools.pvp.bulkImport.replaceExistingDescription")}
                </span>
              </Label>
            </div>
          )}

          {isImporting && (
            <div className="flex flex-col gap-2">
              <Progress value={isClearing ? undefined : progress} />

              {isClearing ? (
                <p className="text-sm text-muted-foreground">
                  {t("tools.pvp.bulkImport.clearingExisting")}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("tools.pvp.bulkImport.progress", {
                    processed,
                    total: matches.length,
                  })}
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            onClick={() => void handleImport()}
            disabled={matches.length === 0 || isValidating || isImporting}
          >
            <UploadIcon />

            {isImporting
              ? t("tools.pvp.bulkImport.importing")
              : t("tools.pvp.bulkImport.import")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
