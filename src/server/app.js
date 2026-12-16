import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Game } from '../core/game.js'
import { FileGameStore } from './store.js'

const MAX_REQUEST_BYTES = 1024 * 1024

const MIME_TYPES = Object.freeze({
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.webp': 'image/webp'
})

function send (response, statusCode, body, contentType, method = 'GET') {
  response.writeHead(statusCode, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  })

  if (method === 'HEAD') {
    response.end()
  } else {
    response.end(body)
  }
}

function sendJson (response, statusCode, value, method = 'GET') {
  send(response, statusCode, JSON.stringify(value), 'application/json; charset=utf-8', method)
}

function readBody (request) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooLarge = false

    request.on('data', (chunk) => {
      size += chunk.length

      if (size > MAX_REQUEST_BYTES) {
        tooLarge = true
        return
      }

      chunks.push(chunk)
    })

    request.on('end', () => {
      if (tooLarge) {
        const error = new Error('The request body is too large.')
        error.statusCode = 413
        reject(error)
        return
      }

      resolve(Buffer.concat(chunks).toString('utf8'))
    })

    request.on('error', reject)
  })
}

function resolveStaticPath (projectRoot, pathname) {
  if (pathname === '/' || pathname === '/index.html') {
    return path.join(projectRoot, 'public', 'index.html')
  }

  const mappings = [
    ['/css/', path.join(projectRoot, 'public', 'css')],
    ['/assets/', path.join(projectRoot, 'public', 'assets')],
    ['/js/', path.join(projectRoot, 'src', 'client')],
    ['/core/', path.join(projectRoot, 'src', 'core')]
  ]

  for (const [prefix, baseDirectory] of mappings) {
    if (!pathname.startsWith(prefix)) {
      continue
    }

    const relativePath = pathname.slice(prefix.length)
    const target = path.resolve(baseDirectory, relativePath)
    const base = path.resolve(baseDirectory)

    if (target !== base && !target.startsWith(base + path.sep)) {
      return null
    }

    if (target === base) {
      return null
    }

    return target
  }

  return null
}

async function handleStatic (request, response, projectRoot, pathname) {
  const filePath = resolveStaticPath(projectRoot, pathname)

  if (!filePath) {
    send(response, 404, 'Not found', 'text/plain; charset=utf-8', request.method)
    return
  }

  let body

  try {
    body = await readFile(filePath)
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      send(response, 404, 'Not found', 'text/plain; charset=utf-8', request.method)
      return
    }

    throw error
  }

  const contentType = MIME_TYPES[path.extname(filePath).toLowerCase()] ??
    'application/octet-stream'
  send(response, 200, body, contentType, request.method)
}

async function handleApiSave (request, response, store) {
  if (request.method === 'GET') {
    const snapshot = await store.load()

    if (!snapshot) {
      sendJson(response, 404, { error: 'No saved journey was found.' })
      return
    }

    sendJson(response, 200, snapshot)
    return
  }

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST')
    sendJson(response, 405, { error: 'Method not allowed.' })
    return
  }

  const text = await readBody(request)
  let snapshot

  try {
    snapshot = JSON.parse(text)
  } catch {
    sendJson(response, 400, { error: 'The request body must be valid JSON.' })
    return
  }

  try {
    Game.fromJSON(snapshot)
  } catch (error) {
    sendJson(response, 400, { error: `Invalid game state: ${error.message}` })
    return
  }

  await store.save(snapshot)
  sendJson(response, 200, { saved: true, status: snapshot.status })
}

/**
 * Create the HTTP server that serves the game and the save/load API.
 *
 * @param {object} options Server configuration.
 * @param {string} options.projectRoot Absolute path to the project root.
 * @param {object} [options.store] Optional store for tests.
 * @returns {import('node:http').Server} The server, not yet listening.
 */
export function createGameServer ({ projectRoot, store } = {}) {
  if (typeof projectRoot !== 'string' || projectRoot.trim() === '') {
    throw new TypeError('createGameServer needs a projectRoot path.')
  }

  const root = path.resolve(projectRoot)
  const gameStore = store ?? new FileGameStore({
    filePath: path.join(root, 'saves', 'game-state.json')
  })

  return createServer((request, response) => {
    const handle = async () => {
      const method = request.method ?? 'GET'
      const url = new URL(request.url ?? '/', 'http://localhost')
      let pathname

      try {
        pathname = decodeURIComponent(url.pathname)
      } catch {
        sendJson(response, 400, { error: 'Malformed URL.' }, method)
        return
      }

      if (pathname === '/api/save') {
        await handleApiSave(request, response, gameStore)
        return
      }

      if (method !== 'GET' && method !== 'HEAD') {
        response.setHeader('Allow', 'GET, HEAD')
        sendJson(response, 405, { error: 'Method not allowed.' }, method)
        return
      }

      await handleStatic(request, response, root, pathname)
    }

    handle().catch((error) => {
      if (response.headersSent) {
        response.end()
        return
      }

      if (error.statusCode === 413) {
        sendJson(response, 413, { error: error.message }, request.method ?? 'GET')
        return
      }

      console.error('Request failed:', error)
      sendJson(response, 500, { error: 'The server could not complete that request.' })
    })
  })
}
