import AsyncStorage from '@react-native-async-storage/async-storage';
import { ENV, STORAGE_KEYS } from './config';

export class ApiError extends Error {
  status: number;
  field?: string;
  code?: string;

  constructor(
    message: string,
    status = 500,
    options?: { field?: string; code?: string }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = options?.field;
    this.code = options?.code;
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  requiresAuth?: boolean;
}

/**
 * Lightweight fetch wrapper ready for REST backend integration.
 * Automatically attaches Bearer token from AsyncStorage when `requiresAuth` is true.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, headers = {}, requiresAuth = true } = options;

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (requiresAuth) {
    const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    ENV.REQUEST_TIMEOUT_MS
  );

  try {
    const url = `${ENV.API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : null;

    if (!response.ok) {
      const msg =
        (parsed?.message as string) ||
        (parsed?.error as string) ||
        `Request failed (${response.status})`;
      throw new ApiError(msg, response.status, {
        field: parsed?.field as string | undefined,
        code: parsed?.code as string | undefined,
      });
    }

    return parsed as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error as Error)?.name === 'AbortError') {
      throw new ApiError('Request timed out. Please try again.', 408);
    }
    throw new ApiError(
      'Network error. Please check your connection and try again.',
      0
    );
  } finally {
    clearTimeout(timeout);
  }
}
