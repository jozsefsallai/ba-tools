import "server-only";

import { NextResponse } from "next/server";
import type { z } from "zod";

export function jsonError(message: string, status: number) {
  return NextResponse.json(
    {
      error: message,
    },
    {
      status,
    },
  );
}

export async function parseJsonBody<T extends z.ZodType>(
  req: Request,
  schema: T,
) {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return {
      data: null,
      error: jsonError("Invalid JSON", 400),
    };
  }

  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return {
      data: null,
      error: NextResponse.json(
        {
          error: "Invalid payload",
          details: parsed.error.flatten(),
        },
        {
          status: 400,
        },
      ),
    };
  }

  return {
    data: parsed.data,
    error: null,
  };
}
