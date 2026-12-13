import * as PIXI from "pixi.js-v7";

import PRESENT_FRAGMENT from "./shaders/present.frag.glsl";
import PRESENT_VERTEX from "./shaders/present.vert.glsl";

/*
 * The game renders in linear color space: textures are decoded from sRGB
 * when sampled, blending happens in linear light and the result is encoded
 * once at the end. Blending sRGB values instead, the way the browser does,
 * lets glows (additive slots, effects) add far too much over bright areas
 * (Seia's and S.Fubuki's lobbies, R.Hifumi's shaft of light) and soft edges
 * come out darker.
 *
 * With WebGL 2 the renderer does the same: atlas pages and render targets are
 * stored as sRGB textures (SRGB8_ALPHA8), which the GPU decodes when sampling
 * and blends in linear light when drawing into; the frame is drawn into one
 * and encoded onto the canvas at the end (`shaders/present.frag.glsl`).
 */

/** Textures stored as sRGB: atlas pages from `linearPage`. */
const SRGB_TEXTURES = new WeakSet<PIXI.BaseTexture>();

const LINEAR_STEPS = 1 << 14;

// sRGB -> linear for 8-bit channels.
const DECODE = Float32Array.from(
  {
    length: 256,
  },
  (_, i) => {
    const c = i / 255;

    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  },
);

// Linear (in `LINEAR_STEPS` steps) -> 8-bit sRGB.
const ENCODE = Uint8Array.from(
  {
    length: LINEAR_STEPS + 1,
  },
  (_, i) => {
    const l = i / LINEAR_STEPS;
    const c = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;

    return Math.round(c * 255);
  },
);

/** Stores atlas pages and every render target as sRGB textures. */
export function storeTexturesAsSrgb(renderer: PIXI.Renderer) {
  const gl = renderer.gl as WebGL2RenderingContext;

  // Pixi picks a texture's GL format here, before uploading it.
  const textures = renderer.texture as unknown as {
    initTextureType(texture: PIXI.BaseTexture, glTexture: PIXI.GLTexture): void;
  };

  const initTextureType = textures.initTextureType.bind(textures);

  textures.initTextureType = (texture, glTexture) => {
    initTextureType(texture, glTexture);

    if (
      texture instanceof PIXI.BaseRenderTexture ||
      SRGB_TEXTURES.has(texture)
    ) {
      glTexture.internalFormat = gl.SRGB8_ALPHA8;
    }
  };
}

/**
 * An atlas page as an sRGB texture holding premultiplied linear colors, the
 * way the game blends: each color is decoded, multiplied by its alpha and
 * encoded again. (Premultiplying the sRGB values, as the browser would, makes
 * the GPU decode a darker color at soft edges.)
 */
export function linearPage(image: HTMLImageElement, pma: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  const context = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!context) {
    throw new Error("Failed to read a texture");
  }

  context.drawImage(image, 0, 0);

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255;

    for (let c = i; c < i + 3; c++) {
      // Premultiplied pages hold sRGB values already multiplied by alpha.
      const value =
        pma && alpha > 0 ? Math.min(255, Math.round(data[c] / alpha)) : data[c];

      data[c] = ENCODE[Math.round(DECODE[value] * alpha * LINEAR_STEPS)];
    }
  }

  const baseTexture = PIXI.BaseTexture.fromBuffer(
    new Uint8Array(data.buffer),
    canvas.width,
    canvas.height,
    {
      alphaMode: PIXI.ALPHA_MODES.PMA,
    },
  );

  SRGB_TEXTURES.add(baseTexture);

  return baseTexture;
}

/**
 * Renders a scene into an sRGB render target, which blends in linear light,
 * and draws it onto the canvas encoded as sRGB.
 */
export class LinearFrame {
  private target: PIXI.RenderTexture | null = null;

  private readonly quad = new PIXI.Geometry()
    .addAttribute("aVertexPosition", new Float32Array(8), 2)
    .addAttribute(
      "aTextureCoord",
      [
        0,
        0,
        1,
        0,
        1,
        1,
        0,
        1,
      ],
      2,
    )
    .addIndex([
      0,
      1,
      2,
      0,
      2,
      3,
    ]);

  private readonly shader = PIXI.Shader.from(PRESENT_VERTEX, PRESENT_FRAGMENT, {
    uSampler: PIXI.Texture.EMPTY,
  });

  private readonly present = new PIXI.Mesh(this.quad, this.shader);

  constructor(private readonly renderer: PIXI.Renderer) {
    this.present.state.blend = false;
  }

  render(scene: PIXI.DisplayObject) {
    const { width, height } = this.renderer.screen;
    const resolution = this.renderer.resolution;

    if (
      !this.target ||
      this.target.width !== width ||
      this.target.height !== height ||
      this.target.baseTexture.resolution !== resolution
    ) {
      this.target?.destroy(true);

      this.target = PIXI.RenderTexture.create({
        width,
        height,
        resolution,
      });

      this.shader.uniforms.uSampler = this.target;

      const positions = this.quad.getBuffer("aVertexPosition");

      // Pixi v7's buffer types predate TypeScript's generic typed arrays.
      positions.data = new Float32Array([
        0,
        0,
        width,
        0,
        width,
        height,
        0,
        height,
      ]) as unknown as PIXI.ITypedArray;

      positions.update();
    }

    this.renderer.render(scene, {
      renderTexture: this.target,
      clear: true,
    });

    this.renderer.render(this.present);
  }

  destroy() {
    this.target?.destroy(true);
    this.present.destroy();
    this.quad.destroy();
  }
}
