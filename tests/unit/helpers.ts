import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach } from 'vitest'
import type { NormalizedEntry } from '../../src/shared/types/har'

/**
 * Runs each test in its own temporary working directory. Archive storage lives
 * under the current directory, so without this a test that prunes or deletes
 * would remove the developer's real captures. Call it before any other hook, and
 * resolve paths to repo files at module load, while the repo is still current.
 */
export function useTempCwd(): void {
  let original = ''
  let directory = ''

  beforeEach(() => {
    original = process.cwd()
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'analysor-unit-'))
    process.chdir(directory)
  })

  afterEach(() => {
    process.chdir(original)
    fs.rmSync(directory, { recursive: true, force: true })
  })
}

export function makeEntry(over: Partial<NormalizedEntry> = {}): NormalizedEntry {
  return {
    index: 0,
    raw: {} as never,
    startedAt: 0,
    method: 'GET',
    url: {
      protocol: 'https',
      host: 'example.com',
      port: '',
      pathname: '/',
      search: '',
      full: 'https://example.com/',
    },
    status: 200,
    statusText: 'OK',
    mimeType: 'text/html',
    resourceType: 'document',
    initiatorType: 'other',
    time: 0,
    timings: { blocked: -1, dns: -1, ssl: -1, connect: -1, send: -1, wait: -1, receive: -1 },
    timingsRaw: {},
    requestHeaders: [],
    requestCookies: [],
    queryString: [],
    responseHeaders: [],
    responseCookies: [],
    hasPostData: false,
    postDataText: '',
    postDataMimeType: '',
    bodyText: '',
    bodySize: 0,
    transferSize: 0,
    headersSize: 0,
    serverIPAddress: '',
    connection: '',
    pageref: '',
    error: '',
    redirectURL: '',
    encoding: '',
    initiatorUrl: '',
    ...over,
  }
}

export function makeHarJson(
  entries: Record<string, unknown>[],
  over: Record<string, unknown> = {},
): string {
  return JSON.stringify({
    log: {
      version: '1.2',
      creator: { name: 'test', version: '1.0' },
      pages: [],
      entries,
      ...over,
    },
  })
}
