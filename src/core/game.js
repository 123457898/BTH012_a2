import { generateSeed } from './prng.js'
import { createItem, REQUIRED_SHARDS } from './items.js'
import { Player } from './player.js'
import { TERRAINS, World } from './world.js'
import { COMMAND_HELP, parseCommand } from './commands.js'

const STATUSES = Object.freeze(['welcome', 'playing', 'won', 'lost'])
const SAVABLE_STATUSES = Object.freeze(['playing', 'won', 'lost'])
const MAX_LOG_ENTRIES = 120

function formatList (values) {
  if (values.length === 0) {
    return ''
  }

  if (values.length === 1) {
    return values[0]
  }

  return `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`
}

/**
 * The controller for one journey through the valley.
 *
 * A Game owns a World, a Player and the state machine
 * welcome -> playing -> won/lost. It contains no DOM code: the browser UI
 * renders the public state and calls the same methods the tests call.
 */
export class Game {
  /**
   * @param {object} options Game configuration.
   */
  constructor ({
    seed,
    rows,
    cols,
    world,
    player,
    status = 'welcome',
    turns = 0,
    beaconLit = false
  } = {}) {
    this.world = world ?? World.generate(seed ?? generateSeed(), {
      ...(rows === undefined ? {} : { rows }),
      ...(cols === undefined ? {} : { cols })
    })

    if (!(this.world instanceof World)) {
      throw new TypeError('Game world must be a World instance.')
    }

    if (player) {
      this.player = player

      if (!this.player.location) {
        this.player.moveTo(this.world.startLocation)
      }
    } else {
      this.player = new Player({ location: this.world.startLocation })
    }

    if (!STATUSES.includes(status)) {
      throw new RangeError(`Unknown game status "${String(status)}".`)
    }

    if (!Number.isInteger(turns) || turns < 0) {
      throw new TypeError('Game turns must be a non-negative integer.')
    }

    this.status = status
    this.turns = turns
    this.beaconLit = Boolean(beaconLit)
    this.log = []
    this.nextLogId = 1
  }

  /**
   * @returns {number} How many Ember Shards the player carries.
   */
  get shardCount () {
    return this.player.countType('shard')
  }

  /**
   * @returns {boolean} Whether a command can currently be issued.
   */
  get isPlaying () {
    return this.status === 'playing'
  }

  /**
   * @returns {boolean} Whether the journey has ended.
   */
  get isOver () {
    return this.status === 'won' || this.status === 'lost'
  }

  /**
   * Append a message to the game log.
   *
   * @param {string} text The message text.
   * @param {string} type A visual category such as info, hint or danger.
   * @returns {object|null} The appended log entry.
   */
  record (text, type = 'info') {
    if (typeof text !== 'string' || text.trim() === '') {
      return null
    }

    const entry = {
      id: this.nextLogId,
      type,
      text
    }

    this.nextLogId += 1
    this.log.push(entry)

    if (this.log.length > MAX_LOG_ENTRIES) {
      this.log.splice(0, this.log.length - MAX_LOG_ENTRIES)
    }

    return entry
  }

  /**
   * Record and return a successful result.
   *
   * @param {string} message The message for the player.
   * @param {string} type The visual category.
   * @returns {object} A result object understood by the UI.
   */
  succeed (message, type = 'info') {
    this.record(message, type)
    return { ok: true, message, type, status: this.status }
  }

  /**
   * Record and return a failed result.
   *
   * @param {string} message The message for the player.
   * @param {string} type The visual category.
   * @returns {object} A result object understood by the UI.
   */
  fail (message, type = 'hint') {
    this.record(message, type)
    return { ok: false, message, type, status: this.status }
  }

  /**
   * Guard used by every state-changing action.
   *
   * @returns {object|null} A failure result if the game is not running.
   */
  ensurePlaying () {
    if (this.status === 'playing') {
      return null
    }

    const message = this.status === 'welcome'
      ? 'The journey has not started yet. Press Begin Journey to enter the valley.'
      : 'This journey is over. Begin a new one to play again.'

    return { ok: false, message, type: 'info', status: this.status }
  }

  /**
   * Leave the welcome screen and begin playing.
   *
   * @returns {object} The result of starting.
   */
  start () {
    if (this.status !== 'welcome') {
      return {
        ok: false,
        message: 'This journey has already begun.',
        type: 'info',
        status: this.status
      }
    }

    this.status = 'playing'
    this.record('You wake beside the last embers of your camp. The valley is waiting.', 'info')
    this.record(
      `Find all ${REQUIRED_SHARDS} Ember Shards and carry them to the Ember Beacon.`,
      'objective'
    )
    this.record('Move with the arrow keys or WASD. Type help for every command.', 'hint')

    return {
      ok: true,
      message: 'The journey begins.',
      type: 'info',
      status: this.status
    }
  }

  /**
   * Read a player command, execute it and return the outcome.
   *
   * @param {string} input A command line typed by the player.
   * @returns {object} The command result.
   */
  executeCommand (input) {
    if (this.status !== 'playing') {
      return this.ensurePlaying()
    }

    const command = parseCommand(input)

    switch (command.type) {
      case 'empty':
        return { ok: false, message: '', type: 'empty', status: this.status }
      case 'move':
        return this.move(command.direction)
      case 'take':
        return this.take(command.query)
      case 'use':
        return this.useItem(command.query)
      case 'attack':
        return this.attack()
      case 'ignite':
        return this.igniteBeacon()
      case 'interact':
        return this.interact()
      case 'look':
        return this.succeed(this.describeLocation(), 'info')
      case 'inventory':
        return this.succeed(this.describeInventory(), 'info')
      case 'status':
        return this.succeed(this.describeStatus(), 'info')
      case 'help':
        return this.succeed(COMMAND_HELP, 'info')
      default:
        return this.fail(
          `I do not understand "${command.raw}". Type help for a list of commands.`,
          'hint'
        )
    }
  }

  /**
   * Move one location in a cardinal direction.
   *
   * @param {string} direction north, south, east or west.
   * @returns {object} The action result.
   */
  move (direction) {
    const guard = this.ensurePlaying()

    if (guard) {
      return guard
    }

    const target = this.world.neighbor(this.player.location, direction)

    if (!target) {
      return this.fail('The valley falls away into mist. You cannot go that way.', 'hint')
    }

    if (!target.isWalkable) {
      const terrain = TERRAINS[target.terrain]
      return this.fail(`${terrain ? terrain.label : 'That obstacle'} blocks your path.`, 'hint')
    }

    this.player.moveTo(target)
    target.markVisited()
    this.turns += 1

    const label = TERRAINS[target.terrain]?.label ?? target.terrain
    this.record(`You travel ${direction} to the ${label}.`, 'info')
    const hazardResults = this.applyHazards(target)
    this.evaluateEndState()

    if (this.status === 'playing' && target === this.world.beaconLocation) {
      if (this.shardCount >= REQUIRED_SHARDS) {
        this.record('The brazier is ready. Use an Ember Shard here, or type ignite.', 'hint')
      } else {
        const remaining = REQUIRED_SHARDS - this.shardCount
        this.record(
          `The brazier is cold. It still needs ${remaining} Ember Shard${remaining === 1 ? '' : 's'}.`,
          'hint'
        )
      }
    }

    return {
      ok: true,
      message: hazardResults[0]?.message ?? `You arrive at the ${label}.`,
      type: hazardResults.length > 0 ? 'danger' : 'info',
      status: this.status,
      direction
    }
  }

  /**
   * Apply every active hazard at a location.
   *
   * @param {object} location The location the player just entered.
   * @returns {object[]} Hazard outcomes in the order they were applied.
   */
  applyHazards (location) {
    const results = []

    for (const hazard of [...location.hazards]) {
      if (hazard.isDefeated) {
        continue
      }

      const outcome = hazard.apply({ player: this.player, location })
      results.push(outcome)

      if (outcome.message) {
        this.record(outcome.message, 'danger')
      }

      if (!this.player.isAlive) {
        break
      }
    }

    return results
  }

  /**
   * Pick up an item at the current location.
   *
   * @param {string} query The item id or loose name; empty picks the first item.
   * @returns {object} The action result.
   */
  take (query = '') {
    const guard = this.ensurePlaying()

    if (guard) {
      return guard
    }

    const location = this.player.location
    const item = query === ''
      ? location.items[0] ?? null
      : location.findItem(query)

    if (!item) {
      if (location.items.length === 0) {
        return this.fail('There is nothing here to take.', 'hint')
      }

      return this.fail(`There is no "${query}" here to take.`, 'hint')
    }

    location.removeItem(item.id)
    this.player.addItem(item)
    this.turns += 1
    this.record(`You take the ${item.name}.`, 'success')

    if (this.shardCount === REQUIRED_SHARDS) {
      this.record(
        'All three Ember Shards are yours. Carry them to the Ember Beacon.',
        'hint'
      )
    }

    if (this.player.location === this.world.beaconLocation &&
      this.shardCount >= REQUIRED_SHARDS) {
      this.record('The brazier is ready. Use an Ember Shard here, or type ignite.', 'hint')
    }

    this.evaluateEndState()

    return {
      ok: true,
      message: `You take the ${item.name}.`,
      type: 'success',
      status: this.status
    }
  }

  /**
   * Use a carried item. The item's arrow-function action decides what happens.
   *
   * @param {string} query The item id or loose name.
   * @returns {object} The action result.
   */
  useItem (query = '') {
    const guard = this.ensurePlaying()

    if (guard) {
      return guard
    }

    const trimmed = String(query ?? '').trim()

    if (trimmed === '') {
      return this.fail('Use what? Try "use ember shard" or "use meadowwort".', 'hint')
    }

    const item = this.player.findItem(trimmed)

    if (!item) {
      return this.fail(`You are not carrying anything called "${trimmed}".`, 'hint')
    }

    if (!item.hasAction('use')) {
      return this.fail(`${item.name} has no use here.`, 'hint')
    }

    const outcome = item.use('use', {
      game: this,
      player: this.player,
      location: this.player.location
    })

    if (!outcome || typeof outcome !== 'object') {
      throw new TypeError(`The use action of ${item.name} must return an object.`)
    }

    if (outcome.ok && outcome.consume) {
      this.player.removeItem(item.id)
    }

    if (!outcome.handled) {
      if (outcome.ok) {
        this.turns += 1
        this.record(outcome.message, 'success')
      } else {
        this.record(outcome.message, 'hint')
      }
    }

    if (this.status === 'playing') {
      this.evaluateEndState()
    }

    return {
      ok: Boolean(outcome.ok),
      message: outcome.message,
      type: outcome.ok ? 'success' : 'hint',
      status: this.status
    }
  }

  /**
   * A single convenience action for the on-screen button: take an item if one
   * is here, otherwise fight, otherwise try to ignite the Beacon.
   *
   * @returns {object} The delegated action result.
   */
  interact () {
    const guard = this.ensurePlaying()

    if (guard) {
      return guard
    }

    if (this.player.location.items.length > 0) {
      return this.take()
    }

    if (this.player.location.hasLivingMonster()) {
      return this.attack()
    }

    if (this.player.location === this.world.beaconLocation) {
      return this.igniteBeacon()
    }

    return this.succeed(this.describeLocation(), 'info')
  }

  /**
   * Strike the first living monster at the current location.
   *
   * @returns {object} The action result.
   */
  attack () {
    const guard = this.ensurePlaying()

    if (guard) {
      return guard
    }

    const location = this.player.location
    const monster = location.getMonsters()[0]

    if (!monster) {
      return this.fail('There is nothing here to fight.', 'hint')
    }

    this.turns += 1
    const dealt = monster.takeDamage(this.player.attackPower)

    this.record(
      `You strike the ${monster.name} for ${dealt} damage.`,
      'combat'
    )

    if (monster.isDefeated) {
      location.removeHazard(monster.id)
      this.record(`The ${monster.name} dissolves into cold mist.`, 'success')
    } else {
      const counter = monster.apply({ player: this.player, location })

      if (counter.message) {
        this.record(counter.message, 'danger')
      }
    }

    this.evaluateEndState()

    return {
      ok: true,
      message: this.log[this.log.length - 1]?.text ?? `You strike the ${monster.name}.`,
      type: monster.isDefeated ? 'success' : 'combat',
      status: this.status,
      damage: dealt
    }
  }

  /**
   * Try to light the Ember Beacon using all three shards.
   *
   * @returns {object} The action result.
   */
  igniteBeacon () {
    const guard = this.ensurePlaying()

    if (guard) {
      return guard
    }

    if (this.player.location !== this.world.beaconLocation) {
      return this.fail(
        'There is no brazier here. The Ember Beacon waits at the far corner of the valley.',
        'hint'
      )
    }

    const missing = REQUIRED_SHARDS - this.shardCount

    if (missing > 0) {
      return this.fail(
        `The great brazier is cold. It still needs ${missing} Ember Shard${missing === 1 ? '' : 's'}.`,
        'hint'
      )
    }

    this.beaconLit = true
    this.turns += 1
    this.evaluateEndState()

    return {
      ok: true,
      message: this.log[this.log.length - 1]?.text ?? 'The Ember Beacon ignites.',
      type: 'victory',
      status: this.status
    }
  }

  /**
   * @returns {boolean} Whether the victory condition is fulfilled.
   */
  checkWinCondition () {
    return this.beaconLit && this.player.isAlive
  }

  /**
   * @returns {boolean} Whether the defeat condition is fulfilled.
   */
  checkLossCondition () {
    return !this.player.isAlive
  }

  /**
   * Switch the state machine to won or lost when a condition is met.
   *
   * @returns {string} The resulting status.
   */
  evaluateEndState () {
    if (this.status !== 'playing') {
      return this.status
    }

    if (this.checkLossCondition()) {
      this.status = 'lost'
      this.record(
        'Your last ember gutters out. The valley keeps your name among its shadows.',
        'danger'
      )
      return this.status
    }

    if (this.checkWinCondition()) {
      this.status = 'won'
      this.record(
        'The three Ember Shards burst into white-gold flame. The Beacon roars to life!',
        'victory'
      )
      return this.status
    }

    return this.status
  }

  /**
   * @returns {string} A description of the current location and its contents.
   */
  describeLocation () {
    const location = this.player.location
    const terrain = TERRAINS[location.terrain]
    const label = terrain ? terrain.label : location.terrain
    const parts = [
      `${label} (row ${location.row + 1}, column ${location.col + 1}).`,
      location.description
    ]

    if (location.items.length > 0) {
      parts.push(`You see ${formatList(location.items.map((item) => item.name))} here.`)
    }

    for (const hazard of location.hazards) {
      if (hazard.isMonster) {
        if (!hazard.isDefeated) {
          parts.push(`A ${hazard.name} lurks here, its eyes fixed on you.`)
        }
      } else {
        parts.push(`Danger: ${hazard.name}.`)
      }
    }

    if (location === this.world.beaconLocation && !this.beaconLit) {
      if (this.shardCount >= REQUIRED_SHARDS) {
        parts.push('The brazier is ready. Use an Ember Shard here, or type ignite.')
      } else {
        parts.push(
          `The brazier is cold. It needs ${REQUIRED_SHARDS} Ember Shards (${this.shardCount}/${REQUIRED_SHARDS}).`
        )
      }
    }

    return parts.filter((part) => part !== '').join(' ')
  }

  /**
   * @returns {string} A list of the items in the player's pack.
   */
  describeInventory () {
    if (this.player.inventory.length === 0) {
      return 'Your pack is empty.'
    }

    const lines = ['Your pack holds:']

    for (const item of this.player.inventory) {
      lines.push(`- ${item.name}: ${item.description}`)
    }

    return lines.join('\n')
  }

  /**
   * @returns {string} A short status line.
   */
  describeStatus () {
    return `Health ${this.player.health}/${this.player.maxHealth}. ` +
      `Ember Shards ${this.shardCount}/${REQUIRED_SHARDS}. Turns ${this.turns}.`
  }

  /**
   * @returns {object} A render-friendly summary of the current state.
   */
  getStatusSummary () {
    const atBeacon = this.player.location === this.world.beaconLocation

    return {
      status: this.status,
      seed: this.world.seed,
      health: this.player.health,
      maxHealth: this.player.maxHealth,
      shards: this.shardCount,
      requiredShards: REQUIRED_SHARDS,
      turns: this.turns,
      atBeacon,
      beaconLit: this.beaconLit,
      canIgnite: this.status === 'playing' && atBeacon &&
        this.shardCount >= REQUIRED_SHARDS &&
        !this.beaconLit
    }
  }

  /**
   * @returns {object} A complete, serialisable snapshot of the game.
   */
  toJSON () {
    return {
      version: 1,
      status: this.status,
      turns: this.turns,
      beaconLit: this.beaconLit,
      world: this.world.toJSON(),
      player: this.player.toJSON()
    }
  }

  /**
   * Rebuild a game from a snapshot produced by Game#toJSON.
   *
   * @param {object|string} input The snapshot object or its JSON text.
   * @returns {Game} The restored game.
   */
  static fromJSON (input) {
    const snapshot = typeof input === 'string' ? JSON.parse(input) : input

    if (snapshot === null || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
      throw new TypeError('A game snapshot must be an object.')
    }

    if (snapshot.version !== 1) {
      throw new RangeError('Unsupported game snapshot version.')
    }

    if (!SAVABLE_STATUSES.includes(snapshot.status)) {
      throw new RangeError('A saved game must be playing, won or lost.')
    }

    if (!snapshot.world || !snapshot.player) {
      throw new TypeError('A game snapshot needs a world and a player.')
    }

    const world = World.fromJSON(snapshot.world)
    const rawPlayer = snapshot.player

    if (!rawPlayer.location || typeof rawPlayer.location !== 'object') {
      throw new TypeError('The player snapshot needs a location.')
    }

    const location = world.locationAt(rawPlayer.location.row, rawPlayer.location.col)

    if (!location) {
      throw new RangeError('The player location in the snapshot is out of bounds.')
    }

    const inventory = Array.isArray(rawPlayer.inventory) ? rawPlayer.inventory : []
    const player = new Player({
      name: rawPlayer.name,
      location,
      maxHealth: rawPlayer.maxHealth,
      health: rawPlayer.health,
      inventory: inventory.map((itemId) => {
        if (typeof itemId !== 'string') {
          throw new TypeError('Inventory ids in a snapshot must be strings.')
        }

        return createItem(itemId)
      })
    })

    const game = new Game({
      world,
      player,
      status: snapshot.status,
      turns: snapshot.turns,
      beaconLit: snapshot.beaconLit
    })

    game.record(
      'You return to the valley at the place where you left it. The embers remember you.',
      'info'
    )

    return game
  }
}
