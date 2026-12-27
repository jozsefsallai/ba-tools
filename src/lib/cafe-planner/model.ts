import {
  BufferAttribute,
  BufferGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
} from "three";
import { loadCafeAsset } from "@/lib/cafe-planner/assets";
import type { CafeModelHeader, CafeModelPart } from "@/lib/game-data/contract";

const STEPS = 65535;
const ANISOTROPY = 4;
const MAX_UNUSED_MODELS = 60;

export type ModelPart = {
  info: CafeModelPart;
  geometry: BufferGeometry;
  texture: Texture | null;
};

export type Model = {
  parts: ModelPart[];
};

type SharedTexture = {
  users: number;
  loading: Promise<Texture>;
};

async function readTexture(name: string) {
  const response = await loadCafeAsset(name, "webp");

  const image = await createImageBitmap(await response.blob(), {
    premultiplyAlpha: "none",
  });

  const texture = new Texture(image);

  texture.flipY = false;
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = ANISOTROPY;
  texture.needsUpdate = true;

  return texture;
}

/** Undoes the exporter's packing: components one after the other, as differences. */
function dequantize(
  packed: Uint16Array,
  components: number,
  min: number[],
  size: number[],
) {
  const count = packed.length / components;
  const steps = new Uint16Array(packed.length);
  const values = new Float32Array(packed.length);

  for (let component = 0; component < components; component++) {
    let step = 0;

    for (let vertex = 0; vertex < count; vertex++) {
      const at = vertex * components + component;

      step = (step + packed[component * count + vertex]) & STEPS;
      steps[at] = step;
      values[at] = min[component] + (step / STEPS) * size[component];
    }
  }

  return {
    steps,
    values,
  };
}

/**
 * Normals for the outline. Vertices in the same place get the same one, otherwise the
 * outline tears open at hard edges.
 */
function outlineNormals(steps: Uint16Array, normals: Int8Array) {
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

async function readParts(name: string): Promise<ModelPart[]> {
  const response = await loadCafeAsset(name, "bin");

  const stream = (await response.blob())
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));

  const buffer = await new Response(stream).arrayBuffer();
  const headerLength = new Uint32Array(buffer, 0, 1)[0];

  const header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)),
  ) as CafeModelHeader;

  let offset = 4 + headerLength;

  function take(byteLength: number) {
    const start = offset;

    // Every buffer is padded to 4 bytes
    offset += Math.ceil(byteLength / 4) * 4;

    return start;
  }

  return header.parts.map((info) => {
    const { vertexCount, indexCount } = info;

    const positions = dequantize(
      new Uint16Array(buffer, take(vertexCount * 6), vertexCount * 3),
      3,
      header.min,
      header.size,
    );

    const uvs = dequantize(
      new Uint16Array(buffer, take(vertexCount * 4), vertexCount * 2),
      2,
      info.uvMin,
      info.uvSize,
    );

    const normals = new Int8Array(
      buffer,
      take(vertexCount * 3),
      vertexCount * 3,
    );

    const indices =
      vertexCount > STEPS
        ? new Uint32Array(buffer, take(indexCount * 4), indexCount)
        : new Uint16Array(buffer, take(indexCount * 2), indexCount);

    const geometry = new BufferGeometry();

    geometry.setAttribute("position", new BufferAttribute(positions.values, 3));
    geometry.setAttribute("uv", new BufferAttribute(uvs.values, 2));
    geometry.setAttribute(
      "normal",
      new BufferAttribute(
        Float32Array.from(normals, (value) => value / 127),
        3,
      ),
    );

    if (info.kind === "opaque" && !info.interior) {
      geometry.setAttribute(
        "outlineNormal",
        new BufferAttribute(outlineNormals(positions.steps, normals), 3),
      );
    }

    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();

    return {
      info,
      geometry,
      texture: null,
    };
  });
}

function disposeTexture(texture: Texture) {
  texture.dispose();
  (texture.image as ImageBitmap).close();
}

/** A scene's models. They take a lot of memory, so it only keeps some of those not in use. */
export class ModelLibrary {
  private readonly models = new Map<string, Model | null>();
  private readonly textures = new Map<string, SharedTexture>();
  private disposed = false;

  constructor(private readonly onLoad: () => void) {}

  /** The model, or null while it's loading. */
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

    for (const name of unused.slice(0, -MAX_UNUSED_MODELS)) {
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
      const model = await this.withTextures(await readParts(name));

      this.models.set(name, model);
    } catch {
      // Probably no connection: the next change in the room tries again
      this.models.delete(name);

      return;
    }

    if (this.disposed) {
      this.drop(name);
    } else {
      this.onLoad();
    }
  }

  private async withTextures(parts: ModelPart[]): Promise<Model> {
    const names = parts.flatMap(({ info }) => info.texture ?? []);

    try {
      const textures = new Map(
        await Promise.all(
          names.map(
            async (name) =>
              [
                name,
                await this.acquireTexture(name),
              ] as const,
          ),
        ),
      );

      return {
        parts: parts.map((part) => ({
          ...part,
          texture: textures.get(part.info.texture ?? "") ?? null,
        })),
      };
    } catch (error) {
      for (const name of names) {
        this.releaseTexture(name);
      }

      throw error;
    }
  }

  private drop(name: string) {
    const model = this.models.get(name);

    this.models.delete(name);

    for (const { info, geometry } of model?.parts ?? []) {
      geometry.dispose();

      if (info.texture) {
        this.releaseTexture(info.texture);
      }
    }
  }

  private acquireTexture(name: string) {
    const shared = this.textures.get(name) ?? {
      users: 0,
      loading: readTexture(name),
    };

    shared.users++;
    this.textures.set(name, shared);

    return shared.loading;
  }

  private releaseTexture(name: string) {
    const shared = this.textures.get(name);

    if (!shared) {
      return;
    }

    shared.users--;

    if (shared.users === 0) {
      this.textures.delete(name);
      shared.loading.then(disposeTexture, () => {});
    }
  }
}
