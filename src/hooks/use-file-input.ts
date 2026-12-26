import {
  type ChangeEvent,
  type ComponentProps,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";

type FileInputOptions = {
  types: readonly string[];
  /** For files without a MIME type */
  accepts?: (file: File) => boolean;
  onAdd: (files: File[]) => void;
};

/** Also takes files that are pasted anywhere on the page. */
export function useFileInput({ types, accepts, onAdd }: FileInputOptions) {
  const ref = useRef<HTMLInputElement>(null);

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

  const inputProps: ComponentProps<"input"> = {
    ref,
    type: "file",
    multiple: true,
    accept: types.join(","),
    className: "hidden",
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      add(event.target.files);
      event.target.value = "";
    },
  };

  return {
    add,
    open: () => ref.current?.click(),
    inputProps,
  };
}
