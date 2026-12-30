import { type ISlot, TextureAtlas } from "@pixi-spine/base";
import {
  AtlasAttachmentLoader,
  SkeletonBinary,
  Spine,
} from "@pixi-spine/runtime-3.8";
import * as PIXI from "pixi.js-v7";

import { fetchOk, loadImage } from "@/lib/memorial-lobby/load";
import {
  type MeshRefinement,
  placeAddedVertices,
  refineMesh,
} from "@/lib/mesh-refinement";

export type SpineFiles = {
  /** Gzipped, as hosts don't compress files of unknown types themselves. */
  skeletonUrl: string;
  atlasUrl: string;
  textureUrl: string;
};

type SpineRendererOptions = {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  scale: number;
  resolution: number;
  /** Runs before every frame, with the seconds since the last one. */
  onUpdate: (elapsed: number) => void;
};

type SpineDeformation = {
  slots: string[];
  maxEdge: number;

  /** Moves the vertices (x, y pairs in skeleton units), after every pose. */
  deform: (vertices: Float32Array) => void;
};

type SpinePlacement = {
  x: number;
  y: number;
  scale: number;
};

async function fetchGzipped(url: string, signal: AbortSignal) {
  const response = await fetchOk(url, signal);
  const blob = await response.blob();
  const stream = blob.stream().pipeThrough(new DecompressionStream("gzip"));

  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Draws one Spine 3.8 skeleton. Sizes and positions are before `scale`. */
export class SpineRenderer {
  private pixi: PIXI.Application;
  private spine: Spine | null = null;
  private texture: PIXI.BaseTexture | null = null;
  private loading = new AbortController();

  private deformation: SpineDeformation | null = null;
  private refinements = new WeakMap<PIXI.SimpleMesh, MeshRefinement>();

  private width: number;
  private height: number;
  private scale: number;

  constructor({
    canvas,
    width,
    height,
    scale,
    resolution,
    onUpdate,
  }: SpineRendererOptions) {
    this.width = width;
    this.height = height;
    this.scale = scale;

    this.pixi = new PIXI.Application({
      view: canvas,
      width: width * scale,
      height: height * scale,
      backgroundAlpha: 0,
      resolution,
      autoDensity: true,
    });

    this.pixi.stage.scale.set(scale);

    this.pixi.ticker.add(() => {
      if (!this.spine) {
        return;
      }

      const elapsed = this.pixi.ticker.deltaMS / 1000;

      onUpdate(elapsed);
      this.spine.update(elapsed);
      this.deformMeshes();
    });
  }

  /** Resolves to `false` if the renderer was destroyed in the meantime. */
  async load(
    { skeletonUrl, atlasUrl, textureUrl }: SpineFiles,
    { x, y, scale }: SpinePlacement,
  ) {
    const { signal } = this.loading;

    try {
      const [skeleton, atlasText, image] = await Promise.all([
        fetchGzipped(skeletonUrl, signal),
        fetchOk(atlasUrl, signal).then((response) => response.text()),
        loadImage(textureUrl, signal),
      ]);

      if (signal.aborted) {
        return false;
      }

      const texture = new PIXI.BaseTexture(image);
      this.texture = texture;

      const atlas = new TextureAtlas(atlasText, (_path, onLoad) =>
        onLoad(texture),
      );

      const binary = new SkeletonBinary(new AtlasAttachmentLoader(atlas));

      this.spine = new Spine(binary.readSkeletonData(skeleton));
      this.spine.autoUpdate = false;
      this.spine.position.set(x, y);
      this.spine.scale.set(scale);
      this.pixi.stage.addChild(this.spine);

      return true;
    } catch (error) {
      if (signal.aborted) {
        return false;
      }

      throw error;
    }
  }

  destroy() {
    this.loading.abort();
    this.spine = null;

    this.pixi.destroy(false, {
      children: true,
    });

    this.texture?.destroy();
    this.texture = null;
  }

  playAnimation(track: number, name: string, loop = false) {
    return this.spine?.state.setAnimation(track, name, loop);
  }

  stopAnimation(track: number) {
    this.spine?.state.setEmptyAnimation(track, 0);
  }

  /** Clears the track once its animation ends. */
  queueStop(track: number, { mix = 0 } = {}) {
    this.spine?.state.addEmptyAnimation(track, mix, 0);
  }

  /** Bends what's in the slots in ways the skeleton has no bones for. */
  setDeformation(deformation: SpineDeformation) {
    this.deformation = deformation;
  }

  findBone(name: string) {
    return this.spine?.skeleton.findBone(name) ?? null;
  }

  toSkeleton({ x, y }: { x: number; y: number }) {
    if (!this.spine) {
      return null;
    }

    return {
      x: (x - this.spine.x) / this.spine.scale.x,
      y: (y - this.spine.y) / this.spine.scale.y,
    };
  }

  /** Where a bone is on the canvas, before `scale`. */
  getBonePosition(name: string) {
    const bone = this.findBone(name);

    if (!this.spine || !bone) {
      return null;
    }

    this.spine.skeleton.updateWorldTransform();

    return {
      x: this.spine.x + bone.worldX * this.spine.scale.x,
      y: this.spine.y + bone.worldY * this.spine.scale.y,
    };
  }

  setScale(scale: number) {
    if (this.scale === scale) {
      return;
    }

    this.scale = scale;
    this.pixi.stage.scale.set(scale);
    this.resize();
  }

  setResolution(resolution: number) {
    if (this.pixi.renderer.resolution === resolution) {
      return;
    }

    this.pixi.renderer.resolution = resolution;
    this.resize();
  }

  // Spine has just posed the original vertices, and leaves the added ones to us.
  private deformMeshes() {
    if (!this.spine || !this.deformation) {
      return;
    }

    const { slots, maxEdge, deform } = this.deformation;

    for (const name of slots) {
      const slot: ISlot | null = this.spine.skeleton.findSlot(name);
      const mesh = slot?.getAttachment() ? slot.currentMesh : null;

      if (!mesh) {
        continue;
      }

      let refinement = this.refinements.get(mesh);

      if (!refinement) {
        refinement = refineMesh(mesh, maxEdge);
        this.refinements.set(mesh, refinement);
      }

      placeAddedVertices(refinement.vertices, refinement);
      deform(refinement.vertices);
    }
  }

  // Not from `pixi.screen`, which is rounded to whole canvas pixels and would
  // drift a little further with every change.
  private resize() {
    this.pixi.renderer.resize(
      this.width * this.scale,
      this.height * this.scale,
    );
  }
}
