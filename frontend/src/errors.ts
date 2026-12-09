// Error type shared by the real API client and the mock.

import type { ValidationErrorItem } from "./types";

export const SERVICE_UNAVAILABLE = "Prediction service is not available. Please try again.";
export const FORM_ERROR_KEY = "_form";

export type ApiErrorKind = "validation" | "server" | "network";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** field name -> message (422 only). Errors that do not belong to a field use FORM_ERROR_KEY. */
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, kind: ApiErrorKind, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.fieldErrors = fieldErrors;
  }
}

/** FastAPI 422 body -> { fieldName: message }. The last element of loc is the field name. */
export function parseValidationErrors(body: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  const detail = typeof body === "object" && body !== null ? (body as { detail?: unknown }).detail : undefined;
  if (!Array.isArray(detail)) {
    result[FORM_ERROR_KEY] = typeof detail === "string" ? detail : "Some values are invalid.";
    return result;
  }
  for (const raw of detail as ValidationErrorItem[]) {
    const loc = Array.isArray(raw?.loc) ? raw.loc : [];
    const last = loc[loc.length - 1];
    const key = typeof last === "string" && last !== "body" ? last : FORM_ERROR_KEY;
    const msg = typeof raw?.msg === "string" ? raw.msg.replace(/^Value error, /, "") : "Invalid value.";
    if (!result[key]) result[key] = msg;
  }
  return result;
}
