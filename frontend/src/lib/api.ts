const defaultApiBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL?.trim()
  || "https://strava-92n1.onrender.com"
).replace(/\/$/, "");

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const savedApiUrl = window.localStorage.getItem("strava_api_url")?.trim();
    if (savedApiUrl) return savedApiUrl.replace(/\/$/, "");
  }
  return defaultApiBaseUrl;
}

export function saveApiBaseUrl(value: string): string {
  const parsed = new URL(value.trim());
  if (parsed.protocol !== "https:") {
    throw new Error("La URL del servidor debe usar HTTPS.");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== "/") {
    throw new Error("Ingresa solo el origen HTTPS, sin usuario, clave, ruta ni parámetros.");
  }
  const normalized = parsed.origin;
  window.localStorage.setItem("strava_api_url", normalized);
  return normalized;
}

export const API_BASE_URL = getApiBaseUrl();

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: BodyInit | URLSearchParams | object;
}

function isBodyInit(value: unknown): value is BodyInit {
  if (typeof value === "string") return true;
  if (typeof value !== "object" || value === null) return false;
  return (
    (typeof FormData !== "undefined" && value instanceof FormData)
    || (typeof URLSearchParams !== "undefined" && value instanceof URLSearchParams)
    || (typeof Blob !== "undefined" && value instanceof Blob)
    || (typeof ArrayBuffer !== "undefined" && (value instanceof ArrayBuffer || ArrayBuffer.isView(value)))
    || (typeof ReadableStream !== "undefined" && value instanceof ReadableStream)
  );
}

export async function apiRequest<T>(
  path: string,
  token?: string | null,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body: BodyInit | null | undefined;
  if (options.body === null || options.body === undefined) {
    body = options.body;
  } else if (isBodyInit(options.body)) {
    body = options.body;
  } else {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, { ...options, headers, body });
  } catch {
    throw new ApiError("No se pudo conectar con el servidor. Comprueba que el backend esté activo.", 0);
  }

  const text = response.status === 204 ? "" : await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      if (response.ok) throw new ApiError("El servidor devolvió una respuesta inválida.", response.status);
      payload = { detail: text };
    }
  }

  if (!response.ok) {
    const detail =
      typeof payload === "object" && payload !== null && "detail" in payload
        ? (payload as { detail: unknown }).detail
        : null;
    const message =
      typeof detail === "string"
        ? detail
        : detail
          ? JSON.stringify(detail)
          : `Error HTTP ${response.status}`;
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

export async function apiRequestWithRetry<T>(
  path: string,
  token?: string | null,
  options: ApiRequestOptions = {},
  retry: { attempts?: number; timeoutMs?: number } = {},
): Promise<T> {
  const attempts = retry.attempts ?? 2;
  const timeoutMs = retry.timeoutMs ?? 30000;
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await apiRequest<T>(path, token, { ...options, signal: controller.signal });
    } catch (error) {
      lastError = error;
      const retryable = error instanceof ApiError && [0, 502, 503, 504].includes(error.status);
      if (!retryable || attempt === attempts) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 1200 * attempt));
    } finally {
      window.clearTimeout(timeout);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("No se pudo completar la solicitud.");
}
