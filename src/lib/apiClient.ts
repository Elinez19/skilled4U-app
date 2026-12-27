import { tokenCache } from "@/lib/tokenCache";

export const SESSION_TOKEN_KEY = "skilled4u_session_token";

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedHandler = (error: ApiError) => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

/**
 * Resolves EXPO_PUBLIC_API_URL into a clean `/api/v1` base without duplicate `/v1` segments.
 * Accepts:
 * - "https://skilled4u-backend.vercel.app/v1"     -> "https://skilled4u-backend.vercel.app/v1"
 * - "https://skilled4u-backend.vercel.app/api/v1" -> "https://skilled4u-backend.vercel.app/api/v1"
 * - "http://10.0.2.2:3000"                        -> "http://10.0.2.2:3000/api/v1"
 */
export function getApiBaseUrl(): string {
  const raw = (process.env.EXPO_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  if (!raw) {
    throw new Error(
      "EXPO_PUBLIC_API_URL is not configured. Add it to your .env file and restart Expo."
    );
  }
  if (raw.endsWith("/api/v1") || raw.endsWith("/v1")) {
    return raw;
  }
  return `${raw}/api/v1`;
}

export function resolveBackendOrigin(): string {
  const base = getApiBaseUrl();
  return base.replace(/\/(api\/)?v1$/, "");
}

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  if (url.startsWith("/")) {
    try {
      return `${resolveBackendOrigin()}${url}`;
    } catch {
      return null;
    }
  }
  return url;
}

export async function getStoredSessionToken(): Promise<string | null> {
  return tokenCache.getToken(SESSION_TOKEN_KEY);
}

export async function setStoredSessionToken(token: string): Promise<void> {
  await tokenCache.saveToken(SESSION_TOKEN_KEY, token);
}

export async function clearStoredSessionToken(): Promise<void> {
  await tokenCache.deleteToken(SESSION_TOKEN_KEY);
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
  rawResponse?: boolean;
}

function normalizePath(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean.replace(/^\/(api\/)?v1(?=\/|$)/, "") || "/";
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuth = false, rawResponse = false, headers, ...rest } = options;
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${normalizePath(path)}`;

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    "X-Skilled4U-Client": "mobile",
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  if (!skipAuth) {
    const token = await getStoredSessionToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      "Unable to reach Skilled4U servers. Please check your internet connection.",
      0,
      "NETWORK_ERROR"
    );
  }

  const parsed = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      (parsed && typeof parsed === "object" && ("error" in parsed || "message" in parsed)
        ? String((parsed as { error?: string; message?: string }).error || (parsed as { message?: string }).message)
        : null) || `Request failed (${response.status})`;
    const code =
      parsed && typeof parsed === "object" && "code" in parsed
        ? String((parsed as { code?: string }).code)
        : undefined;

    const apiError = new ApiError(message, response.status, code, parsed);

    if (
      !skipAuth &&
      (response.status === 401 ||
        code === "SESSION_TIMEOUT" ||
        code === "ACCOUNT_SUSPENDED")
    ) {
      await clearStoredSessionToken();
      unauthorizedHandler?.(apiError);
    }

    throw apiError;
  }

  if (rawResponse) {
    return parsed as T;
  }

  if (parsed && typeof parsed === "object" && "data" in parsed) {
    return (parsed as { data: T }).data;
  }

  return parsed as T;
}

export const apiClient = {
  get: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "PATCH", body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, "method">) =>
    request<T>(path, { ...options, method: "DELETE" }),
};
