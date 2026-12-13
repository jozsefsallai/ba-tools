export async function parseError(res: Response) {
  try {
    const data = (await res.json()) as {
      error?: string;
    };

    return data.error ?? res.statusText;
  } catch {
    return res.statusText;
  }
}

export async function throwIfFailed(res: Response) {
  if (!res.ok) {
    throw new Error(await parseError(res));
  }
}
