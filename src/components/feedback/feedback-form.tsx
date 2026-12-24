import { type AttachmentResult, type ErrorCode, useDraft } from "@kikoe/react";
import {
  BugIcon,
  ChevronRightIcon,
  HeartIcon,
  LightbulbIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type SubmitEvent, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import {
  FeedbackAttachments,
  ScreenshotPreview,
} from "@/components/feedback/feedback-attachments";
import { FeedbackRating } from "@/components/feedback/feedback-rating";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/use-current-user";
import type { Translate } from "@/i18n/types";
import {
  FEEDBACK_TOPICS,
  type FeedbackDraft,
  type FeedbackTopic,
  kikoe,
  resetFeedback,
  setFeedbackOptions,
  useFeedbackOptions,
} from "@/lib/feedback/kikoe.client";
import { refreshCdnImagesForScreenshot } from "@/lib/screenshot";

const TOPIC_ICONS: Record<FeedbackTopic, LucideIcon> = {
  problem: BugIcon,
  idea: LightbulbIcon,
  thanks: HeartIcon,
};

type FeedbackFormProps = {
  draft: FeedbackDraft;
  onSent: () => void;
};

type OptionSwitchProps = {
  label: string;
  hint?: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
};

function describeError(t: Translate, code: ErrorCode) {
  switch (code) {
    case "network":
    case "timeout":
      return t("common.feedback.errors.network");

    case "rate_limited":
      return t("common.feedback.errors.rateLimited");

    case "captcha_failed":
      return t("common.feedback.errors.captcha");

    case "capture_failed":
      return t("common.feedback.errors.screenshot");

    case "file_invalid":
      return t("common.feedback.errors.fileEmpty");

    case "file_too_large":
    case "files_too_large":
      return t("common.feedback.errors.fileTooLarge");

    case "too_many_files":
      return t("common.feedback.errors.tooManyFiles");

    default:
      return t("common.feedback.errors.unknown");
  }
}

function OptionSwitch({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: OptionSwitchProps) {
  const id = useId();

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>

        <Switch
          id={id}
          checked={checked}
          disabled={disabled}
          aria-describedby={hint && `${id}-hint`}
          onCheckedChange={onChange}
        />
      </div>

      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FeedbackForm({ draft, onSent }: FeedbackFormProps) {
  const t = useTranslations();

  const { state, set, submit, addFile, removeAttachment, captureScreenshot } =
    useDraft(draft);

  const { includeConsoleErrors, namedUserId } = useFeedbackOptions();

  const user = useCurrentUser();
  const userId = user?._id;
  const userName = user?.name;
  const isAnonymous = !userId || userId !== namedUserId;

  const [attachmentError, setAttachmentError] = useState<ErrorCode>();
  const [isLoadingImages, setIsLoadingImages] = useState(false);

  const messageRef = useRef<HTMLTextAreaElement>(null);

  const messageErrorId = useId();

  const { values, errors, attachments, error } = state;
  const topic = values.topic ?? "problem";
  const isSending = state.status !== "editing" && state.status !== "failed";
  const isCapturing = isLoadingImages || state.isCapturing;
  const isBusy = isSending || isCapturing;

  const screenshot = attachments.find(({ kind }) => kind === "screenshot");
  const files = attachments.filter(({ kind }) => kind === "file");

  useEffect(() => {
    kikoe?.identify(
      userId
        ? {
            id: userId,
            name: userName,
          }
        : null,
    );
  }, [
    userId,
    userName,
  ]);

  function showAttachmentError(result: AttachmentResult) {
    setAttachmentError(result.ok ? undefined : result.error.code);
  }

  async function handleScreenshotChange(isIncluded: boolean) {
    setAttachmentError(undefined);

    if (isIncluded) {
      setIsLoadingImages(true);
      await refreshCdnImagesForScreenshot();
      setIsLoadingImages(false);

      showAttachmentError(await captureScreenshot());
    } else if (screenshot) {
      removeAttachment(screenshot.id);
    }
  }

  function handleAddFile(file: File) {
    setAttachmentError(undefined);

    return addFile(file);
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    const result = await submit();

    if (!result.ok) {
      if (result.error.code === "validation_failed") {
        messageRef.current?.focus();
      } else if (!messageRef.current) {
        // The form was closed, so its own error isn't visible.
        toast.error(describeError(t, result.error.code));
      }

      return;
    }

    if (result.status === "sent" && result.failedAttachments.length > 0) {
      toast.warning(
        t("common.feedback.sentWithoutFiles", {
          files: result.failedAttachments.map(({ name }) => name).join(", "),
        }),
      );
    } else {
      toast.success(t("common.feedback.sent"));
    }

    resetFeedback();
    onSent();
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Tabs
        value={topic}
        onValueChange={(next) =>
          set({
            topic: next as FeedbackTopic,
          })
        }
      >
        <TabsList aria-label={t("common.feedback.topic")} className="w-full">
          {FEEDBACK_TOPICS.map((value) => {
            const Icon = TOPIC_ICONS[value];

            return (
              <TabsTrigger key={value} value={value} disabled={isSending}>
                <Icon />
                {t(`common.feedback.topics.${value}.label`)}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value={topic} tabIndex={-1}>
          <Textarea
            ref={messageRef}
            aria-label={t("common.feedback.message")}
            aria-required
            aria-invalid={Boolean(errors.message)}
            aria-describedby={messageErrorId}
            placeholder={t(`common.feedback.topics.${topic}.placeholder`)}
            readOnly={isSending}
            value={values.message}
            onChange={(event) =>
              set({
                message: event.target.value,
              })
            }
            className="max-h-60 min-h-28"
          />

          <p
            id={messageErrorId}
            role="alert"
            className="mt-1 text-xs text-destructive dark:text-red-400 empty:hidden"
          >
            {errors.message &&
              (errors.message.code === "too_long"
                ? t("common.feedback.errors.messageTooLong", {
                    limit: errors.message.limit ?? 0,
                  })
                : t("common.feedback.errors.messageRequired"))}
          </p>
        </TabsContent>
      </Tabs>

      <Collapsible>
        <CollapsibleTrigger className="group/options flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronRightIcon className="size-4 transition-transform group-data-[state=open]/options:rotate-90" />
          {t("common.feedback.options")}
        </CollapsibleTrigger>

        <CollapsibleContent className="flex flex-col gap-4 pt-3">
          <FeedbackAttachments
            files={files}
            disabled={isSending}
            onAdd={handleAddFile}
            onRemove={removeAttachment}
            onError={showAttachmentError}
          />

          <OptionSwitch
            label={t("common.feedback.screenshot.label")}
            hint={
              isCapturing ? t("common.feedback.screenshot.taking") : undefined
            }
            checked={isCapturing || Boolean(screenshot)}
            disabled={isBusy}
            onChange={handleScreenshotChange}
          />

          {screenshot && <ScreenshotPreview screenshot={screenshot} />}

          {attachmentError && (
            <p
              role="alert"
              className="text-xs text-destructive dark:text-red-400"
            >
              {describeError(t, attachmentError)}
            </p>
          )}

          <OptionSwitch
            label={t("common.feedback.consoleErrors")}
            checked={includeConsoleErrors}
            disabled={isSending}
            onChange={(checked) =>
              setFeedbackOptions({
                includeConsoleErrors: checked,
              })
            }
          />

          {user && (
            <OptionSwitch
              label={t("common.feedback.anonymous.label")}
              hint={t(
                isAnonymous
                  ? "common.feedback.anonymous.on"
                  : "common.feedback.anonymous.off",
              )}
              checked={isAnonymous}
              disabled={isSending}
              onChange={(checked) =>
                setFeedbackOptions({
                  namedUserId: checked ? null : user._id,
                })
              }
            />
          )}
        </CollapsibleContent>
      </Collapsible>

      {user && !isAnonymous && (
        <p className="text-xs text-muted-foreground">
          {userName
            ? t("common.feedback.sendingAs", {
                name: userName,
              })
            : t("common.feedback.sendingWithAccount")}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <FeedbackRating
          value={values.rating}
          onChange={(rating) =>
            set({
              rating,
            })
          }
        />

        <Button type="submit" size="sm" aria-disabled={isBusy}>
          {isSending ? t("common.feedback.sending") : t("common.feedback.send")}
        </Button>
      </div>

      {error && error.code !== "validation_failed" && (
        <p className="text-xs text-destructive dark:text-red-400">
          {describeError(t, error.code)}
        </p>
      )}

      <p className="text-xs text-muted-foreground">
        {t("common.feedback.note")}
      </p>
    </form>
  );
}
