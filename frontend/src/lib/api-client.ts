import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { env } from "@/lib/env";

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

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// Auth tokens are stored only in backend-set HttpOnly cookies.
// Remove legacy JavaScript-readable cookies during the transition.
export function clearTokens() {
  if (typeof document === "undefined") return;
  document.cookie = `${env.authCookieName}=; Max-Age=0; Path=/; SameSite=Lax`;
  document.cookie = `${env.authRefreshCookie}=; Max-Age=0; Path=/; SameSite=Lax`;
}

function createApiClient(): AxiosInstance {
  const instance = axios.create({
    baseURL: env.apiUrl,
    timeout: env.apiTimeout,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    withCredentials: true,
  });

  instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    // Correlate frontend requests with backend logs.
    if (typeof window !== "undefined" && !config.headers["X-Request-ID"]) {
      config.headers["X-Request-ID"] =
        globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    }
    return config;
  });

  instance.interceptors.response.use(
    (res) => res,
    async (error: AxiosError<{ error?: { code?: string; message?: string; details?: unknown } }>) => {
      const status = error.response?.status ?? 0;
      const err = error.response?.data?.error;
      const original = error.config as RetryableConfig | undefined;

      // Attempt one silent refresh-token rotation before forcing login.
      const isAuthCall = original?.url?.includes("/auth/");
      if (status === 401 && typeof window !== "undefined" && original && !original._retry && !isAuthCall) {
        original._retry = true;
        try {
          await axios.post(
            `${env.apiUrl}/auth/refresh`,
            {},
            { timeout: env.apiTimeout, withCredentials: true },
          );
          // The API rotates HttpOnly cookies in the response. The browser
          // attaches the new access cookie automatically on this retry.
          return instance(original);
        } catch {
          // Refresh failed — fall through to logout below.
        }
        clearTokens();
        await axios.post(`${env.apiUrl}/auth/logout`, {}, { withCredentials: true }).catch(() => undefined);
        if (!window.location.pathname.includes("/login")) {
          window.location.href = "/login";
        }
      }

      throw new ApiError(
        err?.message ?? error.message ?? "An unexpected error occurred",
        status,
        err?.code,
        err?.details,
      );
    },
  );

  return instance;
}

export const api = createApiClient();

export type Paginated<T> = {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type ApiResponse<T> = {
  data: T;
  message?: string;
};
