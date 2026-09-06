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
} from '../../src/cli/storage'

describe('CLI Archive Storage Manager (src/cli/storage.ts)', () => {
  const sampleHar = 'sample-hars/nezuko-system.vercel.app-base.har'
  let importedId = ''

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
})
