import {
  AdditiveBlending,
  AlwaysStencilFunc,
  BackSide,
  Color,
  DoubleSide,
  EqualStencilFunc,
  FrontSide,
  InstancedBufferAttribute,
  InstancedMesh,
  type IUniform,
  type Material,
  type Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NotEqualStencilFunc,
  type Object3D,
  ReplaceStencilOp,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import {
  createEffectMaterial,
  type EffectUniforms,
  isScrolling,
} from "@/lib/cafe-studio/effect-material";
import type { Model, ModelPart } from "@/lib/cafe-studio/model";
import outlineFragment from "@/lib/cafe-studio/shaders/outline.frag.glsl";
import outlineVertex from "@/lib/cafe-studio/shaders/outline.vert.glsl";
import tintFragment from "@/lib/cafe-studio/shaders/tint.frag.glsl";
import tintVertex from "@/lib/cafe-studio/shaders/tint.vert.glsl";
import tintParsFragment from "@/lib/cafe-studio/shaders/tint-pars.frag.glsl";
import tintParsVertex from "@/lib/cafe-studio/shaders/tint-pars.vert.glsl";
import type { CafeModelPart } from "@/lib/game-data/contract";

const HOLE_STENCIL = 1;
const CUTOUT_THRESHOLD = 0.5;
export const OUTLINE_COLOR = "#2b2430";
export const OUTLINE_WIDTH = 1.1;

// Holes come first, then what's inside them, then the room around them
const ORDER_HOLE = -30;
const ORDER_INTERIOR = -20;
const ORDER_ROOM = -10;
const ORDER_PIECE = 0;

// After the water that foam and steam are on
const ORDER_EFFECT = 1;

/** `room` is what holes open: tiles, walls and rugs. */
export type BatchRole = "room" | "piece";

export type BatchInstance = {
  key: string | null;
  matrix: Matrix4;
  highlighted: boolean;
};

type PartMeshes = {
  body: InstancedMesh;
  outline: InstancedMesh | null;
};

type DrawnPart = Pick<ModelPart, "info" | "texture" | "effectTextures">;

export type OutlineUniforms = {
  resolution: IUniform<Vector2>;
};

/** What highlighted pieces are tinted with, from the usual colors to `color * scale + offset`. */
type TintUniforms = {
  tintStrength: IUniform<number>;
  tintScale: IUniform<Vector3>;
  tintOffset: IUniform<Vector3>;
};

export function createOutlineUniforms(): OutlineUniforms {
  return {
    resolution: {
      value: new Vector2(1, 1),
    },
  };
}

export function createTintUniforms(): TintUniforms {
  return {
    tintStrength: {
      value: 0,
    },
    tintScale: {
      value: new Vector3(1, 1, 1),
    },
    tintOffset: {
      value: new Vector3(),
    },
  };
}

function addTint(material: Material, uniforms: TintUniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader =
      tintParsVertex +
      shader.vertexShader.replace("void main() {", `$&\n${tintVertex}`);

    shader.fragmentShader =
      tintParsFragment +
      shader.fragmentShader.replace(
        "#include <colorspace_fragment>",
        `$&\n${tintFragment}`,
      );
  };
}

export function createOutlineMaterial(
  uniforms: OutlineUniforms,
  tint: TintUniforms,
) {
  const material = new ShaderMaterial({
    vertexShader: outlineVertex,
    fragmentShader: outlineFragment,
    side: BackSide,
    uniforms: {
      ...uniforms,
      width: {
        value: OUTLINE_WIDTH,
      },
      color: {
        value: new Color(OUTLINE_COLOR),
      },
    },
  });

  addTint(material, tint);

  return material;
}

function stencilOf({ info }: Pick<DrawnPart, "info">, role: BatchRole) {
  if (info.kind === "hole") {
    return {
      stencilWrite: true,
      stencilRef: HOLE_STENCIL,
      stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp,
    } as const;
  }

  if (info.interior || role === "room") {
    return {
      // Three only tests the stencil of materials that "write" it
      stencilWrite: true,
      stencilRef: HOLE_STENCIL,
      stencilFunc: info.interior ? EqualStencilFunc : NotEqualStencilFunc,
    } as const;
  }

  return {};
}

export function createMaterial(
  part: DrawnPart,
  role: BatchRole,
  tint: TintUniforms | null,
  effects: EffectUniforms,
): Material {
  const { info, texture } = part;
  const stencil = stencilOf(part, role);

  if (info.kind === "hole") {
    return new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      side: DoubleSide,
      ...stencil,
    });
  }

  if (info.effect) {
    const material = createEffectMaterial(part, info.effect, effects);

    return Object.assign(material, stencil);
  }

  const [r, g, b, a] = info.color;

  if (info.kind === "glow") {
    return new MeshBasicMaterial({
      map: texture,
      color: new Color(r, g, b),
      side: info.doubleSided ? DoubleSide : FrontSide,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      ...stencil,
    });
  }

  const material = new MeshLambertMaterial({
    map: texture,
    color: new Color(r, g, b),
    side: info.doubleSided ? DoubleSide : FrontSide,
    alphaTest: info.kind === "cutout" ? CUTOUT_THRESHOLD : 0,
    transparent: info.kind === "blend",
    depthWrite: info.kind !== "blend",
    opacity: a,
    ...stencil,
  });

  if (tint) {
    addTint(material, tint);
  }

  return material;
}

export function isSolid({ kind }: Pick<CafeModelPart, "kind">) {
  return kind === "opaque" || kind === "cutout";
}

export function renderOrder(
  { info }: Pick<DrawnPart, "info">,
  role: BatchRole,
) {
  if (info.kind === "hole") {
    return ORDER_HOLE;
  }

  if (info.interior) {
    return ORDER_INTERIOR;
  }

  if (info.effect) {
    return ORDER_EFFECT;
  }

  return role === "room" ? ORDER_ROOM : ORDER_PIECE;
}

export class ModelBatch {
  private readonly materials: Material[];
  private parts: PartMeshes[] = [];
  private capacity = 0;
  private keys: (string | null)[] = [];
  private highlight = new InstancedBufferAttribute(new Float32Array(0), 1);

  constructor(
    private readonly model: Model,
    private readonly role: BatchRole,
    private readonly outline: ShaderMaterial | null,
    tint: TintUniforms,
    effects: EffectUniforms,
    private readonly parent: Object3D,
  ) {
    this.materials = model.parts.map((part) =>
      createMaterial(part, role, tint, effects),
    );
  }

  get isScrolling() {
    return this.model.parts.some(({ info }) => isScrolling(info));
  }

  get pickable() {
    return this.keys.some((key) => key !== null)
      ? this.parts.map(({ body }) => body)
      : [];
  }

  keyOf(instance: number) {
    return this.keys[instance] ?? null;
  }

  set(instances: BatchInstance[]) {
    if (instances.length > this.capacity) {
      this.grow(Math.max(instances.length, this.capacity * 2));
    }

    this.keys = instances.map(({ key }) => key);

    instances.forEach(({ highlighted }, index) => {
      this.highlight.setX(index, highlighted ? 1 : 0);
    });

    this.highlight.needsUpdate = true;

    for (const { body, outline } of this.parts) {
      for (const mesh of outline
        ? [
            body,
            outline,
          ]
        : [
            body,
          ]) {
        mesh.count = instances.length;

        instances.forEach(({ matrix }, index) => {
          mesh.setMatrixAt(index, matrix);
        });

        mesh.instanceMatrix.needsUpdate = true;
      }

      // Three doesn't update the bounds by itself, and both drawing and raycasts rely on them
      body.computeBoundingSphere();

      if (outline) {
        outline.boundingSphere = body.boundingSphere;
      }
    }
  }

  dispose() {
    this.removeMeshes();

    for (const material of this.materials) {
      material.dispose();
    }
  }

  private removeMeshes() {
    for (const { body, outline } of this.parts) {
      body.removeFromParent();
      body.dispose();
      outline?.removeFromParent();
      outline?.dispose();
    }

    this.parts = [];
  }

  private createMesh(part: ModelPart, material: Material) {
    const mesh = new InstancedMesh(part.geometry, material, this.capacity);

    this.parent.add(mesh);

    return mesh;
  }

  private grow(capacity: number) {
    this.removeMeshes();
    this.capacity = capacity;
    this.highlight = new InstancedBufferAttribute(
      new Float32Array(capacity),
      1,
    );

    this.parts = this.model.parts.map((part, index) => {
      const body = this.createMesh(part, this.materials[index]);
      const solid = isSolid(part.info);

      part.geometry.setAttribute("highlight", this.highlight);
      body.renderOrder = renderOrder(part, this.role);
      body.castShadow = this.role === "piece" && solid && !part.info.interior;
      body.receiveShadow = solid;

      if (!this.outline || !part.geometry.hasAttribute("outlineNormal")) {
        return {
          body,
          outline: null,
        };
      }

      return {
        body,
        outline: this.createMesh(part, this.outline),
      };
    });
  }
}
