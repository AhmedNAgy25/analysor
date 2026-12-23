import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { formatLimit } from '../../shared/lib/format.js'
import { detectFormatFromText } from '../../features/ingest/lib/detect-format.js'
import { convertExtensionJsonToHar, type ExtensionJsonDoc } from '../../features/ingest/lib/convert-extension-json.js'
import { harTextFromBytes } from '../../features/ingest/lib/decompress-core.js'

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

// Null distinguishes a damaged index from a valid, empty archive store.
// Filesystem errors must propagate instead of being treated as data corruption.
function readIndexFile(): ArchiveIndex | null {
  let text: string
  try {
    text = fs.readFileSync(getIndexPath(), 'utf-8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, archives: [] }
    throw err
  }
  try {
    const parsed = JSON.parse(text) as ArchiveIndex
    return parsed && Array.isArray(parsed.archives) ? parsed : null
  } catch {
    return null
  }
}

function rebuildIndex(): ArchiveIndex {
  const archives: ArchiveMetadata[] = []
  const dir = getArchivesDir()
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.har')) continue
    const filePath = path.join(dir, entry.name)
    const text = fs.readFileSync(filePath, 'utf-8')
    let doc: { log?: { entries?: { request?: { url?: string } }[]; pages?: { title?: string }[] } }
    try {
      doc = JSON.parse(text)
    } catch {
      console.error(`Skipping unreadable HAR during index recovery: ${entry.name}`)
      continue
    }
    if (!Array.isArray(doc?.log?.entries)) {
      console.error(`Skipping invalid HAR during index recovery: ${entry.name}`)
      continue
    }
    const stat = fs.statSync(filePath)
    archives.push({
      id: path.basename(entry.name, '.har'),
      // Original names, tags and import timestamps only existed in the index.
      fileName: entry.name,
      capturedAt: stat.mtime.toISOString(),
      url: doc.log.entries[0]?.request?.url || doc.log.pages?.[0]?.title,
      entryCount: doc.log.entries.length,
      fileSizeBytes: stat.size,
      tags: [],
    })
  }
  archives.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt) || a.id.localeCompare(b.id))
  return { version: 1, archives }
}

// Caller owns the existing storage lock. Recheck the file after acquiring it
// so a second reader cannot replace a repair that has already succeeded.
function readIndexLocked(): ArchiveIndex {
  const index = readIndexFile()
  if (index) return index
  const backup = `${getIndexPath()}.corrupt-${randomUUID()}`
  fs.copyFileSync(getIndexPath(), backup, fs.constants.COPYFILE_EXCL)
  const recovered = rebuildIndex()
  writeIndexInternal(recovered)
  console.error(`Recovered ${recovered.archives.length} archives; damaged index saved to ${backup}. Original filenames, import dates and tags cannot be recovered from the HAR files.`)
  return recovered
}

export function readIndex(): ArchiveIndex {
  const index = readIndexFile()
  if (index) return index
  acquireLock()
  try {
    return readIndexLocked()
  } finally {
    releaseLock()
  }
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

function writeIndexInternal(index: ArchiveIndex): void {
  const indexPath = getIndexPath()
  const tempPath = `${indexPath}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`
  try {
    fs.writeFileSync(tempPath, JSON.stringify(index, null, 2), 'utf-8')
    fs.renameSync(tempPath, indexPath)
  } finally {
    if (fs.existsSync(tempPath)) {
      try { fs.unlinkSync(tempPath) } catch {}
    }
  }
}

export function withIndexLock<T>(fn: (index: ArchiveIndex) => T): T {
  acquireLock()
  try {
    const index = readIndexLocked()
    const result = fn(index)
    writeIndexInternal(index)
    return result
  } finally {
    releaseLock()
  }
}

export function writeIndex(index: ArchiveIndex): void {
  acquireLock()
  try {
    if (readIndexFile() === null) {
      readIndexLocked()
      // The caller's snapshot may predate recovery; don't replace the rebuilt
      // metadata with that stale snapshot.
      throw new Error('Damaged index recovered; read the current index before writing it.')
    }
    writeIndexInternal(index)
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
  // An unindexed HAR (for example, an invalid capture skipped in recovery)
  // must not be overwritten by a later import with the same name.
  const exists = (id: string) => existingIds.has(id) || fs.existsSync(getArchivePath(id))

  if (!exists(baseId)) {
    return baseId
  }

  let counter = 2
  while (exists(`${baseId}-${counter}`)) {
    counter++
  }
  return `${baseId}-${counter}`
}

export function generateId(fileName: string): string {
  const index = readIndex()
  return generateIdWithIndex(fileName, index)
}

export interface StorageStats {
  totalBytes: number
  archiveCount: number
  quotaBytes: number
  archives: ArchiveMetadata[]
}

export interface ImportLimits {
  maxBytes?: number
  maxEntries?: number
}

/** The text an import stores: HAR as is, an extension export converted to HAR. */
function toStoredText(rawText: string): string {
  if (detectFormatFromText(rawText) !== 'extension-json') return rawText
  try {
    const doc = JSON.parse(rawText) as ExtensionJsonDoc
    return JSON.stringify(convertExtensionJsonToHar(doc), null, 2)
  } catch (err) {
    throw new Error(`EXTENSION_JSON_INVALID: Failed to parse or convert Extension JSON: ${err instanceof Error ? err.message : String(err)}`)
  }
}

export function importRawArchive(
  rawText: string,
  originalName: string,
  tags: string[] = [],
  limits: ImportLimits = {},
): ArchiveMetadata {
  const processedText = toStoredText(rawText)
  const maxBytes = limits.maxBytes
  const maxEntries = limits.maxEntries
  if (maxBytes !== undefined && processedText.length > maxBytes) {
    throw new Error(
      `HAR_INVALID: Archive exceeds the size limit (${formatLimit(processedText.length)} > ${formatLimit(maxBytes)})`,
    )
  }
  let entryCount = 0
  let url: string | undefined

  try {
    const doc = JSON.parse(processedText) as { log?: { entries?: unknown[]; pages?: { title?: string }[] } }
    if (!doc?.log || !Array.isArray(doc.log.entries)) {
      throw new Error("Missing 'log.entries' array. File is not a valid HAR archive.")
    }
    entryCount = doc.log.entries.length
    if (maxEntries !== undefined && entryCount > maxEntries) {
      throw new Error(
        `Archive has too many entries (${entryCount.toLocaleString()} > ${maxEntries.toLocaleString()})`,
      )
    }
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

  const cleanName = path.basename(originalName)

  // Use lock for index mutation to prevent lost updates
  let meta: ArchiveMetadata
  withIndexLock((index) => {
    const id = generateIdWithIndex(cleanName, index)
    const archivesDir = getArchivesDir()
    const targetPath = path.join(archivesDir, `${id}.har`)

    // Copy file inside lock to ensure id uniqueness
    fs.writeFileSync(targetPath, processedText, 'utf-8')

    const cleanTags = (Array.isArray(tags) ? tags : [])
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .map((t) => t.trim())

    meta = {
      id,
      fileName: cleanName,
      capturedAt: new Date().toISOString(),
      url,
      entryCount,
      fileSizeBytes: Buffer.byteLength(processedText, 'utf-8'),
      tags: cleanTags,
    }

    index.archives.unshift(meta)
  })

  return meta!
}

function readArchiveFile(filePath: string): { rawText: string; fileName: string } {
  const resolvedPath = path.resolve(process.cwd(), filePath)
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`ARCHIVE_NOT_FOUND: Archive file not found at: ${filePath}`)
  }

  const rawText = harTextFromBytes(fs.readFileSync(resolvedPath), path.basename(resolvedPath))
  const fileName = path.basename(resolvedPath).replace(/\.gz$/i, '')
  return { rawText, fileName }
}

export function importArchive(filePath: string, tags: string[] = []): ArchiveMetadata {
  const { rawText, fileName } = readArchiveFile(filePath)
  return importRawArchive(rawText, fileName, tags)
}

function hasStoredText(archive: ArchiveMetadata, text: string): boolean {
  const filePath = getArchivePath(archive.id)
  return fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf-8') === text
}

function findMatchingArchive(fileName: string, text: string): ArchiveMetadata | undefined {
  const size = Buffer.byteLength(text, 'utf-8')
  return readIndex().archives.find(
    (a) => a.fileName === fileName && a.fileSizeBytes === size && hasStoredText(a, text),
  )
}

export interface UploadResult {
  meta: ArchiveMetadata
  /** True when the same capture was already stored and nothing was written. */
  reused: boolean
}

/**
 * Stores an uploaded capture, or returns the one already stored when the name and
 * the content are the same, so uploading a file twice does not duplicate it.
 */
export function importUpload(rawText: string, originalName: string, tags: string[] = []): UploadResult {
  const text = toStoredText(rawText)
  const fileName = path.basename(originalName)
  const existing = findMatchingArchive(fileName, text)
  if (!existing) return { meta: importRawArchive(text, fileName, tags), reused: false }
  return { meta: tags.length > 0 ? tagArchive(existing.id, tags) : existing, reused: true }
}

/**
 * Reuses a stored archive when its name and content match the file on disk.
 */
export function ensureImported(filePath: string, tags: string[] = []): ArchiveMetadata {
  const { rawText, fileName } = readArchiveFile(filePath)
  const text = toStoredText(rawText)
  return findMatchingArchive(fileName, text) ?? importRawArchive(text, fileName, tags)
}

/** Removes a staged upload temp file if it is still there. */
function discardStagedFile(tempPath: string): void {
  try {
    fs.unlinkSync(tempPath)
  } catch {}
}

interface StagedHarInfo {
  entryCount: number
  url?: string
  fileSizeBytes: number
}

/**
 * Validates a staged upload file and normalizes it in place (extension JSON
 * exports are converted to HAR). Throws HAR_INVALID for anything that is not
 * a HAR document with a log.entries array. The caller owns tempPath cleanup
 * on failure paths that do not go through the staged import/replace helpers.
 */
function validateStagedFile(tempPath: string): StagedHarInfo {
  const rawText = fs.readFileSync(tempPath, 'utf-8')
  const text = toStoredText(rawText)
  if (text !== rawText) fs.writeFileSync(tempPath, text, 'utf-8')

  let doc: { log?: { entries?: unknown[]; pages?: { title?: string }[] } }
  try {
    doc = JSON.parse(text) as typeof doc
  } catch (err) {
    throw new Error(
      `HAR_INVALID: Invalid HAR file content: ${err instanceof Error ? err.message : String(err)}`,
    )
  }
  if (!doc?.log || !Array.isArray(doc.log.entries)) {
    throw new Error(`HAR_INVALID: Invalid HAR file content: Missing 'log.entries' array. File is not a valid HAR archive.`)
  }

  const firstEntry = doc.log.entries[0] as { request?: { url?: string } } | undefined
  let url = firstEntry?.request?.url
  if (!url && doc.log.pages?.[0]?.title) {
    url = doc.log.pages[0].title
  }
  return { entryCount: doc.log.entries.length, url, fileSizeBytes: Buffer.byteLength(text, 'utf-8') }
}

/**
 * Stores a streamed upload from a staged temp file, or returns the stored
 * archive already matching it. Consumes tempPath (renamed into place, or
 * discarded when reused or invalid).
 */
export function importStagedUpload(tempPath: string, originalName: string, tags: string[] = []): UploadResult {
  const fileName = path.basename(originalName)
  try {
    const info = validateStagedFile(tempPath)
    const existing = findMatchingArchive(fileName, fs.readFileSync(tempPath, 'utf-8'))
    if (existing) {
      discardStagedFile(tempPath)
      return { meta: tags.length > 0 ? tagArchive(existing.id, tags) : existing, reused: true }
    }

    let meta!: ArchiveMetadata
    withIndexLock((index) => {
      const id = generateIdWithIndex(fileName, index)
      fs.renameSync(tempPath, path.join(getArchivesDir(), `${id}.har`))
      const cleanTags = (Array.isArray(tags) ? tags : [])
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim())
      meta = {
        id,
        fileName,
        capturedAt: new Date().toISOString(),
        url: info.url,
        entryCount: info.entryCount,
        fileSizeBytes: info.fileSizeBytes,
        tags: cleanTags,
      }
      index.archives.unshift(meta)
    })
    return { meta, reused: false }
  } catch (err) {
    discardStagedFile(tempPath)
    throw err
  }
}

/**
 * Replaces a stored archive's content with a staged file (e.g. the redacted
 * copy after an in-place sanitize), refreshing size/entry count/URL while
 * preserving id, file name, tags, and capture time. Consumes tempPath; on
 * any failure the staged file is discarded and the archive is untouched.
 */
export function replaceArchiveContent(id: string, tempPath: string): ArchiveMetadata {
  const cleanId = path.basename(id)
  const targetPath = getArchivePath(cleanId)
  try {
    const info = validateStagedFile(tempPath)
    let result!: ArchiveMetadata
    withIndexLock((index) => {
      const target = index.archives.find((a) => a.id === cleanId)
      if (!target) {
        throw new Error(`ARCHIVE_NOT_FOUND: Archive not found: ${cleanId}`)
      }
      fs.renameSync(tempPath, targetPath)
      target.entryCount = info.entryCount
      target.fileSizeBytes = info.fileSizeBytes
      target.url = info.url
      result = target
    })
    return result
  } catch (err) {
    discardStagedFile(tempPath)
    throw err
  }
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

/** Deletes an archive. Returns false when no file or index entry had that id. */
export function deleteArchive(id: string): boolean {
  const cleanId = path.basename(id)
  // Canonical confined path (basename + startsWith guard); never path.join
  // raw user input, so traversal segments cannot escape the archives dir.
  const filePath = getArchivePath(cleanId)
  const fileExisted = fs.existsSync(filePath)
  if (fileExisted) {
    try {
      fs.unlinkSync(filePath)
    } catch (e) {
      console.error(`Failed to delete file ${filePath}:`, e)
    }
  }

  let indexed = false
  withIndexLock((index) => {
    indexed = index.archives.some((a) => a.id === cleanId)
    index.archives = index.archives.filter((a) => a.id !== cleanId)
  })
  return fileExisted || indexed
}

export function tagArchive(id: string, tags: string[]): ArchiveMetadata {
  let result: ArchiveMetadata
  const cleanTags = (Array.isArray(tags) ? tags : [])
    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    .map((t) => t.trim())

  withIndexLock((index) => {
    const target = index.archives.find((a) => a.id === id)
    if (!target) {
      throw new Error(`ARCHIVE_NOT_FOUND: Archive not found: ${id}`)
    }
    target.tags = Array.from(new Set([...target.tags, ...cleanTags]))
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

export function getStorageStats(quotaBytes: number = 1024 * 1024 * 1024): StorageStats {
  const index = readIndex()
  const totalBytes = index.archives.reduce((acc, a) => acc + (a.fileSizeBytes || 0), 0)
  return {
    totalBytes,
    archiveCount: index.archives.length,
    quotaBytes,
    archives: [...index.archives],
  }
}

export function pruneArchives(
  options: { keepCount?: number; maxAgeDays?: number } | number = 10,
): string[] {
  const keepCount = typeof options === 'number' ? options : options.keepCount
  const maxAgeDays = typeof options === 'object' ? options.maxAgeDays : undefined

  let deletedIds: string[] = []
  withIndexLock((index) => {
    const now = Date.now()
    const toKeep: ArchiveMetadata[] = []
    const toDelete: ArchiveMetadata[] = []

    for (let i = 0; i < index.archives.length; i++) {
      const item = index.archives[i]
      const isOverCount = keepCount !== undefined && i >= keepCount
      const isOverAge =
        maxAgeDays !== undefined &&
        now - new Date(item.capturedAt).getTime() > maxAgeDays * 24 * 60 * 60 * 1000

      if (isOverCount || isOverAge) {
        toDelete.push(item)
      } else {
        toKeep.push(item)
      }
    }

    if (toDelete.length === 0) {
      deletedIds = []
      return
    }

    deletedIds = []
    for (const item of toDelete) {
      // item.id comes from index.json (tamperable): confine via getArchivePath.
      const filePath = getArchivePath(item.id)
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
  if (fs.existsSync(directPath)) {
    const stat = fs.statSync(directPath)
    if (stat.isFile()) {
      const base = path.basename(directPath).replace(/\.(har\.gz|gz|zip|har|json)$/i, '')
      let raw = harTextFromBytes(fs.readFileSync(directPath), path.basename(directPath))
      const format = detectFormatFromText(raw)
      if (format === 'extension-json') {
        try {
          const doc = JSON.parse(raw) as ExtensionJsonDoc
          const harDoc = convertExtensionJsonToHar(doc)
          raw = JSON.stringify(harDoc, null, 2)
        } catch (err) {
          throw new Error(
            `Failed to convert Extension JSON "${idOrPath}": ${err instanceof Error ? err.message : String(err)}`,
          )
        }
      }
      return {
        id: base,
        raw,
      }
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
