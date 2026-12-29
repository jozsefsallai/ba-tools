import {
  type AnimationAction,
  AnimationMixer,
  BackSide,
  Bone,
  Color,
  DoubleSide,
  FrontSide,
  Group,
  type IUniform,
  LoopOnce,
  LoopRepeat,
  type Material,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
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
} from "@/lib/cafe-planner/batch";
import { FloatingHalo } from "@/lib/cafe-planner/floating-halo";
import {
  nodeName,
  type Rig,
  type RigMotion,
  type RigPart,
} from "@/lib/cafe-planner/rig";
import { SUN_DIRECTION } from "@/lib/cafe-planner/room-space";
import studentFragment from "@/lib/cafe-planner/shaders/student.frag.glsl";
import studentVertex from "@/lib/cafe-planner/shaders/student.vert.glsl";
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

type FaceUniforms = {
  mouthTile: IUniform<Vector2>;
  mouthFlipped: IUniform<boolean>;
};

type ShownPart = {
  node: number;
  meshes: Mesh[];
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

export class RigActor {
  readonly root = new Group();

  private readonly nodes: Bone[];
  private readonly nodeIndex: ReadonlyMap<number, number>;
  private readonly parts: ShownPart[] = [];
  private readonly materials: Material[] = [];
  private readonly skeletons: Skeleton[] = [];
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

  private action: AnimationAction | null = null;
  private motion: RigMotion | null = null;

  constructor(
    readonly rig: Rig,
    private readonly outline: OutlineUniforms,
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

    if (!fade) {
      this.mixer.stopAllAction();
      this.halo?.reset();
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
    this.mixer.update(delta);
    this.halo?.update(delta);
    this.showNodes(this.time);
    this.moveMouth(this.time);
  }

  headPosition(target: Vector3) {
    const head = this.nodes[this.rig.header.student?.head ?? 0];

    return target.setFromMatrixPosition(head.matrixWorld);
  }

  dispose() {
    this.root.removeFromParent();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);

    for (const disposable of [
      ...this.materials,
      ...this.skeletons,
    ]) {
      disposable.dispose();
    }
  }

  private addPart(part: RigPart) {
    const { info, geometry } = part;
    const isRoom = info.shading === "room";

    const material = isRoom
      ? createMaterial(part, "piece", null)
      : this.studentMaterial(part);

    const skeleton = info.joints
      ? new Skeleton(
          info.joints.map((joint) => this.nodes[joint]),
          part.inverseBinds,
        )
      : null;

    if (skeleton) {
      this.skeletons.push(skeleton);
    }

    const body = this.createMesh(part, material, skeleton);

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
              this.createMesh(part, this.outlineMaterial(part), skeleton),
            ]
          : []),
      ],
    });
  }

  private createMesh(
    part: RigPart,
    material: Material,
    skeleton: Skeleton | null,
  ) {
    this.materials.push(material);

    const mesh = skeleton
      ? new SkinnedMesh(part.geometry, material)
      : new Mesh(part.geometry, material);

    // The bounds are the ones of the model at rest
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder(part, "piece");

    if (skeleton && mesh instanceof SkinnedMesh) {
      // Only the bones move it, not the node it's in
      this.root.add(mesh);
      mesh.bind(skeleton, new Matrix4());
    } else {
      this.nodes[part.info.node].add(mesh);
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
