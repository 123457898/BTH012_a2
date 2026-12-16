import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

let temporaryFileCounter = 0

const defaultFileSystem = {
  mkdir,
  readFile,
  rename,
  unlink,
  writeFile
}

/**
 * Persist one game snapshot as JSON on the local file system.
 *
 * The store uses Node's built-in fs/promises module and writes through a
 * temporary file followed by a rename, so an interrupted save cannot leave a
 * half-written snapshot behind.
 */
export class FileGameStore {
  /**
   * @param {object} options Store configuration.
   * @param {string} options.filePath Where the snapshot JSON is stored.
   * @param {object} [options.fs] Optional injectable fs/promises-like object.
   */
  constructor ({ filePath, fs = defaultFileSystem } = {}) {
    if (typeof filePath !== 'string' || filePath.trim() === '') {
      throw new TypeError('FileGameStore needs a non-empty filePath.')
    }

    for (const method of ['mkdir', 'readFile', 'rename', 'unlink', 'writeFile']) {
      if (typeof fs[method] !== 'function') {
        throw new TypeError(`FileGameStore fs implementation needs ${method}().`)
      }
    }

    this.filePath = path.resolve(filePath)
    this.fs = fs
  }

  /**
   * Save a game snapshot atomically.
   *
   * @param {object} snapshot A JSON-serialisable game snapshot.
   * @returns {Promise<object>} The snapshot that was saved.
   */
  async save (snapshot) {
    if (snapshot === null || typeof snapshot !== 'object') {
      throw new TypeError('A saved game snapshot must be an object.')
    }

    await this.fs.mkdir(path.dirname(this.filePath), { recursive: true })

    temporaryFileCounter += 1
    const temporaryPath = `${this.filePath}.${process.pid}.${temporaryFileCounter}.tmp`
    const text = JSON.stringify(snapshot, null, 2)

    try {
      await this.fs.writeFile(temporaryPath, text, 'utf8')
      await this.fs.rename(temporaryPath, this.filePath)
    } catch (error) {
      try {
        await this.fs.unlink(temporaryPath)
      } catch {
        // The temporary file may not exist if mkdir or writeFile failed.
      }

      throw error
    }

    return snapshot
  }

  /**
   * Load the saved snapshot.
   *
   * @returns {Promise<object|null>} The snapshot, or null when nothing is saved.
   */
  async load () {
    let text

    try {
      text = await this.fs.readFile(this.filePath, 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') {
        return null
      }

      throw error
    }

    return JSON.parse(text)
  }

  /**
   * Remove the saved snapshot, if one exists.
   *
   * @returns {Promise<boolean>} Whether a file was removed.
   */
  async clear () {
    try {
      await this.fs.unlink(this.filePath)
      return true
    } catch (error) {
      if (error.code === 'ENOENT') {
        return false
      }

      throw error
    }
  }
}
