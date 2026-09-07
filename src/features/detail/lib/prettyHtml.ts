const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])

const isWhitespaceText = (node: Node) =>
  node.nodeType === Node.TEXT_NODE && !(node.textContent ?? '').trim()

export function prettyHtml(html: string, maxDepth = 100): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const out: string[] = []

  const walk = (node: Node, depth: number) => {
    if (depth > maxDepth) {
      out.push('  '.repeat(maxDepth) + '<!-- … (max depth reached) -->\n')
      return
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const t = (node.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (t) out.push('  '.repeat(depth) + t + '\n')
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const el = node as Element
    const tag = el.tagName.toLowerCase()
    const attrs = Array.from(el.attributes)
      .map((a) => ` ${a.name}="${(a.value || '').replace(/"/g, '&quot;')}"`)
      .join('')
    const kids = Array.from(el.childNodes).filter((c) => !isWhitespaceText(c))
    if (VOID_TAGS.has(tag)) {
      out.push('  '.repeat(depth) + `<${tag}${attrs}>\n`)
    } else if (kids.length === 0) {
      out.push('  '.repeat(depth) + `<${tag}${attrs}></${tag}>\n`)
    } else if (tag === 'script' || tag === 'style') {
      out.push('  '.repeat(depth) + `<${tag}${attrs}>${el.textContent ?? ''}</${tag}>\n`)
    } else {
      out.push('  '.repeat(depth) + `<${tag}${attrs}>\n`)
      kids.forEach((k) => walk(k, depth + 1))
      out.push('  '.repeat(depth) + `</${tag}>\n`)
    }
  }
  walk(doc.documentElement, 0)
  return out.join('').trim()
}
