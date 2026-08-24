export function mimeBase(mime: string): string {
  const m = mime.toLowerCase().split(';')[0].trim()
  return m || 'unknown'
}

export function guessResourceType(mime: string): string {
  const m = mimeBase(mime)
  if (m.includes('javascript') || m.includes('ecmascript')) return 'script'
  if (m.includes('html')) return 'document'
  if (m.includes('css')) return 'stylesheet'
  if (m.includes('image')) return 'image'
  if (m.includes('font') || m.includes('woff')) return 'font'
  if (m.includes('xml') || m.includes('xhtml')) return 'text'
  if (m.includes('json')) return 'json'
  if (m.includes('wasm')) return 'wasm'
  if (m === 'text/plain') return 'text'
  return 'other'
}
