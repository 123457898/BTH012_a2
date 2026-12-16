import { Game } from '../core/game.js'
import { REQUIRED_SHARDS } from '../core/items.js'
import { generateSeed } from '../core/prng.js'
import { TERRAINS } from '../core/world.js'
import { FullscreenController } from './fullscreen.js'

export const MAX_SEED_VALUE = 0xFFFFFFFF

const KEY_DIRECTIONS = Object.freeze({
  arrowup: 'north',
  w: 'north',
  arrowdown: 'south',
  s: 'south',
  arrowleft: 'west',
  a: 'west',
  arrowright: 'east',
  d: 'east'
})

const LOG_TYPES = new Set([
  'info',
  'hint',
  'success',
  'danger',
  'combat',
  'objective',
  'victory'
])

const MAX_VISIBLE_LOG_ENTRIES = 60
const MAX_COMMAND_HISTORY = 40
const TOAST_DURATION_MS = 3800
export const SAVE_API_URL = 'api/save'
export const BROWSER_SAVE_KEY = 'emberfall.save.v1'
const MISSING_API_STATUSES = new Set([404, 405, 501])

const TYPE_LABELS = Object.freeze({
  shard: 'Shard',
  weapon: 'Weapon',
  heal: 'Herb'
})

const OVERLAY_COPY = Object.freeze({
  won: {
    eyebrow: 'Victory',
    title: 'The valley is alight.',
    text: 'The Ember Beacon burns again. White-gold light spills across the valley, and the storm begins to break.'
  },
  lost: {
    eyebrow: 'Defeat',
    title: 'Your ember fades.',
    text: 'The dark closes over the valley. Somewhere far above, the Beacon stays cold - for now.'
  }
})

function getDefaultStorage () {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function formatList (values) {
  if (values.length === 0) {
    return ''
  }

  if (values.length === 1) {
    return values[0]
  }

  return `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`
}

function isTypingTarget (target) {
  if (!target || typeof target.tagName !== 'string') {
    return false
  }

  const tagName = target.tagName.toLowerCase()
  return tagName === 'input' ||
    tagName === 'textarea' ||
    tagName === 'select' ||
    target.isContentEditable === true
}

function createNode (document, tagName, className, text) {
  const node = document.createElement(tagName)

  if (className) {
    node.className = className
  }

  if (text !== undefined) {
    node.textContent = text
  }

  return node
}

/**
 * Return the cardinal direction from one location to an orthogonally adjacent
 * location, or null when they are not neighbours.
 *
 * @param {{ row: number, col: number }} from The origin.
 * @param {{ row: number, col: number }} to The possible neighbour.
 * @returns {string|null} north, south, east, west or null.
 */
export function getAdjacentDirection (from, to) {
  if (!from || !to) {
    return null
  }

  if (to.row === from.row - 1 && to.col === from.col) {
    return 'north'
  }

  if (to.row === from.row + 1 && to.col === from.col) {
    return 'south'
  }

  if (to.row === from.row && to.col === from.col + 1) {
    return 'east'
  }

  if (to.row === from.row && to.col === from.col - 1) {
    return 'west'
  }

  return null
}

/**
 * The browser presentation layer. GameUI turns Game state into DOM nodes and
 * translates DOM events (keys, clicks, form submits, fullscreen changes) back
 * into calls on the Game object.
 */
export class GameUI {
  /**
   * @param {object} options Injected dependencies for tests.
   */
  constructor ({
    document = globalThis.document,
    fetchImpl = typeof globalThis.fetch === 'function'
      ? globalThis.fetch.bind(globalThis)
      : null,
    seedFactory = generateSeed,
    setTimeoutFn = globalThis.setTimeout.bind(globalThis),
    clearTimeoutFn = globalThis.clearTimeout.bind(globalThis),
    storage = getDefaultStorage(),
    apiUrl = SAVE_API_URL,
    storageKey = BROWSER_SAVE_KEY
  } = {}) {
    if (!document) {
      throw new TypeError('GameUI needs a document.')
    }

    this.document = document
    this.fetchImpl = fetchImpl
    this.seedFactory = seedFactory
    this.setTimeoutFn = setTimeoutFn
    this.clearTimeoutFn = clearTimeoutFn
    this.storage = storage
    this.apiUrl = apiUrl
    this.storageKey = storageKey
    this.game = null
    this.elements = null
    this.fullscreen = null
    this.overlayWasVisible = false
    this.previousHealth = null
    this.commandHistory = []
    this.historyIndex = 0
    this.toastTimer = null
    this.bindings = []
  }

  /**
   * Find every DOM node the UI needs. Throwing early gives a clear failure if
   * the HTML and JavaScript drift apart.
   */
  cacheElements () {
    const ids = {
      welcomeScreen: 'welcome-screen',
      seedInput: 'seed-input',
      startButton: 'start-button',
      continueButton: 'continue-button',
      welcomeStatus: 'welcome-status',
      gameScreen: 'game-screen',
      seedLabel: 'seed-label',
      healthDisplay: 'health-display',
      shardDisplay: 'shard-display',
      turnLabel: 'turn-label',
      saveButton: 'save-button',
      map: 'map',
      locationTitle: 'location-title',
      locationDescription: 'location-description',
      locationContents: 'location-contents',
      inventoryCount: 'inventory-count',
      inventoryList: 'inventory-list',
      inventoryEmpty: 'inventory-empty',
      dpad: 'dpad',
      interactButton: 'interact-button',
      commandForm: 'command-form',
      commandInput: 'command-input',
      commandSubmit: 'command-submit',
      log: 'log',
      logCount: 'log-count',
      gameOver: 'game-over',
      gameOverEyebrow: 'game-over-eyebrow',
      gameOverTitle: 'game-over-title',
      gameOverText: 'game-over-text',
      overlayTurns: 'overlay-turns',
      overlayHealth: 'overlay-health',
      overlayShards: 'overlay-shards',
      newJourneyButton: 'new-journey-button',
      returnTitleButton: 'return-title-button',
      fullscreenButton: 'fullscreen-button',
      toast: 'toast'
    }
    const elements = {}

    for (const [name, id] of Object.entries(ids)) {
      const element = this.document.getElementById(id)

      if (!element) {
        throw new Error(`The page is missing the #${id} element.`)
      }

      elements[name] = element
    }

    elements.directionButtons = Array.from(
      elements.dpad.querySelectorAll('[data-direction]')
    )
    this.elements = elements
  }

  /**
   * Wire up the DOM once and show the welcome screen.
   *
   * @returns {GameUI} This UI, for chaining.
   */
  init () {
    this.cacheElements()
    this.fullscreen = new FullscreenController({
      document: this.document,
      onChange: this.handleFullscreenChange
    }).attach()
    this.bindEvents()
    this.updateFullscreenUi()
    this.showWelcome()
    return this
  }

  bindEvents () {
    const elements = this.elements
    this.bindings = [
      [elements.fullscreenButton, 'click', this.handleFullscreenToggle],
      [elements.startButton, 'click', this.handleStartClick],
      [elements.continueButton, 'click', this.handleContinueClick],
      [elements.seedInput, 'keydown', this.handleSeedKeydown],
      [elements.saveButton, 'click', this.handleSaveClick],
      [elements.dpad, 'click', this.handleDirectionClick],
      [elements.interactButton, 'click', this.handleInteractClick],
      [elements.commandForm, 'submit', this.handleCommandSubmit],
      [elements.commandInput, 'keydown', this.handleCommandKeydown],
      [elements.map, 'click', this.handleMapClick],
      [elements.locationContents, 'click', this.handleContentsClick],
      [elements.inventoryList, 'click', this.handleInventoryClick],
      [elements.newJourneyButton, 'click', this.handleNewJourneyClick],
      [elements.returnTitleButton, 'click', this.handleReturnTitleClick],
      [this.document, 'keydown', this.handleKeydown]
    ]

    for (const [target, type, handler] of this.bindings) {
      target.addEventListener(type, handler)
    }
  }

  /**
   * Remove all DOM listeners. Useful when the page unmounts the game, and
   * required by tests so one test cannot leak keyboard handlers into another.
   */
  destroy () {
    for (const [target, type, handler] of this.bindings) {
      target.removeEventListener(type, handler)
    }

    this.bindings = []

    if (this.fullscreen) {
      this.fullscreen.detach()
    }

    if (this.toastTimer !== null) {
      this.clearTimeoutFn(this.toastTimer)
      this.toastTimer = null
    }

    this.game = null
  }

  /**
   * @returns {boolean} Whether the welcome screen is currently visible.
   */
  get showingWelcome () {
    return !this.elements.welcomeScreen.hidden
  }

  /**
   * @returns {boolean} Whether the game screen is currently visible.
   */
  get showingGame () {
    return !this.elements.gameScreen.hidden
  }

  setWelcomeStatus (message, tone = 'info') {
    const status = this.elements.welcomeStatus
    status.hidden = !message
    status.textContent = message ?? ''
    status.classList.remove(
      'welcome__status--info',
      'welcome__status--error',
      'welcome__status--success'
    )

    if (message) {
      const safeTone = ['info', 'error', 'success'].includes(tone) ? tone : 'info'
      status.classList.add(`welcome__status--${safeTone}`)
    }
  }

  showToast (message, tone = 'info') {
    const toast = this.elements.toast
    const safeTone = ['info', 'success', 'error'].includes(tone) ? tone : 'info'

    if (this.toastTimer !== null) {
      this.clearTimeoutFn(this.toastTimer)
      this.toastTimer = null
    }

    toast.textContent = message
    toast.className = `toast toast--${safeTone}`
    toast.hidden = false
    this.toastTimer = this.setTimeoutFn(() => {
      this.elements.toast.hidden = true
      this.toastTimer = null
    }, TOAST_DURATION_MS)
  }

  showWelcome () {
    this.game = null
    this.overlayWasVisible = false
    this.previousHealth = null
    this.elements.gameScreen.hidden = true
    this.elements.gameOver.hidden = true
    this.elements.welcomeScreen.hidden = false
    this.document.body.classList.remove('is-playing')
    this.setWelcomeStatus('')
    this.elements.commandInput.value = ''
  }

  showGame () {
    if (!this.game) {
      throw new Error('showGame needs a game.')
    }

    this.elements.welcomeScreen.hidden = true
    this.elements.gameScreen.hidden = false
    this.document.body.classList.add('is-playing')
    this.overlayWasVisible = false
    this.previousHealth = null
    this.focusQuietly(this.elements.gameScreen)
    this.renderGame()
  }

  focusQuietly (element) {
    if (!element || typeof element.focus !== 'function') {
      return
    }

    try {
      element.focus({ preventScroll: true })
    } catch {
      element.focus()
    }
  }

  /**
   * Start a game using the seed field, or a fresh random seed when it is blank.
   *
   * @returns {Game|null} The new game, or null if the seed was invalid.
   */
  startJourney () {
    let seed
    const rawSeed = this.elements.seedInput.value.trim()

    if (rawSeed === '') {
      seed = this.seedFactory()
    } else {
      if (!/^\d+$/.test(rawSeed)) {
        this.setWelcomeStatus('The map seed must be a whole number, for example 482913.', 'error')
        return null
      }

      seed = Number(rawSeed)

      if (!Number.isSafeInteger(seed) || seed > MAX_SEED_VALUE) {
        this.setWelcomeStatus(`The map seed must be between 0 and ${MAX_SEED_VALUE}.`, 'error')
        return null
      }
    }

    let game

    try {
      game = new Game({ seed })
      game.start()
    } catch (error) {
      console.error('Could not start a new journey:', error)
      this.setWelcomeStatus('The valley could not be born from that seed. Try another one.', 'error')
      return null
    }

    this.game = game
    this.commandHistory = []
    this.historyIndex = 0
    this.showGame()
    return game
  }

  /**
   * Start a fresh game from the game-over dialog with a random seed.
   *
   * @returns {Game} The new game.
   */
  startNewJourney () {
    let game

    try {
      game = new Game({ seed: this.seedFactory() })
      game.start()
    } catch (error) {
      console.error('Could not start a new journey:', error)
      this.showToast('A new journey could not be started. Please try again.', 'error')
      return null
    }

    this.game = game
    this.commandHistory = []
    this.historyIndex = 0
    this.showGame()
    return game
  }

  setContinueBusy (busy) {
    const button = this.elements.continueButton
    button.disabled = busy
    button.textContent = busy ? 'Searching the archives...' : 'Continue a saved journey'
  }

  readBrowserSnapshot () {
    if (!this.storage) {
      return null
    }

    try {
      const raw = this.storage.getItem(this.storageKey)
      return raw ? JSON.parse(raw) : null
    } catch (error) {
      console.error('Could not read the browser save:', error)
      return null
    }
  }

  writeBrowserSnapshot (snapshot) {
    if (!this.storage) {
      throw new Error('Browser storage is not available.')
    }

    this.storage.setItem(this.storageKey, JSON.stringify(snapshot))
  }

  restoreLoadedGame (game) {
    this.game = game
    this.commandHistory = []
    this.historyIndex = 0
    this.showGame()
    return game
  }

  /**
   * Restore a snapshot from the local Node save API, or from browser storage
   * when the game is hosted as a static site (for example on GitHub Pages).
   *
   * @returns {Promise<Game|null>} The restored game, or null when unavailable.
   */
  async loadSavedJourney () {
    this.setContinueBusy(true)

    try {
      let response = null

      if (this.fetchImpl) {
        try {
          response = await this.fetchImpl(this.apiUrl, {
            headers: { Accept: 'application/json' }
          })
        } catch {
          // Static hosting, or the local server is not running. Try browser storage.
        }
      }

      if (response && response.ok) {
        const snapshot = await response.json()
        return this.restoreLoadedGame(Game.fromJSON(snapshot))
      }

      if (response && !MISSING_API_STATUSES.has(response.status)) {
        throw new Error(`The save server answered with status ${response.status}.`)
      }

      const browserSnapshot = this.readBrowserSnapshot()

      if (browserSnapshot) {
        return this.restoreLoadedGame(Game.fromJSON(browserSnapshot))
      }

      this.setWelcomeStatus('No saved journey yet. Begin a new one below.', 'info')
      return null
    } catch (error) {
      console.error('Could not load the saved journey:', error)
      this.setWelcomeStatus(
        'The saved journey could not be restored. The save file may be missing or damaged.',
        'error'
      )
      return null
    } finally {
      this.setContinueBusy(false)
    }
  }

  /**
   * Persist the current game through the local Node save API, or to browser
   * storage when the API is unavailable on a static host.
   *
   * @returns {Promise<boolean>} Whether the save succeeded.
   */
  async saveJourney () {
    if (!this.game || !this.game.isPlaying) {
      this.showToast('Only an active journey can be saved.', 'error')
      return false
    }

    const saveButton = this.elements.saveButton
    const snapshot = this.game.toJSON()
    saveButton.disabled = true

    try {
      let response = null

      if (this.fetchImpl) {
        try {
          response = await this.fetchImpl(this.apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(snapshot)
          })
        } catch {
          // Fall through to browser storage when the API cannot be reached.
        }
      }

      if (response && response.ok) {
        this.showToast('Journey saved. The valley will remember.', 'success')
        return true
      }

      if (response && !MISSING_API_STATUSES.has(response.status)) {
        let detail = ''

        try {
          const payload = await response.json()
          detail = payload && typeof payload.error === 'string' ? payload.error : ''
        } catch {
          // A non-JSON error response still has a useful status code.
        }

        throw new Error(detail || `The save server answered with status ${response.status}.`)
      }

      this.writeBrowserSnapshot(snapshot)
      this.showToast('Journey saved in this browser.', 'success')
      return true
    } catch (error) {
      console.error('Could not save the journey:', error)
      this.showToast(
        'The journey could not be saved. The save server or browser storage may be unavailable.',
        'error'
      )
      return false
    } finally {
      saveButton.disabled = !(this.game && this.game.isPlaying)
    }
  }

  updateFullscreenUi () {
    const button = this.elements.fullscreenButton
    const supported = this.fullscreen.isSupported

    button.disabled = !supported

    if (!supported) {
      button.textContent = 'Fullscreen unavailable'
      button.setAttribute('aria-pressed', 'false')
      this.document.body.classList.remove('is-fullscreen')
      return
    }

    const active = this.fullscreen.isFullscreen
    button.textContent = active ? 'Exit fullscreen' : 'Enter fullscreen'
    button.setAttribute('aria-pressed', String(active))
    this.document.body.classList.toggle('is-fullscreen', active)
  }

  /**
   * Execute one action on the Game and redraw. DOM exceptions are caught so a
   * bug never leaves the interface half-updated.
   *
   * @param {() => object} action The game method call.
   * @returns {object|null} The result from the game, or null.
   */
  runGameAction (action) {
    if (!this.game || !this.game.isPlaying) {
      return null
    }

    let result

    try {
      result = action()
    } catch (error) {
      console.error('The game action failed:', error)
      this.showToast('The valley shudders, but nothing happens. Please try again.', 'error')
      return null
    }

    this.renderGame()
    return result
  }

  renderGame () {
    if (!this.game) {
      return
    }

    this.renderHud()
    this.renderMap()
    this.renderLocation()
    this.renderInventory()
    this.renderLog()
    this.updateControls()
    this.updateOverlay()
    this.previousHealth = this.game.player.health
  }

  renderHud () {
    const summary = this.game.getStatusSummary()
    this.elements.seedLabel.textContent = String(summary.seed)
    this.elements.turnLabel.textContent = String(summary.turns)
    this.renderHealth(summary.health, summary.maxHealth)
    this.renderShards(summary.shards, summary.requiredShards)
  }

  renderHealth (health, maxHealth) {
    const wrapper = this.elements.healthDisplay
    const fragment = this.document.createDocumentFragment()

    for (let index = 1; index <= maxHealth; index += 1) {
      const heart = createNode(
        this.document,
        'span',
        index <= health ? 'heart heart--full' : 'heart heart--empty',
        '\u2665'
      )
      heart.setAttribute('aria-hidden', 'true')
      fragment.append(heart)
    }

    wrapper.replaceChildren(fragment)
    wrapper.setAttribute('aria-label', `Health ${health} of ${maxHealth}`)
  }

  renderShards (shards, requiredShards) {
    const wrapper = this.elements.shardDisplay
    const fragment = this.document.createDocumentFragment()

    for (let index = 0; index < requiredShards; index += 1) {
      const pip = createNode(
        this.document,
        'span',
        index < shards ? 'pip pip--filled' : 'pip'
      )
      const image = this.document.createElement('img')
      image.className = 'pip__icon'
      image.src = 'assets/sprites/ember-shard.svg'
      image.alt = ''
      image.draggable = false
      image.setAttribute('aria-hidden', 'true')
      pip.append(image)
      fragment.append(pip)
    }

    wrapper.replaceChildren(fragment)
    wrapper.setAttribute('aria-label', `Ember Shards ${shards} of ${requiredShards}`)
  }

  createToken (icon, className) {
    const token = this.document.createElement('img')
    token.className = `token ${className}`
    token.src = icon
    token.alt = ''
    token.draggable = false
    token.setAttribute('aria-hidden', 'true')
    return token
  }

  describeTile (location) {
    const terrain = TERRAINS[location.terrain]
    const parts = [terrain ? terrain.label : location.terrain]

    if (!location.isWalkable) {
      parts.push('impassable')
    }

    if (location === this.game.player.location) {
      parts.push('you are here')
    }

    const itemNames = location.items.map((item) => item.name)

    if (itemNames.length > 0) {
      parts.push(`contains ${formatList(itemNames)}`)
    }

    for (const hazard of location.hazards) {
      if (hazard.isMonster) {
        if (!hazard.isDefeated) {
          parts.push(`monster: ${hazard.name}`)
        }
      } else {
        parts.push(`hazard: ${hazard.name}`)
      }
    }

    return parts.join('. ')
  }

  renderMap () {
    const { player, world } = this.game
    const map = this.elements.map
    const fragment = this.document.createDocumentFragment()
    const adjacentKeys = new Set(
      world.neighbors(player.location)
        .filter((entry) => entry.location.isWalkable)
        .map((entry) => entry.location.key)
    )
    const healthDropped = this.previousHealth !== null &&
      player.health < this.previousHealth

    for (const location of world) {
      const tile = createNode(this.document, 'div', `tile tile--${location.terrain}`)
      tile.dataset.row = String(location.row)
      tile.dataset.col = String(location.col)
      tile.setAttribute('role', 'gridcell')
      tile.setAttribute('aria-label', this.describeTile(location))

      if (!location.isWalkable) {
        tile.classList.add('tile--blocked')
      }

      if (location.visited) {
        tile.classList.add('tile--visited')
      }

      if (location === player.location) {
        tile.classList.add('tile--current')
      }

      if (adjacentKeys.has(location.key)) {
        tile.classList.add('tile--adjacent')
      }

      const art = this.document.createElement('img')
      art.className = 'tile__art'
      art.src = `assets/tiles/${location.terrain}.svg`
      art.alt = ''
      art.draggable = false
      art.setAttribute('aria-hidden', 'true')
      tile.append(art)

      const shade = createNode(this.document, 'span', 'tile__shade')
      shade.setAttribute('aria-hidden', 'true')
      tile.append(shade)

      if (location === world.beaconLocation) {
        const beaconGlow = createNode(this.document, 'span', 'beacon-glow')
        beaconGlow.setAttribute('aria-hidden', 'true')
        tile.append(beaconGlow)
      }

      location.items.forEach((item, index) => {
        const extra = index > 0 ? ' token--extra' : ''
        const token = this.createToken(
          item.icon,
          `token--item token--${item.type}${extra}`
        )
        tile.append(token)
      })

      for (const hazard of location.hazards) {
        if (hazard.isDefeated) {
          continue
        }

        tile.append(this.createToken(
          hazard.icon,
          `token--hazard token--${hazard.type}`
        ))
      }

      if (location === player.location) {
        const playerToken = this.createToken(
          'assets/sprites/wanderer.svg',
          healthDropped ? 'token--player token--hit' : 'token--player'
        )
        tile.append(playerToken)
      }

      fragment.append(tile)
    }

    map.replaceChildren(fragment)
  }

  renderLocation () {
    const location = this.game.player.location
    const terrain = TERRAINS[location.terrain]
    const playing = this.game.isPlaying

    this.elements.locationTitle.textContent = terrain ? terrain.label : location.terrain
    this.elements.locationDescription.textContent = location.description
    this.elements.locationContents.replaceChildren()

    for (const item of location.items) {
      const row = createNode(this.document, 'li', 'content-item')
      const image = this.document.createElement('img')
      image.className = 'content-item__icon'
      image.src = item.icon
      image.alt = ''
      image.draggable = false
      image.setAttribute('aria-hidden', 'true')
      row.append(image)

      const name = createNode(this.document, 'span', 'content-item__name', item.name)
      name.title = item.description
      row.append(name)

      const button = createNode(
        this.document,
        'button',
        'button button--ghost button--tiny button--take',
        'Take'
      )
      button.type = 'button'
      button.dataset.takeItem = item.id
      button.disabled = !playing
      row.append(button)
      this.elements.locationContents.append(row)
    }

    for (const hazard of location.hazards) {
      if (hazard.isDefeated) {
        continue
      }

      const row = createNode(this.document, 'li', 'content-item content-item--danger')
      const image = this.document.createElement('img')
      image.className = 'content-item__icon'
      image.src = hazard.icon
      image.alt = ''
      image.draggable = false
      image.setAttribute('aria-hidden', 'true')
      row.append(image)

      const name = createNode(this.document, 'span', 'content-item__name', hazard.name)
      name.title = hazard.description
      row.append(name)

      if (hazard.isMonster) {
        const button = createNode(
          this.document,
          'button',
          'button button--tiny button--danger',
          'Fight'
        )
        button.type = 'button'
        button.dataset.attack = hazard.id
        button.disabled = !playing
        row.append(button)
      } else {
        row.append(createNode(this.document, 'span', 'tag tag--danger', 'Hazard'))
      }

      this.elements.locationContents.append(row)
    }

    if (this.elements.locationContents.childElementCount === 0) {
      this.elements.locationContents.append(
        createNode(this.document, 'li', 'empty-note', 'Nothing stirs here but the wind.')
      )
    }
  }

  renderInventory () {
    const inventory = this.game.player.inventory
    const playing = this.game.isPlaying
    const list = this.elements.inventoryList

    this.elements.inventoryCount.textContent = String(inventory.length)
    this.elements.inventoryEmpty.hidden = inventory.length > 0
    list.replaceChildren()

    for (const item of inventory) {
      const row = createNode(this.document, 'li', 'inventory-item')
      const image = this.document.createElement('img')
      image.className = 'inventory-item__icon'
      image.src = item.icon
      image.alt = ''
      image.draggable = false
      image.setAttribute('aria-hidden', 'true')
      row.append(image)

      const body = createNode(this.document, 'div', 'inventory-item__body')
      const heading = createNode(this.document, 'div', 'inventory-item__heading')
      heading.append(createNode(this.document, 'span', 'inventory-item__name', item.name))
      heading.append(createNode(
        this.document,
        'span',
        'inventory-item__type',
        TYPE_LABELS[item.type] ?? item.type
      ))
      body.append(heading)
      body.append(createNode(
        this.document,
        'p',
        'inventory-item__description',
        item.description
      ))
      row.append(body)

      const button = createNode(
        this.document,
        'button',
        'button button--ghost button--tiny button--use',
        'Use'
      )
      button.type = 'button'
      button.dataset.useItem = item.id
      button.disabled = !playing || !item.hasAction('use')
      row.append(button)
      list.append(row)
    }
  }

  renderLog () {
    const entries = this.game.log.slice(-MAX_VISIBLE_LOG_ENTRIES)
    const log = this.elements.log
    const fragment = this.document.createDocumentFragment()

    entries.forEach((entry, index) => {
      const safeType = LOG_TYPES.has(entry.type) ? entry.type : 'info'
      const classes = ['log-entry', `log-entry--${safeType}`]

      if (index === entries.length - 1) {
        classes.push('log-entry--latest')
      }

      fragment.append(createNode(
        this.document,
        'li',
        classes.join(' '),
        entry.text
      ))
    })

    log.replaceChildren(fragment)
    this.elements.logCount.textContent = String(this.game.log.length)
    log.scrollTop = log.scrollHeight
  }

  getInteractLabel () {
    if (!this.game) {
      return 'Take action'
    }

    const location = this.game.player.location

    if (location.items.length > 0) {
      return `Take ${location.items[0].name}`
    }

    if (location.hasLivingMonster()) {
      return `Attack ${location.getMonsters()[0].name}`
    }

    if (location === this.game.world.beaconLocation) {
      return this.game.shardCount >= REQUIRED_SHARDS
        ? 'Ignite the Beacon'
        : 'Inspect the brazier'
    }

    return 'Look around'
  }

  updateControls () {
    const playing = this.game.isPlaying
    this.elements.interactButton.disabled = !playing
    this.elements.interactButton.textContent = this.getInteractLabel()
    this.elements.commandInput.disabled = !playing
    this.elements.commandSubmit.disabled = !playing
    this.elements.saveButton.disabled = !playing
    this.elements.map.classList.toggle('map--locked', !playing)

    for (const button of this.elements.directionButtons) {
      button.disabled = !playing
    }
  }

  updateOverlay () {
    const overlay = this.elements.gameOver

    if (!this.game.isOver) {
      overlay.hidden = true
      overlay.classList.remove('overlay--won', 'overlay--lost')
      this.overlayWasVisible = false
      return
    }

    const status = this.game.status
    const copy = OVERLAY_COPY[status] ?? OVERLAY_COPY.lost
    const summary = this.game.getStatusSummary()
    const focusButton = !this.overlayWasVisible

    overlay.classList.remove('overlay--won', 'overlay--lost')
    overlay.classList.add(`overlay--${status === 'won' ? 'won' : 'lost'}`)
    this.elements.gameOverEyebrow.textContent = copy.eyebrow
    this.elements.gameOverTitle.textContent = copy.title
    this.elements.gameOverText.textContent = copy.text
    this.elements.overlayTurns.textContent = String(summary.turns)
    this.elements.overlayHealth.textContent = `${summary.health}/${summary.maxHealth}`
    this.elements.overlayShards.textContent = `${summary.shards}/${summary.requiredShards}`
    overlay.hidden = false
    this.overlayWasVisible = true

    if (focusButton) {
      this.focusQuietly(this.elements.newJourneyButton)
    }
  }

  handleFullscreenChange = () => {
    this.updateFullscreenUi()
  }

  handleFullscreenToggle = async () => {
    try {
      await this.fullscreen.toggle()
      this.updateFullscreenUi()
    } catch (error) {
      console.error('Fullscreen toggle failed:', error)
      this.showToast(error.message || 'Fullscreen mode is not available.', 'error')
    }
  }

  handleStartClick = () => {
    this.startJourney()
  }

  handleSeedKeydown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      this.startJourney()
    }
  }

  handleContinueClick = () => {
    this.loadSavedJourney()
  }

  handleSaveClick = () => {
    this.saveJourney()
  }

  handleNewJourneyClick = () => {
    this.startNewJourney()
  }

  handleReturnTitleClick = () => {
    this.showWelcome()
    this.focusQuietly(this.elements.startButton)
  }

  handleDirectionClick = (event) => {
    const button = typeof event.target.closest === 'function'
      ? event.target.closest('[data-direction]')
      : null
    const direction = button ? button.dataset.direction : null

    if (!direction) {
      return
    }

    this.runGameAction(() => this.game.move(direction))
  }

  handleInteractClick = () => {
    this.runGameAction(() => this.game.interact())
  }

  handleMapClick = (event) => {
    if (!this.game || !this.game.isPlaying) {
      return
    }

    const tile = typeof event.target.closest === 'function'
      ? event.target.closest('.tile')
      : null

    if (!tile) {
      return
    }

    const target = {
      row: Number(tile.dataset.row),
      col: Number(tile.dataset.col)
    }
    const current = this.game.player.location

    if (target.row === current.row && target.col === current.col) {
      this.runGameAction(() => this.game.executeCommand('look'))
      return
    }

    const direction = getAdjacentDirection(current, target)

    if (!direction) {
      this.showToast('Only a neighbouring tile can be stepped into.', 'info')
      return
    }

    this.runGameAction(() => this.game.move(direction))
  }

  handleContentsClick = (event) => {
    const button = typeof event.target.closest === 'function'
      ? event.target.closest('button[data-take-item], button[data-attack]')
      : null

    if (!button) {
      return
    }

    if (button.hasAttribute('data-take-item')) {
      this.runGameAction(() => this.game.take(button.dataset.takeItem))
      return
    }

    this.runGameAction(() => this.game.attack())
  }

  handleInventoryClick = (event) => {
    const button = typeof event.target.closest === 'function'
      ? event.target.closest('button[data-use-item]')
      : null

    if (!button) {
      return
    }

    this.runGameAction(() => this.game.useItem(button.dataset.useItem))
  }

  handleCommandKeydown = (event) => {
    const input = event.currentTarget

    if (event.key === 'Escape') {
      event.preventDefault()
      input.blur()
      return
    }

    if (this.commandHistory.length === 0) {
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      this.historyIndex = Math.max(0, this.historyIndex - 1)
      input.value = this.commandHistory[this.historyIndex] ?? ''
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()

      if (this.historyIndex < this.commandHistory.length - 1) {
        this.historyIndex += 1
        input.value = this.commandHistory[this.historyIndex] ?? ''
      } else {
        this.historyIndex = this.commandHistory.length
        input.value = ''
      }
    }
  }

  handleCommandSubmit = (event) => {
    event.preventDefault()

    if (!this.game || !this.game.isPlaying) {
      return
    }

    const raw = this.elements.commandInput.value.trim()

    if (raw === '') {
      return
    }

    this.commandHistory.push(raw)

    if (this.commandHistory.length > MAX_COMMAND_HISTORY) {
      this.commandHistory.shift()
    }

    this.historyIndex = this.commandHistory.length
    this.elements.commandInput.value = ''
    this.runGameAction(() => this.game.executeCommand(raw))
    this.elements.commandInput.blur()
  }

  trapOverlayFocus (event) {
    const focusable = [
      this.elements.newJourneyButton,
      this.elements.returnTitleButton
    ]
    const currentIndex = focusable.indexOf(this.document.activeElement)
    let nextIndex

    event.preventDefault()

    if (event.shiftKey) {
      nextIndex = currentIndex <= 0 ? focusable.length - 1 : currentIndex - 1
    } else {
      nextIndex = currentIndex === -1 || currentIndex === focusable.length - 1
        ? 0
        : currentIndex + 1
    }

    this.focusQuietly(focusable[nextIndex])
  }

  handleKeydown = (event) => {
    if (event.defaultPrevented) {
      return
    }

    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }

    if (this.game && this.game.isOver) {
      if (event.key === 'Tab') {
        this.trapOverlayFocus(event)
      }

      return
    }

    if (!this.game || !this.game.isPlaying) {
      return
    }

    if (isTypingTarget(event.target)) {
      return
    }

    const key = event.key.toLowerCase()

    if (key === '/') {
      event.preventDefault()
      this.elements.commandInput.focus()
      return
    }

    const direction = KEY_DIRECTIONS[key]

    if (direction) {
      event.preventDefault()

      if (event.repeat) {
        return
      }

      this.runGameAction(() => this.game.move(direction))
      return
    }

    if (key === 'f') {
      event.preventDefault()

      if (!event.repeat) {
        this.runGameAction(() => this.game.interact())
      }
    }
  }
}
