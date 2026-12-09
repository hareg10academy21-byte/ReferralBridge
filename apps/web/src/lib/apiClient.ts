import {
  DEMO_ROLE_HEADER,
  type ApiErrorDetail,
  type ApiErrorResponse,
  type DemoRole,
} from '@referralbridge/shared';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ApiErrorDetail[],
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  return '/api';
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  demoRole?: DemoRole;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.demoRole) {
    headers[DEMO_ROLE_HEADER] = options.demoRole;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the ReferralBridge API server. Confirm the backend is running.',
    );
  }

  let parsedJson: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      parsedJson = await response.json();
    } catch {
      parsedJson = null;
    }
  }

  if (!response.ok) {
    const apiError = parsedJson as ApiErrorResponse | null;
    if (apiError?.error?.message) {
      throw new ApiClientError(
        response.status,
        apiError.error.code || 'API_ERROR',
        apiError.error.message,
        apiError.error.details,
      );
    }

    throw new ApiClientError(
      response.status,
      'HTTP_ERROR',
      `Request failed with status ${response.status}.`,
    );
  }

  return parsedJson as T;
}
