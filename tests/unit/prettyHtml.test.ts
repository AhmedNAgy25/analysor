// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { prettyHtml } from '../../src/features/detail/lib/prettyHtml'

describe('prettyHtml', () => {
  it('indents nested elements', () => {
    const out = prettyHtml('<div><p>hi</p></div>')
    expect(out).toBe('<html>\n  <head></head>\n  <body>\n    <div>\n      <p>\n        hi\n      </p>\n    </div>\n  </body>\n</html>')
  })

  it('renders void tags without closing tag', () => {
    expect(prettyHtml('<img src="x.png">')).toContain('<img src="x.png">\n')
    expect(prettyHtml('<br>')).not.toContain('</br>')
  })

  it('escapes attribute quotes', () => {
    expect(prettyHtml('<div title="a &quot;b&quot;"></div>')).toContain('title="a &quot;b&quot;"')
  })

  it('keeps script content inline', () => {
    const out = prettyHtml('<script>if (a < b) {}</script>')
    expect(out).toContain('<script>if (a < b) {}</script>')
  })

  it('collapses whitespace-only text nodes', () => {
    expect(prettyHtml('<p>  a   b  </p>')).toContain('a b')
  })
})
