import { describe, expect, it } from 'vitest'
import { gzipSync, zipSync, strToU8 } from 'fflate'
import {
  decompressFile,
  gunzipCapped,
  unzipCapped,
  MAX_ARCHIVE_FILES,
  MAX_HAR_BYTES,
} from '../../src/features/ingest/lib/decompress'

const HAR_TEXT = JSON.stringify({
  log: { version: '1.2', creator: { name: 'c', version: '1' }, entries: [] },
})

const toFile = (name: string, data: Uint8Array | string): File =>
  new File([data instanceof Uint8Array ? data : data], name)

describe('decompressFile', () => {
  it('passes plain .har through untouched', async () => {
    const out = await decompressFile(toFile('a.har', HAR_TEXT))
    expect(out).toEqual([{ name: 'a.har', text: HAR_TEXT }])
  })

  it('round-trips a gzipped HAR', async () => {
    const out = await decompressFile(toFile('a.har.gz', gzipSync(strToU8(HAR_TEXT))))
    expect(out).toEqual([{ name: 'a.har', text: HAR_TEXT }])
  })

  it('extracts only .har members from a ZIP', async () => {
    const zip = zipSync({
      'a.har': strToU8(HAR_TEXT),
      'notes.txt': strToU8('ignore me'),
      'nested/b.har': strToU8(HAR_TEXT),
    })
    const out = await decompressFile(toFile('caps.zip', zip))
    expect(out.map((r) => r.name).sort()).toEqual(['a.har', 'nested/b.har'])
    expect(out[0].text).toBe(HAR_TEXT)
  })

  it('rejects a gzip bomb that inflates past the cap', () => {
    // 1 MB of zeros compresses to ~1 KB but inflates 1000x.
    const bomb = gzipSync(new Uint8Array(1024 * 1024))
    expect(() => gunzipCapped(bomb, 'bomb.har.gz', 1024)).toThrow(/size limit/)
  })

  it('rejects a ZIP bomb that inflates past the cap', () => {
    const zip = zipSync({ 'bomb.har': new Uint8Array(1024 * 1024) })
    expect(() => unzipCapped(zip, 'bomb.zip', 1024)).toThrow(/size limit/)
  })

  it('rejects ZIPs that inflate past a total cap across members', () => {
    const zip = zipSync({
      'a.har': new Uint8Array(600),
      'b.har': new Uint8Array(600),
    })
    expect(() => unzipCapped(zip, 'total.zip', 1000)).toThrow(/size limit/)
  })

  it('rejects ZIPs with more files than allowed', async () => {
    const members: Record<string, Uint8Array> = {}
    for (let i = 0; i < MAX_ARCHIVE_FILES + 1; i++) {
      members[`f${i}.har`] = strToU8(HAR_TEXT)
    }
    const zip = zipSync(members)
    await expect(decompressFile(toFile('many.zip', zip))).rejects.toThrow(/more than/)
  })

  it('rejects ZIPs with no .har members', async () => {
    const zip = zipSync({ 'notes.txt': strToU8('hello') })
    await expect(decompressFile(toFile('empty.zip', zip))).rejects.toThrow(/No .har files/)
  })

  it('rejects corrupt gzip data', async () => {
    await expect(decompressFile(toFile('bad.har.gz', new Uint8Array([1, 2, 3])))).rejects.toThrow(
      /Invalid gzip/,
    )
  })

  it('rejects unsupported file types', async () => {
    await expect(decompressFile(toFile('a.txt', 'hello'))).rejects.toThrow(/Unsupported file type/)
  })

  it('exposes sane default caps', () => {
    expect(MAX_HAR_BYTES).toBe(200 * 1024 * 1024)
    expect(MAX_ARCHIVE_FILES).toBeGreaterThan(0)
  })
})
