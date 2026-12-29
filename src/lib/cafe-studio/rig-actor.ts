import {
  type AnimationAction,
  AnimationMixer,
  BackSide,
  Bone,
  type BufferGeometry,
  Color,
  DoubleSide,
  FrontSide,
  type Frustum,
  Group,
  type IUniform,
  LoopOnce,
  LoopRepeat,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import {
  createMaterial,
  isSolid,
  OUTLINE_COLOR,
  OUTLINE_WIDTH,
  type OutlineUniforms,
  renderOrder,
} from "@/lib/cafe-studio/batch";
import type { EffectUniforms } from "@/lib/cafe-studio/effect-material";
import { FloatingHalo } from "@/lib/cafe-studio/floating-halo";
import {
  nodeName,
  type Rig,
  type RigMotion,
  type RigPart,
} from "@/lib/cafe-studio/rig";
import { SUN_DIRECTION } from "@/lib/cafe-studio/room-space";
import studentFragment from "@/lib/cafe-studio/shaders/student.frag.glsl";
import studentVertex from "@/lib/cafe-studio/shaders/student.vert.glsl";
import { SpringBones } from "@/lib/cafe-studio/spring-bones";
import type {
  HaloGlow,
  ModelRigPart,
  ShadeLayer,
} from "@/lib/game-data/contract";

const FADE_SECONDS = 0.25;
const BROW_LIFT = 0.08;
const DEFAULT_OUTLINE_TINT = "#665566";

const DEFAULT_LAYERS: ShadeLayer[] = [
  {
    tint: [
      0.7,
      0.65,
      0.75,
    ],
    threshold: 0.5,
    edge: 0,
  },
];

const BRIGHTNESS = 1.08;

/** `roomWidth` is in the room's units, and `maxWidth` in pixels. */
const STUDENT_OUTLINE = {
  roomWidth: 0.0035,
  maxWidth: 4,
};

const ROOM_OUTLINE = {
  roomWidth: 0,
  maxWidth: 0,
};

/** From above, so that noses and cheeks don't cast odd shapes. */
const FACE_LIGHT_DIRECTION = new Vector3(0, 1, 0);
const FACE_THRESHOLD = 0.2;

// Around the head. The animations of walking students reach up to 1.9.
const STUDENT_RADIUS = 2.5;

type FaceUniforms = {
  mouthTile: IUniform<Vector2>;
  mouthFlipped: IUniform<boolean>;
};

type ShownPart = {
  node: number;
  meshes: Mesh<BufferGeometry, Material>[];
  opacity: number;
  isBlended: boolean;
};

type PlayOptions = {
  once?: boolean;
  fade?: boolean;
};

function toColor(tint: number[] | undefined, fallback: string) {
  return tint
    ? new Color(...(tint.slice(0, 3) as Parameters<Color["set"]>))
    : new Color(fallback);
}

function setOpacity(material: Material, opacity: number, isBlended: boolean) {
  if (material instanceof ShaderMaterial) {
    const { opacity: own, tint } = material.uniforms;

    if (own) {
      own.value = opacity;
    } else {
      tint.value.w = opacity;
    }
  } else {
    material.opacity = opacity;
  }

  const isTransparent = isBlended || opacity < 1;

  if (material.transparent !== isTransparent) {
    material.transparent = isTransparent;
    material.needsUpdate = true;
  }
}

function opacityAt(
  keys: NonNullable<RigMotion["fades"]>[number][1],
  time: number,
) {
  const next = keys.findIndex(([seconds]) => seconds >= time);

  if (next === -1) {
    return keys[keys.length - 1][1];
  }

  const [to, opacity] = keys[next];

  if (next === 0) {
    return opacity;
  }

  const [from, before] = keys[next - 1];

  return MathUtils.mapLinear(time, from, to, before, opacity);
}

function isShaded({ shading }: ModelRigPart) {
  return shading === "body" || shading === "face";
}

function shadeUniforms({ info, mask, shine }: RigPart) {
  const layers = info.layers ?? DEFAULT_LAYERS;
  const isFace = info.shading === "face";

  return {
    layers: {
      value: layers.map(({ tint, threshold, edge }) => ({
        tint: new Vector3(...tint),
        threshold: isFace ? FACE_THRESHOLD : threshold,
        edge: isFace ? 0 : edge,
      })),
    },
    lightDirection: {
      value: isFace ? FACE_LIGHT_DIRECTION : SUN_DIRECTION,
    },
    mask: {
      value: mask,
    },
    maskStrength: {
      value: info.mask?.strength ?? 0,
    },
    shine: {
      value: shine,
    },
    shineStrength: {
      value: info.shine?.strength ?? 0,
    },
  };
}

function glowUniforms({ color, near, strictness }: HaloGlow) {
  return {
    glowColor: {
      value: new Vector3(...color),
    },
    glowNear: {
      value: new Vector3(...near),
    },
    glowStrictness: {
      value: strictness,
    },
  };
}

/**
 * Three measures skinned meshes in the first pose it draws, so they're culled by the reach of the
 * whole rig instead. Their own bounds still sort the transparent ones.
 */
class RigMesh extends SkinnedMesh<BufferGeometry, Material> {
  private readonly worldReach = new Sphere();

  constructor(
    geometry: BufferGeometry,
    material: Material,
    private readonly reach: Sphere,
  ) {
    super(geometry, material);
  }

  intersectsFrustum(frustum: Frustum) {
    this.worldReach.copy(this.reach).applyMatrix4(this.matrixWorld);

    return frustum.intersectsSphere(this.worldReach);
  }
}

export class RigActor {
  readonly root = new Group();

  private readonly nodes: Bone[];
  private readonly nodeIndex: ReadonlyMap<number, number>;
  private readonly parts: ShownPart[] = [];
  private readonly faded = new Set<ShownPart>();
  private readonly materials: Material[] = [];
  private readonly skeleton: Skeleton | null;
  private readonly head: Bone;
  private readonly reach = new Sphere(new Vector3(), STUDENT_RADIUS);
  private readonly skinnedMeshes: RigMesh[] = [];
  private readonly mixer: AnimationMixer;

  private readonly face: FaceUniforms = {
    mouthTile: {
      value: new Vector2(),
    },
    mouthFlipped: {
      value: false,
    },
  };

  private readonly halo: FloatingHalo | null;
  private readonly springs: SpringBones;

  private action: AnimationAction | null = null;
  private motion: RigMotion | null = null;
  private isCulled = false;

  constructor(
    readonly rig: Rig,
    private readonly outline: OutlineUniforms,
    private readonly effects: EffectUniforms,
  ) {
    const { header } = rig;

    this.nodes = header.nodes.map(({ id, position, rotation, scale }) => {
      const node = new Bone();

      node.name = nodeName(id);
      node.position.set(...position);
      node.quaternion.set(...rotation);
      node.scale.set(...scale);

      return node;
    });

    this.nodeIndex = new Map(
      header.nodes.map(({ id }, index) => [
        id,
        index,
      ]),
    );

    header.nodes.forEach(({ parent }, index) => {
      const owner = parent === null ? this.root : this.nodes[parent];

      owner.add(this.nodes[index]);
    });

    this.root.updateMatrixWorld(true);
    this.head = this.nodes[header.student?.head ?? 0];
    this.springs = new SpringBones(this.root, header, this.nodes);

    const { joints, inverseBinds } = rig.skin;

    this.skeleton =
      joints.length > 0
        ? new Skeleton(
            joints.map((joint) => this.nodes[joint]),
            inverseBinds,
          )
        : null;

    for (const part of rig.parts) {
      this.addPart(part);
    }

    const motion = header.student?.haloMotion;

    this.halo = motion
      ? new FloatingHalo(this.root, this.nodes[motion.node], motion)
      : null;

    this.mixer = new AnimationMixer(this.root);
    this.showNodes(0);
    this.moveMouth(0);
  }

  get time() {
    return this.action?.time ?? 0;
  }

  play(motion: RigMotion, { once = false, fade = true }: PlayOptions = {}) {
    const next = this.mixer.clipAction(motion.clip);
    const previous = this.action;

    if (next === previous && fade && !once) {
      return;
    }

    // Three saves the pose it's in as the one that bones go back to
    this.springs.restore();
    this.halo?.restore();

    if (!fade) {
      this.mixer.stopAllAction();
      this.halo?.reset();
      this.springs.reset();
    }

    next.reset();
    next.setLoop(once ? LoopOnce : LoopRepeat, Number.POSITIVE_INFINITY);
    next.clampWhenFinished = once;
    next.play();

    if (fade && previous && previous !== next) {
      next.crossFadeFrom(previous, FADE_SECONDS, false);
    }

    this.action = next;
    this.motion = motion;
  }

  update(delta: number) {
    this.springs.restore();
    this.halo?.restore();
    this.mixer.update(delta);
    this.springs.update(delta);
    this.halo?.update(delta);

    if (this.isCulled) {
      this.root.worldToLocal(this.head.getWorldPosition(this.reach.center));
    }

    this.showNodes(this.time);
    this.fadeParts(this.time);
    this.moveMouth(this.time);
  }

  /** Only for walking students, since some furniture moves parts of them far away. */
  setFrustumCulling(isCulled: boolean) {
    this.isCulled = isCulled;

    for (const mesh of this.skinnedMeshes) {
      mesh.frustumCulled = isCulled;
    }
  }

  headPosition(target: Vector3) {
    return target.setFromMatrixPosition(this.head.matrixWorld);
  }

  dispose() {
    this.root.removeFromParent();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);

    this.skeleton?.dispose();

    for (const material of this.materials) {
      material.dispose();
    }
  }

  private addPart(part: RigPart) {
    const { info, geometry } = part;
    const isRoom = info.shading === "room";

    const material = isRoom
      ? createMaterial(part, "piece", null, this.effects)
      : this.studentMaterial(part);

    const body = this.createMesh(part, material);

    const isLit = isSolid(info) && !info.interior && (isRoom || isShaded(info));

    body.castShadow = isLit;
    body.receiveShadow = isRoom && isSolid(info);

    const hasOutline =
      geometry.hasAttribute("outlineNormal") && info.kind === "opaque";

    this.parts.push({
      node: info.node,
      meshes: [
        body,
        ...(hasOutline
          ? [
              this.createMesh(part, this.outlineMaterial(part)),
            ]
          : []),
      ],
      opacity: info.effect?.opacity ?? info.color[3],
      isBlended: material.transparent,
    });
  }

  private createMesh(part: RigPart, material: Material) {
    this.materials.push(material);

    const mesh = part.info.joints
      ? this.createSkinnedMesh(part, material)
      : this.createRigidMesh(part, material);

    mesh.renderOrder = renderOrder(part, "piece");

    return mesh;
  }

  private createRigidMesh({ info, geometry }: RigPart, material: Material) {
    const mesh = new Mesh(geometry, material);

    this.nodes[info.node].add(mesh);

    return mesh;
  }

  private createSkinnedMesh({ geometry }: RigPart, material: Material) {
    const mesh = new RigMesh(geometry, material, this.reach);

    mesh.frustumCulled = false;
    this.skinnedMeshes.push(mesh);

    // Only the bones move it, not the node it's in
    this.root.add(mesh);

    if (this.skeleton) {
      mesh.bind(this.skeleton, new Matrix4());
    }

    return mesh;
  }

  private studentMaterial(part: RigPart) {
    const { info, texture } = part;
    const { mouths, header } = this.rig;
    const face = header.student?.face;
    const hasMouths = info.shading === "features" && mouths && face;
    const isBlended = info.kind === "blend" || info.kind === "glow";
    const hasShade = isShaded(info);
    const [r, g, b, a] = info.color;
    const brightness = info.shading === "flat" ? 1 : BRIGHTNESS;

    return new ShaderMaterial({
      vertexShader: studentVertex,
      fragmentShader: studentFragment,
      side: info.doubleSided ? DoubleSide : FrontSide,
      transparent: isBlended || info.shading === "features",
      depthWrite: !isBlended,
      defines: {
        ...(texture && {
          HAS_MAP: "",
        }),
        ...(isBlended && {
          BLENDED: "",
        }),
        ...(hasMouths && {
          HAS_MOUTHS: "",
        }),
        ...(hasShade && {
          LAYERS: (info.layers ?? DEFAULT_LAYERS).length,
        }),
        ...(hasShade &&
          part.mask && {
            HAS_MASK: "",
          }),
        ...(hasShade &&
          part.shine && {
            HAS_SHINE: "",
          }),
        ...(info.glow && {
          HAS_GLOW: "",
        }),
      },
      uniforms: {
        map: {
          value: texture,
        },
        tint: {
          value: new Vector4(r * brightness, g * brightness, b * brightness, a),
        },
        lift: {
          value: info.shading === "brow" ? BROW_LIFT : 0,
        },
        ...(hasShade && shadeUniforms(part)),
        ...(info.glow && glowUniforms(info.glow)),
        ...(hasMouths && {
          ...this.face,
          mouths: {
            value: mouths,
          },
          mouthScale: {
            value: face.scale,
          },
        }),
      },
    });
  }

  private outlineMaterial({ info, texture }: RigPart) {
    const isRoom = info.shading === "room";
    const { roomWidth, maxWidth } = isRoom ? ROOM_OUTLINE : STUDENT_OUTLINE;

    const tint = isRoom
      ? new Color(OUTLINE_COLOR)
      : toColor(info.outlineTint, DEFAULT_OUTLINE_TINT);

    return new ShaderMaterial({
      vertexShader: studentVertex,
      fragmentShader: studentFragment,
      side: BackSide,
      defines: {
        OUTLINE: "",
        ...(info.outlined && {
          USE_OUTLINE_WIDTH: "",
        }),
        ...(texture &&
          !isRoom && {
            HAS_MAP: "",
          }),
      },
      uniforms: {
        ...this.outline,
        map: {
          value: texture,
        },
        tint: {
          value: new Vector4(tint.r, tint.g, tint.b, 1),
        },
        lift: {
          value: 0,
        },
        width: {
          value: OUTLINE_WIDTH,
        },
        roomWidth: {
          value: roomWidth,
        },
        maxWidth: {
          value: maxWidth,
        },
      },
    });
  }

  private showNodes(time: number) {
    const shown = this.rig.header.nodes.map(({ hidden }) => !hidden);

    for (const [seconds, nodeId, isShown] of this.motion?.shown ?? []) {
      const node = this.nodeIndex.get(nodeId);

      if (node !== undefined && seconds <= time) {
        shown[node] = isShown;
      }
    }

    this.rig.header.nodes.forEach(({ parent }, node) => {
      shown[node] &&= parent === null || shown[parent];
    });

    for (const { node, meshes } of this.parts) {
      for (const mesh of meshes) {
        mesh.visible = shown[node];
      }
    }
  }

  private fadeParts(time: number) {
    const { fades } = this.motion ?? {};

    if (!fades && this.faded.size === 0) {
      return;
    }

    for (const part of this.parts) {
      const { id } = this.rig.header.nodes[part.node];
      const keys = fades?.find(([nodeId]) => nodeId === id)?.[1];

      if (!keys && !this.faded.has(part)) {
        continue;
      }

      const opacity = keys ? opacityAt(keys, time) : part.opacity;

      for (const mesh of part.meshes) {
        mesh.visible &&= opacity > 0;

        setOpacity(mesh.material, opacity, part.isBlended);
      }

      if (keys) {
        this.faded.add(part);
      } else {
        this.faded.delete(part);
      }
    }
  }

  private moveMouth(time: number) {
    const face = this.rig.header.student?.face;

    if (!face) {
      return;
    }

    const current = this.motion?.mouths?.findLast(
      ([seconds]) => seconds <= time,
    );

    const [, tile, isFlipped] = current ?? [
      0,
      null,
      false,
    ];

    this.face.mouthFlipped.value = isFlipped;

    if (tile === null) {
      this.face.mouthTile.value.set(...face.usual);
    } else {
      this.face.mouthTile.value.set(
        (tile % 100) / face.columns,
        Math.floor(tile / 100) / face.rows,
      );
    }
  }
}
