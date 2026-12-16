import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGameServer } from './app.js'

const currentDirectory = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(currentDirectory, '..', '..')
const port = Number(process.env.PORT ?? 4173)
const host = process.env.HOST ?? '127.0.0.1'
const server = createGameServer({ projectRoot })

server.listen(port, host, () => {
  console.log(`Emberfall is running at http://${host}:${port}`)
  console.log('Press Ctrl+C to stop the server.')
})
