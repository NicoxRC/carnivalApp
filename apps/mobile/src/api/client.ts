// Where the backend is: EXPO_PUBLIC_API_URL, read when the app is bundled. It
// travels inside the app, so it is an address, never a secret.
export const API_BASE = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "") || null;

export function apiUrl(path: string, base: string | null = API_BASE): string {
  if (!base) throw new Error("EXPO_PUBLIC_API_URL is missing: the app does not know where the backend is.");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// The backend answers errors as `{"error": "<message for people>"}`.
export async function requestApi(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(apiUrl(path), init);
  if (response.ok) return response;
  let message = `Error ${response.status}`;
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string") {
      message = (body as { error: string }).error;
    }
  } catch {}
  throw new ApiError(response.status, message);
}

// A GET whose answer goes through one of the shape checks of @onde/core/api,
// for example `getApi("/api/schedule", parseSchedule)`.
export async function getApi<T>(path: string, parse: (json: unknown) => T, init?: RequestInit): Promise<T> {
  const response = await requestApi(path, init);
  return parse(await response.json());
}
