export async function fetchOk(url: string, signal?: AbortSignal) {
  const res = await fetch(url, {
    signal,
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status}`);
  }

  return res;
}

export function loadImage(url: string, signal?: AbortSignal) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();

    function handleAbort() {
      image.src = "";
      reject(signal?.reason);
    }

    if (signal?.aborted) {
      handleAbort();

      return;
    }

    signal?.addEventListener("abort", handleAbort, {
      once: true,
    });

    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load ${url}`));
    image.src = url;
  });
}
