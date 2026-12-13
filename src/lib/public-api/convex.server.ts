import "server-only";

import { fetchMutation, fetchQuery } from "convex/nextjs";
import type {
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
} from "convex/server";
import { ConvexError } from "convex/values";
import { ApiError, type ApiErrorCode } from "@/lib/public-api/response";
import type { ApiErrorData } from "~convex-lib/errors";

const KNOWN_CODES = new Set<ApiErrorCode>([
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_REQUEST",
  "CONFLICT",
]);

type ApiCredentials = {
  apiSecret?: string;
  apiUserExternalId?: string;
};

export type UserArgs<F extends FunctionReference<"query" | "mutation">> = Omit<
  FunctionArgs<F>,
  keyof ApiCredentials
>;

function credentials(userId: string): Required<ApiCredentials> {
  const apiSecret = process.env.API_BRIDGE_SECRET;

  if (!apiSecret) {
    throw new ApiError("INTERNAL_ERROR", "The API is not configured.");
  }

  return {
    apiSecret,
    apiUserExternalId: userId,
  };
}

function argumentValidationMessage(message: string) {
  const detail = message
    .match(/ArgumentValidationError: (.*)/)?.[1]
    ?.replace(/ Consider wrapping .*$/, "")
    .trim();

  if (!detail) {
    return "The request body or parameters are invalid.";
  }

  const path = message.match(/^Path: (\S+)$/m)?.[1];

  return path ? `${detail} Path: \`${path}\`.` : detail;
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof ConvexError) {
    const data = error.data as Partial<ApiErrorData> | string;

    if (typeof data === "object" && data?.code && KNOWN_CODES.has(data.code)) {
      return new ApiError(data.code, data.message ?? "Request failed.");
    }

    return new ApiError(
      "INVALID_REQUEST",
      typeof data === "string" ? data : "Request failed.",
    );
  }

  if (
    error instanceof Error &&
    /ArgumentValidationError|does not match validator|is not a valid ID/i.test(
      error.message,
    )
  ) {
    return new ApiError(
      "INVALID_REQUEST",
      argumentValidationMessage(error.message),
      undefined,
      true,
    );
  }

  console.error("[public-api] unexpected Convex error", error);

  return new ApiError("INTERNAL_ERROR", "An unexpected error occurred.");
}

export async function userQuery<F extends FunctionReference<"query">>(
  userId: string,
  fn: F,
  args: UserArgs<F>,
): Promise<FunctionReturnType<F>> {
  try {
    return await fetchQuery(fn, {
      ...args,
      ...credentials(userId),
    } as FunctionArgs<F>);
  } catch (error) {
    throw toApiError(error);
  }
}

export async function userMutation<F extends FunctionReference<"mutation">>(
  userId: string,
  fn: F,
  args: UserArgs<F>,
): Promise<FunctionReturnType<F>> {
  try {
    return await fetchMutation(fn, {
      ...args,
      ...credentials(userId),
    } as FunctionArgs<F>);
  } catch (error) {
    throw toApiError(error);
  }
}

export async function publicQuery<F extends FunctionReference<"query">>(
  fn: F,
  args: FunctionArgs<F>,
): Promise<FunctionReturnType<F>> {
  try {
    return await fetchQuery(fn, args);
  } catch (error) {
    throw toApiError(error);
  }
}
