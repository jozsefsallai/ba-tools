import {
  type AttachmentResult,
  type Draft,
  type ErrorCode,
  type FieldDefinitions,
  useDraft,
} from "@kikoe/react";
import { ChevronRightIcon, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type ClipboardEvent,
  type ReactNode,
  type SubmitEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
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
  kikoe,
  resetFeedbackOptions,
  setFeedbackOptions,
  useFeedbackOptions,
} from "@/lib/feedback/kikoe.client";
import { refreshCdnImagesForScreenshot } from "@/lib/screenshot";

type FeedbackTopicOption<Topic extends string> = {
  value: Topic;
  label: string;
  placeholder: string;
  icon: LucideIcon;
};

export type FeedbackFormProps<
  Topic extends string,
  Fields extends FieldDefinitions,
> = {
  draft: Draft<Topic, Fields>;
  topics: FeedbackTopicOption<Topic>[];
  ratingLabel: string;
  note: string;
  canAttachFiles?: boolean;
  children?: ReactNode;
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

function getPastedImages({ files, types }: DataTransfer) {
  // Text copied from Office apps comes with a picture of itself. Images copied
  // from websites have HTML too, but no plain text.
  if (types.includes("text/plain") && types.includes("text/html")) {
    return [];
  }

  return [
    ...files,
  ].filter(({ type }) => type.startsWith("image/"));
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

export function FeedbackForm<
  Topic extends string,
  Fields extends FieldDefinitions,
>({
  draft,
  topics,
  ratingLabel,
  note,
  canAttachFiles = true,
  children,
  onSent,
}: FeedbackFormProps<Topic, Fields>) {
  const t = useTranslations();

  const { state, set, submit, addFile, removeAttachment, captureScreenshot } =
    useDraft(draft);

  const { includeConsoleErrors, namedUserId } = useFeedbackOptions();

  const user = useCurrentUser();
  const userId = user?._id;
  const userName = user?.name;
  const isAnonymous = !userId || userId !== namedUserId;

  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [attachmentError, setAttachmentError] = useState<ErrorCode>();
  const [isLoadingImages, setIsLoadingImages] = useState(false);

  const messageRef = useRef<HTMLTextAreaElement>(null);

  const messageErrorId = useId();
  const pasteHintId = useId();

  const { values, errors, attachments, error } = state;
  const topic = topics.find(({ value }) => value === values.topic) ?? topics[0];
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

  function handleAddFiles(added: Iterable<File>) {
    setAttachmentError(undefined);

    for (const file of added) {
      const result = addFile(file);

      if (!result.ok) {
        showAttachmentError(result);
        break;
      }
    }
  }

  function handlePaste(event: ClipboardEvent) {
    if (!canAttachFiles || isSending) {
      return;
    }

    const images = getPastedImages(event.clipboardData);

    if (images.length === 0) {
      return;
    }

    event.preventDefault();
    handleAddFiles(images);
    setIsOptionsOpen(true);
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

    draft.reset();
    resetFeedbackOptions();
    onSent();
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      onPaste={handlePaste}
      className="flex flex-col gap-4"
    >
      <Tabs
        value={topic.value}
        onValueChange={(next) =>
          set({
            topic: next as Topic,
          })
        }
      >
        <TabsList aria-label={t("common.feedback.topic")} className="w-full">
          {topics.map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value} disabled={isSending}>
              <Icon />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={topic.value} tabIndex={-1}>
          <Textarea
            ref={messageRef}
            aria-label={t("common.feedback.message")}
            aria-required
            aria-invalid={Boolean(errors.message)}
            aria-describedby={
              canAttachFiles
                ? `${messageErrorId} ${pasteHintId}`
                : messageErrorId
            }
            placeholder={topic.placeholder}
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

          {canAttachFiles && (
            <p id={pasteHintId} className="mt-1 text-xs text-muted-foreground">
              {t("common.feedback.attachments.pasteHint")}
            </p>
          )}
        </TabsContent>
      </Tabs>

      {children}

      <Collapsible open={isOptionsOpen} onOpenChange={setIsOptionsOpen}>
        <CollapsibleTrigger className="group/options flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronRightIcon className="size-4 transition-transform group-data-[state=open]/options:rotate-90" />
          {t("common.feedback.options")}
        </CollapsibleTrigger>

        <CollapsibleContent className="flex flex-col gap-4 pt-3">
          {canAttachFiles && (
            <FeedbackAttachments
              files={files}
              disabled={isSending}
              onAdd={handleAddFiles}
              onRemove={removeAttachment}
            />
          )}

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
          label={ratingLabel}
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

      <p className="text-xs text-muted-foreground">{note}</p>
    </form>
  );
}
