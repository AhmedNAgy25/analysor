import { describe, expect, it } from 'vitest'
import { gzipSync, zipSync, strToU8 } from 'fflate'
import { harTextFromBytes } from '../../src/features/ingest/lib/decompress-core'

const HAR = '{"log":{"entries":[]}}'

describe('harTextFromBytes', () => {
  it('passes plain text through', () => {
    expect(harTextFromBytes(strToU8(HAR), 'a.har')).toBe(HAR)
  })

  it('inflates gzip, detected from the bytes rather than the file name', () => {
    expect(harTextFromBytes(gzipSync(strToU8(HAR)), 'renamed.har')).toBe(HAR)
  })

  it('reads a ZIP holding one capture and ignores other members', () => {
    const zip = zipSync({ 'capture.har': strToU8(HAR), 'readme.txt': strToU8('hi') })
    expect(harTextFromBytes(zip, 'bundle.zip')).toBe(HAR)
  })

  it('explains what to do with a ZIP holding several captures', () => {
    const zip = zipSync({ 'a.har': strToU8(HAR), 'b.har': strToU8(HAR) })
    expect(() => harTextFromBytes(zip, 'bundle.zip')).toThrow(/holds 2 captures \(a\.har, b\.har\)/)
  })

  it('rejects binary junk with a readable message', () => {
    expect(() => harTextFromBytes(new Uint8Array([0x71, 0, 0x55, 0xff]), 'x.har')).toThrow(/binary data/)
  })
})
