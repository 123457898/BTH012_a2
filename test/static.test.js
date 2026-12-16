import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)

async function read (relativePath) {
  return readFile(path.join(projectRoot, relativePath), 'utf8')
}

async function jsFilesUnder (relativeDirectory) {
  const entries = await readdir(path.join(projectRoot, relativeDirectory), {
    withFileTypes: true
  })
  const files = []

  for (const entry of entries) {
    const relativePath = path.posix.join(relativeDirectory, entry.name)

    if (entry.isDirectory()) {
      files.push(...await jsFilesUnder(relativePath))
    } else if (entry.name.endsWith('.js')) {
      files.push(relativePath)
    }
  }

  return files
}

describe('HTML, CSS and script requirements', () => {
  it('links external stylesheets and contains no inline styles or style elements', async () => {
    const html = await read('public/index.html')

    expect(html.match(/<link\s+rel="stylesheet"/g)).toHaveLength(4)
    expect(html).not.toMatch(/<style[\s>]/i)
    expect(html).not.toMatch(/\sstyle\s*=/i)
  })

  it('uses a single external module script', async () => {
    const html = await read('public/index.html')
    const scriptTags = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? []

    expect(scriptTags).toHaveLength(1)
    expect(scriptTags[0]).toContain('type="module"')
    expect(scriptTags[0]).toContain('src="js/main.js"')
    expect(html).not.toMatch(/\son(click|keydown|load|submit)\s*=/i)
  })

  it('uses relative asset URLs so GitHub Pages project sites work', async () => {
    const html = await read('public/index.html')
    const urls = Array.from(
      html.matchAll(/\s(?:src|href)="([^"]+)"/g),
      (match) => match[1]
    )

    expect(urls.length).toBeGreaterThan(10)
    expect(urls.every((url) => !url.startsWith('/'))).toBe(true)
    expect(urls.every((url) => !/^[a-z]+:/i.test(url))).toBe(true)
  })

  it('keeps browser asset and API paths relative for subpath hosting', async () => {
    const files = [
      'src/client/ui.js',
      'src/client/fullscreen.js',
      'src/core/items.js',
      'src/core/hazards.js'
    ]

    for (const file of files) {
      const source = await read(file)
      expect(source).not.toMatch(/['"]\/(?:assets|api|css|js|core)\//)
    }
  })

  it('never styles elements through JavaScript', async () => {
    const files = [
      ...await jsFilesUnder('src/client'),
      ...await jsFilesUnder('src/core')
    ]

    for (const file of files) {
      const source = await read(file)
      expect(source).not.toMatch(/\.style\b/)
      expect(source).not.toMatch(/setAttribute\(\s*['"]style['"]/)
      expect(source).not.toMatch(/cssText/)
    }
  })

  it('contains at least three distinct CSS animations', async () => {
    const css = await read('public/css/animations.css')
    const names = new Set(
      Array.from(css.matchAll(/@keyframes\s+([\w-]+)/g), (match) => match[1])
    )

    expect(names.size).toBeGreaterThanOrEqual(3)
    expect(names.has('player-bob')).toBe(true)
    expect(names.has('ember-float')).toBe(true)
    expect(names.has('overlay-rise')).toBe(true)
  })

  it('defines every animation name used by a CSS animation property', async () => {
    const cssFiles = ['base.css', 'welcome.css', 'game.css', 'animations.css']
    const keyframes = new Set()
    const usedNames = new Set()
    let allCss = ''

    for (const file of cssFiles) {
      const css = await read(`public/css/${file}`)
      allCss += css
      css.split('\n').forEach((line) => {
        const definition = line.match(/@keyframes\s+([\w-]+)/)
        if (definition) keyframes.add(definition[1])
      })
    }

    for (const match of allCss.matchAll(/animation(?:-name)?\s*:\s*([^;]+);/g)) {
      const value = match[1]

      if (/^\s*none\s*$/.test(value) || value.includes('var(')) {
        continue
      }

      const name = value.trim().split(/\s+/).find((token) =>
        keyframes.has(token)
      )
      if (name) usedNames.add(name)
    }

    for (const name of usedNames) {
      expect(keyframes.has(name)).toBe(true)
    }
    expect(usedNames.size).toBeGreaterThanOrEqual(3)
  })

  it('ships every terrain tile and sprite referenced by the game', async () => {
    const required = [
      'public/assets/favicon.svg',
      'public/assets/art/hero.jpg',
      'public/assets/tiles/glade.svg',
      'public/assets/tiles/forest.svg',
      'public/assets/tiles/marsh.svg',
      'public/assets/tiles/ruins.svg',
      'public/assets/tiles/water.svg',
      'public/assets/tiles/cliff.svg',
      'public/assets/tiles/camp.svg',
      'public/assets/tiles/beacon.svg',
      'public/assets/sprites/wanderer.svg',
      'public/assets/sprites/ember-shard.svg',
      'public/assets/sprites/sunblade.svg',
      'public/assets/sprites/meadowwort.svg',
      'public/assets/sprites/gloom-wraith.svg',
      'public/assets/sprites/mire.svg'
    ]

    const contents = await Promise.all(required.map((file) => read(file)))
      .then((values) => values.map((content, index) => ({ content, file: required[index] })))

    expect(contents.every((entry) => entry.content.length > 200)).toBe(true)
    expect(contents.filter((entry) => entry.file.endsWith('.svg'))
      .every((entry) => entry.content.includes('<svg'))).toBe(true)
  })
})
