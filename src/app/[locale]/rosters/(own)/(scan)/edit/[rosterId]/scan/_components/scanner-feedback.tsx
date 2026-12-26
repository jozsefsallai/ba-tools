"use client";

import { useDraft } from "@kikoe/react";
import {
  CircleHelpIcon,
  ImagePlusIcon,
  type LucideIcon,
  MessageSquareCheckIcon,
  MessageSquarePlusIcon,
  MessageSquareTextIcon,
  ScanSearchIcon,
  SearchXIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId } from "react";
import { toast } from "sonner";
import { studentShortName } from "@/app/[locale]/rosters/_lib/roster-items";
import type { SelectedScan } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scan-files";
import type { RosterReading } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import {
  clearSelectedScans,
  deselectScan,
  hasLink,
  hasUnsentFeedback,
  isSelected,
  SCAN_TYPES,
  SCANNER_FEEDBACK_TOPICS,
  type ScannerDraft,
  type ScannerFeedbackTopic,
  type ScanType,
  scannerDraft,
  selectScan,
  toScanType,
  updateSelectedReadings,
  useSelectedScans,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanner-feedback.client";
import { isUnreadable } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/use-roster-scan";
import type { ScanUpload } from "@/components/common/scan-uploads";
import { FeedbackPopover } from "@/components/feedback/feedback-popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useStudents } from "@/hooks/use-students";
import { cn } from "@/lib/utils";

const TOPIC_ICONS: Record<ScannerFeedbackTopic, LucideIcon> = {
  misread: ScanSearchIcon,
  missed: SearchXIcon,
  other: CircleHelpIcon,
};

const TOAST_ID = "scanner-feedback";

const MAX_LINK_LENGTH = 2000;

type ScannerFeedbackProps = {
  readings: RosterReading[];
  uploads: ScanUpload[];
  label: (reading: RosterReading) => string;
};

type AddScanButtonProps = {
  reading: RosterReading;
  label: string;
};

type WithDraft<Props> = Props & {
  draft: ScannerDraft;
};

type ScannerFeedbackInputsProps = WithDraft<
  Pick<ScannerFeedbackProps, "readings" | "label">
>;

type SelectedScanListProps = {
  scans: readonly SelectedScan[];
  disabled: boolean;
};

function SelectedScanList({ scans, disabled }: SelectedScanListProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  if (scans.length === 0) {
    return (
      <p className="text-muted-foreground text-xs">
        {t("tools.roster.scan.feedback.scans.empty")}
      </p>
    );
  }

  return (
    <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto">
      {scans.map(({ reading, label }) => {
        const student = reading.studentId
          ? studentMap[reading.studentId]
          : undefined;

        const name = student
          ? studentShortName(student)
          : t("tools.roster.scan.check.unknown");

        return (
          <li key={reading.id} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{name}</span>

            <span className="text-muted-foreground shrink-0 text-xs">
              {label}
            </span>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={disabled}
              aria-label={t("tools.roster.scan.feedback.scans.remove", {
                name: `${name}, ${label}`,
              })}
              onClick={() => deselectScan(reading.id)}
            >
              <XIcon />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}

function ScannerFeedbackInputs({
  draft,
  readings,
  label,
}: ScannerFeedbackInputsProps) {
  const t = useTranslations();

  const { state, set } = useDraft(draft);

  const scans = useSelectedScans();

  const linkId = useId();

  const { scanType, link } = state.values.fields;
  const isSending = state.status !== "editing" && state.status !== "failed";

  const unreadable = readings.filter(
    (reading) => isUnreadable(reading) && !isSelected(scans, reading),
  );

  function handleAddUnreadable() {
    for (const reading of unreadable) {
      selectScan(reading, label(reading));
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">
          {t("tools.roster.scan.feedback.scanType.label")}
        </span>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={scanType ?? ""}
          disabled={isSending}
          aria-label={t("tools.roster.scan.feedback.scanType.label")}
          onValueChange={(next) => {
            if (next) {
              set({
                fields: {
                  scanType: next as ScanType,
                },
              });
            }
          }}
        >
          {SCAN_TYPES.map((type) => (
            <ToggleGroupItem key={type} value={type}>
              {t(`tools.roster.scan.feedback.scanType.${type}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">
          {t("tools.roster.scan.feedback.scans.label")}
        </span>

        <SelectedScanList scans={scans} disabled={isSending} />

        {unreadable.length > 0 && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isSending}
            onClick={handleAddUnreadable}
          >
            <ImagePlusIcon />
            {t("tools.roster.scan.feedback.scans.addUnreadable", {
              count: unreadable.length,
            })}
          </Button>
        )}
      </div>

      {hasLink(scanType) && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={linkId}>
            {t(`tools.roster.scan.feedback.link.${scanType}`)}
          </Label>

          <Input
            id={linkId}
            type="url"
            placeholder="https://drive.google.com/..."
            maxLength={MAX_LINK_LENGTH}
            readOnly={isSending}
            aria-describedby={`${linkId}-hint`}
            value={link ?? ""}
            onChange={(event) =>
              set({
                fields: {
                  link: event.target.value,
                },
              })
            }
          />

          <p id={`${linkId}-hint`} className="text-muted-foreground text-xs">
            {t("tools.roster.scan.feedback.link.hint")}
          </p>
        </div>
      )}
    </>
  );
}

function ScannerFeedbackPopover({
  draft,
  readings,
  uploads,
  label,
}: WithDraft<ScannerFeedbackProps>) {
  const t = useTranslations();

  const { state } = useDraft(draft);

  const scans = useSelectedScans();

  const unsent = hasUnsentFeedback(state, scans);

  useEffect(
    () => updateSelectedReadings(readings),
    [
      readings,
    ],
  );

  function handleOpen() {
    const upload = uploads.at(-1);

    if (upload && !unsent) {
      draft.set({
        fields: {
          scanType: toScanType(
            upload.kind === "video" ? upload.source.kind : undefined,
          ),
        },
      });
    }
  }

  return (
    <FeedbackPopover
      draft={draft}
      title={t("tools.roster.scan.feedback.title")}
      side="bottom"
      topics={SCANNER_FEEDBACK_TOPICS.map((value) => ({
        value,
        label: t(`tools.roster.scan.feedback.topics.${value}.label`),
        placeholder: t(
          `tools.roster.scan.feedback.topics.${value}.placeholder`,
        ),
        icon: TOPIC_ICONS[value],
      }))}
      ratingLabel={t("tools.roster.scan.feedback.rating")}
      note={
        scans.length > 0
          ? t("tools.roster.scan.feedback.scans.note")
          : t("common.feedback.note")
      }
      canAttachFiles={false}
      onOpen={handleOpen}
      onSent={clearSelectedScans}
      trigger={
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground -mx-2.5"
        >
          <MessageSquareTextIcon />
          {t("tools.roster.scan.feedback.button")}

          {unsent && (
            <span className="size-2 rounded-full bg-sky-500">
              <span className="sr-only">
                {t("tools.roster.scan.feedback.unsent")}
              </span>
            </span>
          )}
        </Button>
      }
    >
      <ScannerFeedbackInputs draft={draft} readings={readings} label={label} />
    </FeedbackPopover>
  );
}

function AddScanToggle({
  draft,
  reading,
  label,
}: WithDraft<AddScanButtonProps>) {
  const t = useTranslations();

  const { state } = useDraft(draft);

  const selected = isSelected(useSelectedScans(), reading);
  const isSending = state.status !== "editing" && state.status !== "failed";
  const Icon = selected ? MessageSquareCheckIcon : MessageSquarePlusIcon;

  const text = t(
    selected
      ? "tools.roster.scan.feedback.remove"
      : "tools.roster.scan.feedback.add",
  );

  function handleClick() {
    if (selected) {
      deselectScan(reading.id);
      toast.dismiss(TOAST_ID);

      return;
    }

    selectScan(reading, label);

    toast.success(t("tools.roster.scan.feedback.added.title"), {
      id: TOAST_ID,
      description: t("tools.roster.scan.feedback.added.description"),
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={isSending}
      aria-label={text}
      title={text}
      onClick={handleClick}
      className={cn(
        "-mr-2 ml-auto self-start",
        selected ? "text-sky-700 dark:text-sky-400" : "text-muted-foreground",
      )}
    >
      <Icon />
    </Button>
  );
}

export function ScannerFeedback(props: ScannerFeedbackProps) {
  if (!scannerDraft) {
    return null;
  }

  return <ScannerFeedbackPopover {...props} draft={scannerDraft} />;
}

export function AddScanButton(props: AddScanButtonProps) {
  if (!scannerDraft) {
    return null;
  }

  return <AddScanToggle {...props} draft={scannerDraft} />;
}
