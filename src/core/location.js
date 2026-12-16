import { matchesItem } from './items.js'

/**
 * One cell of the game world. A location owns the items lying on it, the
 * hazards that threaten it and a human-readable description of its terrain.
 */
export class Location {
  /**
   * @param {object} options The location properties.
   */
  constructor ({
    row,
    col,
    terrain = 'glade',
    description = '',
    blocked = false,
    items = [],
    hazards = []
  }) {
    if (!Number.isInteger(row) || row < 0) {
      throw new TypeError('Location row must be a non-negative integer.')
    }

    if (!Number.isInteger(col) || col < 0) {
      throw new TypeError('Location col must be a non-negative integer.')
    }

    this.row = row
    this.col = col
    this.terrain = terrain
    this.description = description
    this.blocked = Boolean(blocked)
    this.visited = false
    this.items = []
    this.hazards = []

    items.forEach((item) => this.addItem(item))
    hazards.forEach((hazard) => this.addHazard(hazard))
  }

  /**
   * @returns {string} A stable key such as "3,2".
   */
  get key () {
    return `${this.row},${this.col}`
  }

  /**
   * @returns {boolean} Whether the player may enter this location.
   */
  get isWalkable () {
    return !this.blocked
  }

  /**
   * @param {object} item The item to add.
   * @returns {object} The item that was added.
   */
  addItem (item) {
    if (!item || typeof item.id !== 'string') {
      throw new TypeError('Only items with a string id can be placed on a location.')
    }

    if (this.items.some((existing) => existing.id === item.id)) {
      throw new Error(`Item "${item.id}" is already at this location.`)
    }

    this.items.push(item)
    return item
  }

  /**
   * Find an item by exact id or by a loose query such as "shard".
   *
   * @param {string} query The id or words naming the item.
   * @returns {object|null} The first matching item, if any.
   */
  findItem (query) {
    const byId = this.items.find((item) => item.id === query)

    if (byId) {
      return byId
    }

    return this.items.find((item) => matchesItem(item, query)) ?? null
  }

  /**
   * Remove an item by exact id.
   *
   * @param {string} itemId The id of the item to remove.
   * @returns {object|null} The removed item, or null if it was not here.
   */
  removeItem (itemId) {
    const index = this.items.findIndex((item) => item.id === itemId)

    if (index === -1) {
      return null
    }

    return this.items.splice(index, 1)[0]
  }

  /**
   * @param {object} hazard The hazard to add.
   * @returns {object} The hazard that was added.
   */
  addHazard (hazard) {
    if (!hazard || typeof hazard.id !== 'string') {
      throw new TypeError('Only hazards with a string id can be placed on a location.')
    }

    if (this.hazards.some((existing) => existing.id === hazard.id)) {
      throw new Error(`Hazard "${hazard.id}" is already at this location.`)
    }

    this.hazards.push(hazard)
    return hazard
  }

  /**
   * @param {string} hazardId The id of the hazard to remove.
   * @returns {object|null} The removed hazard, or null if it was not here.
   */
  removeHazard (hazardId) {
    const index = this.hazards.findIndex((hazard) => hazard.id === hazardId)

    if (index === -1) {
      return null
    }

    return this.hazards.splice(index, 1)[0]
  }

  /**
   * @returns {object[]} Hazards at this location that are living monsters.
   */
  getMonsters () {
    return this.hazards.filter((hazard) => hazard.isMonster && !hazard.isDefeated)
  }

  /**
   * @returns {boolean} Whether at least one living monster is here.
   */
  hasLivingMonster () {
    return this.getMonsters().length > 0
  }

  /**
   * Mark the location as explored.
   *
   * @returns {Location} This location, for chaining.
   */
  markVisited () {
    this.visited = true
    return this
  }

  /**
   * @returns {object} The serialisable form of the location.
   */
  toJSON () {
    return {
      terrain: this.terrain,
      description: this.description,
      blocked: this.blocked,
      visited: this.visited,
      items: this.items.map((item) => item.id),
      hazards: this.hazards.map((hazard) => hazard.toJSON())
    }
  }
}
