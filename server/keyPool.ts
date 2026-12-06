/**
 * Key pools for providers that can be given more than one API key.
 *
 * A provider's primary credential lives under its documented env name
 * (NVIDIA_API_KEY). Extra credentials for the same provider are stored under
 * numbered siblings (NVIDIA_API_KEY_2, NVIDIA_API_KEY_3, ...). Every caller
 * that talks to that provider resolves the whole pool, so a key that is out of
 * credit, revoked or rate limited never breaks the feature it powers: the next
 * configured key answers instead.
 */

const MAX_SIBLINGS = 9;

/** All distinct, non-empty values configured for a key, primary first. */
export function keyPool(prefix: string): string[] {
  const keys: string[] = [];
  const push = (value: string | undefined) => {
    const clean = (value || "").trim();
    if (clean && !keys.includes(clean)) keys.push(clean);
  };
  push(process.env[prefix]);
  for (let i = 2; i <= MAX_SIBLINGS; i++) push(process.env[`${prefix}_${i}`]);
  return keys;
}

/** True when at least one credential exists for this key name. */
export function keyPoolConfigured(prefix: string): boolean {
  return keyPool(prefix).length > 0;
}

/**
 * Statuses that mean "this credential cannot serve the request" rather than
 * "this request is bad". A 5xx or a 400 is not retried on another key, because
 * the model or payload is the problem, not the key.
 */
export function isKeyFailure(status: number): boolean {
  return status === 401 || status === 402 || status === 403 || status === 429;
}

/**
 * Run a request builder against each configured key until one answers without
 * a credential failure. Returns the last response when every key fails, so the
 * caller still reports the real upstream error.
 */
export async function poolFetch(prefix: string, build: (key: string) => Promise<Response>): Promise<Response> {
  const keys = keyPool(prefix);
  if (!keys.length) throw new Error(`${prefix} is not configured.`);
  let last: Response | null = null;
  for (const key of keys) {
    const res = await build(key);
    if (!isKeyFailure(res.status)) return res;
    try { await res.text(); } catch { /* drain so the socket can be reused */ }
    last = res;
  }
  return last as Response;
}
