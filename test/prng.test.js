import { describe, expect, it, vi } from 'vitest'
import {
  createSeededRandom,
  generateSeed,
  MAX_SEED,
  normalizeSeed,
  randomInt,
  randomNumberStream,
  shuffle
} from '../src/core/prng.js'

describe('normalizeSeed', () => {
  it('keeps ordinary integer seeds', () => {
    expect(normalizeSeed(42)).toBe(42)
    expect(normalizeSeed('42')).toBe(42)
  })

  it('converts negative numbers into an unsigned 32-bit seed', () => {
    expect(normalizeSeed(-1)).toBe(MAX_SEED)
  })

  it('accepts whitespace around a numeric string', () => {
    expect(normalizeSeed('  12345  ')).toBe(12345)
  })

  it.each([
    ['a non-numeric string', 'abc'],
    ['a decimal string', '1.5'],
    ['a fractional number', 1.5],
    ['a number that is not safe', Number.MAX_SAFE_INTEGER + 1],
    ['null', null],
    ['undefined', undefined],
    ['an object', {}]
  ])('rejects %s', (_label, value) => {
    expect(() => normalizeSeed(value)).toThrow(TypeError)
  })
})

describe('generateSeed', () => {
  it('returns a six-digit integer', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1700000000000)
    vi.spyOn(Math, 'random').mockReturnValue(0.123456)

    const seed = generateSeed()

    expect(Number.isInteger(seed)).toBe(true)
    expect(seed).toBeGreaterThanOrEqual(100000)
    expect(seed).toBeLessThanOrEqual(999999)
  })

  it('is deterministic when the clock and random source are fixed', () => {
    vi.spyOn(Date, 'now').mockReturnValue(123456789)
    vi.spyOn(Math, 'random').mockReturnValue(0.5)

    expect(generateSeed()).toBe(generateSeed())
  })

  it('stays in range when Math.random is at its edges', () => {
    vi.spyOn(Date, 'now').mockReturnValue(0)
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.999999)

    const low = generateSeed()
    const high = generateSeed()

    expect(low).toBe(100000)
    expect(high).toBeLessThanOrEqual(999999)
    expect(high).toBeGreaterThan(low)
  })
})

describe('createSeededRandom', () => {
  it('produces the same sequence for the same numeric seed', () => {
    const first = createSeededRandom(2024)
    const second = createSeededRandom(2024)

    const firstSequence = Array.from({ length: 10 }, () => first())
    const secondSequence = Array.from({ length: 10 }, () => second())

    expect(firstSequence).toEqual(secondSequence)
  })

  it('treats numeric and string forms of a seed as equal', () => {
    const numeric = createSeededRandom(777)
    const textual = createSeededRandom('777')

    expect(numeric()).toBe(textual())
  })

  it('produces different sequences for different seeds', () => {
    const first = createSeededRandom(1)
    const second = createSeededRandom(2)

    expect(first()).not.toBe(second())
  })

  it('stays inside the half-open unit interval', () => {
    const random = createSeededRandom(123)

    for (let index = 0; index < 1000; index += 1) {
      const value = random()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('randomNumberStream', () => {
  it('yields the same values that createSeededRandom returns', () => {
    const direct = createSeededRandom(99)
    const stream = randomNumberStream(99)

    for (let index = 0; index < 5; index += 1) {
      expect(stream.next().value).toBe(direct())
    }
  })

  it('is lazy and can be consumed one value at a time', () => {
    const stream = randomNumberStream(5)
    const first = stream.next()

    expect(first.done).toBe(false)
    expect(first.value).toBeGreaterThanOrEqual(0)
    expect(first.value).toBeLessThan(1)
  })
})

describe('randomInt', () => {
  it('returns inclusive integers inside the requested range', () => {
    const random = createSeededRandom(8)

    for (let index = 0; index < 200; index += 1) {
      const value = randomInt(random, 3, 7)
      expect(Number.isInteger(value)).toBe(true)
      expect(value).toBeGreaterThanOrEqual(3)
      expect(value).toBeLessThanOrEqual(7)
    }
  })

  it('returns min for a zero random value and max for a value near one', () => {
    expect(randomInt(() => 0, 4, 9)).toBe(4)
    expect(randomInt(() => 0.9999999, 4, 9)).toBe(9)
  })

  it('works when min and max are equal', () => {
    expect(randomInt(() => 0.5, 5, 5)).toBe(5)
  })

  it.each([
    [1.5, 3],
    [1, 2.5],
    [4, 2]
  ])('rejects invalid bounds %s and %s', (min, max) => {
    expect(() => randomInt(() => 0.5, min, max)).toThrow(RangeError)
  })
})

describe('shuffle', () => {
  it('returns a new array with the same values', () => {
    const values = [1, 2, 3, 4, 5]
    const result = shuffle(values, createSeededRandom(10))

    expect(result).not.toBe(values)
    expect(result).toHaveLength(values.length)
    expect([...result].sort()).toEqual([...values].sort())
  })

  it('does not mutate its input', () => {
    const values = ['a', 'b', 'c', 'd']
    const before = [...values]

    shuffle(values, createSeededRandom(10))

    expect(values).toEqual(before)
  })

  it('is deterministic for a fixed seed', () => {
    const values = [1, 2, 3, 4, 5, 6, 7, 8]

    expect(shuffle(values, createSeededRandom(12)))
      .toEqual(shuffle(values, createSeededRandom(12)))
  })

  it('accepts an empty array', () => {
    expect(shuffle([], createSeededRandom(1))).toEqual([])
  })

  it('rejects non-arrays', () => {
    expect(() => shuffle('nope', () => 0.5)).toThrow(TypeError)
  })
})
