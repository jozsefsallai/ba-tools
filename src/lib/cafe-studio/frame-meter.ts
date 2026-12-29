import type { WebGLRenderer } from "three";

const KEPT_FRAMES = 600;
const SHOWN_SECONDS = 1;

type Frame = {
  at: number;
  /** Null after a pause. */
  gapMs: number | null;
  cpuMs: number;
  drawCalls: number;
  triangles: number;
  hasShadows: boolean;
};

export type FrameStats = {
  fps: number;
  /** Null while only the selection pulses. */
  frameMs: number | null;
  worstMs: number | null;
  cpuMs: number;
  drawCalls: number;
  triangles: number;
  shadowsPerSecond: number;
  width: number;
  height: number;
  pixelRatio: number;
  textures: number;
  geometries: number;
};

function average(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
}

export class FrameMeter {
  private frames: Frame[] = [];

  constructor(private readonly renderer: WebGLRenderer) {}

  measure(gapMs: number | null, draw: () => boolean) {
    const { info } = this.renderer;
    const start = performance.now();
    const hasShadows = draw();

    this.frames.push({
      at: start,
      gapMs,
      cpuMs: performance.now() - start,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      hasShadows,
    });

    this.frames = this.frames.slice(-KEPT_FRAMES);
  }

  read(): FrameStats {
    const { info, domElement } = this.renderer;
    const from = performance.now() - SHOWN_SECONDS * 1000;
    const recent = this.frames.filter(({ at }) => at >= from);
    const gaps = recent.flatMap(({ gapMs }) => gapMs ?? []);

    return {
      fps: recent.length / SHOWN_SECONDS,
      frameMs: gaps.length > 0 ? average(gaps) : null,
      worstMs: gaps.length > 0 ? Math.max(...gaps) : null,
      cpuMs: average(recent.map(({ cpuMs }) => cpuMs)),
      drawCalls: average(recent.map(({ drawCalls }) => drawCalls)),
      triangles: average(recent.map(({ triangles }) => triangles)),
      shadowsPerSecond:
        recent.filter(({ hasShadows }) => hasShadows).length / SHOWN_SECONDS,
      width: domElement.width,
      height: domElement.height,
      pixelRatio: this.renderer.getPixelRatio(),
      textures: info.memory.textures,
      geometries: info.memory.geometries,
    };
  }
}
