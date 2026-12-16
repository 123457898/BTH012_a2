/**
 * Small, dependency-free pseudo-random helpers used by the map generator.
 *
 * The generator is intentionally deterministic: the same seed always produces
 * the same map. That makes the game testable while still giving every new
 * journey a different map.
 */

export const MAX_SEED = 0xFFFFFFFF

/**
 * Turn a number or an integer string into an unsigned 32-bit seed.
 *
 * @param {number|string} seed The seed to normalise.
 * @returns {number} An unsigned 32-bit integer.
 */
export function normalizeSeed (seed) {
  if (typeof seed === 'number' && Number.isSafeInteger(seed)) {
    return seed >>> 0
  }

  if (typeof seed === 'string') {
    const trimmed = seed.trim()

    if (/^[+-]?\d+$/.test(trimmed)) {
      const value = Number(trimmed)

      if (Number.isSafeInteger(value)) {
        return value >>> 0
      }
    }
  }

  throw new TypeError('Seed must be an integer or a string containing an integer.')
}

/**
 * Create a fresh, human-friendly six-digit seed for a new journey.
 *
 * @returns {number} A seed between 100000 and 999999.
 */
export function generateSeed () {
  const timePart = Date.now() % 900000
  const randomPart = Math.floor(Math.random() * 900000)
  return 100000 + ((timePart + randomPart) % 900000)
}

/**
 * Mulberry32: a compact 32-bit PRNG with good distribution for a game map.
 *
 * @param {number|string} seed The seed to use.
 * @returns {() => number} A function returning floats in the range [0, 1).
 */
export function createSeededRandom (seed) {
  let state = normalizeSeed(seed)

  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * An infinite generator of pseudo-random numbers.
 *
 * Generators are lazy, so consumers can take exactly as many values as they
 * need without allocating a large array.
 *
 * @param {number|string} seed The seed to use.
 * @yields {number} A pseudo-random float in the range [0, 1).
 */
export function * randomNumberStream (seed) {
  const random = createSeededRandom(seed)

  while (true) {
    yield random()
  }
}

/**
 * Return an integer in the inclusive range [min, max].
 *
 * @param {() => number} random A random function returning values in [0, 1).
 * @param {number} min Smallest possible value.
 * @param {number} max Largest possible value.
 * @returns {number} The generated integer.
 */
export function randomInt (random, min, max) {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
    throw new RangeError('randomInt expects integer bounds with min <= max.')
  }

  return min + Math.floor(random() * (max - min + 1))
}

/**
 * Return a shuffled copy of an array using the Fisher-Yates algorithm.
 *
 * @template T
 * @param {T[]} values The values to shuffle.
 * @param {() => number} random A random function returning values in [0, 1).
 * @returns {T[]} A new, shuffled array.
 */
export function shuffle (values, random) {
  if (!Array.isArray(values)) {
    throw new TypeError('shuffle expects an array.')
  }

  const result = [...values]

  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(random, 0, index)
    const temporary = result[index]
    result[index] = result[swapIndex]
    result[swapIndex] = temporary
  }

  return result
}
