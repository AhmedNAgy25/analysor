import type { NormalizedEntry } from '../types/har.js'
import { splitUrl } from './url.js'

export type NoiseCategory = 'dev_tooling' | 'browser_noise' | 'unrelated_loopback' | 'clean'

export interface NoiseAnalysis {
  isNoise: boolean
  category: NoiseCategory
  reason?: string
}

export interface NoiseFilterOptions {
  excludeDevTooling?: boolean
  excludeBrowserNoise?: boolean
  excludeUnrelatedLoopback?: boolean
}

export interface PrimaryOrigin {
  host: string
  port: string
  isLoopback: boolean
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1'])

/**
 * Checks if a hostname is a loopback/localhost address.
 */
export function isLoopbackHost(host: string): boolean {
  if (!host) return false
  const clean = host.toLowerCase().replace(/^\[|\]$/g, '')
  if (LOOPBACK_HOSTS.has(clean)) return true
  if (clean.endsWith('.localhost')) return true
  return false
}

/**
 * Detects the primary origin of a capture session from the first HTML document
 * or navigation request.
 */
export function detectPrimaryOrigin(entries: NormalizedEntry[]): PrimaryOrigin | null {
  if (!entries || entries.length === 0) return null

  // Prioritize first document / HTML request
  const firstDoc = entries.find(
    (e) => e.resourceType === 'document' || e.mimeType.toLowerCase().includes('html'),
  )
  const primary = firstDoc || entries[0]
  if (!primary || !primary.url) return null

  const host = primary.url.host || ''
  const port = primary.url.port || ''
  const isLoopback = isLoopbackHost(host)

  return { host, port, isLoopback }
}

/**
 * True when the captured app itself made this request. A local frontend usually
 * talks to an API on another port, and the browser names the calling page in
 * `Origin` / `Referer` (or the initiator), which a background daemon never has.
 */
function isCalledByPrimaryApp(entry: NormalizedEntry, primaryOrigin: PrimaryOrigin): boolean {
  const callers = entry.requestHeaders
    .filter((h) => ['origin', 'referer'].includes(h.name.toLowerCase()))
    .map((h) => h.value)
  if (entry.initiatorUrl) callers.push(entry.initiatorUrl)

  return callers.some((caller) => {
    const { host, port } = splitUrl(caller)
    return isLoopbackHost(host) && port === primaryOrigin.port
  })
}

/**
 * Classifies an individual HAR entry into a noise category.
 */
export function classifyEntry(
  entry: NormalizedEntry,
  primaryOrigin?: PrimaryOrigin | null,
): NoiseAnalysis {
  const url = entry.url
  if (!url) return { isNoise: false, category: 'clean' }

  const proto = (url.protocol || '').toLowerCase()
  const pathname = (url.pathname || '').toLowerCase()
  const search = (url.search || '').toLowerCase()
  const host = (url.host || '').toLowerCase()

  // 1. Browser Extensions
  if (proto === 'chrome-extension' || proto === 'moz-extension') {
    return {
      isNoise: true,
      category: 'browser_noise',
      reason: 'Browser extension internal request',
    }
  }

  // 2. Browser favicon 404 spam during local testing
  if (isLoopbackHost(host) && pathname === '/favicon.ico' && entry.status === 404) {
    return {
      isNoise: true,
      category: 'browser_noise',
      reason: 'Local dev favicon 404',
    }
  }

  // 3. WebSockets & Protocol Upgrades (HMR listeners, chat daemons, telemetry streams)
  if (
    proto === 'ws' ||
    proto === 'wss' ||
    entry.status === 101 ||
    entry.raw.request?.url?.startsWith('ws:') ||
    entry.raw.request?.url?.startsWith('wss:') ||
    entry.requestHeaders.some(
      (h) => h.name.toLowerCase() === 'upgrade' && h.value.toLowerCase().includes('websocket'),
    )
  ) {
    return {
      isNoise: true,
      category: 'dev_tooling',
      reason: 'WebSocket or streaming connection',
    }
  }

  // 4. Source Maps
  if (
    pathname.endsWith('.map') ||
    pathname.endsWith('.js.map') ||
    pathname.endsWith('.css.map') ||
    entry.initiatorType === 'sourcemap' ||
    ((entry.mimeType.includes('json') || entry.mimeType.includes('octet-stream')) &&
      pathname.includes('.map'))
  ) {
    return {
      isNoise: true,
      category: 'dev_tooling',
      reason: 'Source map asset',
    }
  }

  // 5. Modern Dev Server & HMR Signatures
  // Vite & Local Dev Server Unbundled Source Assets
  if (
    pathname.startsWith('/@vite/') ||
    pathname.startsWith('/@id/') ||
    pathname.startsWith('/@fs/') ||
    pathname.startsWith('/@react-refresh') ||
    pathname.includes('/.vite/') ||
    pathname.includes('__vite_ping') ||
    search.includes('__vite_ping') ||
    pathname === '/@vite/client' ||
    pathname.includes('react-refresh') ||
    (isLoopbackHost(host) && (
      pathname.startsWith('/src/') ||
      pathname.startsWith('/node_modules/') ||
      pathname.endsWith('.tsx') ||
      pathname.endsWith('.ts') ||
      pathname.endsWith('.jsx') ||
      pathname.endsWith('.scss') ||
      pathname.endsWith('.sass') ||
      pathname.endsWith('.less') ||
      search.includes('import') ||
      search.includes('?t=') ||
      search.includes('&t=')
    ))
  ) {
    return {
      isNoise: true,
      category: 'dev_tooling',
      reason: 'Local dev server runtime, HMR, or unbundled source asset',
    }
  }

  // Next.js & Turbopack
  if (
    pathname.includes('/_next/webpack-hmr') ||
    pathname.includes('/__turbopack-hmr__') ||
    pathname.includes('/__nextjs_original-stack-frame') ||
    pathname.includes('/_next/static/development/')
  ) {
    return {
      isNoise: true,
      category: 'dev_tooling',
      reason: 'Next.js / Turbopack HMR asset',
    }
  }

  // Webpack Dev Server & LiveReload
  if (
    pathname.includes('/webpack-dev-server/') ||
    pathname.includes('.hot-update.json') ||
    pathname.includes('.hot-update.js') ||
    pathname.includes('/hot-update/') ||
    pathname.includes('/livereload.js') ||
    pathname.includes('/livereload')
  ) {
    return {
      isNoise: true,
      category: 'dev_tooling',
      reason: 'Webpack / LiveReload HMR asset',
    }
  }

  // 6. Cross-Origin Localhost Daemons (Unrelated Loopback)
  if (primaryOrigin) {
    if (!primaryOrigin.isLoopback && isLoopbackHost(host)) {
      // Main capture is remote (e.g. production site), but local background daemon was captured
      return {
        isNoise: true,
        category: 'unrelated_loopback',
        reason: 'Localhost request during remote site profiling',
      }
    }

    if (primaryOrigin.isLoopback && isLoopbackHost(host)) {
      // Both are loopback: another port is the app's own API if the app called it,
      // and an unrelated local service otherwise.
      const isOtherPort = primaryOrigin.port && url.port && primaryOrigin.port !== url.port
      if (isOtherPort && !isCalledByPrimaryApp(entry, primaryOrigin)) {
        return {
          isNoise: true,
          category: 'unrelated_loopback',
          reason: `Background local service on port :${url.port} (target app is on :${primaryOrigin.port})`,
        }
      }
    }
  }

  return { isNoise: false, category: 'clean' }
}

/**
 * Filters out noise entries based on the provided configuration options.
 */
export function filterNoise(
  entries: NormalizedEntry[],
  options: NoiseFilterOptions = {},
  primaryOrigin?: PrimaryOrigin | null,
): NormalizedEntry[] {
  const {
    excludeDevTooling = true,
    excludeBrowserNoise = true,
    excludeUnrelatedLoopback = true,
  } = options

  const origin = primaryOrigin ?? detectPrimaryOrigin(entries)

  return entries.filter((e) => {
    const analysis = classifyEntry(e, origin)
    if (!analysis.isNoise) return true

    if (analysis.category === 'dev_tooling' && excludeDevTooling) return false
    if (analysis.category === 'browser_noise' && excludeBrowserNoise) return false
    if (analysis.category === 'unrelated_loopback' && excludeUnrelatedLoopback) return false

    return true
  })
}

/**
 * Counts the occurrences of each noise category in the entries.
 */
export function countNoiseByType(
  entries: NormalizedEntry[],
  primaryOrigin?: PrimaryOrigin | null,
): Record<NoiseCategory, number> {
  const origin = primaryOrigin ?? detectPrimaryOrigin(entries)
  const counts: Record<NoiseCategory, number> = {
    dev_tooling: 0,
    browser_noise: 0,
    unrelated_loopback: 0,
    clean: 0,
  }

  for (const e of entries) {
    const analysis = classifyEntry(e, origin)
    counts[analysis.category]++
  }

  return counts
}
