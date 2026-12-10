let inMemorySessionToken: string | null = null;
let inMemoryAdminToken: string | null = null;
let inMemoryCartToken: string | null = null;

export function setInMemorySessionToken(token: string | null): void {
  inMemorySessionToken = token;
}

export function getInMemorySessionToken(): string | null {
  return inMemorySessionToken;
}

export function setInMemoryAdminToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function setInMemoryCartToken(token: string | null): void {
  inMemoryCartToken = token;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemorySessionToken) {
    headers.Authorization = `Bearer ${inMemorySessionToken}`;
  }
  if (inMemoryAdminToken) {
    headers['X-Admin-Token'] = inMemoryAdminToken;
  }
  if (inMemoryCartToken) {
    headers['X-Cart-Token'] = inMemoryCartToken;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 55000);

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method || 'GET',
      headers,
      credentials: 'include',
      signal: controller.signal,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (err) {
    window.clearTimeout(timer);
    if ((err as Error)?.name === 'AbortError') {
      throw new Error('The request timed out while waiting for the store. Please try again.');
    }
    throw new Error('Unable to connect right now. Please check your connection and try again.');
  }
  window.clearTimeout(timer);

  const payload = (await response.json().catch(() => ({}))) as T & {
    error?: string;
    cartToken?: string;
  };

  if (payload && typeof payload === 'object' && 'cartToken' in payload && typeof payload.cartToken === 'string') {
    inMemoryCartToken = payload.cartToken;
  }

  if (!response.ok) {
    throw new Error(payload?.error || `Request failed (${response.status})`);
  }

  return payload;
}
