export const ErrorCodes = {
  ARCHIVE_NOT_FOUND: 'ARCHIVE_NOT_FOUND',
  HAR_INVALID: 'HAR_INVALID',
  ENTRY_NOT_FOUND: 'ENTRY_NOT_FOUND',
  STORAGE_ERROR: 'STORAGE_ERROR',
  PORT_IN_USE: 'PORT_IN_USE',
  UNKNOWN: 'UNKNOWN',
} as const

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes]

export function toErrorCode(err: unknown): ErrorCode {
  const msg = err instanceof Error ? err.message : String(err)
  if (msg.includes('could not be resolved') || msg.includes('Archive not found') || msg.includes('Archive file not found')) {
    return ErrorCodes.ARCHIVE_NOT_FOUND
  }
  if (msg.includes('not a valid HAR') || msg.includes('Invalid HAR') || msg.includes('Invalid JSON') || msg.includes('log.entries')) {
    return ErrorCodes.HAR_INVALID
  }
  if (msg.includes('Entry index') && msg.includes('not found')) {
    return ErrorCodes.ENTRY_NOT_FOUND
  }
  if (msg.includes('Port') && msg.includes('in use')) {
    return ErrorCodes.PORT_IN_USE
  }
  if (msg.includes('Failed to') || msg.includes('Storage')) {
    return ErrorCodes.STORAGE_ERROR
  }
  return ErrorCodes.UNKNOWN
}

export function formatError(code: ErrorCode, message: string): string {
  return `${code}: ${message}`
}

/** Splits a leading `CODE: ` off a message produced by storage or parsing, if it is a known code. */
function splitKnownCode(raw: string): { code?: ErrorCode; rest: string } {
  const m = /^([A-Z_]+): /.exec(raw)
  const known = Object.values(ErrorCodes) as string[]
  return m && known.includes(m[1]) ? { code: m[1] as ErrorCode, rest: raw.slice(m[0].length) } : { rest: raw }
}

export function classifyAndFormat(err: unknown, fallbackPrefix: string): string {
  const raw = err instanceof Error ? err.message : String(err)
  const { code: embedded, rest: msg } = splitKnownCode(raw)
  const code = embedded ?? toErrorCode(err)
  const prefix = fallbackPrefix ? `${fallbackPrefix}: ` : ''
  return formatError(code, `${prefix}${msg}`.trim())
}
