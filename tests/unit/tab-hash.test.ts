import { describe, expect, it } from 'vitest'
import { hashFromTab, initialTab, tabFromHash } from '../../src/features/shell/lib/tabHash'

describe('tab hash routing', () => {
  it('lets a tab in the URL win over the saved tab', () => {
    expect(initialTab('summary', '#/requests')).toBe('requests')
  })

  it('falls back to the saved tab when the URL names none', () => {
    expect(initialTab('waterfall', '')).toBe('waterfall')
    expect(initialTab('waterfall', '#/unknown')).toBe('waterfall')
  })

  it('round-trips every tab through its hash', () => {
    for (const tab of ['summary', 'requests', 'waterfall', 'diff'] as const) {
      expect(tabFromHash(hashFromTab(tab))).toBe(tab)
    }
  })
})
