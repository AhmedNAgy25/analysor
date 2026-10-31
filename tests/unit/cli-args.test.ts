import { describe, expect, it } from 'vitest'
import { getFlagNum, getFlagStrList, hasFlag, parseArgs } from '../../src/adapters/cli/args'

describe('parseArgs', () => {
  it('does not let boolean flags swallow the next positional argument', () => {
    const { positional, flags } = parseArgs(['--json', 'my-archive', '--include-noise', 'other'])
    expect(positional).toEqual(['my-archive', 'other'])
    expect(hasFlag(flags, 'json')).toBe(true)
    expect(hasFlag(flags, 'include-noise')).toBe(true)
  })

  it('accepts --key=value as well as --key value', () => {
    const { flags } = parseArgs(['--port=5191', '--top', '3'])
    expect(getFlagNum(flags, 'port')).toBe(5191)
    expect(getFlagNum(flags, 'top')).toBe(3)
  })

  it('collects repeated value flags', () => {
    const { flags } = parseArgs(['--tag', 'a', '--tag', 'b,c'])
    expect(getFlagStrList(flags, 'tag')).toEqual(['a', 'b', 'c'])
  })
})
