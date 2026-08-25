import { gunzipSync, unzipSync } from 'fflate'

export async function decompressFile(file: File): Promise<{ name: string; text: string }[]> {
  const lowerName = file.name.toLowerCase()

  if (lowerName.endsWith('.har')) {
    // Plain HAR — return as-is
    return [{ name: file.name, text: await file.text() }]
  }

  const buffer = new Uint8Array(await file.arrayBuffer())

  if (lowerName.endsWith('.har.gz') || lowerName.endsWith('.gz')) {
    // Gzipped HAR
    const decompressed = gunzipSync(buffer)
    const text = new TextDecoder().decode(decompressed)
    const harName = file.name.replace(/\.gz$/i, '')
    return [{ name: harName, text }]
  }

  if (lowerName.endsWith('.zip')) {
    // ZIP archive — extract all .har files
    const entries = unzipSync(buffer)
    const results: { name: string; text: string }[] = []
    for (const [name, data] of Object.entries(entries)) {
      if (name.toLowerCase().endsWith('.har')) {
        results.push({ name, text: new TextDecoder().decode(data) })
      }
    }
    if (results.length === 0) {
      throw new Error('No .har files found in ZIP archive')
    }
    return results
  }

  throw new Error(`Unsupported file type: ${file.name}`)
}
