import { NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from "three";
import type { ModelAssets } from "@/lib/model-assets";

const ANISOTROPY = 4;

// Halving smaller ones saves little memory and loses fine details
const MIN_HALVED_SIZE = 256;

export type TextureContent = "colors" | "numbers";

type SharedTexture = {
  users: number;
  loading: Promise<Texture>;
};

type TextureLibraryOptions = {
  halves?: boolean;
};

async function halve(image: ImageBitmap) {
  if (Math.max(image.width, image.height) <= MIN_HALVED_SIZE) {
    return image;
  }

  const half = await createImageBitmap(image, {
    premultiplyAlpha: "none",
    resizeWidth: Math.ceil(image.width / 2),
    resizeHeight: Math.ceil(image.height / 2),
    resizeQuality: "medium",
  }).catch(() => null);

  if (!half) {
    return image;
  }

  image.close();

  return half;
}

async function readTexture(
  assets: Pick<ModelAssets, "load">,
  name: string,
  content: TextureContent,
  halves: boolean,
) {
  const response = await assets.load(name, "webp");

  const image = await createImageBitmap(await response.blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: content === "numbers" ? "none" : "default",
  });

  // Shrinking the numbers would mix up the layers of the masks
  const texture = new Texture(
    halves && content === "colors" ? await halve(image) : image,
  );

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

  constructor(
    private readonly assets: Pick<ModelAssets, "load">,
    private readonly options: TextureLibraryOptions = {},
  ) {}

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
      loading: readTexture(
        this.assets,
        name,
        content,
        this.options.halves ?? false,
      ),
    };

    shared.users++;
    this.textures.set(name, shared);

    return shared.loading;
  }
}
