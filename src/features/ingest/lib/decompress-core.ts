import { Gunzip, Unzip, UnzipInflate, UnzipPassThrough } from 'fflate'
import { formatLimit } from '../../../shared/lib/format.js'
import { MAX_HAR_BYTES } from './limits.js'

/*
 * Byte-level decompression shared by the browser upload path and the Node
 * CLI/MCP. No DOM APIs here (see ADR 0005); `decompress.ts` adds the File wrapper.
 */

/** Refuse ZIP archives containing more than this many files. */
export const MAX_ARCHIVE_FILES = 100

function concat(chunks: Uint8Array[], total: number): Uint8Array {
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

export function gunzipCapped(
  buffer: Uint8Array,
  displayName: string,
  maxBytes: number = MAX_HAR_BYTES,
): Uint8Array {
  const gunzip = new Gunzip()
  const chunks: Uint8Array[] = []
  let total = 0
  gunzip.ondata = (data) => {
    total += data.length
    if (total > maxBytes) {
      throw new Error(
        `"${displayName}" inflates beyond the ${formatLimit(maxBytes)} size limit`,
      )
    }
    chunks.push(data)
  }
  try {
    gunzip.push(buffer, true)
  } catch (e) {
    if (e instanceof Error && e.message.includes('size limit')) throw e
    throw new Error(`Invalid gzip data in "${displayName}"`)
  }
  if (total === 0) {
    // fflate yields no data (and no error) for non-gzip input; an empty
    // payload is never a valid HAR, so fail fast here instead of downstream.
    throw new Error(`Invalid gzip data in "${displayName}"`)
  }
  return concat(chunks, total)
}

export function unzipCapped(
  buffer: Uint8Array,
  displayName: string,
  maxBytes: number = MAX_HAR_BYTES,
  maxFiles: number = MAX_ARCHIVE_FILES,
): { name: string; data: Uint8Array }[] {
  const unzipper = new Unzip()
  unzipper.register(UnzipInflate)
  unzipper.register(UnzipPassThrough)
  const results: { name: string; data: Uint8Array }[] = []
  let fileCount = 0
  let totalInflated = 0
  // Files whose onfile handler never calls start() are never inflated,
  // so non-.har entries cost nothing beyond their directory headers.
  unzipper.onfile = (file) => {
    if (!file.name.toLowerCase().endsWith('.har')) return
    fileCount += 1
    if (fileCount > maxFiles) {
      throw new Error(`"${displayName}" contains more than ${maxFiles} files`)
    }
    const chunks: Uint8Array[] = []
    let fileTotal = 0
    file.ondata = (err, data, final) => {
      if (err) throw err
      fileTotal += data.length
      totalInflated += data.length
      if (fileTotal > maxBytes || totalInflated > maxBytes) {
        throw new Error(
          `"${displayName}" inflates beyond the ${formatLimit(maxBytes)} size limit`,
        )
      }
      chunks.push(data)
      if (final) results.push({ name: file.name, data: concat(chunks, fileTotal) })
    }
    file.start()
  }
  try {
    unzipper.push(buffer, true)
  } catch (e) {
    if (
      e instanceof Error &&
      (e.message.includes('size limit') || e.message.includes('more than'))
    ) {
      throw e
    }
    throw new Error(`Invalid ZIP data in "${displayName}"`)
  }
  return results
}

const isGzip = (b: Uint8Array) => b.length > 2 && b[0] === 0x1f && b[1] === 0x8b
const isZip = (b: Uint8Array) => b.length > 3 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04

/**
 * Turns the bytes of a capture file into HAR/JSON text, whatever its wrapping:
 * plain text, gzip, or a ZIP holding exactly one .har. Format is detected from
 * the leading bytes, so a renamed file still works.
 */
export function harTextFromBytes(bytes: Uint8Array, displayName: string): string {
  if (isGzip(bytes)) return new TextDecoder().decode(gunzipCapped(bytes, displayName))
  if (isZip(bytes)) {
    const members = unzipCapped(bytes, displayName)
    if (members.length === 0) throw new Error(`HAR_INVALID: No .har files found in ZIP "${displayName}"`)
    if (members.length > 1) {
      const names = members.map((m) => m.name).join(', ')
      throw new Error(`HAR_INVALID: ZIP "${displayName}" holds ${members.length} captures (${names}); extract one and pass it directly`)
    }
    return new TextDecoder().decode(members[0].data)
  }
  if (bytes.subarray(0, 1024).includes(0)) {
    throw new Error(`HAR_INVALID: "${displayName}" is binary data, not a HAR, JSON, gzip or ZIP file`)
  }
  return new TextDecoder().decode(bytes)
}
