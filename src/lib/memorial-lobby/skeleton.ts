import {
  AtlasAttachmentLoader,
  MeshAttachment,
  RegionAttachment,
  SkeletonBinary,
  type Slot,
  Spine,
  SpineTexture,
  TextureAtlas,
  type TextureAtlasPage,
  TextureAtlasRegion,
} from "@esotericsoftware/spine-pixi-v7";
import * as PIXI from "pixi.js-v7";
import type { MemorialLobbySkeleton } from "@/lib/game-data/contract";
import { linearPage } from "@/lib/memorial-lobby/linear-color";
import { fetchOk, loadImage } from "@/lib/memorial-lobby/load";
import type { MemorialLobbySkeletonUrls } from "@/lib/student-spine";
import MASK_FRAGMENT from "./shaders/light-mask.frag.glsl";

// Crossfade between animations, in seconds.
export const MIX_DURATION = 0.2;

// zIndex steps between a skeleton's render queue layers (more than its slots).
export const LAYER_Z = 100_000;

// The runtime keeps a mesh per slot, ordered by zIndex after it redraws them;
// both are private in its typings.
type SpineInternals = {
  renderMeshes(): void;
  meshesCache: Map<Slot, PIXI.DisplayObject>;
};

// We build skeletons by hand instead of going through PIXI.Assets, because
// pixi-spine (used by Plana) registers its own `.skel`/`.atlas` parsers on the
// same loader and they would clash with this runtime's. The textures made are
// added to `textures`: Pixi caches them globally and destroying a skeleton
// doesn't free them, so the caller has to.
export async function loadSkeleton(
  skeleton: MemorialLobbySkeletonUrls,
  linear: boolean,
  textures: PIXI.BaseTexture[],
) {
  const [atlasText, skelBuffer] = await Promise.all([
    fetchOk(skeleton.atlasUrl).then((res) => res.text()),
    fetchOk(skeleton.skelUrl).then((res) => res.arrayBuffer()),
  ]);

  const atlas = new TextureAtlas(atlasText);

  await Promise.all(
    atlas.pages.map(async (page) => {
      const url = skeleton.textureUrls[page.name];

      if (!url) {
        throw new Error(`Missing texture ${page.name}`);
      }

      const image = await loadImage(url);

      const baseTexture = linear
        ? linearPage(image, page.pma)
        : PIXI.BaseTexture.from(image, {
            alphaMode: alphaModeFor(page),
          });

      textures.push(baseTexture);
      page.setTexture(SpineTexture.from(baseTexture));
    }),
  );

  const binary = new SkeletonBinary(new AtlasAttachmentLoader(atlas));
  const skeletonData = binary.readSkeletonData(new Uint8Array(skelBuffer));

  // The renderer updates every skeleton itself, on one clock, so the intro
  // timeline stays in sync across them.
  const spine = new Spine({
    skeletonData,
    autoUpdate: false,
  });

  spine.state.data.defaultMix = MIX_DURATION;

  return spine;
}

/**
 * Draws a skeleton's atlas pages apart by their render queues, as the game
 * does: every slot of a lower-queue page (the background) before any of a
 * higher one (the character), whatever the draw order says.
 */
export function drawInLayers(
  spine: Spine,
  pageQueues: NonNullable<MemorialLobbySkeleton["pageQueues"]>,
  layers: NonNullable<MemorialLobbySkeleton["layers"]>,
) {
  const layerOf = new Map(
    layers.map((l, i) => [
      l.queue,
      i,
    ]),
  );

  afterRenderMeshes(spine, (meshes) => {
    for (const [slot, mesh] of meshes) {
      if (mesh.zIndex < 0) {
        continue;
      }

      const attachment = slot.getAttachment();

      const region =
        attachment instanceof RegionAttachment ||
        attachment instanceof MeshAttachment
          ? attachment.region
          : null;

      const page =
        region instanceof TextureAtlasRegion ? region.page.name : undefined;

      const queue = page === undefined ? undefined : pageQueues[page];

      mesh.zIndex +=
        (queue === undefined ? 0 : (layerOf.get(queue) ?? 0)) * LAYER_Z;
    }
  });
}

/** Runs `adjust` on the slots' meshes every time the runtime redraws them. */
function afterRenderMeshes(
  spine: Spine,
  adjust: (meshes: SpineInternals["meshesCache"]) => void,
) {
  const internals = spine as unknown as SpineInternals;
  const renderMeshes = internals.renderMeshes.bind(spine);

  internals.renderMeshes = () => {
    renderMeshes();
    adjust(internals.meshesCache);
  };
}

function alphaModeFor(page: TextureAtlasPage) {
  return page.pma ? PIXI.ALPHA_MODES.PMA : PIXI.ALPHA_MODES.UNPACK;
}

/**
 * Multiplies what it filters by the alpha of `masks`, drawn into a texture
 * matching the filter's input.
 */
class AlphaMaskFilter extends PIXI.Filter {
  private readonly destinationFrame = new PIXI.Rectangle();

  constructor(private readonly masks: PIXI.Container) {
    super(undefined, MASK_FRAGMENT, {
      uMask: PIXI.Texture.EMPTY,
    });

    // Match the render target, as the overlays would be drawn unfiltered.
    this.resolution = null;
  }

  override apply(
    filterManager: PIXI.FilterSystem,
    input: PIXI.RenderTexture,
    output: PIXI.RenderTexture,
    clearMode: PIXI.CLEAR_MODES,
    state: PIXI.FilterState,
  ) {
    const renderer = filterManager.renderer;
    const mask = filterManager.getFilterTexture(input);
    mask.filterFrame = input.filterFrame;

    // Draw the masks the way the filtered children were drawn into `input`:
    // the filter area into the top left corner of a pooled texture, which is
    // usually larger (`state.destinationFrame` is the whole texture).
    const { sourceFrame } = state;
    this.destinationFrame.width = sourceFrame.width;
    this.destinationFrame.height = sourceFrame.height;

    const transform = renderer.projection.transform;
    renderer.projection.transform = null as unknown as PIXI.Matrix;
    renderer.renderTexture.bind(mask, sourceFrame, this.destinationFrame);
    renderer.framebuffer.clear(0, 0, 0, 0);

    for (const child of this.masks.children) {
      child.render(renderer);
    }

    renderer.batch.flush();
    renderer.projection.transform = transform;

    this.uniforms.uMask = mask;
    filterManager.applyFilter(this, input, output, clearMode);
    filterManager.returnFilterTexture(mask);
  }
}

/**
 * Slots whose images all come from `folder`. Some normal slots also hold the
 * odd overlay image (R.Hifumi's `R_Eye_03`); those stay where they are.
 */
function slotsUsing(spine: Spine, folder: string) {
  const matching = new Set<number>();
  const other = new Set<number>();

  for (const skin of spine.skeleton.data.skins) {
    for (const { slotIndex, attachment } of skin.getAttachments()) {
      const name = regionName(attachment);

      if (name === null) {
        continue;
      }

      (name.startsWith(folder) ? matching : other).add(slotIndex);
    }
  }

  return new Set(
    [
      ...matching,
    ].filter((index) => !other.has(index)),
  );
}

function regionName(attachment: unknown) {
  if (
    !(attachment instanceof RegionAttachment) &&
    !(attachment instanceof MeshAttachment)
  ) {
    return null;
  }

  return attachment.region instanceof TextureAtlasRegion
    ? attachment.region.name
    : null;
}

/**
 * Some lobbies light the character with a second, brighter copy of her parts
 * (`Light/` images), cut to a shaft of light by soft-edged `Stencil/` shapes
 * drawn after them at an alpha of 1/255 (R.Hifumi). Drawn as they are, the
 * overlays show in full, with the hard edges of their meshes. This draws them
 * as one group multiplied by the shapes' alpha, as the game does.
 */
export function maskLightOverlays(spine: Spine) {
  const maskSlots = slotsUsing(spine, "Stencil/");

  if (maskSlots.size === 0) {
    return;
  }

  // Only overlays drawn before the masks are cut by them.
  const lastMask = Math.max(...maskSlots);

  const lightSlots = new Set(
    [
      ...slotsUsing(spine, "Light/"),
    ].filter((index) => index < lastMask && !maskSlots.has(index)),
  );

  if (lightSlots.size === 0) {
    return;
  }

  const lights = new PIXI.Container();
  lights.sortableChildren = true;

  // Never drawn in place; the filter draws them into its mask texture.
  const masks = new PIXI.Container();
  masks.renderable = false;

  lights.filters = [
    new AlphaMaskFilter(masks),
  ];

  spine.addChild(lights, masks);

  afterRenderMeshes(spine, (meshes) => {
    let zIndex = Number.POSITIVE_INFINITY;

    for (const [slot, mesh] of meshes) {
      const index = slot.data.index;

      if (maskSlots.has(index)) {
        if (mesh.parent !== masks) {
          masks.addChild(mesh);
        }

        // Shapes are nearly transparent so they don't show in the editor.
        mesh.alpha = 1;
      } else if (lightSlots.has(index)) {
        if (mesh.parent !== lights) {
          lights.addChild(mesh);
        }

        if (mesh.visible && mesh.zIndex >= 0) {
          zIndex = Math.min(zIndex, mesh.zIndex);
        }
      }
    }

    lights.visible = Number.isFinite(zIndex);
    lights.zIndex = Number.isFinite(zIndex) ? zIndex : 0;
  });
}
