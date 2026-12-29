"use client";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ImagePlusIcon,
  LoaderCircleIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  type LightboxScreenshot,
  ScreenshotLightbox,
} from "@/app/[locale]/cafe-visit-tracker/_components/screenshot-lightbox";
import { useCafeStudentAliases } from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { StudentSlot } from "@/components/common/student-slot";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { Translate } from "@/i18n/types";
import type { CafeVisitScanClient } from "@/lib/cafe-visit-scan/client";
import {
  type ScreenshotTime,
  screenshotTime,
} from "@/lib/cafe-visit-scan/time";
import type { CafeVisitScreenshotScan } from "@/lib/cafe-visit-scan/types";
import {
  CAFES,
  type CafeNumber,
  MAX_VISITORS,
  MAX_VISITS_PER_SAVE,
} from "@/lib/cafe-visits/cafes";
import {
  CAFE_CYCLE_MS,
  cafeCycleStart,
  currentCafeCycleStart,
  FIRST_CAFE_CYCLE,
} from "@/lib/cafe-visits/cycles";
import type { CafeVisitRecord } from "@/lib/cafe-visits/statistics";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { browserTimeZone } from "@/lib/date";
import { clamp } from "@/lib/math";
import { cn } from "@/lib/utils";

const INPUT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
];

const SLOTS = Array.from(
  {
    length: MAX_VISITORS,
  },
  (_, index) => index,
);

type Upload = Omit<LightboxScreenshot, "number"> & {
  status: "reading" | "done" | "failed";
  time: ScreenshotTime;
  cycleStart: number;
  /** Null until the user picks one: see `assignCafes` */
  cafe: CafeNumber | null;
  included: boolean;
};

type AssignedUpload = Upload & {
  cafe: CafeNumber;
};

type ReadableUpload<T extends Upload = Upload> = T & {
  visitors: NonNullable<Upload["visitors"]>;
};

type VisitGroup = {
  entry: CafeVisitRecord;
  numbers: number[];
  tooMany: boolean;
};

type ScreenshotImportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: LayoutStudent[];
  onImport: (entries: CafeVisitRecord[]) => void | Promise<void>;
};

type ScreenshotImportProps = Pick<
  ScreenshotImportDialogProps,
  "students" | "onImport"
> & {
  onCancel: () => void;
};

type ScreenshotRowProps = {
  number: number;
  upload: AssignedUpload;
  students: LayoutStudent[];
  mergedWith: number | null;
  onView: () => void;
  onChange: (patch: Partial<Upload>) => void;
  onRemove: () => void;
};

type UploadFieldsProps = Pick<ScreenshotRowProps, "students" | "onChange"> & {
  upload: ReadableUpload<AssignedUpload>;
  fieldId: string;
};

type CafeToggleProps = {
  value: CafeNumber;
  onChange: (cafe: CafeNumber) => void;
};

export function ScreenshotImportDialog({
  open,
  onOpenChange,
  students,
  onImport,
}: ScreenshotImportDialogProps) {
  const t = useTranslations();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("tools.cafeVisitTracker.import.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.cafeVisitTracker.import.description")}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <ScreenshotImport
            students={students}
            onCancel={() => onOpenChange(false)}
            onImport={onImport}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

async function createScanClient() {
  const { CafeVisitScanClient } = await import("@/lib/cafe-visit-scan/client");

  return new CafeVisitScanClient();
}

function isReadable<T extends Upload>(upload: T): upload is ReadableUpload<T> {
  return upload.visitors !== null;
}

function cycleFormat() {
  return {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: browserTimeZone(),
  } as const;
}

function screenshotCycle(time: number) {
  const cycle = cafeCycleStart(time);
  const current = currentCafeCycleStart();

  // A file's time can be in the future or 1970, which can't be saved
  return cycle >= FIRST_CAFE_CYCLE && cycle <= current ? cycle : current;
}

function newUpload(file: File, url: string): Upload {
  const time = screenshotTime(file);

  return {
    id: crypto.randomUUID(),
    name: file.name,
    url,
    status: "reading",
    time,
    cycleStart: screenshotCycle(time.time),
    cafe: null,
    included: true,
    visitors: null,
    studentIds: [],
  };
}

function readUpload(
  scan: CafeVisitScreenshotScan | null,
  aliases: Map<string, string>,
): Partial<Upload> {
  if (!scan) {
    return {
      status: "done",
    };
  }

  const visitors = scan.visitors.map((visitor) => ({
    ...visitor,
    studentId:
      visitor.studentId &&
      (aliases.get(visitor.studentId) ?? visitor.studentId),
  }));

  return {
    status: "done",
    visitors,
    studentIds: SLOTS.map((index) => visitors[index]?.studentId ?? null),
  };
}

function compareTimes(a: Upload, b: Upload) {
  return a.time.time - b.time.time || a.name.localeCompare(b.name);
}

function assignCafes(uploads: Upload[]): AssignedUpload[] {
  const counted = uploads
    .filter((upload) => isReadable(upload) && upload.included)
    .sort(compareTimes);

  return uploads.map((upload) => {
    const position = counted
      .filter(({ cycleStart }) => cycleStart === upload.cycleStart)
      .findIndex(({ id }) => id === upload.id);

    return {
      ...upload,
      cafe: upload.cafe ?? CAFES[clamp(position, 0, CAFES.length - 1)],
    };
  });
}

function groupVisits(listed: AssignedUpload[]) {
  const groups = new Map<string, VisitGroup>();
  const mergedWith = new Map<string, number>();

  for (const [index, upload] of listed.entries()) {
    if (!isReadable(upload) || !upload.included) {
      continue;
    }

    const key = `${upload.cafe}:${upload.cycleStart}`;
    const group = groups.get(key);

    const studentIds = upload.studentIds.filter(
      (studentId): studentId is string => studentId !== null,
    );

    if (!group) {
      groups.set(key, {
        entry: {
          cafe: upload.cafe,
          cycleStart: upload.cycleStart,
          studentIds: [
            ...new Set(studentIds),
          ],
        },
        numbers: [
          index + 1,
        ],
        tooMany: false,
      });

      continue;
    }

    mergedWith.set(upload.id, group.numbers[0]);
    group.numbers.push(index + 1);

    group.entry.studentIds = [
      ...new Set([
        ...group.entry.studentIds,
        ...studentIds,
      ]),
    ];

    group.tooMany = group.entry.studentIds.length > MAX_VISITORS;
  }

  return {
    groups: [
      ...groups.values(),
    ].filter(({ entry }) => entry.studentIds.length > 0),
    mergedWith,
  };
}

function findOverlaps(groups: VisitGroup[]) {
  return groups.flatMap(({ entry, numbers }, index) =>
    groups
      .slice(index + 1)
      .filter(
        (other) =>
          other.entry.cycleStart === entry.cycleStart &&
          other.entry.studentIds.some((id) => entry.studentIds.includes(id)),
      )
      .map((other) => ({
        cycleStart: entry.cycleStart,
        numbers: [
          ...numbers,
          ...other.numbers,
        ].sort((a, b) => a - b),
      })),
  );
}

function isUncertain(upload: ReadableUpload, index: number) {
  const visitor = upload.visitors[index];

  return (
    visitor?.uncertain === true &&
    upload.studentIds[index] === visitor.studentId
  );
}

function uploadProblem(upload: Upload, t: Translate) {
  if (upload.status === "failed") {
    return t("tools.cafeVisitTracker.import.failed");
  }

  if (upload.status === "done" && !upload.visitors) {
    return t("tools.cafeVisitTracker.import.noList");
  }

  return null;
}

function ScreenshotImport({
  students,
  onCancel,
  onImport,
}: ScreenshotImportProps) {
  const t = useTranslations();
  const format = useFormatter();

  const aliases = useCafeStudentAliases();

  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [showIgnored, setShowIgnored] = useState(false);
  const [importing, setImporting] = useState(false);

  const input = useRef<HTMLInputElement>(null);
  const client = useRef<Promise<CafeVisitScanClient> | null>(null);
  const urls = useRef(new Set<string>());

  useEffect(() => {
    const created = urls.current;

    return () => {
      void client.current?.then((scanner) => scanner.dispose());
      client.current = null;

      for (const url of created) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  function update(id: string, patch: Partial<Upload>) {
    setUploads((current) =>
      current.map((upload) =>
        upload.id === id
          ? {
              ...upload,
              ...patch,
            }
          : upload,
      ),
    );
  }

  async function read(upload: Upload, file: File) {
    client.current ??= createScanClient();

    try {
      const scanner = await client.current;

      await scanner.load().catch((error) => {
        setLoadFailed(true);
        throw error;
      });

      setLoadFailed(false);

      update(upload.id, readUpload(await scanner.read(file), aliases));
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        update(upload.id, {
          status: "failed",
        });
      }
    }
  }

  function add(files: Iterable<File> | null | undefined) {
    const images = [
      ...(files ?? []),
    ].filter((file) => INPUT_TYPES.includes(file.type));

    const added = images.map((file) => {
      const url = URL.createObjectURL(file);

      urls.current.add(url);

      return newUpload(file, url);
    });

    setUploads((current) =>
      [
        ...current,
        ...added,
      ].sort(compareTimes),
    );

    for (const [index, upload] of added.entries()) {
      void read(upload, images[index]);
    }
  }

  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    add(event.clipboardData?.files);
  });

  useEffect(() => {
    function listener(event: ClipboardEvent) {
      onPaste(event);
    }

    document.addEventListener("paste", listener);

    return () => document.removeEventListener("paste", listener);
  }, []);

  const ignored = uploads.filter(
    (upload) => upload.status === "done" && !upload.visitors,
  );

  const listed = assignCafes([
    ...uploads.filter((upload) => !ignored.includes(upload)),
    ...(showIgnored ? ignored : []),
  ]);

  const { groups, mergedWith } = groupVisits(listed);

  const busy = uploads.some((upload) => upload.status === "reading");

  const conflicts = groups.filter(({ tooMany }) => tooMany);
  const overlaps = findOverlaps(groups);

  const canImport =
    !busy &&
    !importing &&
    conflicts.length === 0 &&
    overlaps.length === 0 &&
    groups.length > 0 &&
    groups.length <= MAX_VISITS_PER_SAVE;

  async function handleImport() {
    setImporting(true);

    try {
      await onImport(groups.map(({ entry }) => entry));
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
        <p className="text-muted-foreground shrink-0 text-sm">
          {t("tools.cafeVisitTracker.import.cafeOrder")}
        </p>

        <input
          ref={input}
          type="file"
          multiple
          accept={INPUT_TYPES.join(",")}
          className="hidden"
          onChange={(event) => {
            add(event.target.files);
            event.target.value = "";
          }}
        />

        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            add(event.dataTransfer.files);
          }}
          className={cn(
            "hover:bg-accent/50 flex shrink-0 cursor-pointer items-center justify-center rounded-md border border-dashed px-4 text-center",
            uploads.length > 0 ? "gap-2 py-2.5" : "flex-col gap-1.5 py-10",
            dragging && "border-primary bg-accent",
          )}
        >
          <ImagePlusIcon
            className={cn(
              "text-muted-foreground",
              uploads.length > 0 ? "size-4" : "size-6",
            )}
          />

          <span className="font-medium">
            {t("tools.cafeVisitTracker.import.add")}
          </span>

          {uploads.length === 0 && (
            <span className="text-muted-foreground text-sm">
              {t("tools.cafeVisitTracker.import.addHint")}
            </span>
          )}
        </button>

        {loadFailed && (
          <p className="text-destructive shrink-0 text-sm">
            {t("tools.cafeVisitTracker.import.loadFailed")}
          </p>
        )}

        {listed.length > 0 && (
          <ol className="flex min-h-40 flex-1 flex-col overflow-y-auto pr-1">
            {listed.map((upload, index) => (
              <ScreenshotRow
                key={upload.id}
                number={index + 1}
                upload={upload}
                students={students}
                mergedWith={mergedWith.get(upload.id) ?? null}
                onView={() => setViewing(upload.id)}
                onChange={(patch) => update(upload.id, patch)}
                onRemove={() =>
                  setUploads((current) =>
                    current.filter(({ id }) => id !== upload.id),
                  )
                }
              />
            ))}
          </ol>
        )}

        {ignored.length > 0 && (
          <p className="text-muted-foreground flex shrink-0 flex-wrap items-center gap-x-2 text-sm">
            {t("tools.cafeVisitTracker.import.ignored", {
              count: ignored.length,
            })}

            <Button
              type="button"
              variant="link"
              className="h-auto p-0"
              onClick={() => setShowIgnored((shown) => !shown)}
            >
              {t(
                showIgnored
                  ? "tools.cafeVisitTracker.import.hideIgnored"
                  : "tools.cafeVisitTracker.import.showIgnored",
              )}
            </Button>
          </p>
        )}

        <ScreenshotLightbox
          screenshots={listed.map((upload, index) => ({
            ...upload,
            number: index + 1,
          }))}
          viewing={viewing}
          onViewingChange={setViewing}
        />

        {conflicts.map(({ entry, numbers }) => (
          <p
            key={`${entry.cafe}:${entry.cycleStart}`}
            className="text-destructive shrink-0 text-sm dark:text-red-400"
          >
            {t("tools.cafeVisitTracker.import.tooMany", {
              cafe: entry.cafe,
              cycle: format.dateTime(entry.cycleStart, cycleFormat()),
              screenshots: numbers.join(", "),
            })}
          </p>
        ))}

        {overlaps.map(({ cycleStart, numbers }) => (
          <p
            key={numbers.join()}
            className="text-destructive shrink-0 text-sm dark:text-red-400"
          >
            {t("tools.cafeVisitTracker.import.inTwoCafes", {
              cycle: format.dateTime(cycleStart, cycleFormat()),
              screenshots: numbers.join(", "),
            })}
          </p>
        ))}

        {groups.length > MAX_VISITS_PER_SAVE && (
          <p className="text-destructive shrink-0 text-sm dark:text-red-400">
            {t("tools.cafeVisitTracker.import.tooManyVisits", {
              count: MAX_VISITS_PER_SAVE,
            })}
          </p>
        )}

        {groups.length > 0 && (
          <p className="text-muted-foreground shrink-0 border-t pt-3 text-sm">
            {t("tools.cafeVisitTracker.import.summary", {
              count: groups.length,
            })}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          {t("common.cancel")}
        </Button>

        <Button disabled={!canImport} onClick={handleImport}>
          {(busy || importing) && <LoaderCircleIcon className="animate-spin" />}
          {t("tools.cafeVisitTracker.import.import")}
        </Button>
      </DialogFooter>
    </>
  );
}

function ScreenshotRow({
  number,
  upload,
  students,
  mergedWith,
  onView,
  onChange,
  onRemove,
}: ScreenshotRowProps) {
  const t = useTranslations();

  const fieldId = `cafe-import-${upload.id}`;
  const problem = uploadProblem(upload, t);

  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 border-t py-2.5 first:border-t-0 first:pt-0 sm:grid-cols-[7rem_minmax(0,1fr)]">
      <button
        type="button"
        onClick={onView}
        aria-label={t("tools.cafeVisitTracker.import.view", {
          number,
        })}
        className="focus-visible:ring-ring/50 relative cursor-zoom-in self-start overflow-hidden rounded-md border outline-none focus-visible:ring-[3px]"
      >
        <img
          src={upload.url}
          alt=""
          className={cn(
            "aspect-video w-full object-cover",
            (!upload.included || problem) && "opacity-40",
          )}
        />

        <span
          aria-hidden
          className="bg-background/85 absolute bottom-0.5 left-0.5 rounded px-1 text-xs leading-4 font-medium tabular-nums"
        >
          {number}
        </span>
      </button>

      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-start gap-3">
          {upload.visitors ? (
            <div className="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`${fieldId}-included`}
                  checked={upload.included}
                  onCheckedChange={(checked) =>
                    onChange({
                      included: checked === true,
                    })
                  }
                />

                <Label htmlFor={`${fieldId}-included`} className="font-normal">
                  {t("tools.cafeVisitTracker.import.include")}
                </Label>
              </div>

              {upload.included && mergedWith !== null && (
                <span className="text-muted-foreground text-sm">
                  {t("tools.cafeVisitTracker.import.merged", {
                    number: mergedWith,
                  })}
                </span>
              )}
            </div>
          ) : (
            <p
              className={cn(
                "flex min-h-7 min-w-0 flex-1 items-center gap-2 text-sm",
                problem
                  ? "text-destructive dark:text-red-400"
                  : "text-muted-foreground",
              )}
            >
              {problem ? (
                <TriangleAlertIcon className="size-4 shrink-0" />
              ) : (
                <LoaderCircleIcon className="size-4 shrink-0 animate-spin" />
              )}

              {problem ?? t("tools.cafeVisitTracker.import.reading")}
            </p>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground size-7 shrink-0"
            aria-label={t("tools.cafeVisitTracker.import.remove")}
            onClick={onRemove}
          >
            <XIcon />
          </Button>
        </div>

        {isReadable(upload) && upload.included && (
          <UploadFields
            upload={upload}
            students={students}
            fieldId={fieldId}
            onChange={onChange}
          />
        )}
      </div>
    </li>
  );
}

function UploadFields({
  upload,
  students,
  fieldId,
  onChange,
}: UploadFieldsProps) {
  const t = useTranslations();
  const format = useFormatter();

  const uncertain = SLOTS.some((index) => isUncertain(upload, index));

  function shiftCycle(by: number) {
    onChange({
      cycleStart: upload.cycleStart + by * CAFE_CYCLE_MS,
    });
  }

  function setStudent(index: number, studentId: string | null) {
    onChange({
      studentIds: upload.studentIds.map((current, i) =>
        i === index ? studentId : current,
      ),
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="flex flex-col gap-1">
          <Label className="text-muted-foreground text-xs">
            {t("tools.cafeVisitTracker.import.cafe")}
          </Label>

          <CafeToggle
            value={upload.cafe}
            onChange={(next) =>
              onChange({
                cafe: next,
              })
            }
          />
        </div>

        <div className="flex flex-col gap-1">
          <Label
            htmlFor={`${fieldId}-cycle`}
            className="text-muted-foreground text-xs"
          >
            {t("tools.cafeVisitTracker.import.cycle")}
          </Label>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              aria-label={t("tools.cafeVisitTracker.import.earlierCycle")}
              disabled={upload.cycleStart <= FIRST_CAFE_CYCLE}
              onClick={() => shiftCycle(-1)}
            >
              <ChevronLeftIcon />
            </Button>

            <output
              id={`${fieldId}-cycle`}
              className="min-w-36 px-1 text-center text-sm tabular-nums"
            >
              {format.dateTime(upload.cycleStart, cycleFormat())}
            </output>

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              aria-label={t("tools.cafeVisitTracker.import.laterCycle")}
              disabled={upload.cycleStart >= currentCafeCycleStart()}
              onClick={() => shiftCycle(1)}
            >
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {SLOTS.map((index) => (
          <div
            key={index}
            className={cn(
              "rounded-md p-0.5",
              isUncertain(upload, index) && "ring-2 ring-amber-500",
            )}
          >
            <StudentSlot
              studentId={upload.studentIds[index] ?? null}
              students={students}
              label={t("tools.cafeVisitTracker.import.visitor", {
                number: index + 1,
              })}
              searchPlaceholder={t("tools.cafeVisitTracker.searchStudent")}
              clearLabel={(name) =>
                t("tools.cafeVisitTracker.removeStudent", {
                  name,
                })
              }
              onSelect={(studentId) => setStudent(index, studentId)}
              onClear={() => setStudent(index, null)}
            />
          </div>
        ))}
      </div>

      {uncertain && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          {t("tools.cafeVisitTracker.import.uncertain")}
        </p>
      )}

      {!upload.time.fromName && (
        <p className="text-muted-foreground text-sm">
          {t("tools.cafeVisitTracker.import.timeFromFile")}
        </p>
      )}
    </>
  );
}

function CafeToggle({ value, onChange }: CafeToggleProps) {
  const t = useTranslations();

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={String(value)}
      onValueChange={(next) => {
        if (next) {
          onChange(Number(next) as CafeNumber);
        }
      }}
    >
      {CAFES.map((cafe) => (
        <ToggleGroupItem
          key={cafe}
          value={String(cafe)}
          className="flex-none px-3"
        >
          {t("tools.cafeVisitTracker.import.cafeNumber", {
            number: cafe,
          })}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
