// All communication with the prediction service goes through this file.
// VITE_API_URL sets the service address; VITE_USE_MOCK=true switches to the fake backend in mock.ts.

import type { HealthResponse, MetaResponse, PredictRequest, PredictResponse } from "./types";
import { ApiError, SERVICE_UNAVAILABLE, parseValidationErrors } from "./errors";
import { mockHealth, mockMeta, mockPredict } from "./mock";

export { ApiError, SERVICE_UNAVAILABLE, FORM_ERROR_KEY } from "./errors";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

/** Reads the body according to its content type: a 500 may come back as plain text, not JSON. */
async function readBody(res: Response): Promise<unknown> {
  const type = res.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) return await res.json();
    return await res.text();
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError(SERVICE_UNAVAILABLE, "network");
  }
  const body = await readBody(res);
  if (res.status === 422) {
    throw new ApiError("Some values are invalid. Please check the highlighted fields.", "validation", parseValidationErrors(body));
  }
  if (!res.ok || typeof body !== "object" || body === null) {
    throw new ApiError(SERVICE_UNAVAILABLE, "server");
  }
  return body as T;
}

export function getHealth(): Promise<HealthResponse> {
  if (USE_MOCK) return mockHealth();
  return request<HealthResponse>("/api/health", { headers: { Accept: "application/json" } });
}

export function getMeta(): Promise<MetaResponse> {
  if (USE_MOCK) return mockMeta();
  return request<MetaResponse>("/api/meta", { headers: { Accept: "application/json" } });
}

export function predict(input: PredictRequest): Promise<PredictResponse> {
  if (USE_MOCK) return mockPredict(input);
  return request<PredictResponse>("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input),
  });
}
