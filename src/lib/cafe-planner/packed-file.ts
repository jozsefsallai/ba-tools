import type { ModelAssets } from "@/lib/model-assets";

export const STEPS = 65535;

const INT8_MAX = 127;

/** One of the exporter's files: a JSON header, and buffers that are read one after another. */
export class PackedFile<Header> {
  private offset: number;

  private constructor(
    readonly header: Header,
    private readonly buffer: ArrayBuffer,
    start: number,
  ) {
    this.offset = start;
  }

  static async open<Header>(assets: Pick<ModelAssets, "load">, name: string) {
    const response = await assets.load(name, "bin");

    const stream = (await response.blob())
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));

    const buffer = await new Response(stream).arrayBuffer();
    const headerLength = new Uint32Array(buffer, 0, 1)[0];

    const header = JSON.parse(
      new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)),
    ) as Header;

    return new PackedFile(header, buffer, 4 + headerLength);
  }

  uint8(count: number) {
    return new Uint8Array(this.buffer, this.skip(count), count);
  }

  uint16(count: number) {
    return new Uint16Array(this.buffer, this.skip(count * 2), count);
  }

  uint32(count: number) {
    return new Uint32Array(this.buffer, this.skip(count * 4), count);
  }

  float32(count: number) {
    return new Float32Array(this.buffer, this.skip(count * 4), count);
  }

  normals(count: number) {
    const start = this.skip(count * 3);

    return Float32Array.from(
      new Int8Array(this.buffer, start, count * 3),
      (value) => value / INT8_MAX,
    );
  }

  indices(count: number, vertexCount: number) {
    return vertexCount > STEPS ? this.uint32(count) : this.uint16(count);
  }

  private skip(byteLength: number) {
    const start = this.offset;

    // Every buffer is padded to 4 bytes
    this.offset += Math.ceil(byteLength / 4) * 4;

    return start;
  }
}

/** Undoes the exporter's packing: components one after the other, as differences. */
export function dequantize(
  packed: Uint16Array,
  components: number,
  min: ArrayLike<number>,
  size: ArrayLike<number>,
) {
  const count = packed.length / components;
  const steps = new Uint16Array(packed.length);
  const values = new Float32Array(packed.length);

  for (let component = 0; component < components; component++) {
    let step = 0;

    for (let index = 0; index < count; index++) {
      const at = index * components + component;

      step = (step + packed[component * count + index]) & STEPS;
      steps[at] = step;
      values[at] = min[component] + (step / STEPS) * size[component];
    }
  }

  return {
    steps,
    values,
  };
}
