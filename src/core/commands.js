/**
 * Turn a line of player text into a small command object.
 *
 * The parser deliberately knows nothing about the game state. It only maps
 * synonyms and filler words ("go", "move", "to", "pick up") onto a stable
 * command shape, which makes it easy to unit test.
 */

const DIRECTION_ALIASES = Object.freeze({
  n: 'north',
  north: 'north',
  up: 'north',
  u: 'north',
  s: 'south',
  south: 'south',
  down: 'south',
  d: 'south',
  e: 'east',
  east: 'east',
  right: 'east',
  w: 'west',
  west: 'west',
  left: 'west'
})

const MOVE_WORDS = new Set(['go', 'move', 'walk', 'head', 'travel', 'run'])
const TAKE_WORDS = new Set(['take', 'get', 'grab', 'collect', 'pickup'])
const USE_WORDS = new Set(['use', 'eat', 'drink', 'chew', 'apply', 'activate'])
const ATTACK_WORDS = new Set(['attack', 'hit', 'fight', 'strike', 'kill'])
const IGNITE_WORDS = new Set(['ignite', 'light', 'kindle'])
const LOOK_WORDS = new Set(['look', 'inspect', 'examine', 'scan'])
const INVENTORY_WORDS = new Set(['inventory', 'inv', 'pack', 'bag'])
const STATUS_WORDS = new Set(['status', 'stats', 'health'])
const HELP_WORDS = new Set(['help', '?', 'commands'])

export const COMMAND_HELP = [
  'Commands:',
  '  move north|south|east|west (or use the arrow keys / WASD)',
  '  take [item]        pick up an item here',
  '  use [item]         use a carried item',
  '  attack             strike a monster here',
  '  ignite             light the Beacon with all three shards',
  '  look, inventory, status, help',
  '  interact           take an item, fight, or ignite automatically'
].join('\n')

function unknown (raw) {
  return { type: 'unknown', raw }
}

function move (direction, raw) {
  return { type: 'move', direction, raw }
}

/**
 * Parse one command line.
 *
 * @param {string} input The raw player input.
 * @returns {object} A command descriptor with a `type` property.
 */
export function parseCommand (input) {
  const raw = typeof input === 'string' ? input.trim() : ''

  if (raw === '') {
    return { type: 'empty', raw: '' }
  }

  const normalised = raw.toLowerCase().replace(/\s+/g, ' ')
  const tokens = normalised.split(' ')
  const first = tokens[0]

  if (tokens.length === 1 && Object.hasOwn(DIRECTION_ALIASES, first)) {
    return move(DIRECTION_ALIASES[first], raw)
  }

  if (MOVE_WORDS.has(first)) {
    const rest = tokens.slice(1).filter((token) => token !== 'to')

    if (rest.length === 1 && Object.hasOwn(DIRECTION_ALIASES, rest[0])) {
      return move(DIRECTION_ALIASES[rest[0]], raw)
    }

    return unknown(raw)
  }

  if (first === 'pick' && tokens[1] === 'up') {
    return { type: 'take', query: tokens.slice(2).join(' '), raw }
  }

  if (TAKE_WORDS.has(first)) {
    return { type: 'take', query: tokens.slice(1).join(' '), raw }
  }

  if (USE_WORDS.has(first)) {
    return { type: 'use', query: tokens.slice(1).join(' '), raw }
  }

  if (ATTACK_WORDS.has(first)) {
    return { type: 'attack', target: tokens.slice(1).join(' '), raw }
  }

  if (IGNITE_WORDS.has(first)) {
    return { type: 'ignite', raw }
  }

  if (LOOK_WORDS.has(first)) {
    return { type: 'look', raw }
  }

  if (INVENTORY_WORDS.has(first)) {
    return { type: 'inventory', raw }
  }

  if (STATUS_WORDS.has(first)) {
    return { type: 'status', raw }
  }

  if (HELP_WORDS.has(first)) {
    return { type: 'help', raw }
  }

  if (first === 'interact') {
    return { type: 'interact', raw }
  }

  return unknown(raw)
}
