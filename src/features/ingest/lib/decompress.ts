import { Gunzip, Unzip, UnzipInflate, UnzipPassThrough } from 'fflate'
import { formatLimit } from '../../../shared/lib/format'
import { MAX_HAR_BYTES } from './limits'

export { MAX_HAR_BYTES }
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

export async function decompressFile(file: File): Promise<{ name: string; text: string }[]> {
  const lowerName = file.name.toLowerCase()

  if (lowerName.endsWith('.har') || lowerName.endsWith('.json')) {
    // Plain HAR or JSON — return as-is (size enforced later in parseArchive/parseHar)
    return [{ name: file.name, text: await file.text() }]
  }

  const buffer = new Uint8Array(await file.arrayBuffer())

  if (lowerName.endsWith('.har.gz') || lowerName.endsWith('.gz')) {
    // Gzipped HAR — stream-inflate with a cap so bombs abort early
    const data = gunzipCapped(buffer, file.name)
    const harName = file.name.replace(/\.gz$/i, '')
    return [{ name: harName, text: new TextDecoder().decode(data) }]
  }

  if (lowerName.endsWith('.zip')) {
    // ZIP archive — only .har members are ever inflated
    const entries = unzipCapped(buffer, file.name)
    const results = entries.map(({ name, data }) => ({
      name,
      text: new TextDecoder().decode(data),
    }))
    if (results.length === 0) {
      throw new Error('No .har files found in ZIP archive')
    }
    return results
  }

  throw new Error(`Unsupported file type: ${file.name}`)
}
