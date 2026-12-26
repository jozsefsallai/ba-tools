"use client";

import { ImagePlusIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type ScreenshotDropZoneProps = {
  label: string;
  hint: string;
  types: readonly string[];
  /** For files without a MIME type */
  accepts?: (file: File) => boolean;
  compact: boolean;
  onAdd: (files: File[]) => void;
};

/** Also takes files that are pasted anywhere on the page. */
export function ScreenshotDropZone({
  label,
  hint,
  types,
  accepts,
  compact,
  onAdd,
}: ScreenshotDropZoneProps) {
  const [dragging, setDragging] = useState(false);

  const input = useRef<HTMLInputElement>(null);

  function add(files: Iterable<File> | null | undefined) {
    const accepted = [
      ...(files ?? []),
    ].filter((file) => types.includes(file.type) || accepts?.(file));

    if (accepted.length > 0) {
      onAdd(accepted);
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

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={types.join(",")}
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
          "hover:bg-accent/50 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 text-center",
          compact ? "py-5" : "min-h-64 flex-1 py-8",
          dragging && "border-primary bg-accent",
        )}
      >
        <ImagePlusIcon className="text-muted-foreground size-7" />
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground text-sm">{hint}</span>
      </button>
    </>
  );
}
