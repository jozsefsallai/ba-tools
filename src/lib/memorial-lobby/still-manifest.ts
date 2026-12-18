export const LOBBY_STILL_WIDTH = 1200;
export const LOBBY_STILL_HEIGHT = 630;

export const LOBBY_STILLS_FOLDER = "v2/images/students/memorial-lobby-stills";

export const LOBBY_STILL_MANIFEST_KEY = `${LOBBY_STILLS_FOLDER}/manifest.json`;

export type LobbyStillManifest = {
  version: number;
  stills: Record<string, string>;
};

export function lobbyStillKey(studentId: string) {
  return `${LOBBY_STILLS_FOLDER}/${studentId}.jpg`;
}
