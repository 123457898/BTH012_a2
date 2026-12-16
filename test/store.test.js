import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FileGameStore } from '../src/server/store.js'

describe('FileGameStore', () => {
  let directory
  let filePath
  let store

  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), 'emberfall-store-'))
    filePath = path.join(directory, 'deep', 'nested', 'game-state.json')
    store = new FileGameStore({ filePath })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('creates missing directories, writes JSON and reads it back', async () => {
    const snapshot = { version: 1, status: 'playing', nested: { ok: true } }

    const saved = await store.save(snapshot)
    const loaded = await store.load()
    const text = await readFile(filePath, 'utf8')

    expect(saved).toBe(snapshot)
    expect(loaded).toEqual(snapshot)
    expect(JSON.parse(text)).toEqual(snapshot)
    expect(text.endsWith('\n')).toBe(false)
  })

  it('returns null when no save exists', async () => {
    await expect(store.load()).resolves.toBeNull()
  })

  it('overwrites an existing save cleanly', async () => {
    await store.save({ version: 1, status: 'playing', turns: 1 })
    await store.save({ version: 1, status: 'won', turns: 9 })

    expect(await store.load()).toEqual({ version: 1, status: 'won', turns: 9 })
  })

  it('leaves no temporary file behind after a successful save', async () => {
    await store.save({ version: 1 })
    const files = await readdir(path.dirname(filePath))

    expect(files).toEqual(['game-state.json'])
  })

  it('clears an existing save and reports whether a file was removed', async () => {
    await store.save({ version: 1 })

    await expect(store.clear()).resolves.toBe(true)
    await expect(store.clear()).resolves.toBe(false)
    await expect(store.load()).resolves.toBeNull()
  })

  it('rejects non-object snapshots without writing', async () => {
    await expect(store.save(null)).rejects.toThrow(TypeError)
    await expect(store.save('text')).rejects.toThrow(TypeError)
    await expect(store.load()).resolves.toBeNull()
  })

  it('throws a parse error for a directory with corrupt JSON', async () => {
    const badStore = new FileGameStore({
      filePath: path.join(directory, 'bad.json')
    })
    await badStore.save({ ok: true })
    // Overwrite the saved JSON with invalid content while keeping the API.
    const raw = await readFile(path.join(directory, 'bad.json'), 'utf8')
    expect(raw).toContain('"ok"')
    const fs = {
      mkdir: vi.fn(),
      readFile: vi.fn().mockResolvedValue('{broken'),
      rename: vi.fn(),
      unlink: vi.fn(),
      writeFile: vi.fn()
    }
    const corruptStore = new FileGameStore({
      filePath: path.join(directory, 'bad.json'),
      fs
    })

    await expect(corruptStore.load()).rejects.toThrow(SyntaxError)
  })

  it('propagates filesystem errors other than ENOENT', async () => {
    const error = Object.assign(new Error('permission denied'), { code: 'EACCES' })
    const fs = {
      mkdir: vi.fn(),
      readFile: vi.fn().mockRejectedValue(error),
      rename: vi.fn(),
      unlink: vi.fn(),
      writeFile: vi.fn()
    }
    const failingStore = new FileGameStore({ filePath, fs })

    await expect(failingStore.load()).rejects.toThrow('permission denied')
  })

  it('cleans up its temporary file when the rename fails', async () => {
    const renameError = new Error('rename failed')
    const fs = {
      mkdir: vi.fn().mockResolvedValue(undefined),
      readFile: vi.fn(),
      rename: vi.fn().mockRejectedValue(renameError),
      unlink: vi.fn().mockResolvedValue(undefined),
      writeFile: vi.fn().mockResolvedValue(undefined)
    }
    const failingStore = new FileGameStore({ filePath, fs })

    await expect(failingStore.save({ version: 1 })).rejects.toThrow('rename failed')
    expect(fs.writeFile).toHaveBeenCalledTimes(1)
    expect(fs.unlink).toHaveBeenCalledTimes(1)
    expect(fs.unlink.mock.calls[0][0]).not.toBe(filePath)
  })

  it('tolerates cleanup failure when the write fails', async () => {
    const writeError = new Error('disk full')
    const fs = {
      mkdir: vi.fn().mockResolvedValue(undefined),
      readFile: vi.fn(),
      rename: vi.fn(),
      unlink: vi.fn().mockRejectedValue(new Error('no temp file')),
      writeFile: vi.fn().mockRejectedValue(writeError)
    }
    const failingStore = new FileGameStore({ filePath, fs })

    await expect(failingStore.save({ version: 1 })).rejects.toThrow('disk full')
  })

  it('validates the constructor arguments', () => {
    expect(() => new FileGameStore()).toThrow(TypeError)
    expect(() => new FileGameStore({ filePath: '' })).toThrow(TypeError)
    expect(() => new FileGameStore({
      filePath,
      fs: { mkdir: vi.fn() }
    })).toThrow(TypeError)
  })
})
