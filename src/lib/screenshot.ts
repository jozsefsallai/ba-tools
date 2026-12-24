const REFRESH_TIMEOUT = 5000;

export function prepareCdnImagesForScreenshot(document: Document) {
  const publicCdnUrl = process.env.NEXT_PUBLIC_IMAGE_CDN_URL;

  if (!publicCdnUrl) {
    return;
  }

  const cdnOrigin = new URL(publicCdnUrl).origin;

  const timestamp = Date.now();

  for (const image of document.images) {
    const imageUrl = new URL(image.src, document.baseURI);

    if (imageUrl.origin !== cdnOrigin) {
      continue;
    }

    image.crossOrigin = "anonymous";
    imageUrl.searchParams.set("ts", timestamp.toString());
    image.src = imageUrl.toString();
  }
}

// The CDN only sends CORS headers when a request has an Origin, which plain
// <img> requests don't. Screenshot tools that fetch the images would get the
// browser's cached copy without the headers, so replace it with one that has them.
export async function refreshCdnImagesForScreenshot() {
  const publicCdnUrl = process.env.NEXT_PUBLIC_IMAGE_CDN_URL;

  if (!publicCdnUrl) {
    return;
  }

  const { origin } = new URL(publicCdnUrl);

  const urls = new Set(
    Array.from(document.images)
      .filter(isInViewport)
      .map((image) => image.currentSrc)
      .filter((url) => url.startsWith(`${origin}/`)),
  );

  const signal = AbortSignal.timeout(REFRESH_TIMEOUT);

  await Promise.allSettled(
    Array.from(urls, async (url) => {
      const response = await fetch(url, {
        cache: "reload",
        signal,
      });

      // Only a response that was read to its end is cached.
      await response.blob();
    }),
  );
}

function isInViewport(image: HTMLImageElement) {
  const { top, right, bottom, left } = image.getBoundingClientRect();

  return bottom > 0 && right > 0 && top < innerHeight && left < innerWidth;
}
