import { BufferAttribute, BufferGeometry, type Texture } from "three";
import { cafeAssets } from "@/lib/cafe-studio/assets";
import {
  type EffectTextures,
  effectTextureNames,
  pickEffectTextures,
} from "@/lib/cafe-studio/effect-material";
import { dequantize, PackedFile, STEPS } from "@/lib/cafe-studio/packed-file";
import type { SceneQuality } from "@/lib/cafe-studio/quality";
import type { TextureLibrary } from "@/lib/cafe-studio/textures";
import type { CafeModelHeader, CafeModelPart } from "@/lib/game-data/contract";

export const NO_EFFECT_TEXTURES: EffectTextures = {
  mask: null,
  distortion: null,
};

export type ModelPart = {
  info: CafeModelPart;
  geometry: BufferGeometry;
  texture: Texture | null;
  effectTextures: EffectTextures;
};

export type Model = {
  parts: ModelPart[];
};

type ModelLibraryOptions = Pick<
  SceneQuality,
  "hasFurnitureOutlines" | "maxUnusedModels"
> & {
  textures: TextureLibrary;
  onLoad: () => void;
};

/**
 * Normals for the outline. Vertices in the same place get the same one, otherwise the
 * outline tears open at hard edges.
 */
function outlineNormals(steps: Uint16Array, normals: Float32Array) {
  const sums = new Map<
    number,
    [
      number,
      number,
      number,
    ]
  >();
  const count = steps.length / 3;

  function placeOf(vertex: number) {
    return (
      (steps[vertex * 3] * (STEPS + 1) + steps[vertex * 3 + 1]) * (STEPS + 1) +
      steps[vertex * 3 + 2]
    );
  }

  for (let vertex = 0; vertex < count; vertex++) {
    const place = placeOf(vertex);
    const sum = sums.get(place) ?? [
      0,
      0,
      0,
    ];

    for (let axis = 0; axis < 3; axis++) {
      sum[axis] += normals[vertex * 3 + axis];
    }

    sums.set(place, sum);
  }

  const out = new Float32Array(count * 3);

  for (let vertex = 0; vertex < count; vertex++) {
    const sum = sums.get(placeOf(vertex));

    if (!sum) {
      continue;
    }

    const length = Math.hypot(...sum) || 1;

    out.set(
      sum.map((value) => value / length),
      vertex * 3,
    );
  }

  return out;
}

export function readGeometry(
  file: PackedFile<unknown>,
  { vertexCount, indexCount, uvMin, uvSize }: CafeModelPart,
  { min, size }: Pick<CafeModelHeader, "min" | "size">,
  isOutlined: boolean,
) {
  const geometry = new BufferGeometry();

  const positions = dequantize(file.uint16(vertexCount * 3), 3, min, size);
  const uvs = dequantize(file.uint16(vertexCount * 2), 2, uvMin, uvSize);
  const normals = file.normals(vertexCount);

  geometry.setAttribute("position", new BufferAttribute(positions.values, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs.values, 2));
  geometry.setAttribute("normal", new BufferAttribute(normals, 3));

  if (isOutlined) {
    geometry.setAttribute(
      "outlineNormal",
      new BufferAttribute(outlineNormals(positions.steps, normals), 3),
    );
  }

  geometry.setIndex(
    new BufferAttribute(file.indices(indexCount, vertexCount), 1),
  );

  geometry.computeBoundingSphere();

  return geometry;
}

async function readParts(
  name: string,
  hasOutlines: boolean,
): Promise<ModelPart[]> {
  const file = await PackedFile.open<CafeModelHeader>(cafeAssets, name);

  return file.header.parts.map((info) => ({
    info,
    geometry: readGeometry(
      file,
      info,
      file.header,
      hasOutlines && info.kind === "opaque" && !info.interior,
    ),
    texture: null,
    effectTextures: NO_EFFECT_TEXTURES,
  }));
}

function textureNames(parts: ModelPart[]) {
  return parts.flatMap(({ info }) => [
    ...(info.texture
      ? [
          info.texture,
        ]
      : []),
    ...effectTextureNames(info, "colors"),
  ]);
}

function numberTextureNames(parts: ModelPart[]) {
  return parts.flatMap(({ info }) => effectTextureNames(info, "numbers"));
}

/** A scene's models. They take a lot of memory, so it only keeps some of those not in use. */
export class ModelLibrary {
  private readonly models = new Map<string, Model | null>();
  private disposed = false;

  constructor(private readonly options: ModelLibraryOptions) {}

  get(name: string): Model | null {
    const known = this.models.get(name);

    if (known !== undefined) {
      return known;
    }

    this.models.set(name, null);
    void this.load(name);

    return null;
  }

  trim(used: ReadonlySet<string>) {
    // The ones used last go to the end
    for (const name of used) {
      const model = this.models.get(name);

      if (model) {
        this.models.delete(name);
        this.models.set(name, model);
      }
    }

    const unused = [
      ...this.models.keys(),
    ].filter((name) => this.models.get(name) && !used.has(name));

    for (const name of unused.slice(0, -this.options.maxUnusedModels)) {
      this.drop(name);
    }
  }

  dispose() {
    this.disposed = true;

    for (const name of [
      ...this.models.keys(),
    ]) {
      this.drop(name);
    }
  }

  private async load(name: string) {
    try {
      const { textures: library, hasFurnitureOutlines } = this.options;
      const parts = await readParts(name, hasFurnitureOutlines);

      const textures = await library.acquire(
        textureNames(parts),
        numberTextureNames(parts),
      );

      this.models.set(name, {
        parts: parts.map((part) => ({
          ...part,
          texture: textures.get(part.info.texture ?? "") ?? null,
          effectTextures: pickEffectTextures(part.info, textures),
        })),
      });
    } catch {
      // Probably no connection: the next change in the room tries again
      this.models.delete(name);

      return;
    }

    if (this.disposed) {
      this.drop(name);
    } else {
      this.options.onLoad();
    }
  }

  private drop(name: string) {
    const model = this.models.get(name);

    this.models.delete(name);

    if (!model) {
      return;
    }

    this.options.textures.release([
      ...textureNames(model.parts),
      ...numberTextureNames(model.parts),
    ]);

    for (const { geometry } of model.parts) {
      geometry.dispose();
    }
  }
}
