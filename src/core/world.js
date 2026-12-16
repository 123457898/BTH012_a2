import { createSeededRandom, normalizeSeed, randomInt, shuffle } from './prng.js'
import { createItem } from './items.js'
import { createHazard } from './hazards.js'
import { Location } from './location.js'

export const DEFAULT_ROWS = 6
export const DEFAULT_COLS = 7

/**
 * Orthogonal movement deltas. Directions are deliberately the only way the
 * game exposes map movement, so the command parser and the renderer agree.
 */
export const DIRECTIONS = Object.freeze({
  north: Object.freeze({ row: -1, col: 0 }),
  south: Object.freeze({ row: 1, col: 0 }),
  east: Object.freeze({ row: 0, col: 1 }),
  west: Object.freeze({ row: 0, col: -1 })
})

/**
 * Terrain definitions, including their walkability and default description.
 */
export const TERRAINS = Object.freeze({
  glade: {
    label: 'Sunlit Glade',
    walkable: true,
    description: 'A soft glade hums with crickets and wind-bent grass.'
  },
  forest: {
    label: 'Whispering Woods',
    walkable: true,
    description: 'Ancient pines crowd overhead, their branches whispering secrets.'
  },
  marsh: {
    label: 'Reed Marsh',
    walkable: true,
    description: 'Cold water seeps between reeds. Every step squelches.'
  },
  ruins: {
    label: 'Mossgrown Ruins',
    walkable: true,
    description: 'Moss-covered stones remember a kingdom that fell long ago.'
  },
  water: {
    label: 'Black Water',
    walkable: false,
    description: 'Black water blocks the way. Ripples catch the last light.'
  },
  cliff: {
    label: 'Jagged Cliff',
    walkable: false,
    description: 'A wall of jagged stone rises sheer above you. There is no path through it.'
  },
  camp: {
    label: 'Base Camp',
    walkable: true,
    description: 'Your small camp. The embers of last night\'s fire still glow.'
  },
  beacon: {
    label: 'Ember Beacon',
    walkable: true,
    description: 'The ancient Ember Beacon rises from the hill. Its great brazier waits for three shards and a spark.'
  }
})

const BASE_TERRAIN_POOL = [
  'glade', 'glade', 'glade',
  'forest', 'forest', 'forest',
  'marsh', 'marsh',
  'ruins', 'ruins'
]

// Each entry picks a side of the map: 0 is the top/left edge, 1 the bottom/right.
const CORNER_SIDES = Object.freeze([
  [1, 0],
  [0, 0],
  [0, 1],
  [1, 1]
])

const SPECIAL_PLACEMENTS = Object.freeze([
  { kind: 'item', id: 'ember-shard-1' },
  { kind: 'item', id: 'ember-shard-2' },
  { kind: 'item', id: 'ember-shard-3' },
  { kind: 'item', id: 'sunblade', terrain: 'ruins' },
  { kind: 'item', id: 'meadowwort-1', terrain: 'glade' },
  { kind: 'item', id: 'meadowwort-2', terrain: 'glade' },
  { kind: 'hazard', id: 'mire-1', hazardType: 'mire', terrain: 'marsh' },
  { kind: 'hazard', id: 'mire-2', hazardType: 'mire', terrain: 'marsh' },
  { kind: 'hazard', id: 'wraith-1', hazardType: 'wraith', terrain: 'ruins' }
])

function validateDimensions (rows, cols) {
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) {
    throw new TypeError('World dimensions must be integers.')
  }

  if (rows < 4 || cols < 4) {
    throw new RangeError('The map must be at least 4 by 4 locations.')
  }

  if (rows > 20 || cols > 20) {
    throw new RangeError('The map may be at most 20 by 20 locations.')
  }
}

function positionKey (row, col) {
  return `${row},${col}`
}

function isInside (grid, row, col) {
  return row >= 0 && row < grid.length && col >= 0 && col < grid[row].length
}

/**
 * Check that every walkable location can be reached from the start.
 *
 * Keeping the whole walkable map connected is stronger than only checking
 * that quest items are reachable, and means no part of the generated world is
 * wasted behind an accidental wall of water.
 *
 * @param {object[][]} grid The terrain specification grid.
 * @param {{ row: number, col: number }} start The starting position.
 * @returns {boolean} Whether every walkable cell is reachable.
 */
function isFullyConnected (grid, start) {
  let walkableCount = 0

  for (const row of grid) {
    for (const spec of row) {
      if (!spec.blocked) {
        walkableCount += 1
      }
    }
  }

  const queue = [{ row: start.row, col: start.col }]
  const visited = new Set([positionKey(start.row, start.col)])

  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index]

    for (const delta of Object.values(DIRECTIONS)) {
      const nextRow = current.row + delta.row
      const nextCol = current.col + delta.col

      if (!isInside(grid, nextRow, nextCol)) {
        continue
      }

      const nextSpec = grid[nextRow][nextCol]
      const key = positionKey(nextRow, nextCol)

      if (nextSpec.blocked || visited.has(key)) {
        continue
      }

      visited.add(key)
      queue.push({ row: nextRow, col: nextCol })
    }
  }

  return visited.size === walkableCount
}

/**
 * A rectangular world made of Location objects.
 */
export class World {
  /**
   * @param {object} options The world properties.
   */
  constructor ({
    seed,
    rows = DEFAULT_ROWS,
    cols = DEFAULT_COLS,
    locations,
    startLocation,
    beaconLocation
  }) {
    validateDimensions(rows, cols)

    if (!Array.isArray(locations) || locations.length !== rows) {
      throw new TypeError('A world needs a locations array with one row per map row.')
    }

    locations.forEach((row, rowIndex) => {
      if (!Array.isArray(row) || row.length !== cols) {
        throw new TypeError(`Location row ${rowIndex} must contain exactly ${cols} locations.`)
      }

      row.forEach((location, colIndex) => {
        if (!(location instanceof Location)) {
          throw new TypeError('Every world cell must be a Location instance.')
        }

        if (location.row !== rowIndex || location.col !== colIndex) {
          throw new Error('A Location must know its own row and column.')
        }
      })
    })

    if (!(startLocation instanceof Location) || !(beaconLocation instanceof Location)) {
      throw new TypeError('A world needs both a start location and a beacon location.')
    }

    if (!this.#contains(locations, startLocation) || !this.#contains(locations, beaconLocation)) {
      throw new RangeError('The start and beacon locations must belong to the world grid.')
    }

    this.seed = normalizeSeed(seed)
    this.rows = rows
    this.cols = cols
    this.locations = locations
    this.startLocation = startLocation
    this.beaconLocation = beaconLocation
  }

  #contains (locations, target) {
    return locations.some((row) => row.includes(target))
  }

  /**
   * Generate a deterministic, connected world from a seed.
   *
   * The map layout, item positions and hazard positions all come from the
   * same pseudo-random stream. Calling this method twice with the same seed
   * produces an identical world.
   *
   * @param {number|string} seed The map seed.
   * @param {{ rows?: number, cols?: number }} options Map dimensions.
   * @returns {World} The newly generated world.
   */
  static generate (seed, { rows = DEFAULT_ROWS, cols = DEFAULT_COLS } = {}) {
    validateDimensions(rows, cols)

    if (rows * cols < 2 + SPECIAL_PLACEMENTS.length + 1) {
      throw new RangeError('The map is too small for all quest objects and terrain features.')
    }

    const normalisedSeed = normalizeSeed(seed)
    const random = createSeededRandom(normalisedSeed)
    const startSides = CORNER_SIDES[randomInt(random, 0, CORNER_SIDES.length - 1)]
    const startPosition = {
      row: startSides[0] === 1 ? rows - 1 : 0,
      col: startSides[1] === 1 ? cols - 1 : 0
    }
    const beaconPosition = {
      row: rows - 1 - startPosition.row,
      col: cols - 1 - startPosition.col
    }

    const grid = []

    for (let row = 0; row < rows; row += 1) {
      const currentRow = []

      for (let col = 0; col < cols; col += 1) {
        currentRow.push({
          row,
          col,
          terrain: BASE_TERRAIN_POOL[randomInt(random, 0, BASE_TERRAIN_POOL.length - 1)],
          blocked: false,
          items: [],
          hazards: []
        })
      }

      grid.push(currentRow)
    }

    grid[startPosition.row][startPosition.col].terrain = 'camp'
    grid[beaconPosition.row][beaconPosition.col].terrain = 'beacon'

    const candidates = []

    for (const row of grid) {
      for (const spec of row) {
        const isStart = spec.row === startPosition.row && spec.col === startPosition.col
        const isBeacon = spec.row === beaconPosition.row && spec.col === beaconPosition.col

        if (!isStart && !isBeacon) {
          candidates.push({ row: spec.row, col: spec.col })
        }
      }
    }

    const shuffledCandidates = shuffle(candidates, random)
    let cursor = 0

    for (const placement of SPECIAL_PLACEMENTS) {
      const position = shuffledCandidates[cursor]
      cursor += 1

      if (!position) {
        throw new RangeError('The map is too small for all quest objects and hazards.')
      }

      const spec = grid[position.row][position.col]

      if (placement.kind === 'item') {
        spec.items.push(createItem(placement.id))
      } else {
        spec.hazards.push(createHazard(placement.hazardType, { id: placement.id }))
      }

      if (placement.terrain) {
        spec.terrain = placement.terrain
      }
    }

    const obstacleTarget = rows * cols >= 36 ? 3 : rows * cols >= 25 ? 2 : 1
    let obstaclesPlaced = 0

    for (const position of shuffledCandidates.slice(cursor)) {
      if (obstaclesPlaced >= obstacleTarget) {
        break
      }

      const spec = grid[position.row][position.col]
      const previousTerrain = spec.terrain
      const obstacleTerrain = random() < 0.5 ? 'water' : 'cliff'

      spec.blocked = true
      spec.terrain = obstacleTerrain

      if (isFullyConnected(grid, startPosition)) {
        obstaclesPlaced += 1
      } else {
        spec.blocked = false
        spec.terrain = previousTerrain
      }
    }

    const locations = grid.map((row) => row.map((spec) => new Location({
      row: spec.row,
      col: spec.col,
      terrain: spec.terrain,
      description: TERRAINS[spec.terrain].description,
      blocked: spec.blocked,
      items: spec.items,
      hazards: spec.hazards
    })))

    const startLocation = locations[startPosition.row][startPosition.col]
    const beaconLocation = locations[beaconPosition.row][beaconPosition.col]
    startLocation.markVisited()

    return new World({
      seed: normalisedSeed,
      rows,
      cols,
      locations,
      startLocation,
      beaconLocation
    })
  }

  /**
   * Rebuild a world from its serialised form.
   *
   * @param {object} raw The object produced by World#toJSON.
   * @returns {World} The restored world.
   */
  static fromJSON (raw) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new TypeError('A world snapshot must be an object.')
    }

    const { rows, cols, seed, locations, start, beacon } = raw
    validateDimensions(rows, cols)

    if (!Array.isArray(locations) || locations.length !== rows) {
      throw new TypeError('The world snapshot has an invalid number of rows.')
    }

    const grid = locations.map((rawRow, row) => {
      if (!Array.isArray(rawRow) || rawRow.length !== cols) {
        throw new TypeError(`The world snapshot row ${row} has an invalid length.`)
      }

      return rawRow.map((rawLocation, col) => {
        if (rawLocation === null || typeof rawLocation !== 'object') {
          throw new TypeError('Each location snapshot must be an object.')
        }

        if (!Object.hasOwn(TERRAINS, rawLocation.terrain)) {
          throw new RangeError(`Unknown terrain "${String(rawLocation.terrain)}".`)
        }

        const items = Array.isArray(rawLocation.items)
          ? rawLocation.items.map((itemId) => createItem(itemId))
          : []
        const hazards = Array.isArray(rawLocation.hazards)
          ? rawLocation.hazards.map((rawHazard) => createHazard(rawHazard.type, {
            id: rawHazard.id,
            hp: rawHazard.hp
          }))
          : []
        const location = new Location({
          row,
          col,
          terrain: rawLocation.terrain,
          description: rawLocation.description ??
            TERRAINS[rawLocation.terrain].description,
          blocked: Boolean(rawLocation.blocked),
          items,
          hazards
        })

        if (rawLocation.visited) {
          location.markVisited()
        }

        return location
      })
    })

    const startLocation = grid[start?.row]?.[start?.col]
    const beaconLocation = grid[beacon?.row]?.[beacon?.col]

    if (!startLocation || !beaconLocation) {
      throw new RangeError('The start or beacon coordinates in the snapshot are out of bounds.')
    }

    return new World({
      seed,
      rows,
      cols,
      locations: grid,
      startLocation,
      beaconLocation
    })
  }

  /**
   * Find a location by its zero-based coordinates.
   *
   * @param {number} row The row.
   * @param {number} col The column.
   * @returns {Location|null} The location, or null outside the map.
   */
  locationAt (row, col) {
    if (!Number.isInteger(row) || !Number.isInteger(col)) {
      return null
    }

    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) {
      return null
    }

    return this.locations[row][col]
  }

  /**
   * Find the neighbour of a location in one cardinal direction.
   *
   * @param {Location} location The origin location.
   * @param {string} direction One of north, south, east or west.
   * @returns {Location|null} The neighbouring location, or null if absent.
   */
  neighbor (location, direction) {
    const delta = DIRECTIONS[direction]

    if (!delta || !location) {
      return null
    }

    return this.locationAt(location.row + delta.row, location.col + delta.col)
  }

  /**
   * @param {Location} location The origin location.
   * @returns {{ direction: string, location: Location }[]} In-bounds neighbours.
   */
  neighbors (location) {
    if (!location) {
      return []
    }

    const result = []

    for (const [direction, delta] of Object.entries(DIRECTIONS)) {
      const neighbour = this.locationAt(location.row + delta.row, location.col + delta.col)

      if (neighbour) {
        result.push({ direction, location: neighbour })
      }
    }

    return result
  }

  /**
   * A generator that walks the map in reading order.
   *
   * @yields {Location} Every location in the world.
   */
  * locationsInReadingOrder () {
    for (const row of this.locations) {
      for (const location of row) {
        yield location
      }
    }
  }

  /**
   * @yields {Location} Every location in the world.
   */
  [Symbol.iterator] () {
    return this.locationsInReadingOrder()
  }

  /**
   * Find the first location matching a predicate.
   *
   * @param {(location: Location) => boolean} predicate The test to apply.
   * @returns {Location|null} The first match, or null.
   */
  findLocation (predicate) {
    if (typeof predicate !== 'function') {
      throw new TypeError('findLocation expects a predicate function.')
    }

    for (const location of this) {
      if (predicate(location)) {
        return location
      }
    }

    return null
  }

  /**
   * @returns {object} The serialisable form of the world.
   */
  toJSON () {
    return {
      seed: this.seed,
      rows: this.rows,
      cols: this.cols,
      start: { row: this.startLocation.row, col: this.startLocation.col },
      beacon: { row: this.beaconLocation.row, col: this.beaconLocation.col },
      locations: this.locations.map((row) => row.map((location) => location.toJSON()))
    }
  }
}
