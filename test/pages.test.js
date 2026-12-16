import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildPagesSite } from '../scripts/build-pages.js'

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)

describe('GitHub Pages build', () => {
  let directory
  let outputDirectory
  let site

  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), 'emberfall-pages-'))
    outputDirectory = path.join(directory, 'site')
    site = await buildPagesSite({ projectRoot, outputDirectory })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('lays out the site exactly like the local server URLs', async () => {
    const expectedFiles = [
      'index.html',
      '.nojekyll',
      'css/base.css',
      'css/welcome.css',
      'css/game.css',
      'css/animations.css',
      'assets/art/hero.jpg',
      'assets/favicon.svg',
      'assets/tiles/glade.svg',
      'assets/sprites/wanderer.svg',
      'js/main.js',
      'js/ui.js',
      'js/fullscreen.js',
      'core/game.js',
      'core/world.js',
      'core/items.js',
      'core/hazards.js'
    ]

    for (const file of expectedFiles) {
      const stats = await stat(path.join(site, file))
      expect(stats.isFile()).toBe(true)
    }

    expect(site).toBe(outputDirectory)
  })

  it('produces an HTML entry point with subpath-safe URLs', async () => {
    const html = await readFile(path.join(site, 'index.html'), 'utf8')
    const urls = Array.from(
      html.matchAll(/\s(?:src|href)="([^"]+)"/g),
      (match) => match[1]
    )

    expect(html).toContain('src="js/main.js"')
    expect(html).toContain('href="css/base.css"')
    expect(html).toContain('src="assets/art/hero.jpg"')
    expect(urls.every((url) => !url.startsWith('/'))).toBe(true)
  })

  it('keeps module imports working from the copied js and core folders', async () => {
    const main = await readFile(path.join(site, 'js', 'main.js'), 'utf8')
    const game = await readFile(path.join(site, 'core', 'game.js'), 'utf8')
    const ui = await readFile(path.join(site, 'js', 'ui.js'), 'utf8')

    expect(main).toContain("from './ui.js'")
    expect(game).toContain("from './world.js'")
    expect(ui).toContain("from '../core/game.js'")
    expect(ui).toContain("image.src = 'assets/sprites/ember-shard.svg'")
  })

  it('removes stale files when the site is rebuilt', async () => {
    await writeFile(path.join(site, 'stale.txt'), 'old')

    await buildPagesSite({ projectRoot, outputDirectory })

    await expect(stat(path.join(site, 'stale.txt'))).rejects.toThrow()
    await expect(stat(path.join(site, 'index.html'))).resolves.toBeTruthy()
  })

  it('refuses to overwrite source or project directories', async () => {
    await expect(buildPagesSite({
      projectRoot,
      outputDirectory: projectRoot
    })).rejects.toThrow(RangeError)
    await expect(buildPagesSite({
      projectRoot,
      outputDirectory: path.join(projectRoot, 'public')
    })).rejects.toThrow(RangeError)
  })

  it('validates the project root', async () => {
    await expect(buildPagesSite({ projectRoot: '' })).rejects.toThrow(TypeError)
  })
})

describe('GitHub Pages workflow', () => {
  it('tests, lints, builds and deploys the static artifact', async () => {
    const workflow = await readFile(
      path.join(projectRoot, '.github', 'workflows', 'pages.yml'),
      'utf8'
    )

    expect(workflow).toContain('npm ci')
    expect(workflow).toContain('npm test')
    expect(workflow).toContain('npm run lint')
    expect(workflow).toContain('npm run build:pages')
    expect(workflow).toContain('actions/upload-pages-artifact@v5')
    expect(workflow).toContain('actions/deploy-pages@v5')
    expect(workflow).toContain('pages: write')
    expect(workflow).toContain('id-token: write')
  })
})
