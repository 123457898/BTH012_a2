import { describe, expect, it } from 'vitest'
import { createHazard } from '../src/core/hazards.js'
import { createItem } from '../src/core/items.js'
import { Location } from '../src/core/location.js'
import {
  DEFAULT_COLS,
  DEFAULT_ROWS,
  DIRECTIONS,
  TERRAINS,
  World
} from '../src/core/world.js'
import { createTestWorld } from './helpers.js'

const SPECIAL_SEEDS = [0, 1, 2, 5, 42, 99, 12345, 987654321]

function allLocations (world) {
  return Array.from(world)
}

function collect (world, pick) {
  return allLocations(world).flatMap((location) => pick(location))
}

function reachableKeys (world, start) {
  const queue = [start]
  const seen = new Set([start.key])

  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index]

    for (const entry of world.neighbors(current)) {
      if (!entry.location.isWalkable || seen.has(entry.location.key)) {
        continue
      }

      seen.add(entry.location.key)
      queue.push(entry.location)
    }
  }

  return seen
}

function assertReachable (world) {
  const walkable = allLocations(world).filter((location) => location.isWalkable)
  const reachable = reachableKeys(world, world.startLocation)

  expect(reachable.size).toBe(walkable.length)
  expect(reachable.has(world.beaconLocation.key)).toBe(true)
}

function cornerSet (rows, cols) {
  return new Set([
    `0,0`,
    `0,${cols - 1}`,
    `${rows - 1},0`,
    `${rows - 1},${cols - 1}`
  ])
}

describe('World.generate', () => {
  it('uses six rows and seven columns by default', () => {
    const world = World.generate(42)

    expect(world.rows).toBe(DEFAULT_ROWS)
    expect(world.cols).toBe(DEFAULT_COLS)
    expect(world.locations).toHaveLength(6)
    expect(world.locations.every((row) => row.length === 7)).toBe(true)
    expect(allLocations(world)).toHaveLength(42)
  })

  it('is deterministic for a fixed seed', () => {
    const first = World.generate(1234)
    const second = World.generate(1234)

    expect(first.toJSON()).toEqual(second.toJSON())
  })

  it('treats a numeric string seed like the number itself', () => {
    expect(World.generate('1234').toJSON()).toEqual(World.generate(1234).toJSON())
  })

  it('gives different seeds different maps', () => {
    expect(World.generate(1).toJSON()).not.toEqual(World.generate(2).toJSON())
  })

  it('starts on a camp in a corner and puts the beacon in the opposite corner', () => {
    for (const seed of SPECIAL_SEEDS) {
      const world = World.generate(seed)
      const corners = cornerSet(world.rows, world.cols)

      expect(corners.has(world.startLocation.key)).toBe(true)
      expect(corners.has(world.beaconLocation.key)).toBe(true)
      expect(world.startLocation.terrain).toBe('camp')
      expect(world.beaconLocation.terrain).toBe('beacon')
      expect(world.startLocation.visited).toBe(true)
      expect(world.startLocation).not.toBe(world.beaconLocation)
      expect(world.beaconLocation.row).toBe(world.rows - 1 - world.startLocation.row)
      expect(world.beaconLocation.col).toBe(world.cols - 1 - world.startLocation.col)
    }
  })

  it('contains exactly the quest items and hazards needed for the goal', () => {
    for (const seed of SPECIAL_SEEDS) {
      const world = World.generate(seed)
      const items = collect(world, (location) => location.items)
      const hazards = collect(world, (location) => location.hazards)

      expect(items.filter((item) => item.type === 'shard')).toHaveLength(3)
      expect(items.filter((item) => item.type === 'weapon')).toHaveLength(1)
      expect(items.filter((item) => item.type === 'heal')).toHaveLength(2)
      expect(hazards.filter((hazard) => hazard.type === 'mire')).toHaveLength(2)
      expect(hazards.filter((hazard) => hazard.type === 'wraith')).toHaveLength(1)
      expect(items.map((item) => item.id).sort()).toEqual([
        'ember-shard-1',
        'ember-shard-2',
        'ember-shard-3',
        'meadowwort-1',
        'meadowwort-2',
        'sunblade'
      ])
      expect(hazards.map((hazard) => hazard.id).sort()).toEqual([
        'mire-1',
        'mire-2',
        'wraith-1'
      ])
    }
  })

  it('puts hazards and items only on reachable, walkable locations', () => {
    for (const seed of SPECIAL_SEEDS) {
      const world = World.generate(seed)
      const reachable = reachableKeys(world, world.startLocation)
      const populated = allLocations(world).filter((location) =>
        location.items.length > 0 || location.hazards.length > 0)

      expect(populated.length).toBeGreaterThan(0)
      expect(populated.every((location) => location.isWalkable)).toBe(true)
      expect(populated.every((location) => reachable.has(location.key))).toBe(true)
      assertReachable(world)
    }
  })

  it('uses water and cliffs only as blocked scenery', () => {
    const world = World.generate(42)
    const blocked = allLocations(world).filter((location) => !location.isWalkable)

    expect(blocked.length).toBeGreaterThan(0)
    expect(blocked.length).toBeLessThanOrEqual(3)

    for (const location of blocked) {
      expect(['water', 'cliff']).toContain(location.terrain)
      expect(location.items).toEqual([])
      expect(location.hazards).toEqual([])
    }
  })

  it('generates valid maps for every seed in a wider sample', () => {
    for (let seed = 0; seed < 30; seed += 1) {
      const world = World.generate(seed)

      assertReachable(world)
      expect(allLocations(world).filter((location) => location.terrain === 'camp')).toHaveLength(1)
      expect(allLocations(world).filter((location) => location.terrain === 'beacon')).toHaveLength(1)
    }
  })

  it('supports custom rectangular dimensions', () => {
    const world = World.generate(7, { rows: 4, cols: 5 })

    expect(world.rows).toBe(4)
    expect(world.cols).toBe(5)
    expect(allLocations(world)).toHaveLength(20)
    expect(world.startLocation.terrain).toBe('camp')
    expect(world.beaconLocation.terrain).toBe('beacon')
    assertReachable(world)
  })

  it('supports a square 4x4 map', () => {
    const world = World.generate(0, { rows: 4, cols: 4 })

    expect(allLocations(world)).toHaveLength(16)
    assertReachable(world)
  })

  it('validates the seed and map dimensions', () => {
    expect(() => World.generate('not a seed')).toThrow(TypeError)
    expect(() => World.generate(1, { rows: 3, cols: 4 })).toThrow(RangeError)
    expect(() => World.generate(1, { rows: 4, cols: 3 })).toThrow(RangeError)
    expect(() => World.generate(1, { rows: 21, cols: 4 })).toThrow(RangeError)
    expect(() => World.generate(1, { rows: 4.5, cols: 4 })).toThrow(TypeError)
  })

  it('uses all terrain styles somewhere in a large sample', () => {
    const terrains = new Set()

    for (const seed of SPECIAL_SEEDS) {
      for (const location of World.generate(seed)) {
        terrains.add(location.terrain)
      }
    }

    for (const terrain of ['glade', 'forest', 'marsh', 'ruins', 'water', 'cliff', 'camp', 'beacon']) {
      expect(terrains.has(terrain)).toBe(true)
      expect(TERRAINS[terrain].description.length).toBeGreaterThan(10)
    }
  })
})

describe('World navigation', () => {
  const world = World.generate(42)

  it('finds locations by coordinates and returns null out of bounds', () => {
    expect(world.locationAt(0, 0)).toBe(world.locations[0][0])
    expect(world.locationAt(-1, 0)).toBeNull()
    expect(world.locationAt(world.rows, 0)).toBeNull()
    expect(world.locationAt(0, world.cols)).toBeNull()
    expect(world.locationAt('0', 0)).toBeNull()
  })

  it('finds neighbours in all four cardinal directions', () => {
    const center = world.locationAt(2, 2)

    expect(world.neighbor(center, 'north')).toBe(world.locationAt(1, 2))
    expect(world.neighbor(center, 'south')).toBe(world.locationAt(3, 2))
    expect(world.neighbor(center, 'east')).toBe(world.locationAt(2, 3))
    expect(world.neighbor(center, 'west')).toBe(world.locationAt(2, 1))
    expect(Object.keys(DIRECTIONS)).toEqual(['north', 'south', 'east', 'west'])
  })

  it('returns null at the map edge or for an unknown direction', () => {
    const topLeft = world.locationAt(0, 0)

    expect(world.neighbor(topLeft, 'north')).toBeNull()
    expect(world.neighbor(topLeft, 'west')).toBeNull()
    expect(world.neighbor(topLeft, 'sideways')).toBeNull()
    expect(world.neighbor(null, 'north')).toBeNull()
  })

  it('lists all in-bounds neighbours', () => {
    expect(world.neighbors(world.locationAt(2, 2))).toHaveLength(4)
    expect(world.neighbors(world.locationAt(0, 0))).toHaveLength(2)
    expect(world.neighbors(null)).toEqual([])
  })

  it('is iterable with a generator in reading order', () => {
    const iterator = world[Symbol.iterator]()
    const all = Array.from(world)

    expect(iterator.next().value).toBe(world.locations[0][0])
    expect(all).toHaveLength(world.rows * world.cols)
    expect(all[0]).toBe(world.locations[0][0])
    expect(all[all.length - 1]).toBe(world.locations[world.rows - 1][world.cols - 1])
  })

  it('finds the first matching location with a predicate', () => {
    const beacon = world.findLocation((location) => location === world.beaconLocation)

    expect(beacon).toBe(world.beaconLocation)
    expect(world.findLocation(() => false)).toBeNull()
    expect(() => world.findLocation('not a function')).toThrow(TypeError)
  })
})

describe('World serialisation', () => {
  it('round-trips a generated world without losing state', () => {
    const world = World.generate(31415)
    const wraith = world.findLocation((location) =>
      location.hazards.some((hazard) => hazard.type === 'wraith')
    ).hazards[0]
    wraith.takeDamage(1)
    const locationWithShard = world.findLocation((location) =>
      location.items.some((item) => item.type === 'shard')
    )
    locationWithShard.markVisited()
    const raw = JSON.parse(JSON.stringify(world.toJSON()))
    const restored = World.fromJSON(raw)

    expect(restored).toBeInstanceOf(World)
    expect(restored.toJSON()).toEqual(world.toJSON())
    expect(restored.locations[0][0]).toBeInstanceOf(Location)
    expect(restored.startLocation).toBe(restored.locationAt(world.startLocation.row, world.startLocation.col))
    expect(restored.beaconLocation).toBe(restored.locationAt(world.beaconLocation.row, world.beaconLocation.col))

    const restoredWraith = Array.from(restored)
      .flatMap((location) => location.hazards)
      .find((hazard) => hazard.type === 'wraith')
    expect(restoredWraith.hp).toBe(1)
    expect(restoredWraith.isMonster).toBe(true)
  })

  it('restores classes, not just plain JSON objects', () => {
    const world = World.generate(9)
    const restored = World.fromJSON(JSON.parse(JSON.stringify(world.toJSON())))

    for (const location of restored) {
      for (const item of location.items) {
        expect(typeof item.hasAction).toBe('function')
        expect(item.hasAction('use')).toBe(true)
      }

      for (const hazard of location.hazards) {
        expect(typeof hazard.apply).toBe('function')
      }
    }
  })

  it('rejects malformed snapshots', () => {
    const valid = World.generate(1).toJSON()

    expect(() => World.fromJSON(null)).toThrow(TypeError)
    expect(() => World.fromJSON({ ...valid, rows: 2 })).toThrow(RangeError)
    expect(() => World.fromJSON({ ...valid, rows: 99 })).toThrow(RangeError)

    const badRow = structuredClone(valid)
    badRow.locations[0].pop()
    expect(() => World.fromJSON(badRow)).toThrow(TypeError)

    const badTerrain = structuredClone(valid)
    badTerrain.locations[0][0].terrain = 'lava'
    expect(() => World.fromJSON(badTerrain)).toThrow(RangeError)

    const badStart = structuredClone(valid)
    badStart.start = { row: 99, col: 99 }
    expect(() => World.fromJSON(badStart)).toThrow(RangeError)

    const badItem = structuredClone(valid)
    badItem.locations[0][0].items = ['mystery']
    expect(() => World.fromJSON(badItem)).toThrow(RangeError)

    const badHazard = structuredClone(valid)
    badHazard.locations[0][0].hazards = [{ id: 'x', type: 'dragon', hp: 0 }]
    expect(() => World.fromJSON(badHazard)).toThrow(RangeError)
  })
})

describe('World constructor', () => {
  it('accepts a fully built grid', () => {
    const world = createTestWorld()

    expect(world.rows).toBe(4)
    expect(world.cols).toBe(4)
    expect(world.startLocation.terrain).toBe('camp')
    expect(world.beaconLocation.terrain).toBe('beacon')
    expect(world.seed).toBe(4242)
  })

  it('rejects invalid dimensions and grids', () => {
    const world = createTestWorld()
    const options = {
      seed: 1,
      rows: 4,
      cols: 4,
      locations: world.locations,
      startLocation: world.startLocation,
      beaconLocation: world.beaconLocation
    }

    expect(() => new World({ ...options, rows: 3 })).toThrow(RangeError)
    expect(() => new World({ ...options, locations: [[]] })).toThrow(TypeError)
    expect(() => new World({ ...options, locations: world.locations.slice(0, 2) })).toThrow(TypeError)
    expect(() => new World({ ...options, startLocation: null })).toThrow(TypeError)
    expect(() => new World({
      ...options,
      beaconLocation: new Location({ row: 0, col: 0 })
    })).toThrow(RangeError)
  })

  it('rejects location shapes that are not Location instances', () => {
    const world = createTestWorld()
    const plain = new Location({ row: 0, col: 0 })
    const locations = world.locations.map((row) => [...row])
    locations[0][0] = { row: 0, col: 0 }

    expect(() => new World({
      seed: 1,
      rows: 4,
      cols: 4,
      locations,
      startLocation: world.startLocation,
      beaconLocation: world.beaconLocation
    })).toThrow(TypeError)

    expect(plain).toBeInstanceOf(Location)
  })

  it('rejects mismatched location coordinates', () => {
    const world = createTestWorld()
    const locations = world.locations.map((row) => [...row])
    locations[0][0] = new Location({ row: 3, col: 3 })
    locations[0][0].terrain = 'glade'

    expect(() => new World({
      seed: 1,
      rows: 4,
      cols: 4,
      locations,
      startLocation: world.startLocation,
      beaconLocation: world.beaconLocation
    })).toThrow(Error)
  })

  it('rejects unknown seeds', () => {
    const world = createTestWorld()

    expect(() => new World({
      seed: 'abc',
      rows: 4,
      cols: 4,
      locations: world.locations,
      startLocation: world.startLocation,
      beaconLocation: world.beaconLocation
    })).toThrow(TypeError)
  })
})

describe('catalogue helpers used by World', () => {
  it('creates independent hazards for serialisation tests', () => {
    const hazard = createHazard('mire', { id: 'mire-test' })
    const item = createItem('sunblade')

    expect(hazard.id).toBe('mire-test')
    expect(item.type).toBe('weapon')
  })
})
