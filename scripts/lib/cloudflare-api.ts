/**
 * Minimal Cloudflare API v4 client — the two calls this repo's deploy
 * scripts need (a GET and a POST/PATCH with a JSON body).
 *
 * [WHY]:    Every Cloudflare API error here is a plain HTTP status plus a
 *           JSON `errors` array. Wrapping that once means the deploy
 *           scripts can say "zone not found" or "token lacks DNS:Edit"
 *           instead of dumping a raw response body.
 * [INPUT]:  An API token and a path relative to the API root.
 * [OUTPUT]: The parsed `result` payload, or a thrown Error carrying
 *           Cloudflare's own message.
 */

const API_BASE = 'https://api.cloudflare.com/client/v4';

interface CloudflareError {
  code?: number;
  message?: string;
}

export { API_BASE };

export async function apiRequest<T>(
  path: string,
  token: string,
  options?: { method?: string; body?: unknown },
): Promise<T> {
  const method = options?.method ?? 'GET';
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: options?.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await res.text();
  let payload: { success?: boolean; result?: T; errors?: CloudflareError[] };
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error(`Cloudflare API returned non-JSON (HTTP ${res.status}): ${text.slice(0, 200)}`);
  }

  if (!res.ok || payload.success === false) {
    const detail = (payload.errors ?? []).map((e) => e.message ?? `code ${e.code}`).join('; ');
    throw new Error(
      `Cloudflare API ${method} ${path} failed (HTTP ${res.status}): ${detail || 'unknown error'}`,
    );
  }

  return payload.result as T;
}
