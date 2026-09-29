/**
 * Detected file format discriminator.
 * - 'har': Standard HAR 1.2 document (has `log.entries`)
 * - 'extension-json': Analysor Extension JSON (has `analysor.format === 'extension-capture'`)
 * - 'unknown': Unrecognized format
 */
export type DetectedFormat = 'har' | 'extension-json' | 'unknown'

interface AnalysorEnvelope {
  analysor?: { format?: string }
  log?: { entries?: unknown[] }
}

/**
 * Detect whether a parsed JSON object is a HAR document or Analysor Extension JSON.
 * Operates on an already-parsed object to avoid double-parsing.
 */
export function detectFormat(doc: unknown): DetectedFormat {
  if (!doc || typeof doc !== 'object') return 'unknown'
  const obj = doc as AnalysorEnvelope

  // Check for Analysor Extension JSON first (more specific)
  if (obj.analysor?.format === 'extension-capture') {
    return 'extension-json'
  }

  // Check for standard HAR
  if (obj.log && Array.isArray(obj.log.entries)) {
    return 'har'
  }

  return 'unknown'
}

/**
 * Detect format from raw JSON text without fully parsing when possible.
 * Uses a prefix scan for the discriminant field for efficiency on large files.
 * Falls back to full parse if prefix scan is inconclusive.
 */
export function detectFormatFromText(rawText: string): DetectedFormat {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return 'unknown'
  }

  // Quick prefix scan (first 1000 chars covers the envelope)
  const prefix = rawText.slice(0, 1000)

  if (prefix.includes('"extension-capture"')) {
    return 'extension-json'
  }

  // Standard HAR check in prefix
  if (prefix.includes('"log"') && prefix.includes('"entries"')) {
    return 'har'
  }

  // Fall back to safe full parse
  try {
    const doc = JSON.parse(rawText) as unknown
    return detectFormat(doc)
  } catch {
    return 'unknown'
  }
}
