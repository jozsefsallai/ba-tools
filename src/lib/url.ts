import type { VoiceAudioFolder } from "@/lib/game-data/contract";
import { lobbyStillKey } from "@/lib/memorial-lobby/still-manifest";
import type { Student } from "@/lib/types";

export function buildCDNUrl(key: string) {
  const base = process.env.NEXT_PUBLIC_IMAGE_CDN_URL?.replace(/\/+$/, "");

  return `${base}/${key}`;
}

export function buildCDNAbsoluteUrl(key: string) {
  return buildCDNUrl(key);
}

export function buildStudentIconUrlFromId(studentId: string) {
  return buildCDNUrl(`v2/images/students/icons/${studentId}.png`);
}

export function buildStudentPortraitUrlFromId(studentId: string) {
  return buildCDNUrl(`v2/images/students/portraits/${studentId}.png`);
}

export function buildStudentIconUrl(student: Pick<Student, "id">) {
  return buildStudentIconUrlFromId(student.id);
}

export function buildStudentPortraitUrl(student: Pick<Student, "id">) {
  return buildStudentPortraitUrlFromId(student.id);
}

export function buildItemIconUrl(iconName: string) {
  return buildCDNUrl(`v2/images/items/${iconName}.webp`);
}

export function buildGameItemIconUrl(iconName: string) {
  return buildCDNUrl(`v2/images/item-icons/${iconName.toLowerCase()}.png`);
}

export function buildSkillPortraitUrl(student: Pick<Student, "devName">) {
  return buildCDNUrl(
    `v2/images/skill-portraits/Skill_Portrait_${student.devName}.png`,
  );
}

export function buildSkillCardVariantUrl(texture: string) {
  return buildCDNUrl(`v2/images/skill-portraits/variants/${texture}.png`);
}

export function buildSkillIconUrl(iconName: string) {
  return buildCDNUrl(`v2/images/skill-icons/${iconName}.png`);
}

export function buildEffectIconUrl(iconName: string) {
  return buildCDNUrl(`v2/images/effect-icons/${iconName}.png`);
}

export function buildStudentSpriteUrl(studentId: string, sprite: string) {
  return buildCDNUrl(`v2/images/students/spine/${studentId}/${sprite}.webp`);
}

export function buildStudentSpriteThumbnailUrl(
  studentId: string,
  sprite: string,
) {
  return buildCDNUrl(
    `v2/images/students/spine/${studentId}/thumbs/${sprite}.webp`,
  );
}

export function buildStudentDefaultSpriteUrl(studentId: string) {
  return buildStudentSpriteUrl(studentId, "00");
}

export function buildStudentSpriteManifestUrl(studentId: string) {
  return buildCDNUrl(`v2/images/students/spine/${studentId}/manifest.json`);
}

export function buildOtherSpriteUrl(variantId: string, sprite: string) {
  return buildCDNUrl(
    `v2/images/students/spine/_other/${variantId}/${sprite}.webp`,
  );
}

export function buildOtherSpriteThumbnailUrl(
  variantId: string,
  sprite: string,
) {
  return buildCDNUrl(
    `v2/images/students/spine/_other/${variantId}/thumbs/${sprite}.webp`,
  );
}

export function buildOtherSpriteManifestUrl(variantId: string) {
  return buildCDNUrl(
    `v2/images/students/spine/_other/${variantId}/manifest.json`,
  );
}

export function buildMemorialLobbyFileUrl(studentId: string, file: string) {
  return buildCDNUrl(
    `v2/images/students/memorial-lobby/${studentId}/${file.split("/").map(encodeURIComponent).join("/")}`,
  );
}

export function buildMemorialLobbyManifestUrl(studentId: string) {
  return buildMemorialLobbyFileUrl(studentId, "manifest.json");
}

export function buildLobbyStillUrl(studentId: string) {
  return buildCDNUrl(lobbyStillKey(studentId));
}

export function buildBgmManifestUrl() {
  return buildCDNUrl("v2/audio/bgm/manifest.json");
}

export function buildBgmUrl(name: string) {
  return buildCDNUrl(`v2/audio/bgm/${encodeURIComponent(name)}.ogg`);
}

export function buildVoiceManifestUrl(studentId: string) {
  return buildCDNUrl(
    `v2/audio/voice/${encodeURIComponent(studentId)}/manifest.json`,
  );
}

export function buildVoiceLineUrl(
  folder: VoiceAudioFolder,
  studentId: string,
  name: string,
) {
  return buildCDNUrl(
    `v2/audio/voice/${folder}/${encodeURIComponent(studentId)}/${encodeURIComponent(name)}.ogg`,
  );
}

export function buildFurnitureIconUrl(iconName: string) {
  return buildCDNUrl(`v2/images/furniture-icons/${iconName.toLowerCase()}.png`);
}
