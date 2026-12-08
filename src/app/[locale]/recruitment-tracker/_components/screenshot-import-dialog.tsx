"use client";

import {
  ImagePlusIcon,
  LoaderCircleIcon,
  PlusIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ScreenshotLightbox } from "@/app/[locale]/recruitment-tracker/_components/screenshot-lightbox";
import { PoolMark } from "@/app/[locale]/recruitment-tracker/_components/shared";
import { StudentPicker } from "@/components/common/student-picker";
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
import {
  NumericInput,
  type NumericInputValue,
} from "@/components/ui/numeric-input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useStudents } from "@/hooks/use-students";
import {
  HARD_PITY,
  type RecruitmentKind,
  resolvePickupCharges,
} from "@/lib/recruitment";
import type { RecruitmentScanClient } from "@/lib/recruitment-scan/client";
import {
  findDuplicates,
  type ImportedSession,
  importSession,
  type ScreenshotPickup,
} from "@/lib/recruitment-scan/session";
import type { Region, ScannedCard } from "@/lib/recruitment-scan/types";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

const INPUT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
];

const KINDS = [
  "permanent",
  "limited",
] as const;

type Upload = {
  id: string;
  name: string;
  url: string;
  status: "reading" | "done" | "failed";
  cards: ScannedCard[] | null;
  included?: boolean;
  kind: RecruitmentKind | null;
  mileage: NumericInputValue;
  charge: NumericInputValue;
  chargeApproximate: boolean;
  threeStars: NumericInputValue;
  pickups: ScreenshotPickup[];
  bannerStudentId: string | null;
  chargeRegion: Region | null;
  mileageRegion: Region | null;
};

type ScreenshotImportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  startCharges: Record<RecruitmentKind, NumericInputValue>;
  onApply: (session: ImportedSession, suggestedName: string) => void;
};

export function ScreenshotImportDialog({
  open,
  onOpenChange,
  startCharges,
  onApply,
}: ScreenshotImportDialogProps) {
  const t = useTranslations();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("tools.recruitment.import.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.recruitment.import.description")}
          </DialogDescription>
        </DialogHeader>

        <ScreenshotImport
          startCharges={startCharges}
          onCancel={() => onOpenChange(false)}
          onApply={(session, suggestedName) => {
            onApply(session, suggestedName);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function numberOrNull(value: NumericInputValue) {
  return value === "" ? null : value;
}

function ScreenshotImport({
  startCharges,
  onCancel,
  onApply,
}: Pick<ScreenshotImportDialogProps, "startCharges" | "onApply"> & {
  onCancel: () => void;
}) {
  const t = useTranslations();
  const { students, studentMap } = useStudents();

  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [showIgnored, setShowIgnored] = useState(false);

  const input = useRef<HTMLInputElement>(null);
  const client = useRef<Promise<RecruitmentScanClient> | null>(null);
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

  async function read(id: string, file: File) {
    client.current ??= import("@/lib/recruitment-scan/client").then(
      ({ RecruitmentScanClient }) =>
        new RecruitmentScanClient(
          new Set(
            students
              .filter((student) => student.rarity === 3)
              .map((student) => student.id),
          ),
        ),
    );

    try {
      const scanner = await client.current;

      await scanner.load().catch((error) => {
        setLoadFailed(true);
        throw error;
      });

      setLoadFailed(false);

      const reading = await scanner.read(file);

      update(
        id,
        reading
          ? {
              status: "done",
              cards: reading.cards,
              kind: reading.kind,
              mileage: reading.mileage ?? "",
              charge: reading.charge ?? "",
              chargeApproximate: reading.chargeApproximate,
              threeStars: reading.cards.filter((card) => card.stars === 3)
                .length,
              pickups: reading.cards.flatMap((card, index) =>
                card.pickup
                  ? [
                      {
                        studentId: card.studentId ?? "",
                        pullsAfter: reading.cards.length - 1 - index,
                      },
                    ]
                  : [],
              ),
              bannerStudentId: reading.bannerStudentId,
              chargeRegion: reading.chargeRegion,
              mileageRegion: reading.mileageRegion,
            }
          : {
              status: "done",
            },
      );
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        update(id, {
          status: "failed",
        });
      }
    }
  }

  function add(files: Iterable<File> | null | undefined) {
    const images = [
      ...(files ?? []),
    ]
      .filter((file) => INPUT_TYPES.includes(file.type))
      .sort(
        (a, b) =>
          a.lastModified - b.lastModified || a.name.localeCompare(b.name),
      );

    const added = images.map((file): Upload => {
      const url = URL.createObjectURL(file);
      urls.current.add(url);

      return {
        id: crypto.randomUUID(),
        name: file.name,
        url,
        status: "reading",
        cards: null,
        kind: null,
        mileage: "",
        charge: "",
        chargeApproximate: false,
        threeStars: 0,
        pickups: [],
        bannerStudentId: null,
        chargeRegion: null,
        mileageRegion: null,
      };
    });

    setUploads((current) => [
      ...current,
      ...added,
    ]);

    for (const [index, upload] of added.entries()) {
      void read(upload.id, images[index]);
    }
  }

  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    add(event.clipboardData?.files);
  });

  useEffect(() => {
    const listener = (event: ClipboardEvent) => onPaste(event);
    document.addEventListener("paste", listener);
    return () => document.removeEventListener("paste", listener);
  }, []);

  const ignored = uploads.filter(
    (upload) => upload.status === "done" && !upload.cards,
  );

  const listed = [
    ...uploads.filter((upload) => !ignored.includes(upload)),
    ...(showIgnored ? ignored : []),
  ];

  const readable = listed.filter(
    (
      upload,
    ): upload is Upload & {
      cards: ScannedCard[];
    } => upload.cards !== null,
  );

  const repeated = findDuplicates(
    readable.map((upload) => ({
      cards: upload.cards,
      mileage: numberOrNull(upload.mileage),
    })),
  );

  const duplicates = new Map(
    readable.map((upload, index) => {
      const original = repeated[index];

      return [
        upload.id,
        original === null ? null : listed.indexOf(readable[original]) + 1,
      ];
    }),
  );

  const included = readable.filter(
    (upload) => upload.included ?? duplicates.get(upload.id) === null,
  );

  const session = importSession(
    included.map((upload) => ({
      kind: upload.kind,
      mileage: numberOrNull(upload.mileage),
      charge: numberOrNull(upload.charge),
      pulls: upload.cards.length,
      threeStars: numberOrNull(upload.threeStars) ?? 0,
      pickups: upload.pickups,
    })),
  );

  const charges = resolvePickupCharges(
    {
      permanent: {
        startCharge: numberOrNull(startCharges.permanent) ?? 0,
        pulls: session.pulls.permanent ?? 0,
      },
      limited: {
        startCharge: numberOrNull(startCharges.limited) ?? 0,
        pulls: session.pulls.limited ?? 0,
      },
    },
    session.pickups.map((pickup) => ({
      ...pickup,
      calculated: pickup.charge === undefined,
    })),
  );

  const suggestedName = [
    ...new Set(
      included.flatMap(({ bannerStudentId }) =>
        bannerStudentId
          ? [
              bannerStudentId,
            ]
          : [],
      ),
    ),
  ]
    .flatMap((id) => studentMap[id]?.name ?? [])
    .join(" & ");

  const busy = uploads.some((upload) => upload.status === "reading");

  const canApply =
    !busy &&
    included.length > 0 &&
    session.pickups.every((pickup) => pickup.studentId !== "");

  return (
    <>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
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
            {t("tools.recruitment.import.add")}
          </span>

          {uploads.length === 0 && (
            <span className="text-muted-foreground text-sm">
              {t("tools.recruitment.import.addHint")}
            </span>
          )}
        </button>

        {loadFailed && (
          <p className="text-destructive shrink-0 text-sm">
            {t("tools.recruitment.import.loadFailed")}
          </p>
        )}

        {listed.length > 0 && (
          <ol className="flex min-h-40 flex-1 flex-col overflow-y-auto pr-1">
            {listed.map((upload, index) => (
              <ScreenshotRow
                key={upload.id}
                number={index + 1}
                upload={upload}
                duplicateOf={duplicates.get(upload.id) ?? null}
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
            {t("tools.recruitment.import.ignored", {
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
                  ? "tools.recruitment.import.hideIgnored"
                  : "tools.recruitment.import.showIgnored",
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

        {included.length > 0 && (
          <section className="flex shrink-0 flex-col gap-2 border-t pt-3">
            <h3 className="font-semibold">
              {t("tools.recruitment.import.summary")}
            </h3>

            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 gap-y-1.5 text-sm">
              {KINDS.map(
                (kind) =>
                  session.pulls[kind] !== null && (
                    <div key={kind} className="contents">
                      <dt className="text-muted-foreground flex items-center gap-1.5">
                        <PoolMark kind={kind} />
                        {t("tools.recruitment.import.pulls", {
                          kind,
                        })}
                      </dt>

                      <dd className="font-semibold tabular-nums">
                        {session.pulls[kind]}
                      </dd>
                    </div>
                  ),
              )}

              <dt className="text-muted-foreground">
                {t("tools.recruitment.threeStars")}
              </dt>

              <dd className="font-semibold tabular-nums">
                {session.threeStars}
              </dd>

              <dt className="text-muted-foreground">
                {t("tools.recruitment.pickups")}
              </dt>

              <dd>
                {session.pickups.length === 0 ? (
                  t("tools.recruitment.import.noPickups")
                ) : (
                  <ul className="flex flex-col gap-1">
                    {session.pickups.map((pickup, pickupIndex) => {
                      const charge = charges[pickupIndex];

                      return (
                        <li
                          key={pickupIndex}
                          className="flex flex-wrap items-baseline gap-x-2"
                        >
                          <span className="font-semibold">
                            {studentMap[pickup.studentId]?.name ??
                              t("common.selectStudent")}
                          </span>

                          <span className="text-muted-foreground tabular-nums">
                            {charge.status === "ok"
                              ? t("tools.recruitment.import.atCharge", {
                                  charge: charge.charge,
                                })
                              : t("tools.recruitment.import.chargeUnknown")}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </dd>
            </dl>

            <p className="text-muted-foreground text-xs">
              {t("tools.recruitment.import.pullsHint")}
            </p>
          </section>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          {t("common.cancel")}
        </Button>

        <Button
          disabled={!canApply}
          onClick={() => onApply(session, suggestedName)}
        >
          {busy && <LoaderCircleIcon className="animate-spin" />}
          {t("tools.recruitment.import.apply")}
        </Button>
      </DialogFooter>
    </>
  );
}

function ScreenshotRow({
  number,
  upload,
  duplicateOf,
  onView,
  onChange,
  onRemove,
}: {
  number: number;
  upload: Upload;
  duplicateOf: number | null;
  onView: () => void;
  onChange: (patch: Partial<Upload>) => void;
  onRemove: () => void;
}) {
  const t = useTranslations();
  const { studentMap } = useStudents();

  const included = upload.included ?? duplicateOf === null;
  const fieldId = `import-${upload.id}`;

  const chargeUncertain =
    upload.pickups.length > 0 &&
    (upload.charge === "" || upload.chargeApproximate);

  const problem =
    upload.status === "failed"
      ? t("tools.recruitment.import.failed")
      : upload.status === "done" && !upload.cards
        ? t("tools.recruitment.import.noResults")
        : null;

  function setPickup(index: number, studentId: string) {
    onChange({
      pickups: upload.pickups.map((pickup, i) =>
        i === index
          ? {
              ...pickup,
              studentId,
            }
          : pickup,
      ),
    });
  }

  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 border-t py-2.5 first:border-t-0 first:pt-0 sm:grid-cols-[7rem_minmax(0,1fr)]">
      <button
        type="button"
        onClick={onView}
        aria-label={t("tools.recruitment.import.view", {
          number,
        })}
        className="focus-visible:ring-ring/50 relative cursor-zoom-in self-start overflow-hidden rounded-md border outline-none focus-visible:ring-[3px]"
      >
        <img
          src={upload.url}
          alt=""
          className={cn(
            "aspect-video w-full object-cover",
            (!included || problem) && "opacity-40",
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
          {upload.cards ? (
            <div className="flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`${fieldId}-included`}
                  checked={included}
                  onCheckedChange={(checked) =>
                    onChange({
                      included: checked === true,
                    })
                  }
                />

                <Label htmlFor={`${fieldId}-included`} className="font-normal">
                  {t("tools.recruitment.import.include")}
                </Label>
              </div>

              {duplicateOf !== null && (
                <span className="text-muted-foreground text-sm">
                  {t("tools.recruitment.import.duplicate", {
                    number: duplicateOf,
                  })}
                </span>
              )}

              {included && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-muted-foreground text-xs">
                    {t("tools.recruitment.pickups")}
                  </span>

                  {upload.pickups.map((pickup, index) => {
                    const student = studentMap[pickup.studentId];

                    return (
                      <span
                        key={index}
                        className={cn(
                          "flex items-center rounded-md border",
                          !student && "border-destructive dark:border-red-400",
                        )}
                      >
                        <StudentPicker
                          onStudentSelected={(selected) =>
                            setPickup(index, selected.id)
                          }
                        >
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1.5 rounded-r-none px-1.5"
                          >
                            {student ? (
                              <>
                                <img
                                  src={buildStudentIconUrl(student)}
                                  alt=""
                                  className="size-5 rounded-full object-cover"
                                />
                                {student.name}
                              </>
                            ) : (
                              t("common.selectStudent")
                            )}
                          </Button>
                        </StudentPicker>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground size-7 rounded-l-none"
                          aria-label={t("tools.recruitment.removePickup")}
                          onClick={() =>
                            onChange({
                              pickups: upload.pickups.filter(
                                (_, i) => i !== index,
                              ),
                            })
                          }
                        >
                          <XIcon />
                        </Button>
                      </span>
                    );
                  })}

                  <StudentPicker
                    onStudentSelected={(selected) =>
                      onChange({
                        pickups: [
                          ...upload.pickups,
                          {
                            studentId: selected.id,
                          },
                        ],
                      })
                    }
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-muted-foreground h-7"
                    >
                      <PlusIcon />
                      {t("tools.recruitment.addPickup")}
                    </Button>
                  </StudentPicker>
                </div>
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

              {problem ?? t("tools.recruitment.import.reading")}
            </p>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground size-7 shrink-0"
            aria-label={t("tools.recruitment.import.remove")}
            onClick={onRemove}
          >
            <XIcon />
          </Button>
        </div>

        {upload.cards && included && (
          <>
            <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[auto_repeat(3,minmax(0,1fr))]">
              <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                <Label className="text-muted-foreground text-xs">
                  {t("tools.recruitment.import.bannerType")}
                </Label>

                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={upload.kind ?? ""}
                  onValueChange={(kind) => {
                    if (kind) {
                      onChange({
                        kind: kind as RecruitmentKind,
                      });
                    }
                  }}
                >
                  {KINDS.map((kind) => (
                    <ToggleGroupItem
                      key={kind}
                      value={kind}
                      className="flex-none gap-1.5 px-3"
                    >
                      <PoolMark kind={kind} />
                      {t(`tools.recruitment.${kind}`)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>

              <div className="flex min-w-0 flex-col gap-1">
                <Label
                  htmlFor={`${fieldId}-mileage`}
                  className="text-muted-foreground text-xs"
                >
                  {t("tools.recruitment.import.mileage")}
                </Label>

                <NumericInput
                  className="h-8"
                  id={`${fieldId}-mileage`}
                  min={0}
                  aria-invalid={upload.mileage === ""}
                  value={upload.mileage}
                  onValueChange={(mileage) =>
                    onChange({
                      mileage,
                    })
                  }
                />
              </div>

              <div className="flex min-w-0 flex-col gap-1">
                <Label
                  htmlFor={`${fieldId}-charge`}
                  className="text-muted-foreground text-xs"
                >
                  {t("tools.recruitment.import.charge")}
                </Label>

                <NumericInput
                  className="h-8"
                  id={`${fieldId}-charge`}
                  min={0}
                  max={HARD_PITY}
                  aria-invalid={chargeUncertain}
                  value={upload.charge}
                  onValueChange={(charge) =>
                    onChange({
                      charge,
                      chargeApproximate: false,
                    })
                  }
                />
              </div>

              <div className="flex min-w-0 flex-col gap-1">
                <Label
                  htmlFor={`${fieldId}-three-stars`}
                  className="text-muted-foreground text-xs"
                >
                  {t("tools.recruitment.threeStars")}
                </Label>

                <NumericInput
                  className="h-8"
                  id={`${fieldId}-three-stars`}
                  min={0}
                  max={upload.cards.length}
                  value={upload.threeStars}
                  onValueChange={(threeStars) =>
                    onChange({
                      threeStars,
                    })
                  }
                />
              </div>
            </div>

            {(upload.mileage === "" || chargeUncertain) && (
              <p className="text-destructive text-sm dark:text-red-400">
                {upload.mileage === ""
                  ? t("tools.recruitment.import.mileageMissing")
                  : t("tools.recruitment.import.chargeApproximate")}
              </p>
            )}
          </>
        )}
      </div>
    </li>
  );
}
