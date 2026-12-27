import { loadCafeAsset } from "@/lib/cafe-planner/assets";

function loadImage(source: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

export async function roomPicture(room: string, background: string | null) {
  const front = await loadImage(room);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("No 2D canvas");
  }

  canvas.width = front.width;
  canvas.height = front.height;

  if (background) {
    const response = await loadCafeAsset(background, "webp");
    const back = await createImageBitmap(await response.blob());

    const scale = Math.max(
      canvas.width / back.width,
      canvas.height / back.height,
    );

    const width = back.width * scale;
    const height = back.height * scale;

    context.drawImage(
      back,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height,
    );

    back.close();
  }

  context.drawImage(front, 0, 0);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("No picture"));
      }
    }, "image/png");
  });
}
