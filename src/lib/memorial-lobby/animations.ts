import type { SkeletonData, Spine } from "@esotericsoftware/spine-pixi-v7";

import type { MemorialLobbyAnimationKind } from "@/lib/memorial-lobby/renderer";

export const SCENARIO = "scenario";

// Seconds between a talk's subtitles, on top of their durations.
export const SUBTITLE_FADE = 0.5;

// Repeat loops end in `_R`, sometimes numbered (`light1_R1`, `Idle_R_01`).
export const REPEAT_ANIMATION_RE = /_R(_?\d+)?$/;

// Intros and idle loops are mostly `Start_Idle_01` and `Idle_01`, but some
// lobbies spell them differently: `Start_Idle_1` (Karin), `Start_idle_01`
// (Armed Hoshino), `Idle` (Konoka).
const INTRO_ANIMATION_RE = /^start_idle_0?1$/i;

const IDLE_ANIMATION_RES = [
  /^idle_0?1$/i,
  /^idle$/i,
];

export function animationKind(id: string): MemorialLobbyAnimationKind {
  if (/^start_/i.test(id)) {
    return "intro";
  }

  if (/^talk/i.test(id)) {
    return "talk";
  }

  if (/^idle/i.test(id)) {
    return "idle";
  }

  return "other";
}

export function hasAnimation(spine: Spine, name: string) {
  return !!spine.skeleton.data.findAnimation(name);
}

export function introAnimation(data: SkeletonData) {
  return data.animations.find((a) => INTRO_ANIMATION_RE.test(a.name)) ?? null;
}

export function idleAnimation(data: SkeletonData) {
  for (const re of IDLE_ANIMATION_RES) {
    const idle = data.animations.find((a) => re.test(a.name));

    if (idle) {
      return idle;
    }
  }

  return data.animations.find((a) => a.name.startsWith("Idle")) ?? null;
}

/** The loop a skeleton rests in: its idle, or any animation that isn't extra. */
export function restingAnimation(data: SkeletonData) {
  const intro = introAnimation(data);

  return (
    idleAnimation(data) ??
    data.animations.find(
      (a) =>
        a !== intro && a.name !== "Dummy" && !REPEAT_ANIMATION_RE.test(a.name),
    ) ??
    null
  );
}

export function firstAnimation(spine: Spine, names: string[]) {
  return names.find((name) => hasAnimation(spine, name)) ?? null;
}

// Touch animations come in up to three parts per track: an intro (`Pat_01`),
// an optional loop that starts where the intro ends (`Pat_02`), and an exit
// (`PatEnd_01`). The mouth/expression track sometimes has no suffix (M.Reisa's
// `Pinch_01`) and exits are sometimes spelled `Touch_End_01`. Some lobbies have
// alternate versions picked at random (`Pat2_01`), whose exit is `Pat2End_01`
// (Tsumugi) or `PatEnd2_01` (Anna).
export function touchAnimationNames(
  prefix: string,
  suffix: "_M" | "_A",
  variant = "",
) {
  const bare = suffix === "_M";
  const name = `${prefix}${variant}`;

  const ends = [
    `${name}End_01`,
    `${name}_End_01`,
    ...(variant
      ? [
          `${prefix}End${variant}_01`,
        ]
      : []),
  ];

  return {
    intro: [
      `${name}_01${suffix}`,
      ...(bare
        ? [
            `${name}_01`,
          ]
        : []),
    ],
    loop: [
      `${name}_02${suffix}`,
      ...(bare
        ? [
            `${name}_02`,
          ]
        : []),
    ],
    end: [
      ...ends.map((end) => `${end}${suffix}`),
      ...(bare
        ? [
            `${name}End_01`,
          ]
        : []),
    ],
  };
}

/** The variants of a touch animation (`""` for `Pat_01`, `"2"` for `Pat2_01`). */
export function touchVariants(spine: Spine, prefix: string) {
  const re = new RegExp(`^${prefix}(\\d*)_01(_[AM])?$`);
  const variants = new Set<string>();

  for (const { name } of spine.skeleton.data.animations) {
    const match = re.exec(name);

    if (match) {
      variants.add(match[1]);
    }
  }

  return [
    ...variants,
  ];
}
