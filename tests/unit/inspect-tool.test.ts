import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { registerInspectTool } from '../../src/adapters/mcp/tools/inspect'

type Handler = (args: Record<string, unknown>) => Promise<{ content: { text: string }[] }>

const LONG = 'a'.repeat(24_990) + 'late error'
let dir: string
let archive: string
let shape: z.ZodRawShape
let handler: Handler

const inspect = async (args: Record<string, unknown> = {}) => {
  const input = z.object(shape).parse({ archive, entryIndex: 0, ...args })
  return JSON.parse((await handler(input)).content[0].text)
}

beforeAll(() => {
  registerInspectTool({
    tool: (_name: string, _description: string, input: z.ZodRawShape, run: Handler) => {
      shape = input
      handler = run
    },
  } as unknown as McpServer)

  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'analysor-inspect-'))
  archive = path.join(dir, 'long.har')
  const entry = {
    startedDateTime: '2026-01-01T00:00:00.000Z',
    time: 10,
    request: {
      method: 'POST',
      url: 'https://example.com/api',
      httpVersion: 'HTTP/1.1',
      headers: [],
      cookies: [],
      queryString: [],
      headersSize: -1,
      bodySize: 5,
      postData: { mimeType: 'text/plain', text: 'short' },
    },
    response: {
      status: 500,
      statusText: '',
      httpVersion: 'HTTP/1.1',
      headers: [],
      cookies: [],
      content: { size: LONG.length, mimeType: 'text/plain', text: LONG },
      redirectURL: '',
      headersSize: -1,
      bodySize: LONG.length,
    },
    cache: {},
    timings: { send: 0, wait: 10, receive: 0 },
  }
  const log = { version: '1.2', creator: { name: 'test', version: '1' }, entries: [entry] }
  fs.writeFileSync(archive, JSON.stringify({ log }))
})

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('inspect_request bodies', () => {
  it('returns the first 10,000 characters and nothing new without a range', async () => {
    const { postData, responseBody } = await inspect()
    expect(responseBody).toEqual({ text: LONG.slice(0, 10_000), truncated: true })
    expect(postData).toEqual({ mimeType: 'text/plain', text: 'short', truncated: false })
  })

  it('reads a long body in parts until nothing is left', async () => {
    let read = ''
    let part
    do {
      part = (await inspect({ bodyOffset: read.length })).responseBody
      expect(part.offset).toBe(read.length)
      expect(part.fullLength).toBe(LONG.length)
      read += part.text
    } while (part.truncated)
    expect(read).toBe(LONG)
  })

  it('applies the limit to both bodies', async () => {
    const { postData, responseBody } = await inspect({ bodyOffset: 1, bodyLimit: 3 })
    expect(postData).toMatchObject({ text: 'hor', truncated: true, offset: 1, fullLength: 5 })
    expect(responseBody).toMatchObject({ text: 'aaa', truncated: true, offset: 1 })
    expect((await inspect({ bodyOffset: 2, bodyLimit: 3 })).postData).toMatchObject({ text: 'ort', truncated: false })
  })

  it('returns an empty part past the end', async () => {
    const { responseBody } = await inspect({ bodyOffset: LONG.length })
    expect(responseBody).toMatchObject({ text: '', truncated: false, fullLength: LONG.length })
  })

  it.each([{ bodyOffset: -1 }, { bodyOffset: 1.5 }, { bodyLimit: 0 }, { bodyLimit: 50_001 }])(
    'refuses %o',
    async (range) => {
      await expect(inspect(range)).rejects.toThrow()
    },
  )
})
