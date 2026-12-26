"use client";

import { ImagePlusIcon } from "lucide-react";
import { useState } from "react";
import { useFileInput } from "@/hooks/use-file-input";
import { cn } from "@/lib/utils";

type ScreenshotDropZoneProps = Parameters<typeof useFileInput>[0] & {
  label: string;
  hint: string;
  compact: boolean;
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

  const { add, open, inputProps } = useFileInput({
    types,
    accepts,
    onAdd,
  });

  return (
    <>
      <input {...inputProps} />

      <button
        type="button"
        onClick={open}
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
