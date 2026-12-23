import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  generateId,
  importArchive,
  listArchives,
  deleteArchive,
  tagArchive,
  pruneArchives,
  resolveArchive,
  getArchivesDir,
  readIndex,
  writeIndex,
  importRawArchive,
  importUpload,
  importStagedUpload,
  replaceArchiveContent,
  readArchiveRaw,
  getStorageStats,
} from '../../src/adapters/cli/storage'
import { useTempCwd } from './helpers'

describe('CLI Archive Storage Manager (src/cli/storage.ts)', () => {
  const sampleHar = path.resolve('sample-hars/nezuko-system.vercel.app-base.har')
  let importedId = ''

  useTempCwd()

  beforeEach(() => {
    // Import sample HAR before tests
    const meta = importArchive(sampleHar, ['test-tag', 'unit-test'])
    importedId = meta.id
  })

  afterEach(() => {
    // Cleanup imported archive if it exists
    if (importedId) {
      try {
        deleteArchive(importedId)
      } catch {
        // Ignored
      }
    }
  })

  it('reuses a stored upload only when both the name and the content match', () => {
    const har = (comment: string) =>
      JSON.stringify({ log: { version: '1.2', creator: { name: 't', version: '1' }, comment, entries: [] } })
    const ids = new Set<string>()
    try {
      const first = importUpload(har('aa'), 'upload-twice.har')
      ids.add(first.meta.id)
      expect(first.reused).toBe(false)

      const again = importUpload(har('aa'), 'upload-twice.har', ['later'])
      ids.add(again.meta.id)
      expect(again.reused).toBe(true)
      expect(again.meta.id).toBe(first.meta.id)
      expect(again.meta.tags).toContain('later')

      // Same name and size, different content (e.g. a redacted copy)
      const edited = importUpload(har('bb'), 'upload-twice.har')
      ids.add(edited.meta.id)
      expect(edited.reused).toBe(false)

      const renamed = importUpload(har('aa'), 'upload-other.har')
      ids.add(renamed.meta.id)
      expect(renamed.reused).toBe(false)
    } finally {
      ids.forEach((id) => deleteArchive(id))
    }
  })

  it('generates consistent, slugified IDs based on date and filename', () => {
    const id1 = generateId('checkout-page-flow.har')
    expect(id1).toMatch(/^\d{4}-\d{2}-\d{2}-checkout-page-flow/)
  })

  it('imports an archive and indexes metadata accurately', () => {
    const archives = listArchives()
    const found = archives.find((a) => a.id === importedId)
    expect(found).toBeDefined()
    expect(found?.entryCount).toBe(124)
    expect(found?.tags).toContain('test-tag')
    expect(found?.tags).toContain('unit-test')
  })

  it('filters archives by tag', () => {
    const tagged = listArchives({ tag: 'unit-test' })
    expect(tagged.some((a) => a.id === importedId)).toBe(true)

    const nonExistent = listArchives({ tag: 'non-existent-tag-12345' })
    expect(nonExistent.length).toBe(0)
  })

  it('adds tags to an archive with tagArchive', () => {
    tagArchive(importedId, ['new-tag-v2'])
    const found = listArchives().find((a) => a.id === importedId)
    expect(found?.tags).toContain('new-tag-v2')
  })

  it('resolves archive by ID or file path', () => {
    // Resolve by ID
    const resById = resolveArchive(importedId)
    expect(resById.id).toBe(importedId)
    expect(resById.raw.length).toBeGreaterThan(1000)

    // Resolve by path
    const resByPath = resolveArchive(sampleHar)
    expect(resByPath.raw.length).toBeGreaterThan(1000)
  })

  it('deletes an archive and removes file and index entry', () => {
    const archivesDir = getArchivesDir()
    const filePath = path.join(archivesDir, `${importedId}.har`)
    expect(fs.existsSync(filePath)).toBe(true)

    deleteArchive(importedId)
    expect(fs.existsSync(filePath)).toBe(false)
    expect(listArchives().some((a) => a.id === importedId)).toBe(false)
    importedId = '' // Prevent afterEach from failing
  })

  it('prunes old archives when exceeding keepCount', () => {
    // Create multiple mock archives
    const id1 = importArchive(sampleHar, ['p1']).id
    const id2 = importArchive(sampleHar, ['p2']).id

    try {
      const deleted = pruneArchives(1)
      expect(deleted.length).toBeGreaterThan(0)
    } finally {
      try {
        deleteArchive(id1)
      } catch {
        /* empty */
      }
      try {
        deleteArchive(id2)
      } catch {
        /* empty */
      }
    }
  })

  it('imports raw JSON string via importRawArchive and returns accurate stats', () => {
    const rawContent = JSON.stringify({
      log: {
        version: '1.2',
        creator: { name: 'test', version: '1.0' },
        entries: [
          {
            startedDateTime: '2026-09-06T00:00:00.000Z',
            time: 100,
            request: { method: 'GET', url: 'https://example.com/api' },
            response: { status: 200 },
          },
        ],
      },
    })

    const rawMeta = importRawArchive(rawContent, 'uploaded-via-browser.har', ['raw-upload'])
    expect(rawMeta.id).toContain('uploaded-via-browser')
    expect(rawMeta.entryCount).toBe(1)
    expect(rawMeta.tags).toContain('raw-upload')

    const stats = getStorageStats()
    expect(stats.totalBytes).toBeGreaterThan(0)
    expect(stats.archiveCount).toBeGreaterThan(0)
    expect(stats.archives.some((a) => a.id === rawMeta.id)).toBe(true)

    // Clean up
    deleteArchive(rawMeta.id)
  })

  it('refuses to import raw text beyond the size limit', () => {
    const big = ' '.repeat(1000)
    expect(() => importRawArchive(big, 'big.har', [], { maxBytes: 100 })).toThrow(
      /exceeds the size limit/,
    )
  })

  it('rejects importArchive of binary data instead of a HAR file', () => {
    // Sparse file: stat reports 201 MB without allocating it. There is no size
    // gate anymore; the zero-filled content is rejected as binary data.
    const bigPath = path.join(getArchivesDir(), '..', 'sparse-big.har')
    fs.writeFileSync(bigPath, '{"log":{}}')
    fs.truncateSync(bigPath, 201 * 1024 * 1024)
    try {
      expect(() => importArchive(bigPath)).toThrow(/binary data/)
    } finally {
      fs.unlinkSync(bigPath)
    }
  })

  it('rejects resolveArchive of binary data instead of a HAR file', () => {
    const bigPath = path.join(getArchivesDir(), '..', 'sparse-resolve.har')
    fs.writeFileSync(bigPath, '{"log":{}}')
    fs.truncateSync(bigPath, 201 * 1024 * 1024)
    try {
      expect(() => resolveArchive(bigPath)).toThrow(/binary data/)
    } finally {
      fs.unlinkSync(bigPath)
    }
  })

  it('refuses to import captures with too many entries', () => {
    const entries = Array.from({ length: 5 }, () => ({
      startedDateTime: '2026-09-06T00:00:00.000Z',
      time: 1,
      request: { method: 'GET', url: 'https://example.com/' },
      response: { status: 200 },
    }))
    const raw = JSON.stringify({
      log: { version: '1.2', creator: { name: 'c', version: '1' }, entries },
    })
    expect(() => importRawArchive(raw, 'many.har', [], { maxEntries: 2 })).toThrow(
      /too many entries/,
    )
  })

  it('confines deleteArchive traversal attempts to the archives dir', () => {
    const archivesDir = getArchivesDir()
    const sentinel = path.join(archivesDir, '..', 'traversal-sentinel.har')
    fs.writeFileSync(sentinel, 'sentinel')
    try {
      // No throw, no escape: basename confines the resolved path.
      deleteArchive('../traversal-sentinel')
      expect(fs.existsSync(sentinel)).toBe(true)
    } finally {
      fs.unlinkSync(sentinel)
    }
  })

  it('confines pruneArchives to the archives dir for tampered index ids', () => {
    const archivesDir = getArchivesDir()
    // Poison the index with a traversal id, as a tampered index.json could.
    const index = readIndex()
    index.archives.unshift({
      id: '../traversal-pwn',
      fileName: 'evil.har',
      capturedAt: '2020-01-01T00:00:00.000Z',
      entryCount: 0,
      fileSizeBytes: 0,
      tags: [],
    })
    writeIndex(index)
    // The path the unconfined code would have deleted:
    const sentinel = path.join(archivesDir, '..', 'traversal-pwn.har')
    fs.writeFileSync(sentinel, 'sentinel')
    try {
      const deleted = pruneArchives({ maxAgeDays: 30 })
      expect(deleted).toContain('../traversal-pwn')
      expect(fs.existsSync(sentinel)).toBe(true)
    } finally {
      fs.unlinkSync(sentinel)
    }
  })

  describe('staged streaming import and replace', () => {
    const harText = (comment: string, auth = 'Bearer SECRET1') =>
      JSON.stringify({
        log: {
          version: '1.2',
          creator: { name: 't', version: '1' },
          comment,
          entries: [
            {
              startedDateTime: '2026-01-01T00:00:00.000Z',
              request: {
                method: 'GET',
                url: 'https://example.com/x',
                headers: [{ name: 'Authorization', value: auth }],
              },
              response: { status: 200, headers: [], content: { size: 0, mimeType: 'text/plain', text: '' } },
            },
          ],
        },
      })

    const staged = (text: string) => {
      const p = path.join(getArchivesDir(), `.test-staged-${Math.random().toString(36).slice(2)}.tmp`)
      fs.writeFileSync(p, text, 'utf-8')
      return p
    }

    it('stores a staged upload and reuses it when the same content arrives again', () => {
      const first = importStagedUpload(staged(harText('one')), 'staged-upload.har', ['staged-tag'])
      try {
        expect(first.reused).toBe(false)
        expect(readArchiveRaw(first.meta.id)).toContain('SECRET1')
        expect(first.meta.entryCount).toBe(1)
        expect(first.meta.url).toBe('https://example.com/x')

        const again = importStagedUpload(staged(harText('one')), 'staged-upload.har')
        expect(again.reused).toBe(true)
        expect(again.meta.id).toBe(first.meta.id)
      } finally {
        deleteArchive(first.meta.id)
      }
    })

    it('rejects a staged upload that is not a HAR and leaves no archive behind', () => {
      expect(() => importStagedUpload(staged('{"nope":true}'), 'bad-staged.har')).toThrow(/HAR_INVALID/)
      expect(listArchives().some((a) => a.fileName === 'bad-staged.har')).toBe(false)
    })

    it('replaces stored content while preserving id, name, tags, and capture time', () => {
      const { meta } = importStagedUpload(staged(harText('orig')), 'replace-me.har', ['keep-me'])
      try {
        const redacted = harText('orig', 'Bearer [REDACTED]')
        const replaced = replaceArchiveContent(meta.id, staged(redacted))
        expect(replaced.id).toBe(meta.id)
        expect(replaced.fileName).toBe(meta.fileName)
        expect(replaced.tags).toEqual(['keep-me'])
        expect(replaced.capturedAt).toBe(meta.capturedAt)
        expect(replaced.fileSizeBytes).toBe(Buffer.byteLength(redacted))
        expect(readArchiveRaw(meta.id)).toBe(redacted)
        expect(readArchiveRaw(meta.id)).not.toContain('SECRET1')
      } finally {
        deleteArchive(meta.id)
      }
    })

    it('refuses to replace an unknown archive and discards the staged file', () => {
      const temp = staged(harText('orig'))
      expect(() => replaceArchiveContent('no-such-archive', temp)).toThrow(/ARCHIVE_NOT_FOUND/)
      expect(fs.existsSync(temp)).toBe(false)
    })

    it('leaves the stored archive untouched when the replacement is invalid', () => {
      const { meta } = importStagedUpload(staged(harText('orig')), 'replace-invalid.har')
      try {
        const before = readArchiveRaw(meta.id)
        expect(() => replaceArchiveContent(meta.id, staged('not json at all'))).toThrow(/HAR_INVALID/)
        expect(readArchiveRaw(meta.id)).toBe(before)
      } finally {
        deleteArchive(meta.id)
      }
    })
  })
})
