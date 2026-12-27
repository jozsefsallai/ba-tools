import type {
  EngraveGrade,
  EngraveStage,
  VoiceAudioFolder,
} from "@/lib/game-data/contract";
import { lobbyStillKey } from "@/lib/memorial-lobby/still-manifest";
import type { Student } from "@/lib/types";

const ENGRAVE_STAGE_NUMBERS: Record<EngraveStage, number> = {
  Talent: 1,
  InnerPsyche: 2,
  Inherent: 3,
};

const ENGRAVE_GRADE_NUMBERS: Record<EngraveGrade, number> = {
  Start: 1,
  Normal: 1,
  Rare: 2,
  Unique: 3,
  KeyStone: 4,
};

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

export function buildEngraveIconUrl(stage: EngraveStage, grade: EngraveGrade) {
  return buildCDNUrl(
    `v2/images/engrave-icons/engrave_nodeicon_${ENGRAVE_STAGE_NUMBERS[stage]}_${ENGRAVE_GRADE_NUMBERS[grade]}.png`,
  );
}

/**
 * The scene the game shows behind the steps of a stage. For the first stage, it's the
 * one behind the student on their info screen.
 */
export function buildEngraveBackgroundUrl(
  stage: EngraveStage,
  studentId: string,
) {
  return buildCDNUrl(
    stage === "Talent"
      ? `v2/images/students/backgrounds/${studentId}.webp`
      : `v2/images/engrave-backgrounds/engrave_bg_step${ENGRAVE_STAGE_NUMBERS[stage]}.webp`,
  );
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
