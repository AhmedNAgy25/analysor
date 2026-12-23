import { gunzipCapped, unzipCapped } from './decompress-core'

export { gunzipCapped, unzipCapped } from './decompress-core'

export async function decompressFile(file: File): Promise<{ name: string; text: string }[]> {
  const lowerName = file.name.toLowerCase()

  if (lowerName.endsWith('.har') || lowerName.endsWith('.json')) {
    // Plain HAR or JSON — return as-is
    return [{ name: file.name, text: await file.text() }]
  }

  const buffer = new Uint8Array(await file.arrayBuffer())

  if (lowerName.endsWith('.har.gz') || lowerName.endsWith('.gz')) {
    // Gzipped HAR — stream-inflate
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
