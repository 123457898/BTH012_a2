import { Game } from '../src/core/game.js'
import { Location } from '../src/core/location.js'
import { Player } from '../src/core/player.js'
import { World } from '../src/core/world.js'
import { createItem } from '../src/core/items.js'
import { createHazard } from '../src/core/hazards.js'

/**
 * A hand-built 4x4 world, used by tests that need exact, predictable terrain.
 *
 * Coordinates are [row, col]:
 *   start (3,0)  camp      beacon (0,3)
 *   shard  (2,0)  shard   (2,3)
 *   mire   (2,1)
 *   wraith (2,2)
 *   herb   (1,0)
 *   blade  (1,3)
 *   shard  (0,0)
 *   cliff  (0,2)  is blocked
 */
export function createTestWorld () {
  const grid = []

  for (let row = 0; row < 4; row += 1) {
    const line = []

    for (let col = 0; col < 4; col += 1) {
      const terrain = row === 3 && col === 0
        ? 'camp'
        : row === 0 && col === 3
          ? 'beacon'
          : 'glade'

      line.push(new Location({
        row,
        col,
        terrain,
        description: `Test terrain at ${row},${col}.`,
        blocked: row === 0 && col === 2
      }))
    }

    grid.push(line)
  }

  grid[0][2].terrain = 'cliff'
  grid[2][0].addItem(createItem('ember-shard-1'))
  grid[2][1].addHazard(createHazard('mire', { id: 'mire-1' }))
  grid[2][2].addHazard(createHazard('wraith', { id: 'wraith-1' }))
  grid[2][3].addItem(createItem('ember-shard-2'))
  grid[1][0].addItem(createItem('meadowwort-1'))
  grid[1][3].addItem(createItem('sunblade'))
  grid[0][0].addItem(createItem('ember-shard-3'))

  return new World({
    seed: 4242,
    rows: 4,
    cols: 4,
    locations: grid,
    startLocation: grid[3][0],
    beaconLocation: grid[0][3]
  })
}

/**
 * Create a Game on the predictable 4x4 world.
 *
 * @param {object} options Overrides for player health and inventory.
 * @returns {Game} A started game.
 */
export function createTestGame ({ health = 6, inventory = [], started = true } = {}) {
  const world = createTestWorld()
  const player = new Player({
    location: world.startLocation,
    health,
    inventory
  })
  const game = new Game({ world, player })

  if (started) {
    game.start()
  }

  return game
}

/**
 * Move a player directly to exact coordinates, bypassing movement hazards.
 *
 * @param {Game} game The game to change.
 * @param {number} row Target row.
 * @param {number} col Target column.
 * @returns {Game} The same game, for chaining.
 */
export function placePlayer (game, row, col) {
  const location = game.world.locationAt(row, col)
  game.player.moveTo(location)
  return game
}

/**
 * Find the cardinal direction from one location to a neighbour.
 *
 * @param {{ row: number, col: number }} from The origin.
 * @param {{ row: number, col: number }} to The neighbour.
 * @returns {string|null} The direction, or null.
 */
export function directionBetween (from, to) {
  if (to.row === from.row - 1 && to.col === from.col) return 'north'
  if (to.row === from.row + 1 && to.col === from.col) return 'south'
  if (to.row === from.row && to.col === from.col + 1) return 'east'
  if (to.row === from.row && to.col === from.col - 1) return 'west'
  return null
}
