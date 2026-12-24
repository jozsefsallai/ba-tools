import type { Attachment, AttachmentResult } from "@kikoe/react";
import { FileIcon, PaperclipIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type FeedbackAttachmentsProps = {
  files: Attachment[];
  disabled: boolean;
  onAdd: (file: File) => AttachmentResult;
  onRemove: (id: string) => void;
  onError: (result: AttachmentResult) => void;
};

type ScreenshotPreviewProps = {
  screenshot: Attachment;
};

export function FeedbackAttachments({
  files,
  disabled,
  onAdd,
  onRemove,
  onError,
}: FeedbackAttachmentsProps) {
  const t = useTranslations();

  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    for (const file of event.target.files ?? []) {
      const result = onAdd(file);

      if (!result.ok) {
        onError(result);
        break;
      }
    }

    // Otherwise picking the same file again does nothing.
    event.target.value = "";
  }

  function handleRemove(id: string) {
    onRemove(id);
    buttonRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">
          {t("common.feedback.attachments.label")}
        </span>

        <Button
          ref={buttonRef}
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          <PaperclipIcon />
          {t("common.feedback.attachments.add")}
        </Button>

        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={handleChange}
        />
      </div>

      {files.length > 0 && (
        <ul className="flex flex-col gap-1">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-2 text-sm">
              <FileIcon className="size-4 shrink-0 text-muted-foreground" />

              <span className="min-w-0 flex-1 truncate" title={file.name}>
                {file.name}
              </span>

              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={disabled}
                aria-label={t("common.feedback.attachments.remove", {
                  name: file.name,
                })}
                onClick={() => handleRemove(file.id)}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ScreenshotPreview({ screenshot }: ScreenshotPreviewProps) {
  const t = useTranslations();

  const [url, setUrl] = useState<string>();

  useEffect(() => {
    const objectUrl = URL.createObjectURL(screenshot.file);

    setUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [
    screenshot.file,
  ]);

  if (!url) {
    return null;
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      title={t("common.feedback.screenshot.open")}
      className="overflow-hidden rounded-md border"
    >
      <img
        src={url}
        alt={t("common.feedback.screenshot.preview")}
        className="max-h-40 w-full object-cover object-top"
      />
    </a>
  );
}
