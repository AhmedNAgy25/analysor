/**
 * CORS policy for Analysor's local servers (`src/cli/server.ts` and the Vite
 * dev plugin in `vite.config.ts`).
 *
 * The GUI is served from the same origin as the API, so same-origin requests
 * never need CORS. Cross-origin access is granted only to loopback origins
 * (`http(s)://localhost[:port]`, `http(s)://127.0.0.1[:port]`), which covers
 * local tooling and scripts. Any other website (e.g. a malicious page open
 * while `analysor view` runs) gets no `Access-Control-Allow-Origin` header,
 * so browsers refuse to expose secret-bearing HAR responses to it, and its
 * preflighted mutating requests (POST/PATCH/DELETE) are rejected outright.
 *
 * Non-browser clients (curl, scripts) send no `Origin` header and are
 * unaffected — CORS is a browser-enforced mechanism only.
 *
 * NOTE: if a future "Send to Analysor" extension feature fetches this API
 * from a `chrome-extension://` origin, that origin must be explicitly
 * allowlisted here; it is intentionally not covered by the loopback rule.
 */

const LOOPBACK_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i

interface CorsRequest {
  headers: { origin?: unknown }
}

interface CorsResponse {
  setHeader(name: string, value: string | string[]): unknown
}

/** The request's origin if it is a loopback origin, otherwise null. */
export function getLoopbackOrigin(req: CorsRequest): string | null {
  const origin = req.headers.origin
  return typeof origin === 'string' && LOOPBACK_ORIGIN.test(origin) ? origin : null
}

/**
 * Emit CORS response headers for loopback origins only. For any other
 * `Origin` (or none at all) this is a no-op: same-origin and non-browser
 * callers don't need the headers, and untrusted websites must not get them.
 */
export function setCors(req: CorsRequest, res: CorsResponse): void {
  const origin = getLoopbackOrigin(req)
  if (!origin) return
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
}

/**
 * Whether a CORS preflight (OPTIONS) may proceed. Requests without an
 * `Origin` header are not cross-origin browser requests, so they pass.
 */
export function isPreflightAllowed(req: CorsRequest): boolean {
  const origin = req.headers.origin
  return typeof origin !== 'string' || getLoopbackOrigin(req) !== null
}
