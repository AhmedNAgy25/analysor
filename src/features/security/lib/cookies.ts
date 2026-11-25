import type { HarCookie, HarHeader, NormalizedEntry } from '../../../shared/types/har'
import { containsSecret, isAlreadyRedacted } from './patterns'

export interface ExposedCookie {
  name: string
  value: string
  direction: 'sent' | 'set'
}

/** Cookies that only remember a display preference and never identify anyone. */
const PREFERENCE_COOKIE =
  /^(?:next[_-]?locale|i18n(?:ext)?(?:lng|_redirected)?|locale|lang(?:uage)?|dir|theme|color[_-]?(?:scheme|mode)|dark[_-]?mode|time[_-]?zone|tz|currency|sidebar(?:[_:-]?(?:state|open|collapsed))?|cookie[_-]?consent)$/i

/** A preference is a short plain word or tag such as `ar`, `en-US` or `Africa/Cairo`. */
const PREFERENCE_VALUE = /^[\w/+.,%-]{1,32}$/

function isHarmless({ name, value }: ExposedCookie): boolean {
  if (value === '') return true
  return PREFERENCE_COOKIE.test(name) && PREFERENCE_VALUE.test(value) && !containsSecret(value)
}

function parsePair(pair: string): { name: string; value: string } {
  const eq = pair.indexOf('=')
  if (eq < 0) return { name: pair.trim(), value: '' }
  return { name: pair.slice(0, eq).trim(), value: pair.slice(eq + 1).trim() }
}

function fromHeaders(headers: HarHeader[], name: 'cookie' | 'set-cookie') {
  const values = headers.filter((h) => h.name.toLowerCase() === name).map((h) => h.value)
  // A HAR may join several Set-Cookie headers into one value, one per line.
  const pairs =
    name === 'cookie'
      ? values.flatMap((v) => v.split(';'))
      : values.flatMap((v) => v.split('\n')).map((line) => line.split(';')[0])
  return pairs.map(parsePair).filter((c) => c.name !== '')
}

function pick(parsed: HarCookie[], headers: HarHeader[], headerName: 'cookie' | 'set-cookie') {
  return parsed.length > 0 ? parsed : fromHeaders(headers, headerName)
}

/**
 * Lists the cookies an entry exposes, once each. The HAR carries them twice (as a
 * raw header and as a parsed list); the header is only read when the list is empty.
 */
export function listExposedCookies(e: NormalizedEntry): ExposedCookie[] {
  const sent = pick(e.requestCookies, e.requestHeaders, 'cookie')
  const set = pick(e.responseCookies, e.responseHeaders, 'set-cookie')
  return [
    ...sent.map((c): ExposedCookie => ({ name: c.name, value: c.value || '', direction: 'sent' })),
    ...set.map((c): ExposedCookie => ({ name: c.name, value: c.value || '', direction: 'set' })),
  ].filter((c) => !isAlreadyRedacted(c.name) && !isAlreadyRedacted(c.value) && !isHarmless(c))
}
