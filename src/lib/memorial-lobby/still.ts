import { REPEAT_ANIMATION_RE } from "@/lib/memorial-lobby/animations";
import { MemorialLobbyRenderer } from "@/lib/memorial-lobby/renderer";
import type { ResolvedMemorialLobbyVersion } from "@/lib/student-spine";

const FPS = 30;

export type MemorialLobbyStillOptions = {
  lobby: ResolvedMemorialLobbyVersion;
  width: number;
  height: number;
  seconds: number;
  quality: number;
};

export async function renderMemorialLobbyStill({
  lobby,
  width,
  height,
  seconds,
  quality,
}: MemorialLobbyStillOptions): Promise<Blob> {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const renderer = new MemorialLobbyRenderer(canvas, width, height, {
    manual: true,
    aspect: width / height,
  });

  try {
    await renderer.load(lobby);

    const idle = renderer.animations.find(
      (a) => a.kind === "idle" && !REPEAT_ANIMATION_RE.test(a.id),
    );

    renderer.playAnimation(idle?.id ?? null);

    renderer.resize(width, height);
    renderer.renderFrame(0);

    for (let frame = 1; frame <= Math.round(seconds * FPS); frame++) {
      renderer.renderFrame(1 / FPS);
    }

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Couldn't read the lobby's canvas"));
          }
        },
        "image/jpeg",
        quality,
      );
    });
  } finally {
    renderer.destroy();
  }
}
