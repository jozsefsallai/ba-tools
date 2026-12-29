import {
  AnimationClip,
  BufferAttribute,
  type BufferGeometry,
  type KeyframeTrack,
  Matrix4,
  QuaternionKeyframeTrack,
  type Texture,
  VectorKeyframeTrack,
} from "three";
import {
  type EffectTextures,
  effectTextureNames,
  pickEffectTextures,
} from "@/lib/cafe-studio/effect-material";
import { NO_EFFECT_TEXTURES, readGeometry } from "@/lib/cafe-studio/model";
import { dequantize, PackedFile } from "@/lib/cafe-studio/packed-file";
import type { TextureLibrary } from "@/lib/cafe-studio/textures";
import type {
  CafeInteractionHeader,
  ModelAnimation,
  ModelRigHeader,
  ModelRigPart,
  StudentAnimationHeader,
} from "@/lib/game-data/contract";
import type { ModelAssets } from "@/lib/model-assets";

const FRAME_RATE = 30;
const MAX_KEPT_ANIMATIONS = 60;

const ROTATION_MIN = [
  -1,
  -1,
  -1,
  -1,
];

const ROTATION_SIZE = [
  2,
  2,
  2,
  2,
];

export type RigPart = {
  info: ModelRigPart;
  geometry: BufferGeometry;
  texture: Texture | null;
  mask: Texture | null;
  shine: Texture | null;
  effectTextures: EffectTextures;
};

type RigSkin = {
  /** Indices in the header's nodes. */
  joints: number[];
  inverseBinds: Matrix4[];
};

export type RigMotion = Pick<ModelAnimation, "shown" | "mouths" | "fades"> & {
  clip: AnimationClip;
};

export type Rig = {
  header: ModelRigHeader;
  parts: RigPart[];
  skin: RigSkin;
  mouths: Texture | null;
};

export type Interaction = {
  header: CafeInteractionHeader;
  /** In the order of the header's actors. */
  motions: RigMotion[];
};

type SharedRig = {
  users: number;
  loading: Promise<Rig>;
};

export function nodeName(id: number) {
  return `node${id}`;
}

function readTrack(
  nodeId: number,
  property: ModelAnimation["tracks"][number][1],
  times: Float32Array,
  packed: Uint16Array,
  bounds: Float32Array,
): KeyframeTrack {
  const name = nodeName(nodeId);

  if (property === "rotation") {
    const { values } = dequantize(packed, 4, ROTATION_MIN, ROTATION_SIZE);

    return new QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
  }

  const { values } = dequantize(
    packed,
    3,
    bounds.subarray(0, 3),
    bounds.subarray(3, 6),
  );

  return new VectorKeyframeTrack(`${name}.${property}`, times, values);
}

function componentsOf(property: ModelAnimation["tracks"][number][1]) {
  return property === "rotation" ? 4 : 3;
}

function readMotion(
  file: PackedFile<unknown>,
  { duration, tracks, shown, mouths, fades }: ModelAnimation,
): RigMotion {
  const keyCount = tracks.reduce((sum, [, , count]) => sum + count, 0);
  const bounded = tracks.filter(([, property]) => property !== "rotation");

  const valueCount = tracks.reduce(
    (sum, [, property, count]) => sum + count * componentsOf(property),
    0,
  );

  const steps = file.uint16(keyCount);
  const bounds = file.float32(bounded.length * 6);
  const values = file.uint16(valueCount);

  let key = 0;
  let bound = 0;
  let value = 0;

  const read = tracks.map(([nodeId, property, count]) => {
    let frame = 0;

    const times = Float32Array.from(
      steps.subarray(key, key + count),
      (step) => {
        frame += step;

        return frame / FRAME_RATE;
      },
    );

    const length = count * componentsOf(property);
    const packed = values.subarray(value, value + length);
    const ownBounds = bounds.subarray(bound, bound + 6);

    key += count;
    value += length;
    bound += property === "rotation" ? 0 : 6;

    return readTrack(nodeId, property, times, packed, ownBounds);
  });

  return {
    clip: new AnimationClip("", duration, read),
    shown,
    mouths,
    fades,
  };
}

/** Most parts list the same joints. Merged, each is only computed once a frame. */
class SkinBuilder {
  readonly skin: RigSkin = {
    joints: [],
    inverseBinds: [],
  };

  private readonly known = new Map<string, number>();

  add(joint: number, inverseBind: Float32Array) {
    const key = `${joint}:${inverseBind.join()}`;
    const known = this.known.get(key);

    if (known !== undefined) {
      return known;
    }

    const index = this.skin.joints.length;

    this.skin.joints.push(joint);
    this.skin.inverseBinds.push(new Matrix4().fromArray(inverseBind));
    this.known.set(key, index);

    return index;
  }
}

function readPart(
  file: PackedFile<unknown>,
  info: ModelRigPart,
  skin: SkinBuilder,
  hasFurnitureOutlines: boolean,
): RigPart {
  const { vertexCount, joints } = info;

  const isOutlined =
    info.outlined === true ||
    (hasFurnitureOutlines && info.shading === "room" && !info.interior);

  const geometry = readGeometry(file, info, info, isOutlined);

  if (joints) {
    const ownIndices = file.uint8(vertexCount * 4);

    geometry.setAttribute(
      "skinWeight",
      new BufferAttribute(file.uint8(vertexCount * 4), 4, true),
    );

    const matrices = file.float32(joints.length * 16);

    const sharedIndices = joints.map((joint, index) =>
      skin.add(joint, matrices.subarray(index * 16, (index + 1) * 16)),
    );

    geometry.setAttribute(
      "skinIndex",
      new BufferAttribute(
        Uint16Array.from(ownIndices, (index) => sharedIndices[index] ?? 0),
        4,
      ),
    );
  }

  if (info.outlined) {
    geometry.setAttribute(
      "outlineWidth",
      new BufferAttribute(file.uint8(vertexCount), 1, true),
    );
  }

  return {
    info,
    geometry,
    texture: null,
    mask: null,
    shine: null,
    effectTextures: NO_EFFECT_TEXTURES,
  };
}

function textureNames({ parts, student }: ModelRigHeader) {
  return [
    ...parts.flatMap(({ texture }) => texture ?? []),
    ...parts.flatMap((part) => effectTextureNames(part, "colors")),
    ...(student?.face
      ? [
          student.face.mouths,
        ]
      : []),
  ];
}

function numberTextureNames({ parts }: ModelRigHeader) {
  return parts.flatMap((part) => [
    ...(part.mask
      ? [
          part.mask.texture,
        ]
      : []),
    ...(part.shine
      ? [
          part.shine.texture,
        ]
      : []),
    ...effectTextureNames(part, "numbers"),
  ]);
}

function loadOnce<Item>(
  items: Map<string, Promise<Item>>,
  name: string,
  load: () => Promise<Item>,
) {
  const known = items.get(name);

  if (known) {
    return known;
  }

  const loading = load();

  items.set(name, loading);
  loading.catch(() => items.delete(name));

  if (items.size > MAX_KEPT_ANIMATIONS) {
    const [oldest] = items.keys();

    items.delete(oldest);
  }

  return loading;
}

export class RigLibrary {
  private readonly rigs = new Map<string, SharedRig>();
  private readonly motions = new Map<string, Promise<RigMotion>>();
  private readonly interactions = new Map<string, Promise<Interaction>>();

  constructor(
    private readonly assets: Pick<ModelAssets, "load">,
    private readonly textures: TextureLibrary,
    private readonly hasFurnitureOutlines: boolean,
  ) {}

  /** Has to be released again, even if it fails to load. */
  acquire(name: string) {
    const shared = this.rigs.get(name) ?? {
      users: 0,
      loading: this.load(name),
    };

    shared.users++;
    this.rigs.set(name, shared);

    return shared.loading;
  }

  release(name: string) {
    const shared = this.rigs.get(name);

    if (!shared) {
      return;
    }

    shared.users--;

    if (shared.users === 0) {
      this.rigs.delete(name);

      shared.loading.then(
        (rig) => this.drop(rig),
        () => {},
      );
    }
  }

  motion(name: string) {
    return loadOnce(this.motions, name, async () => {
      const file = await PackedFile.open<StudentAnimationHeader>(
        this.assets,
        name,
      );

      return readMotion(file, file.header);
    });
  }

  interaction(name: string) {
    return loadOnce(this.interactions, name, () => this.loadInteraction(name));
  }

  private async loadInteraction(name: string): Promise<Interaction> {
    const file = await PackedFile.open<CafeInteractionHeader>(
      this.assets,
      name,
    );

    return {
      header: file.header,
      motions: file.header.actors.map(({ animation }) =>
        readMotion(file, animation),
      ),
    };
  }

  private async load(name: string): Promise<Rig> {
    const file = await PackedFile.open<ModelRigHeader>(this.assets, name);
    const { header } = file;

    const textures = await this.textures.acquire(
      textureNames(header),
      numberTextureNames(header),
    );

    try {
      const builder = new SkinBuilder();

      const parts = header.parts.map((info) => ({
        ...readPart(file, info, builder, this.hasFurnitureOutlines),
        texture: textures.get(info.texture ?? "") ?? null,
        mask: textures.get(info.mask?.texture ?? "") ?? null,
        shine: textures.get(info.shine?.texture ?? "") ?? null,
        effectTextures: pickEffectTextures(info, textures),
      }));

      return {
        header,
        parts,
        skin: builder.skin,
        mouths: textures.get(header.student?.face?.mouths ?? "") ?? null,
      };
    } catch (error) {
      this.releaseTextures(header);

      throw error;
    }
  }

  private releaseTextures(header: ModelRigHeader) {
    this.textures.release([
      ...textureNames(header),
      ...numberTextureNames(header),
    ]);
  }

  private drop({ header, parts }: Rig) {
    this.releaseTextures(header);

    for (const { geometry } of parts) {
      geometry.dispose();
    }
  }
}
