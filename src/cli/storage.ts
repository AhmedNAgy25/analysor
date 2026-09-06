import fs from 'node:fs'
import path from 'node:path'

export interface ArchiveMetadata {
  id: string
  fileName: string
  capturedAt: string
  url?: string
  entryCount: number
  fileSizeBytes: number
  tags: string[]
}

export interface ArchiveIndex {
  version: 1
  archives: ArchiveMetadata[]
}

export function getArchivesDir(): string {
  const dir = path.join(process.cwd(), '.analysor', 'archives')
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function getIndexPath(): string {
  return path.join(getArchivesDir(), 'index.json')
}

export function readIndex(): ArchiveIndex {
  const indexPath = getIndexPath()
  if (!fs.existsSync(indexPath)) {
    return { version: 1, archives: [] }
  }
  try {
    const text = fs.readFileSync(indexPath, 'utf-8')
    const parsed = JSON.parse(text) as ArchiveIndex
    if (parsed && Array.isArray(parsed.archives)) {
      return parsed
    }
  } catch (err) {
    console.error('Failed to parse index.json:', err)
  }
  return { version: 1, archives: [] }
}

function getLockPath(): string {
  return `${getIndexPath()}.lock`
}

function acquireLock(maxRetries = 30, delayMs = 30): void {
  const lockPath = getLockPath()
  const pid = String(process.pid)
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      fs.writeFileSync(lockPath, pid, { flag: 'wx' })
      return
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code !== 'EEXIST') throw err
      // Re-entrant: already owned by this process
      try {
        const owner = fs.readFileSync(lockPath, 'utf-8')
        if (owner === pid) return
        // Stale lock (>5s) — break it
        const stat = fs.statSync(lockPath)
        if (Date.now() - stat.mtimeMs > 5000) {
          try {
            fs.unlinkSync(lockPath)
          } catch {}
          continue
        }
      } catch {}
      // Busy wait
      const start = Date.now()
      while (Date.now() - start < delayMs) {
        // spin
      }
    }
  }
  throw new Error(`Failed to acquire storage lock after ${maxRetries} retries: ${getLockPath()}`)
}

function releaseLock(): void {
  const lockPath = getLockPath()
  try {
    // Only release if we own it
    const owner = fs.readFileSync(lockPath, 'utf-8')
    if (owner === String(process.pid)) {
      fs.unlinkSync(lockPath)
    }
  } catch {}
}

export function withIndexLock<T>(fn: (index: ArchiveIndex) => T): T {
  acquireLock()
  try {
    const index = readIndex()
    const result = fn(index)
    // Caller may have mutated index; always persist
    // Use internal write without re-acquiring (owner check allows it)
    const indexPath = getIndexPath()
    const tempPath = `${indexPath}.${Date.now()}.tmp`
    fs.writeFileSync(tempPath, JSON.stringify(index, null, 2), 'utf-8')
    fs.renameSync(tempPath, indexPath)
    return result
  } finally {
    releaseLock()
  }
}

export function writeIndex(index: ArchiveIndex): void {
  acquireLock()
  try {
    const indexPath = getIndexPath()
    const tempPath = `${indexPath}.${Date.now()}.tmp`
    fs.writeFileSync(tempPath, JSON.stringify(index, null, 2), 'utf-8')
    fs.renameSync(tempPath, indexPath)
  } finally {
    releaseLock()
  }
}

function generateIdWithIndex(fileName: string, index: ArchiveIndex): string {
  const today = new Date().toISOString().slice(0, 10)
  const baseName = path.basename(fileName, path.extname(fileName))
  const cleanSlug = baseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  const baseId = `${today}-${cleanSlug || 'archive'}`

  const existingIds = new Set(index.archives.map((a) => a.id))

  if (!existingIds.has(baseId)) {
    return baseId
  }

  let counter = 2
  while (existingIds.has(`${baseId}-${counter}`)) {
    counter++
  }
  return `${baseId}-${counter}`
}

export function generateId(fileName: string): string {
  const index = readIndex()
  return generateIdWithIndex(fileName, index)
}

export function importArchive(filePath: string, tags: string[] = []): ArchiveMetadata {
  const resolvedPath = path.resolve(process.cwd(), filePath)
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`ARCHIVE_NOT_FOUND: Archive file not found at: ${filePath}`)
  }

  const rawText = fs.readFileSync(resolvedPath, 'utf-8')
  const stats = fs.statSync(resolvedPath)

  let entryCount = 0
  let url: string | undefined

  try {
    const doc = JSON.parse(rawText) as { log?: { entries?: unknown[]; pages?: { title?: string }[] } }
    if (!doc?.log || !Array.isArray(doc.log.entries)) {
      throw new Error("Missing 'log.entries' array. File is not a valid HAR archive.")
    }
    entryCount = doc.log.entries.length
    const firstEntry = doc.log.entries[0] as { request?: { url?: string } } | undefined
    if (firstEntry?.request?.url) {
      url = firstEntry.request.url
    }
    if (!url && doc.log.pages?.[0]?.title) {
      url = doc.log.pages[0].title
    }
  } catch (err) {
    throw new Error(`HAR_INVALID: Invalid HAR file content: ${err instanceof Error ? err.message : String(err)}`)
  }

  const fileName = path.basename(resolvedPath)

  // Use lock for index mutation to prevent lost updates
  let meta: ArchiveMetadata
  withIndexLock((index) => {
    const id = generateIdWithIndex(fileName, index)
    const archivesDir = getArchivesDir()
    const targetPath = path.join(archivesDir, `${id}.har`)

    // Copy file inside lock to ensure id uniqueness
    fs.writeFileSync(targetPath, rawText, 'utf-8')

    meta = {
      id,
      fileName,
      capturedAt: new Date().toISOString(),
      url,
      entryCount,
      fileSizeBytes: stats.size,
      tags: tags.filter(Boolean),
    }

    index.archives.unshift(meta)
  })

  return meta!
}

export function listArchives(filter?: { tag?: string }): ArchiveMetadata[] {
  const index = readIndex()
  if (filter?.tag) {
    return index.archives.filter((a) => a.tags.includes(filter.tag!))
  }
  return index.archives
}

export function getArchivePath(id: string): string {
  const archivesDir = path.resolve(getArchivesDir())
  const safeId = path.basename(id)
  const resolved = path.resolve(archivesDir, `${safeId}.har`)
  if (!resolved.startsWith(archivesDir)) {
    throw new Error(`ARCHIVE_NOT_FOUND: Invalid archive ID: ${id}`)
  }
  return resolved
}

export function readArchiveRaw(id: string): string {
  const p = getArchivePath(id)
  if (!fs.existsSync(p)) {
    throw new Error(`ARCHIVE_NOT_FOUND: Archive not found: ${id}`)
  }
  return fs.readFileSync(p, 'utf-8')
}

export function deleteArchive(id: string): void {
  const archivesDir = getArchivesDir()
  const filePath = path.join(archivesDir, `${id}.har`)
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath)
    } catch (e) {
      console.error(`Failed to delete file ${filePath}:`, e)
    }
  }

  withIndexLock((index) => {
    index.archives = index.archives.filter((a) => a.id !== id)
  })
}

export function tagArchive(id: string, tags: string[]): ArchiveMetadata {
  let result: ArchiveMetadata
  withIndexLock((index) => {
    const target = index.archives.find((a) => a.id === id)
    if (!target) {
      throw new Error(`ARCHIVE_NOT_FOUND: Archive not found: ${id}`)
    }
    target.tags = Array.from(new Set([...target.tags, ...tags]))
    result = target
  })
  return result!
}

export function untagArchive(id: string, tag: string): ArchiveMetadata {
  let result: ArchiveMetadata
  withIndexLock((index) => {
    const target = index.archives.find((a) => a.id === id)
    if (!target) {
      throw new Error(`ARCHIVE_NOT_FOUND: Archive not found: ${id}`)
    }
    target.tags = target.tags.filter((t) => t !== tag)
    result = target
  })
  return result!
}

export function pruneArchives(keepCount: number): string[] {
  let deletedIds: string[] = []
  withIndexLock((index) => {
    if (index.archives.length <= keepCount) {
      deletedIds = []
      return
    }

    const toKeep = index.archives.slice(0, keepCount)
    const toDelete = index.archives.slice(keepCount)
    deletedIds = []

    const archivesDir = getArchivesDir()
    for (const item of toDelete) {
      const filePath = path.join(archivesDir, `${item.id}.har`)
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath)
        } catch (e) {
          console.error(`Failed to delete file ${filePath}:`, e)
        }
      }
      deletedIds.push(item.id)
    }

    index.archives = toKeep
  })
  return deletedIds
}

export function resolveArchive(idOrPath: string): { id: string; raw: string } {
  // If it's a file path that exists directly:
  const directPath = path.resolve(process.cwd(), idOrPath)
  if (fs.existsSync(directPath) && fs.statSync(directPath).isFile()) {
    const base = path.basename(directPath, path.extname(directPath))
    return {
      id: base,
      raw: fs.readFileSync(directPath, 'utf-8'),
    }
  }

  // Otherwise check if it's an archive ID in .analysor/archives/
  const archivePath = getArchivePath(idOrPath)
  if (fs.existsSync(archivePath)) {
    return {
      id: idOrPath,
      raw: fs.readFileSync(archivePath, 'utf-8'),
    }
  }

  // Check without extension or case match
  const index = readIndex()
  const match = index.archives.find((a) => a.id === idOrPath || a.fileName === idOrPath)
  if (match) {
    return {
      id: match.id,
      raw: readArchiveRaw(match.id),
    }
  }

  throw new Error(`ARCHIVE_NOT_FOUND: Archive '${idOrPath}' could not be resolved from storage or filesystem.`)
}
