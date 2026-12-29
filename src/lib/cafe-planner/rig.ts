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
import { readGeometry } from "@/lib/cafe-planner/model";
import { dequantize, PackedFile } from "@/lib/cafe-planner/packed-file";
import type { TextureLibrary } from "@/lib/cafe-planner/textures";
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
  inverseBinds: Matrix4[];
};

export type RigMotion = Pick<ModelAnimation, "shown" | "mouths"> & {
  clip: AnimationClip;
};

export type Rig = {
  header: ModelRigHeader;
  parts: RigPart[];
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
  { duration, tracks, shown, mouths }: ModelAnimation,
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
  };
}

function readPart(file: PackedFile<unknown>, info: ModelRigPart): RigPart {
  const { vertexCount, joints } = info;

  const isOutlined =
    info.outlined === true || (info.shading === "room" && !info.interior);

  const geometry = readGeometry(file, info, info, isOutlined);
  const inverseBinds: Matrix4[] = [];

  if (joints) {
    geometry.setAttribute(
      "skinIndex",
      new BufferAttribute(file.uint8(vertexCount * 4), 4),
    );

    geometry.setAttribute(
      "skinWeight",
      new BufferAttribute(file.uint8(vertexCount * 4), 4, true),
    );

    const matrices = file.float32(joints.length * 16);

    joints.forEach((_, index) => {
      inverseBinds.push(new Matrix4().fromArray(matrices, index * 16));
    });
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
    inverseBinds,
  };
}

function textureNames({ parts, student }: ModelRigHeader) {
  return [
    ...parts.flatMap(({ texture }) => texture ?? []),
    ...(student?.face
      ? [
          student.face.mouths,
        ]
      : []),
  ];
}

function shadeMapNames({ parts }: ModelRigHeader) {
  return parts.flatMap(({ mask, shine }) => [
    ...(mask
      ? [
          mask.texture,
        ]
      : []),
    ...(shine
      ? [
          shine.texture,
        ]
      : []),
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
      shadeMapNames(header),
    );

    try {
      const parts = header.parts.map((info) => ({
        ...readPart(file, info),
        texture: textures.get(info.texture ?? "") ?? null,
        mask: textures.get(info.mask?.texture ?? "") ?? null,
        shine: textures.get(info.shine?.texture ?? "") ?? null,
      }));

      return {
        header,
        parts,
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
      ...shadeMapNames(header),
    ]);
  }

  private drop({ header, parts }: Rig) {
    this.releaseTextures(header);

    for (const { geometry } of parts) {
      geometry.dispose();
    }
  }
}
