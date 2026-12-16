import { mkdtemp, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createGameServer } from '../src/server/app.js'
import { FileGameStore } from '../src/server/store.js'
import { createTestGame } from './helpers.js'

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)

function validSnapshot () {
  const game = createTestGame()
  game.move('north')
  game.take()
  return JSON.parse(JSON.stringify(game.toJSON()))
}

describe('game HTTP server', () => {
  let directory
  let store
  let server
  let baseUrl

  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), 'emberfall-server-'))
    store = new FileGameStore({ filePath: path.join(directory, 'save.json') })
    server = createGameServer({ projectRoot, store })

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', resolve)
    })

    const address = server.address()
    baseUrl = `http://127.0.0.1:${address.port}`
  })

  afterEach(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
    await rm(directory, { recursive: true, force: true })
  })

  it('serves the welcome page at /', async () => {
    const response = await fetch(`${baseUrl}/`)
    const html = await response.text()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/html')
    expect(html).toContain('Emberfall')
    expect(html).toContain('id="welcome-screen"')
    expect(html).toContain('id="game-over"')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('serves CSS, browser JavaScript, core modules and SVG assets', async () => {
    const cases = [
      ['/css/base.css', 'text/css'],
      ['/js/main.js', 'text/javascript'],
      ['/core/game.js', 'text/javascript'],
      ['/assets/art/hero.jpg', 'image/jpeg'],
      ['/assets/sprites/ember-shard.svg', 'image/svg+xml'],
      ['/assets/tiles/forest.svg', 'image/svg+xml']
    ]

    for (const [requestPath, expectedType] of cases) {
      const response = await fetch(`${baseUrl}${requestPath}`)

      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toContain(expectedType)
      expect((await response.text()).length).toBeGreaterThan(20)
    }
  })

  it('answers HEAD requests without a body', async () => {
    const response = await fetch(`${baseUrl}/`, { method: 'HEAD' })

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('')
  })

  it('returns 404 for unknown files and blocked path traversal', async () => {
    const missing = await fetch(`${baseUrl}/assets/unknown.svg`)
    const traversal = await fetch(`${baseUrl}/assets/%2e%2e%2f%2e%2e%2fpackage.json`)

    expect(missing.status).toBe(404)
    expect(traversal.status).toBe(404)
    expect(await traversal.text()).toBe('Not found')
  })

  it('returns 404 when no save exists', async () => {
    const response = await fetch(`${baseUrl}/api/save`)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'No saved journey was found.' })
  })

  it('saves a valid snapshot through POST and loads it through GET', async () => {
    const snapshot = validSnapshot()
    const saved = await fetch(`${baseUrl}/api/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot)
    })

    expect(saved.status).toBe(200)
    expect(await saved.json()).toEqual({ saved: true, status: 'playing' })
    await expect(stat(path.join(directory, 'save.json'))).resolves.toBeTruthy()

    const loaded = await fetch(`${baseUrl}/api/save`)
    expect(loaded.status).toBe(200)
    expect(loaded.headers.get('content-type')).toContain('application/json')
    expect(await loaded.json()).toEqual(snapshot)
  })

  it('rejects invalid JSON without saving', async () => {
    const response = await fetch(`${baseUrl}/api/save`, {
      method: 'POST',
      body: '{not json'
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'The request body must be valid JSON.'
    })
    await expect(store.load()).resolves.toBeNull()
  })

  it('rejects game snapshots that cannot be restored', async () => {
    const invalid = { ...validSnapshot(), status: 'welcome' }
    const response = await fetch(`${baseUrl}/api/save`, {
      method: 'POST',
      body: JSON.stringify(invalid)
    })
    const payload = await response.json()

    expect(response.status).toBe(400)
    expect(payload.error).toContain('Invalid game state')
    await expect(store.load()).resolves.toBeNull()
  })

  it('rejects unsupported methods with Allow headers', async () => {
    const apiResponse = await fetch(`${baseUrl}/api/save`, { method: 'PUT' })
    const staticResponse = await fetch(`${baseUrl}/css/base.css`, { method: 'POST' })

    expect(apiResponse.status).toBe(405)
    expect(apiResponse.headers.get('allow')).toBe('GET, POST')
    expect(staticResponse.status).toBe(405)
    expect(staticResponse.headers.get('allow')).toBe('GET, HEAD')
  })

  it('rejects an oversized request body', async () => {
    const oversized = 'x'.repeat(1024 * 1024 + 100)
    const response = await fetch(`${baseUrl}/api/save`, {
      method: 'POST',
      body: oversized
    })

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'The request body is too large.' })
  })

  it('requires a project root', () => {
    expect(() => createGameServer()).toThrow(TypeError)
    expect(() => createGameServer({ projectRoot: '' })).toThrow(TypeError)
  })
})
