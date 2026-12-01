export interface ApiJsonResponse<T> {
  ok: boolean;
  status: number;
  statusText: string;
  contentType: string;
  isJson: boolean;
  isStartupHtml: boolean;
  data: T | null;
  rawText: string;
  error?: string;
}

export interface BackendHealthStatus {
  ok?: boolean;
  backendReady?: boolean;
  status?: string;
  service?: string;
  razorpayConfigured?: boolean;
  razorpayMode?: 'test' | 'live';
  razorpayDiagnostic?: string;
  razorpayDiagnosticCode?: string;
  razorpayWebhookConfigured?: boolean;
  shiprocketConfigured?: boolean;
  shiprocketDemoMode?: boolean;
  timestamp?: string;
  error?: string;
}

function assertSameOriginRelativePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed.startsWith('/')) {
    throw new Error(`API requests must use same-origin relative paths (got "${trimmed}").`);
  }
  return trimmed;
}

function stripHtmlSummary(rawHtml: string): string {
  return rawHtml
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function fetchApiJson<T>(
  relativePath: string,
  init?: RequestInit
): Promise<ApiJsonResponse<T>> {
  const url = assertSameOriginRelativePath(relativePath);
  const res = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
  const rawText = await res.text();
  const isJson =
    contentType.includes('application/json') || contentType.includes('+json');

  if (!isJson) {
    const cleanSnippet = stripHtmlSummary(rawText);
    const isStartupHtml = /starting server|<!doctype|<html/i.test(rawText);
    const error = /starting server/i.test(rawText)
      ? `Backend server is starting up (received HTTP ${res.status} "Starting Server..." HTML instead of JSON from ${url}).`
      : `Expected application/json from ${url}, received "${contentType || 'unknown'}" (HTTP ${res.status})${cleanSnippet ? `: ${cleanSnippet.slice(0, 140)}` : ''}.`;

    return {
      ok: false,
      status: res.status,
      statusText: res.statusText,
      contentType,
      isJson: false,
      isStartupHtml,
      data: null,
      rawText,
      error,
    };
  }

  let parsed: T | null = null;
  try {
    parsed = rawText ? (JSON.parse(rawText) as T) : ({} as T);
  } catch {
    return {
      ok: false,
      status: res.status,
      statusText: res.statusText,
      contentType,
      isJson: true,
      isStartupHtml: false,
      data: null,
      rawText,
      error: `Backend returned malformed JSON from ${url} (HTTP ${res.status}).`,
    };
  }

  const parsedError =
    parsed && typeof parsed === 'object' && 'error' in parsed
      ? (parsed as { error?: unknown }).error
      : undefined;

  return {
    ok: res.ok,
    status: res.status,
    statusText: res.statusText,
    contentType,
    isJson: true,
    isStartupHtml: false,
    data: parsed,
    rawText,
    error: !res.ok
      ? typeof parsedError === 'string' && parsedError.trim().length > 0
        ? parsedError
        : `HTTP ${res.status} (${res.statusText || 'Backend error'})`
      : undefined,
  };
}
