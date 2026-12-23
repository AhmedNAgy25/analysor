import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteArchive, ensureImported, importArchive, readArchiveRaw, readIndex } from '../../src/adapters/cli/storage'
import { run as runTag } from '../../src/adapters/cli/commands/tag'
import { useTempCwd } from './helpers'

const SAMPLE = resolve('sample-hars/nezuko-system.vercel.app-baseEmp.har')
const tagsOf = (id: string) => readIndex().archives.find((a) => a.id === id)?.tags ?? []

describe('CLI tag / untag and view imports', () => {
  const created: string[] = []

  useTempCwd()

  afterEach(() => {
    for (const id of created.splice(0)) deleteArchive(id)
    vi.restoreAllMocks()
  })

  it('untag removes every listed tag instead of adding it', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const { id } = importArchive(SAMPLE, ['keep', 'drop-a', 'drop-b'])
    created.push(id)

    await runTag([id, 'drop-a', 'drop-b'], 'remove')
    expect(tagsOf(id)).toEqual(['keep'])

    await runTag([id, 'added'], 'add')
    expect(tagsOf(id)).toEqual(['keep', 'added'])
  })

  it('deleteArchive reports whether the archive existed', () => {
    const { id } = importArchive(SAMPLE)
    expect(deleteArchive(id)).toBe(true)
    expect(deleteArchive(id)).toBe(false)
    expect(deleteArchive('no-such-archive-id')).toBe(false)
  })

  it('ensureImported imports a file once and then reuses the stored archive', () => {
    const before = readIndex().archives.map((a) => a.id)
    const first = ensureImported(SAMPLE)
    if (!before.includes(first.id)) created.push(first.id)

    const second = ensureImported(SAMPLE)
    expect(second.id).toBe(first.id)
    expect(readIndex().archives.filter((a) => a.id === first.id)).toHaveLength(1)
  })

  it('ensureImported opens a same-size edit as a new capture', () => {
    const directory = mkdtempSync(join(tmpdir(), 'analysor-view-'))
    const file = join(directory, `${basename(directory)}.har`)
    const original = '{"log":{"comment":"aa","entries":[]}}'
    const edited = '{"log":{"comment":"bb","entries":[]}}'

    try {
      writeFileSync(file, original)
      const first = ensureImported(file)
      created.push(first.id)

      writeFileSync(file, edited)
      const second = ensureImported(file)
      created.push(second.id)

      expect(second.id).not.toBe(first.id)
      expect(readArchiveRaw(second.id)).toBe(edited)
      expect(ensureImported(file).id).toBe(second.id)
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
