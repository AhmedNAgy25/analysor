import { describe, expect, it } from 'vitest'
import { buildOpenCommand } from '../../src/adapters/cli/commands/view'

describe('buildOpenCommand', () => {
  it('passes an empty window title before the URL on Windows', () => {
    expect(buildOpenCommand('http://localhost:5176', 'win32')).toBe('start "" "http://localhost:5176"')
    expect(buildOpenCommand('http://localhost:5176?archive=2026-12-23%20auth', 'win32')).toBe(
      'start "" "http://localhost:5176?archive=2026-12-23%20auth"',
    )
  })

  it('uses open on macOS and xdg-open on Linux', () => {
    expect(buildOpenCommand('http://localhost:5176', 'darwin')).toBe('open "http://localhost:5176"')
    expect(buildOpenCommand('http://localhost:5176', 'linux')).toBe('xdg-open "http://localhost:5176"')
  })
})
