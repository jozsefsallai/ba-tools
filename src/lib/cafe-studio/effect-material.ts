import {
  AddEquation,
  Color,
  CustomBlending,
  DoubleSide,
  DstColorFactor,
  FrontSide,
  type IUniform,
  NormalBlending,
  OneFactor,
  OneMinusSrcColorFactor,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector4,
  ZeroFactor,
} from "three";
import effectFragment from "@/lib/cafe-studio/shaders/effect.frag.glsl";
import effectVertex from "@/lib/cafe-studio/shaders/effect.vert.glsl";
import type { TextureContent } from "@/lib/cafe-studio/textures";
import type {
  CafeModelPart,
  EffectAxes,
  EffectTexture,
  ModelEffect,
} from "@/lib/game-data/contract";

const BLENDINGS = {
  mix: {
    blending: NormalBlending,
  },
  // Added up in sRGB, light would be far too bright. This is close to adding it up in linear
  // colors, as the game does.
  add: {
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcColorFactor,
  },
  multiply: {
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: DstColorFactor,
    blendDst: ZeroFactor,
  },
} as const;

const CLAMPS: Record<
  EffectAxes,
  [
    number,
    number,
  ]
> = {
  u: [
    1,
    0,
  ],
  v: [
    0,
    1,
  ],
  both: [
    1,
    1,
  ],
};

export type EffectUniforms = {
  time: IUniform<number>;
};

export type EffectTextures = {
  mask: Texture | null;
  distortion: Texture | null;
};

type EffectPart = {
  info: Pick<CafeModelPart, "color" | "doubleSided">;
  texture: Texture | null;
  effectTextures: EffectTextures;
};

export function createEffectUniforms(): EffectUniforms {
  return {
    time: {
      value: 0,
    },
  };
}

export function effectTextureNames(
  { effect }: Pick<CafeModelPart, "effect">,
  content: TextureContent,
) {
  return [
    effect?.mask,
    effect?.distortion,
  ].flatMap((own) =>
    own && (own.isLinear ? "numbers" : "colors") === content
      ? [
          own.texture,
        ]
      : [],
  );
}

export function isScrolling({ effect }: Pick<CafeModelPart, "effect">) {
  return Boolean(
    effect?.speed || effect?.mask?.speed || effect?.distortion?.speed,
  );
}

export function pickEffectTextures(
  { effect }: Pick<CafeModelPart, "effect">,
  textures: ReadonlyMap<string, Texture>,
): EffectTextures {
  return {
    mask: textures.get(effect?.mask?.texture ?? "") ?? null,
    distortion: textures.get(effect?.distortion?.texture ?? "") ?? null,
  };
}

function transformOf({ scale, offset }: EffectTexture) {
  return new Vector4(...scale, ...offset);
}

function speedOf({ speed }: Pick<EffectTexture, "speed">) {
  return new Vector2(...(speed ?? []));
}

function clampsOf({ clamped }: Pick<EffectTexture, "clamped">) {
  return new Vector2(...(clamped ? CLAMPS[clamped] : []));
}

export function createEffectMaterial(
  { info, texture, effectTextures }: EffectPart,
  effect: ModelEffect,
  uniforms: EffectUniforms,
) {
  const { mask, distortion } = effect;
  const [r, g, b] = info.color;

  return new ShaderMaterial({
    vertexShader: effectVertex,
    fragmentShader: effectFragment,
    side: info.doubleSided ? DoubleSide : FrontSide,
    transparent: true,
    depthWrite: false,
    ...BLENDINGS[effect.blending],
    defines: {
      ...(effect.blending === "add" && {
        ADDS: "",
      }),
      ...(effect.blending === "multiply" && {
        MULTIPLIES: "",
      }),
      ...(texture && {
        HAS_MAP: "",
      }),
      ...(effect.usesAlpha && {
        USES_ALPHA: "",
      }),
      ...(effect.cutoff && {
        HAS_CUTOFF: "",
      }),
      ...(mask && {
        HAS_MASK: "",
      }),
      ...(distortion && {
        HAS_DISTORTION: "",
      }),
      ...(distortion?.movesMask && {
        MOVES_MASK: "",
      }),
    },
    uniforms: {
      ...uniforms,
      tint: {
        value: new Color(r, g, b),
      },
      opacity: {
        value: effect.opacity,
      },
      cutoff: {
        value: effect.cutoff ?? 0,
      },
      map: {
        value: texture,
      },
      speed: {
        value: speedOf(effect),
      },
      clamps: {
        value: clampsOf(effect),
      },
      ...(mask && {
        mask: {
          value: effectTextures.mask,
        },
        maskTransform: {
          value: transformOf(mask),
        },
        maskSpeed: {
          value: speedOf(mask),
        },
        maskClamps: {
          value: clampsOf(mask),
        },
      }),
      ...(distortion && {
        distortion: {
          value: effectTextures.distortion,
        },
        distortionTransform: {
          value: transformOf(distortion),
        },
        distortionSpeed: {
          value: speedOf(distortion),
        },
        distortionClamps: {
          value: clampsOf(distortion),
        },
        distortionStrength: {
          value: new Vector2(...distortion.strength),
        },
      }),
    },
  });
}
