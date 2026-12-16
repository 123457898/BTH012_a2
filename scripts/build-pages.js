import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const defaultProjectRoot = path.resolve(scriptDirectory, '..')

/**
 * Build the static site that GitHub Pages serves.
 *
 * The local Node server maps public assets and browser modules onto /css,
 * /assets, /js and /core. GitHub Pages has no server, so this build lays the
 * same files out as a plain static site:
 *
 *   dist/index.html, dist/css/*, dist/assets/*
 *   dist/js/*      (copied from src/client)
 *   dist/core/*    (copied from src/core)
 *
 * All paths in the HTML, CSS, SVG and browser JavaScript are relative, so the
 * result works at both a root URL and a project URL such as
 * https://user.github.io/BTH012_a2/.
 *
 * @param {object} options Build configuration.
 * @param {string} [options.projectRoot] Project root containing public and src.
 * @param {string} [options.outputDirectory] Directory to rebuild; default dist.
 * @returns {Promise<string>} The absolute output directory.
 */
export async function buildPagesSite ({
  projectRoot = defaultProjectRoot,
  outputDirectory = path.join(projectRoot, 'dist')
} = {}) {
  if (typeof projectRoot !== 'string' || projectRoot.trim() === '') {
    throw new TypeError('buildPagesSite needs a projectRoot path.')
  }

  const root = path.resolve(projectRoot)
  const output = path.resolve(outputDirectory)
  const protectedDirectories = new Set([
    root,
    path.join(root, 'public'),
    path.join(root, 'src'),
    path.join(root, 'test')
  ])

  if (protectedDirectories.has(output)) {
    throw new RangeError('The Pages output directory must not be a source directory.')
  }

  await rm(output, { recursive: true, force: true })
  await mkdir(output, { recursive: true })

  await cp(path.join(root, 'public'), output, { recursive: true })
  await cp(path.join(root, 'src', 'client'), path.join(output, 'js'), { recursive: true })
  await cp(path.join(root, 'src', 'core'), path.join(output, 'core'), { recursive: true })
  await writeFile(path.join(output, '.nojekyll'), '')

  return output
}

async function main () {
  const output = await buildPagesSite()
  console.log(`GitHub Pages site built at ${output}`)
}

if (process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
