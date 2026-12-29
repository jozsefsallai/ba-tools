import { Storage } from "@/lib/storage";

const LOW_MEMORY_GB = 4;
const LOW_CORES = 4;

export const FULL_SHADOW_SIZE = 2048;
const LOW_SHADOW_SIZE = 1024;

const UNUSED_MODELS = {
  computer: 60,
  phone: 15,
};

export const GRAPHICS_CHOICES = [
  "auto",
  "high",
  "low",
] as const;

export const GRAPHICS_STORAGE = new Storage<GraphicsChoice>(
  "cafe_studio_graphics",
);

export type GraphicsChoice = (typeof GRAPHICS_CHOICES)[number];

export type SceneQuality = {
  isAntialiased: boolean;
  hasFurnitureOutlines: boolean;
  shadowMapSize: number;
  halvesTextures: boolean;
  maxUnusedModels: number;
  adaptsResolution: boolean;
  limitsFrameRate: boolean;
};

function isWeakDevice() {
  const { deviceMemory, hardwareConcurrency } = navigator as Navigator & {
    deviceMemory?: number;
  };

  // Only Chromium tells the memory. Without it, the cores don't say enough, since Safari
  // reports few of them even on fast phones.
  return (
    deviceMemory !== undefined &&
    (deviceMemory <= LOW_MEMORY_GB || hardwareConcurrency <= LOW_CORES)
  );
}

export function sceneQuality(choice: GraphicsChoice): SceneQuality {
  const isLow = choice === "low" || (choice === "auto" && isWeakDevice());
  const isPhone = window.matchMedia("(pointer: coarse)").matches;

  return {
    isAntialiased: !isLow,
    hasFurnitureOutlines: !isLow,
    shadowMapSize: isLow ? LOW_SHADOW_SIZE : FULL_SHADOW_SIZE,
    halvesTextures: isLow,
    maxUnusedModels:
      isLow || isPhone ? UNUSED_MODELS.phone : UNUSED_MODELS.computer,
    adaptsResolution: choice !== "high",
    limitsFrameRate: isLow || (isPhone && choice === "auto"),
  };
}
