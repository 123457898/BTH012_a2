/**
 * Items the player can find and use.
 *
 * Each item definition is a plain data object. The only behaviour an item
 * owns is its `actions` map, where every action is an arrow function. The
 * action receives a small context object (`game`, `player`, `location`) and
 * returns a result object. The game decides how to apply that result, which
 * keeps the item free of hidden global state.
 */

const shardUse = ({ game }) => ({
  ...game.igniteBeacon(),
  handled: true
})

const herbUse = ({ player }) => {
  if (player.health >= player.maxHealth) {
    return {
      ok: false,
      consume: false,
      handled: false,
      message: 'You are already in perfect health.'
    }
  }

  const healed = player.heal(2)

  return {
    ok: true,
    consume: true,
    handled: false,
    message: `You chew the bitter meadowwort and recover ${healed} health.`
  }
}

const bladeUse = ({ player }) => ({
  ok: true,
  consume: false,
  handled: false,
  message: `The Sunforged Blade warms your grip. Each strike now deals ${player.attackPower} damage.`
})

const DEFINITIONS = {
  'ember-shard-1': {
    id: 'ember-shard-1',
    name: 'Ember Shard',
    type: 'shard',
    description: 'A warm crystal that pulses like a heartbeat. One of three needed to wake the Beacon.',
    icon: 'assets/sprites/ember-shard.svg',
    keywords: ['shard', 'ember', 'crystal'],
    actions: { use: shardUse }
  },
  'ember-shard-2': {
    id: 'ember-shard-2',
    name: 'Ember Shard',
    type: 'shard',
    description: 'A warm crystal that pulses like a heartbeat. One of three needed to wake the Beacon.',
    icon: 'assets/sprites/ember-shard.svg',
    keywords: ['shard', 'ember', 'crystal'],
    actions: { use: shardUse }
  },
  'ember-shard-3': {
    id: 'ember-shard-3',
    name: 'Ember Shard',
    type: 'shard',
    description: 'A warm crystal that pulses like a heartbeat. One of three needed to wake the Beacon.',
    icon: 'assets/sprites/ember-shard.svg',
    keywords: ['shard', 'ember', 'crystal'],
    actions: { use: shardUse }
  },
  sunblade: {
    id: 'sunblade',
    name: 'Sunforged Blade',
    type: 'weapon',
    description: 'A short sword with a sun etched into its guard. It makes every strike hit harder.',
    icon: 'assets/sprites/sunblade.svg',
    keywords: ['blade', 'sword', 'weapon', 'sunforged'],
    attackBonus: 1,
    actions: { use: bladeUse }
  },
  'meadowwort-1': {
    id: 'meadowwort-1',
    name: 'Meadowwort',
    type: 'heal',
    description: 'A bitter green herb. Chewing it restores two health.',
    icon: 'assets/sprites/meadowwort.svg',
    keywords: ['herb', 'heal', 'medicine', 'meadowwort'],
    actions: { use: herbUse }
  },
  'meadowwort-2': {
    id: 'meadowwort-2',
    name: 'Meadowwort',
    type: 'heal',
    description: 'A bitter green herb. Chewing it restores two health.',
    icon: 'assets/sprites/meadowwort.svg',
    keywords: ['herb', 'heal', 'medicine', 'meadowwort'],
    actions: { use: herbUse }
  }
}

export const ITEM_IDS = Object.freeze(Object.keys(DEFINITIONS))
export const REQUIRED_SHARDS = 3

/**
 * Normalise text used to identify an item.
 *
 * @param {string} query Raw player input or an item property.
 * @returns {string} Lower-case, whitespace-normalised text.
 */
export function normalizeItemQuery (query) {
  return String(query ?? '')
    .toLowerCase()
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * An item that can live in a location or in the player's inventory.
 */
export class Item {
  /**
   * @param {object} definition The item properties.
   */
  constructor ({
    id,
    name,
    type = 'misc',
    description = '',
    icon = '',
    keywords = [],
    actions = {},
    attackBonus = 0
  }) {
    if (typeof id !== 'string' || id.trim() === '') {
      throw new TypeError('An item needs a non-empty string id.')
    }

    if (typeof name !== 'string' || name.trim() === '') {
      throw new TypeError('An item needs a non-empty string name.')
    }

    if (actions === null || typeof actions !== 'object' || Array.isArray(actions)) {
      throw new TypeError('Item actions must be an object of arrow functions.')
    }

    this.id = id
    this.name = name
    this.type = type
    this.description = description
    this.icon = icon
    this.keywords = [...keywords]
    this.actions = { ...actions }
    this.attackBonus = Number.isFinite(attackBonus) ? attackBonus : 0
  }

  /**
   * @returns {string[]} Names of the actions available on this item.
   */
  get actionNames () {
    return Object.keys(this.actions)
  }

  /**
   * @param {string} actionName The action to check.
   * @returns {boolean} Whether the action exists and is a function.
   */
  hasAction (actionName) {
    return typeof this.actions[actionName] === 'function'
  }

  /**
   * Invoke one of the item's arrow-function actions.
   *
   * @param {string} actionName The action to invoke.
   * @param {object} context The game context passed to the action.
   * @returns {object} The action result.
   */
  use (actionName, context = {}) {
    if (!this.hasAction(actionName)) {
      return {
        ok: false,
        message: `${this.name} cannot be used that way.`,
        handled: false
      }
    }

    return this.actions[actionName](context)
  }

  /**
   * @returns {{ id: string }} The serialisable form of the item.
   */
  toJSON () {
    return { id: this.id }
  }
}

/**
 * Check whether an item matches a loose, human-written query.
 *
 * @param {Item} item The item to inspect.
 * @param {string} query Words such as "ember shard", "sword" or "herb".
 * @returns {boolean} Whether the query identifies the item.
 */
export function matchesItem (item, query) {
  if (!item) {
    return false
  }

  const normalised = normalizeItemQuery(query)

  if (normalised === '') {
    return true
  }

  const haystack = normalizeItemQuery(
    [item.id, item.name, item.type, ...(item.keywords ?? [])].join(' ')
  )

  return haystack.includes(normalised)
}

/**
 * Create a fresh item instance from the catalogue.
 *
 * @param {string} id The catalogue id.
 * @returns {Item} A new item instance.
 */
export function createItem (id) {
  if (!Object.hasOwn(DEFINITIONS, id)) {
    throw new RangeError(`Unknown item id "${String(id)}".`)
  }

  return new Item(DEFINITIONS[id])
}
