import { type SavedVolume, useStoredVolume } from "@/hooks/use-stored-volume";
import { Storage } from "@/lib/storage";

const VOLUME_STORAGE = new Storage<SavedVolume>("memorial-lobby-volume");

export function useLobbyVolume() {
  return useStoredVolume(VOLUME_STORAGE);
}
