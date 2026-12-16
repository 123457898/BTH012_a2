import { matchesItem } from './items.js'

/**
 * The player's personal state: where they stand, what they carry and how much
 * health they have left.
 */
export class Player {
  /**
   * @param {object} options The player properties.
   */
  constructor ({
    name = 'Wanderer',
    location = null,
    maxHealth = 6,
    health = maxHealth,
    inventory = []
  } = {}) {
    if (!Number.isInteger(maxHealth) || maxHealth < 1) {
      throw new TypeError('Player maxHealth must be a positive integer.')
    }

    if (!Number.isInteger(health) || health < 0 || health > maxHealth) {
      throw new RangeError('Player health must be between 0 and maxHealth.')
    }

    this.name = name
    this.location = location
    this.maxHealth = maxHealth
    this.health = health
    this.inventory = []
    inventory.forEach((item) => this.addItem(item))
  }

  /**
   * @returns {boolean} Whether the player still has health left.
   */
  get isAlive () {
    return this.health > 0
  }

  /**
   * @returns {number} Damage dealt by a basic attack, including weapon bonuses.
   */
  get attackPower () {
    const weaponBonus = this.inventory
      .filter((item) => item.type === 'weapon')
      .reduce((total, item) => total + (item.attackBonus ?? 0), 0)

    return 1 + weaponBonus
  }

  /**
   * Place the player at a location.
   *
   * @param {object} location The destination.
   * @returns {Player} This player, for chaining.
   */
  moveTo (location) {
    this.location = location
    return this
  }

  /**
   * Add an item to the inventory.
   *
   * @param {object} item The item to add.
   * @returns {object} The item that was added.
   */
  addItem (item) {
    if (!item || typeof item.id !== 'string') {
      throw new TypeError('Only items with a string id can be carried.')
    }

    if (this.inventory.some((existing) => existing.id === item.id)) {
      throw new Error(`Item "${item.id}" is already in the inventory.`)
    }

    this.inventory.push(item)
    return item
  }

  /**
   * Find an item by exact id or loose query.
   *
   * @param {string} query The id or words naming the item.
   * @returns {object|null} The matching item, if any.
   */
  findItem (query) {
    const byId = this.inventory.find((item) => item.id === query)

    if (byId) {
      return byId
    }

    return this.inventory.find((item) => matchesItem(item, query)) ?? null
  }

  /**
   * @param {string} query The id or words naming the item.
   * @returns {boolean} Whether the item is carried.
   */
  hasItem (query) {
    return this.findItem(query) !== null
  }

  /**
   * Remove an item from the inventory.
   *
   * @param {string} query The item id, or words identifying it.
   * @returns {object|null} The removed item, or null if it was not carried.
   */
  removeItem (query) {
    const index = this.inventory.findIndex((item) => item.id === query)
    const fallback = index === -1
      ? this.inventory.findIndex((item) => matchesItem(item, query))
      : index

    if (fallback === -1) {
      return null
    }

    return this.inventory.splice(fallback, 1)[0]
  }

  /**
   * @param {string} type An item type such as "shard".
   * @returns {number} How many carried items have that type.
   */
  countType (type) {
    return this.inventory.filter((item) => item.type === type).length
  }

  /**
   * Lose health, never going below zero.
   *
   * @param {number} amount Non-negative integer damage.
   * @returns {number} Damage actually taken.
   */
  takeDamage (amount) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new TypeError('Damage must be a non-negative integer.')
    }

    const actual = Math.min(this.health, amount)
    this.health -= actual
    return actual
  }

  /**
   * Restore health, never exceeding maxHealth.
   *
   * @param {number} amount Non-negative integer healing.
   * @returns {number} Health actually restored.
   */
  heal (amount) {
    if (!Number.isInteger(amount) || amount < 0) {
      throw new TypeError('Healing must be a non-negative integer.')
    }

    const actual = Math.min(amount, this.maxHealth - this.health)
    this.health += actual
    return actual
  }

  /**
   * @returns {object} The serialisable form of the player.
   */
  toJSON () {
    return {
      name: this.name,
      health: this.health,
      maxHealth: this.maxHealth,
      location: this.location
        ? { row: this.location.row, col: this.location.col }
        : null,
      inventory: this.inventory.map((item) => item.id)
    }
  }
}
