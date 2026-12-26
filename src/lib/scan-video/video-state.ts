export type VideoState = {
  id: string;
  name: string;
  source:
    | {
        kind: "file";
        file: File;
        url: string;
      }
    | {
        kind: "screen";
        stream: MediaStream;
      };
  order: number;
  /** A shared screen is "reading" until sharing stops */
  status: "reading" | "done" | "failed" | "unsupported";
  progress: number;
};

export type VideoProblem = "unsupported" | "failed" | "empty";

export function isLive({ source, status }: VideoState) {
  return source.kind === "screen" && status === "reading";
}

export function videoProblem(
  { status }: VideoState,
  hasFrames: boolean,
): VideoProblem | null {
  if (status === "unsupported" || status === "failed") {
    return status;
  }

  return status === "done" && !hasFrames ? "empty" : null;
}

/** Some systems leave the type of recordings empty. */
export function isVideoFile(file: File) {
  return file.type.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(file.name);
}

export function formatVideoTime(seconds: number) {
  const whole = Math.floor(seconds);

  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
