import { ConvexError } from "convex/values";

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID_REQUEST"
  | "CONFLICT";

export type ApiErrorData = {
  code: ApiErrorCode;
  message: string;
};

function apiError(code: ApiErrorCode, message: string) {
  return new ConvexError<ApiErrorData>({
    code,
    message,
  });
}

export function unauthorized(message: string) {
  return apiError("UNAUTHORIZED", message);
}

export function forbidden(message: string) {
  return apiError("FORBIDDEN", message);
}

export function notFound(message: string) {
  return apiError("NOT_FOUND", message);
}

export function invalid(message: string) {
  return apiError("INVALID_REQUEST", message);
}

export function conflict(message: string) {
  return apiError("CONFLICT", message);
}
