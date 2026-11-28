import { Platform } from "react-native";
import { session } from "./storage";
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000/api"
).replace(/\/$/, "");
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fields: Record<string, string> = {},
    public code?: string,
  ) {
    super(message);
  }
}
export function requestErrorKey(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return "auth.networkError";
    if (error.status === 429) return "auth.rateLimit";
  }
  return "common.error";
}
let onSessionExpired: (() => void) | undefined;
export function setSessionExpired(callback?: () => void) {
  onSessionExpired = callback;
}
export async function api<T>(path: string, body?: unknown): Promise<T> {
  return requestJson<T>(path, body === undefined ? "GET" : "POST", body);
}
export function apiJson<T>(path: string, method: "PUT" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  return requestJson<T>(path, method, body);
}
async function requestJson<T>(path: string, method: string, body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const revision = session.revision();
    const token = await session.get();
    const response = await fetch(API_URL + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token && Platform.OS !== "web"
          ? { Authorization: "Bearer " + token }
          : {}),
      },
      credentials: "include",
      signal: controller.signal,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const renewed = response.headers.get("X-Session-Token");
    if (renewed && revision === session.revision()) await session.set(renewed);
    const data = response.status === 204 ? null : await response.json();
    if (!response.ok) {
      if (
        response.status === 401 &&
        data?.error?.codigo === "SESION_INVALIDA" &&
        (path !== "/auth/me" || token) &&
        revision === session.revision()
      ) {
        const clearing = session.remove();
        onSessionExpired?.();
        await clearing;
      }
      throw new ApiError(
        data?.error?.mensaje || "No pudimos completar la operación.",
        response.status,
        data?.error?.campos,
        data?.error?.codigo,
      );
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "No hay respuesta del servidor. Revisa tu conexión y vuelve a intentar.",
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}
