import { describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import {
  getArchivesDir,
  getIndexPath,
  importRawArchive,
  listArchives,
  readIndex,
  writeIndex,
  readArchiveRaw,
} from '../../src/adapters/cli/storage'
import { makeHarJson, useTempCwd } from './helpers'

const capture = (name: string) => makeHarJson([{ request: { url: `https://example.com/${name}` } }])
const backups = () => fs.readdirSync(getArchivesDir()).filter((name) => name.startsWith('index.json.corrupt-'))

describe('Corrupt archive index recovery', () => {
  useTempCwd()

  it('restores captures, retains the damaged bytes and reports lost tags', () => {
    const first = importRawArchive(capture('first'), 'first.har', ['important'])
    const second = importRawArchive(capture('second'), 'second.har', ['keep'])
    const damaged = '{"version":1,"archives":['
    fs.writeFileSync(getIndexPath(), damaged)
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const recovered = listArchives()
      expect(recovered.map((a) => a.id).sort()).toEqual([first.id, second.id].sort())
      expect(recovered.find((a) => a.id === first.id)).toMatchObject({
        entryCount: 1, url: 'https://example.com/first', fileSizeBytes: Buffer.byteLength(capture('first')), tags: [],
      })
      expect(backups()).toHaveLength(1)
      expect(fs.readFileSync(path.join(getArchivesDir(), backups()[0]!), 'utf8')).toBe(damaged)
      expect(warn.mock.calls.flat().join(' ')).toMatch(/tags.*recover/i)
      expect(readArchiveRaw(first.id)).toBe(capture('first'))
      expect(readIndex().archives).toEqual(recovered)
      expect(backups()).toHaveLength(1)
    } finally {
      warn.mockRestore()
    }
  })

  it('recovers before assigning an import ID, without overwriting an older capture', () => {
    const first = importRawArchive(capture('old'), 'same.har', ['old'])
    fs.writeFileSync(getIndexPath(), '{"version":1,"archives":null}')
    const next = importRawArchive(capture('new'), 'same.har', ['new'])
    expect(next.id).not.toBe(first.id)
    expect(readArchiveRaw(first.id)).toBe(capture('old'))
    expect(readArchiveRaw(next.id)).toBe(capture('new'))
    expect(listArchives().map((a) => a.id).sort()).toEqual([first.id, next.id].sort())
    expect(backups()).toHaveLength(1)
  })

  it('leaves malformed captures on disk and recovers valid captures', () => {
    const first = importRawArchive(capture('valid'), 'valid.har')
    const badPath = path.join(getArchivesDir(), 'bad.har')
    fs.writeFileSync(badPath, '{malformed')
    fs.writeFileSync(getIndexPath(), 'broken')
    expect(listArchives().map((a) => a.id)).toEqual([first.id])
    expect(fs.readFileSync(badPath, 'utf8')).toBe('{malformed')
  })

  it('does not overwrite an invalid capture that recovery could not index', () => {
    const name = 'unreadable.har'
    const id = `${new Date().toISOString().slice(0, 10)}-unreadable`
    const invalidPath = path.join(getArchivesDir(), `${id}.har`)
    fs.writeFileSync(invalidPath, 'not a HAR')
    fs.writeFileSync(getIndexPath(), 'broken')
    const added = importRawArchive(capture('new'), name)
    expect(added.id).not.toBe(id)
    expect(fs.readFileSync(invalidPath, 'utf8')).toBe('not a HAR')
    expect(listArchives()).toEqual([added])
  })

  it('leaves the damaged index untouched if its backup cannot be saved', () => {
    const existing = importRawArchive(capture('existing'), 'existing.har')
    const damaged = '{"archives":['
    fs.writeFileSync(getIndexPath(), damaged)
    const backup = vi.spyOn(fs, 'copyFileSync').mockImplementation(() => {
      throw new Error('disk full')
    })
    try {
      expect(() => importRawArchive(capture('new'), 'new.har')).toThrow('disk full')
      expect(fs.readFileSync(getIndexPath(), 'utf8')).toBe(damaged)
      expect(readArchiveRaw(existing.id)).toBe(capture('existing'))
      expect(fs.readdirSync(getArchivesDir()).filter((name) => name.endsWith('.har'))).toHaveLength(1)
    } finally {
      backup.mockRestore()
    }
  })

  it('does not replace a recovered index with an explicit stale snapshot', () => {
    const existing = importRawArchive(capture('existing'), 'existing.har')
    fs.writeFileSync(getIndexPath(), 'broken')
    expect(() => writeIndex({ version: 1, archives: [] })).toThrow(/read the current index/)
    expect(listArchives().map((a) => a.id)).toEqual([existing.id])
    expect(backups()).toHaveLength(1)
  })

  it('keeps healthy metadata, without scanning unrelated files or making backups', () => {
    const first = importRawArchive(capture('existing'), 'existing.har', ['keep'])
    fs.writeFileSync(path.join(getArchivesDir(), 'orphan.har'), capture('orphan'))
    expect(listArchives()).toEqual([first])
    expect(backups()).toHaveLength(0)
  })
})
