import { useState } from "react";
import {
  GRAPHICS_CHOICES,
  GRAPHICS_STORAGE,
  type GraphicsChoice,
} from "@/lib/cafe-studio/quality";

function readGraphics(): GraphicsChoice {
  try {
    const saved = GRAPHICS_STORAGE.get();

    return GRAPHICS_CHOICES.find((choice) => choice === saved) ?? "auto";
  } catch {
    return "auto";
  }
}

export function useGraphics() {
  // Read right away, because the scene starts over when it changes. This never runs on the
  // server, which doesn't have the furniture.
  const [graphics, setGraphics] = useState(readGraphics);

  function changeGraphics(next: GraphicsChoice) {
    setGraphics(next);

    try {
      GRAPHICS_STORAGE.set(next);
    } catch {}
  }

  return [
    graphics,
    changeGraphics,
  ] as const;
}
