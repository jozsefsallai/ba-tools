import { NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from "three";
import type { ModelAssets } from "@/lib/model-assets";

const ANISOTROPY = 4;

type TextureContent = "colors" | "numbers";

type SharedTexture = {
  users: number;
  loading: Promise<Texture>;
};

async function readTexture(
  assets: Pick<ModelAssets, "load">,
  name: string,
  content: TextureContent,
) {
  const response = await assets.load(name, "webp");

  const image = await createImageBitmap(await response.blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: content === "numbers" ? "none" : "default",
  });

  const texture = new Texture(image);

  texture.flipY = false;
  texture.colorSpace = content === "numbers" ? NoColorSpace : SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = ANISOTROPY;
  texture.needsUpdate = true;

  return texture;
}

function disposeTexture(texture: Texture) {
  texture.dispose();
  (texture.image as ImageBitmap).close();
}

export class TextureLibrary {
  private readonly textures = new Map<string, SharedTexture>();

  constructor(private readonly assets: Pick<ModelAssets, "load">) {}

  /** Every name has to be released again. `numberNames` hold numbers instead of colors. */
  async acquire(names: string[], numberNames: string[] = []) {
    const load = async (name: string, content: TextureContent) =>
      [
        name,
        await this.load(name, content),
      ] as const;

    try {
      return new Map(
        await Promise.all([
          ...names.map((name) => load(name, "colors")),
          ...numberNames.map((name) => load(name, "numbers")),
        ]),
      );
    } catch (error) {
      this.release([
        ...names,
        ...numberNames,
      ]);

      throw error;
    }
  }

  release(names: string[]) {
    for (const name of names) {
      const shared = this.textures.get(name);

      if (!shared) {
        continue;
      }

      shared.users--;

      if (shared.users === 0) {
        this.textures.delete(name);
        shared.loading.then(disposeTexture, () => {});
      }
    }
  }

  private load(name: string, content: TextureContent) {
    const shared = this.textures.get(name) ?? {
      users: 0,
      loading: readTexture(this.assets, name, content),
    };

    shared.users++;
    this.textures.set(name, shared);

    return shared.loading;
  }
}
