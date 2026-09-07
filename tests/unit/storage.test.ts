import { describe, expect, it } from 'vitest'
import {
  clearAllHarFilesFromStorage,
  deleteHarFileFromStorage,
  getAllHarFilesFromStorage,
  saveHarFileToStorage,
} from '../../src/features/ingest/lib/storage'
import type { HarFile } from '../../src/store'

describe('IndexedDB storage manager', () => {
  const mockFile: HarFile = {
    id: 'test-har-1',
    name: 'sample.har',
    size: 1024,
    parseMs: 15,
    stats: {} as never,
    har: {
      fileName: 'sample.har',
      fileSize: 1024,
      creator: { name: 'test', version: '1.0' },
      version: '1.2',
      pages: [],
      entries: [],
      startTime: 1000,
      endTime: 2000,
      raw: {} as never,
    },
  }

  it('handles storage gracefully in node / mock environments', async () => {
    const files = await getAllHarFilesFromStorage()
    expect(Array.isArray(files)).toBe(true)
  })

  it('allows calling save, delete, and clear without throwing uncaught errors', async () => {
    await expect(saveHarFileToStorage(mockFile)).resolves.not.toThrow()
    await expect(deleteHarFileFromStorage('test-har-1')).resolves.not.toThrow()
    await expect(clearAllHarFilesFromStorage()).resolves.not.toThrow()
  })
})
