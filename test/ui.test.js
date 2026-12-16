// @vitest-environment jsdom

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Game } from '../src/core/game.js'
import { createItem } from '../src/core/items.js'
import {
  BROWSER_SAVE_KEY,
  GameUI,
  getAdjacentDirection,
  MAX_SEED_VALUE,
  SAVE_API_URL
} from '../src/client/ui.js'
import {
  createTestGame,
  directionBetween,
  placePlayer
} from './helpers.js'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pageHtml = readFileSync(path.join(projectRoot, 'public', 'index.html'), 'utf8')
const bodyHtml = pageHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i)[1]
  .replace(/<script[\s\S]*?<\/script>/gi, '')

let activeUis = []
let fullscreenElement = null

beforeEach(() => {
  window.localStorage.clear()
})

function installFullscreenMock ({ supported = true } = {}) {
  fullscreenElement = null

  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: () => fullscreenElement
  })
  Object.defineProperty(document, 'fullscreenEnabled', {
    configurable: true,
    value: supported
  })

  if (supported) {
    document.documentElement.requestFullscreen = vi.fn(async () => {
      fullscreenElement = document.documentElement
    })
    document.exitFullscreen = vi.fn(async () => {
      fullscreenElement = null
    })
  } else {
    delete document.documentElement.requestFullscreen
    delete document.exitFullscreen
  }
}

function makeUi (options = {}) {
  const ui = new GameUI({
    document,
    fetchImpl: options.fetchImpl ?? vi.fn(),
    seedFactory: options.seedFactory ?? vi.fn(() => 482913),
    setTimeoutFn: vi.fn(),
    clearTimeoutFn: vi.fn()
  }).init()
  activeUis.push(ui)
  return ui
}

function response (body, { status = 200 } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn(async () => body)
  }
}

function startWithSeed (ui, seed = '4242') {
  ui.elements.seedInput.value = seed
  ui.elements.startButton.click()
  return ui.game
}

function showFixture (ui, options = {}) {
  const game = options.game ?? createTestGame(options)
  ui.game = game
  ui.showGame()
  return game
}

function pressKey (key, options = {}) {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...options
  })
  document.body.dispatchEvent(event)
  return event
}

function submitCommand (ui, text) {
  ui.elements.commandInput.value = text
  const event = new Event('submit', { bubbles: true, cancelable: true })
  ui.elements.commandForm.dispatchEvent(event)
  return event
}

function tile (ui, row, col) {
  return ui.elements.map.querySelector(`.tile[data-row="${row}"][data-col="${col}"]`)
}

describe('welcome screen', () => {
  beforeEach(() => {
    document.body.innerHTML = bodyHtml
    document.body.className = ''
    installFullscreenMock()
  })

  afterEach(() => {
    for (const ui of activeUis) ui.destroy()
    activeUis = []
  })

  it('shows the welcome screen and hides the game screen initially', () => {
    const ui = makeUi()

    expect(ui.showingWelcome).toBe(true)
    expect(ui.showingGame).toBe(false)
    expect(ui.elements.gameScreen.hidden).toBe(true)
    expect(ui.elements.gameOver.hidden).toBe(true)
    expect(ui.elements.fullscreenButton.disabled).toBe(false)
    expect(ui.elements.fullscreenButton.textContent).toBe('Enter fullscreen')
    expect(ui.elements.fullscreenButton.getAttribute('aria-pressed')).toBe('false')
    expect(ui.elements.seedInput).toBeTruthy()
    expect(document.querySelectorAll('.objective-list__item')).toHaveLength(3)
  })

  it('starts from the Begin button with a chosen seed', () => {
    const ui = makeUi()

    const game = startWithSeed(ui, '4242')

    expect(game).toBeInstanceOf(Game)
    expect(game.status).toBe('playing')
    expect(game.world.seed).toBe(4242)
    expect(ui.showingWelcome).toBe(false)
    expect(ui.showingGame).toBe(true)
    expect(ui.elements.seedLabel.textContent).toBe('4242')
    expect(ui.elements.map.querySelectorAll('.tile')).toHaveLength(42)
    expect(ui.elements.turnLabel.textContent).toBe('0')
    expect(ui.elements.locationTitle.textContent).toBe('Base Camp')
    expect(ui.elements.log.querySelectorAll('.log-entry').length).toBeGreaterThan(0)
    expect(ui.elements.log.querySelector('.log-entry--latest')).toBeTruthy()
    expect(document.body.classList.contains('is-playing')).toBe(true)
    expect(document.activeElement).toBe(ui.elements.gameScreen)
  })

  it('uses a fresh seed factory value when the seed field is blank', () => {
    const seedFactory = vi.fn(() => 777111)
    const ui = makeUi({ seedFactory })

    ui.elements.startButton.click()

    expect(seedFactory).toHaveBeenCalledTimes(1)
    expect(ui.game.world.seed).toBe(777111)
    expect(ui.elements.seedLabel.textContent).toBe('777111')
  })

  it('starts when Enter is pressed in the seed field', () => {
    const ui = makeUi()
    ui.elements.seedInput.value = '55'

    ui.elements.seedInput.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true
    }))

    expect(ui.game.world.seed).toBe(55)
    expect(ui.showingGame).toBe(true)
  })

  it('rejects non-numeric seeds without creating a game', () => {
    const ui = makeUi()
    ui.elements.seedInput.value = 'twelve'

    ui.elements.startButton.click()

    expect(ui.game).toBeNull()
    expect(ui.showingWelcome).toBe(true)
    expect(ui.elements.welcomeStatus.hidden).toBe(false)
    expect(ui.elements.welcomeStatus.textContent).toContain('whole number')
    expect(ui.elements.welcomeStatus.classList.contains('welcome__status--error')).toBe(true)
  })

  it('rejects seeds outside the 32-bit seed range', () => {
    const ui = makeUi()
    ui.elements.seedInput.value = String(MAX_SEED_VALUE + 1)

    ui.elements.startButton.click()

    expect(ui.game).toBeNull()
    expect(ui.elements.welcomeStatus.textContent).toContain(String(MAX_SEED_VALUE))
  })

  it('accepts seed zero', () => {
    const ui = makeUi()

    const game = startWithSeed(ui, '0')

    expect(game.world.seed).toBe(0)
    expect(ui.showingGame).toBe(true)
  })

  it('shows an error when fullscreen is unsupported', () => {
    installFullscreenMock({ supported: false })
    const ui = makeUi()

    expect(ui.elements.fullscreenButton.disabled).toBe(true)
    expect(ui.elements.fullscreenButton.textContent).toBe('Fullscreen unavailable')
    expect(ui.fullscreen.isSupported).toBe(false)
  })

  it('fails clearly when the page markup is incomplete', () => {
    document.getElementById('map').remove()

    expect(() => new GameUI({
      document,
      fetchImpl: vi.fn(),
      setTimeoutFn: vi.fn(),
      clearTimeoutFn: vi.fn()
    }).init()).toThrow(/#map/)
  })
})

describe('HUD and map rendering', () => {
  beforeEach(() => {
    document.body.innerHTML = bodyHtml
    document.body.className = ''
    installFullscreenMock()
  })

  afterEach(() => {
    for (const ui of activeUis) ui.destroy()
    activeUis = []
  })

  it('renders hearts, shard pips, turns and pack count', () => {
    const ui = makeUi()
    showFixture(ui, {
      inventory: [createItem('ember-shard-1'), createItem('meadowwort-1')]
    })

    expect(ui.elements.healthDisplay.querySelectorAll('.heart--full')).toHaveLength(6)
    expect(ui.elements.healthDisplay.querySelectorAll('.heart--empty')).toHaveLength(0)
    expect(ui.elements.healthDisplay.getAttribute('aria-label')).toBe('Health 6 of 6')
    expect(ui.elements.shardDisplay.querySelectorAll('.pip')).toHaveLength(3)
    expect(ui.elements.shardDisplay.querySelectorAll('.pip--filled')).toHaveLength(1)
    expect(ui.elements.shardDisplay.getAttribute('aria-label')).toBe('Ember Shards 1 of 3')
    expect(ui.elements.inventoryCount.textContent).toBe('2')
    expect(ui.elements.inventoryList.querySelectorAll('.inventory-item')).toHaveLength(2)
    expect(ui.elements.inventoryEmpty.hidden).toBe(true)
  })

  it('renders empty health slots and an empty pack note', () => {
    const ui = makeUi()
    showFixture(ui, { health: 2 })

    expect(ui.elements.healthDisplay.querySelectorAll('.heart--full')).toHaveLength(2)
    expect(ui.elements.healthDisplay.querySelectorAll('.heart--empty')).toHaveLength(4)
    expect(ui.elements.inventoryList.querySelectorAll('.inventory-item')).toHaveLength(0)
    expect(ui.elements.inventoryEmpty.hidden).toBe(false)
  })

  it('builds the map as DOM tiles with terrain art, labels and tokens', () => {
    const ui = makeUi()
    showFixture(ui)
    const map = ui.elements.map

    expect(map.getAttribute('role')).toBe('grid')
    expect(map.querySelectorAll('.tile')).toHaveLength(16)
    expect(map.querySelectorAll('.tile__art')).toHaveLength(16)
    expect(map.querySelectorAll('.tile--current')).toHaveLength(1)
    expect(map.querySelectorAll('.tile--adjacent')).toHaveLength(2)
    expect(map.querySelectorAll('.tile--blocked')).toHaveLength(1)
    expect(map.querySelectorAll('.token--player')).toHaveLength(1)
    expect(map.querySelectorAll('.token--item')).toHaveLength(5)
    expect(map.querySelectorAll('.token--hazard')).toHaveLength(2)

    const current = tile(ui, 3, 0)
    expect(current.classList.contains('tile--camp')).toBe(true)
    expect(current.getAttribute('aria-label')).toContain('you are here')

    const shardTile = tile(ui, 2, 0)
    expect(shardTile.getAttribute('aria-label')).toContain('contains Ember Shard')
    expect(shardTile.querySelector('.token--shard')).toBeTruthy()
    expect(shardTile.querySelector('.token--player')).toBeNull()

    expect(tile(ui, 0, 2).classList.contains('tile--blocked')).toBe(true)
    expect(tile(ui, 0, 3).querySelector('.beacon-glow')).toBeTruthy()
  })

  it('updates the location panel and interaction label', () => {
    const ui = makeUi()
    const game = showFixture(ui)

    expect(ui.elements.locationTitle.textContent).toBe('Base Camp')
    expect(ui.elements.locationDescription.textContent).toBe('Test terrain at 3,0.')
    expect(ui.elements.interactButton.textContent).toBe('Look around')
    expect(ui.elements.locationContents.querySelector('.empty-note')).toBeTruthy()

    placePlayer(game, 2, 0)
    ui.renderGame()

    expect(ui.elements.locationTitle.textContent).toBe('Sunlit Glade')
    expect(ui.elements.interactButton.textContent).toBe('Take Ember Shard')
    expect(ui.elements.locationContents.querySelectorAll('.content-item')).toHaveLength(1)
    expect(ui.elements.locationContents.querySelector('[data-take-item]')).toBeTruthy()
  })

  it('shows monster and terrain hazard rows with only a monster Fight button', () => {
    const ui = makeUi()
    const game = showFixture(ui)
    placePlayer(game, 2, 2)
    ui.renderGame()

    expect(ui.elements.locationContents.querySelectorAll('.content-item--danger')).toHaveLength(1)
    expect(ui.elements.locationContents.querySelector('[data-attack]')).toBeTruthy()
    expect(ui.elements.interactButton.textContent).toBe('Attack Gloom Wraith')

    placePlayer(game, 2, 1)
    ui.renderGame()
    expect(ui.elements.locationContents.querySelectorAll('.content-item--danger')).toHaveLength(1)
    expect(ui.elements.locationContents.querySelector('[data-attack]')).toBeNull()
    expect(ui.elements.locationContents.querySelector('.tag--danger')).toBeTruthy()
  })

  it('renders inventory details and a Use button', () => {
    const ui = makeUi()
    showFixture(ui, {
      inventory: [createItem('ember-shard-1'), createItem('sunblade')]
    })
    const items = ui.elements.inventoryList.querySelectorAll('.inventory-item')

    expect(items).toHaveLength(2)
    expect(items[0].querySelector('.inventory-item__name').textContent).toBe('Ember Shard')
    expect(items[0].querySelector('.inventory-item__type').textContent).toBe('Shard')
    expect(items[0].querySelector('.inventory-item__description').textContent).toContain('warm crystal')
    expect(items[1].querySelector('.button--use')).toBeTruthy()
  })

  it('adds the hit animation class when health drops', () => {
    const ui = makeUi()
    showFixture(ui)

    pressKey('ArrowUp')
    expect(ui.game.player.health).toBe(6)
    expect(ui.elements.map.querySelector('.token--player--hit')).toBeNull()

    pressKey('d')

    expect(ui.game.player.location).toMatchObject({ row: 2, col: 1 })
    expect(ui.game.player.health).toBe(5)
    expect(ui.elements.map.querySelector('.token--player.token--hit')).toBeTruthy()
    expect(ui.elements.healthDisplay.querySelectorAll('.heart--full')).toHaveLength(5)

    pressKey('ArrowDown')
    expect(ui.game.player.location).toMatchObject({ row: 3, col: 1 })
    expect(ui.elements.map.querySelector('.token--player.token--hit')).toBeNull()
  })

  it('disables all controls after victory', () => {
    const ui = makeUi()
    const game = showFixture(ui, {
      inventory: [
        createItem('ember-shard-1'),
        createItem('ember-shard-2'),
        createItem('ember-shard-3')
      ]
    })
    placePlayer(game, 0, 3)
    ui.renderGame()

    ui.elements.interactButton.click()

    expect(ui.game.status).toBe('won')
    expect(ui.elements.interactButton.disabled).toBe(true)
    expect(ui.elements.commandInput.disabled).toBe(true)
    expect(ui.elements.commandSubmit.disabled).toBe(true)
    expect(ui.elements.saveButton.disabled).toBe(true)
    expect(ui.elements.dpad.querySelectorAll('button:disabled')).toHaveLength(4)
    expect(ui.elements.map.classList.contains('map--locked')).toBe(true)
  })
})

describe('keyboard controls', () => {
  beforeEach(() => {
    document.body.innerHTML = bodyHtml
    document.body.className = ''
    installFullscreenMock()
  })

  afterEach(() => {
    for (const ui of activeUis) ui.destroy()
    activeUis = []
  })

  it('moves with arrow keys and WASD', () => {
    const ui = makeUi()
    showFixture(ui)

    const first = pressKey('ArrowUp')
    expect(first.defaultPrevented).toBe(true)
    expect(ui.game.player.location).toMatchObject({ row: 2, col: 0 })

    pressKey('s')
    expect(ui.game.player.location).toMatchObject({ row: 3, col: 0 })

    pressKey('ArrowRight')
    expect(ui.game.player.location).toMatchObject({ row: 3, col: 1 })

    pressKey('a')
    expect(ui.game.player.location).toMatchObject({ row: 3, col: 0 })
  })

  it('ignores held-key repeats', () => {
    const ui = makeUi()
    showFixture(ui)

    pressKey('ArrowUp', { repeat: true })

    expect(ui.game.player.location).toMatchObject({ row: 3, col: 0 })
    expect(ui.game.turns).toBe(0)
  })

  it('does not move while the player is typing a command', () => {
    const ui = makeUi()
    showFixture(ui)
    ui.elements.commandInput.focus()

    const event = new KeyboardEvent('keydown', {
      key: 'ArrowUp',
      bubbles: true,
      cancelable: true
    })
    ui.elements.commandInput.dispatchEvent(event)

    expect(ui.game.player.location).toMatchObject({ row: 3, col: 0 })
    expect(event.defaultPrevented).toBe(false)
  })

  it('uses F to interact and takes the item at the current location', () => {
    const ui = makeUi()
    const game = showFixture(ui)
    placePlayer(game, 2, 0)
    ui.renderGame()

    const event = pressKey('f')

    expect(event.defaultPrevented).toBe(true)
    expect(game.player.inventory.map((item) => item.id)).toEqual(['ember-shard-1'])
    expect(ui.elements.interactButton.textContent).toBe('Look around')
  })

  it('focuses the command field with / and returns to the map with Escape', () => {
    const ui = makeUi()
    showFixture(ui)

    pressKey('/')
    expect(document.activeElement).toBe(ui.elements.commandInput)

    ui.elements.commandInput.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true
    }))

    expect(document.activeElement).not.toBe(ui.elements.commandInput)
  })

  it('ignores movement keys when the game is not running', () => {
    const ui = makeUi()
    showFixture(ui)
    ui.game.status = 'lost'
    ui.renderGame()

    pressKey('ArrowUp')

    expect(ui.game.player.location).toMatchObject({ row: 3, col: 0 })
    expect(ui.game.turns).toBe(0)
  })
})

describe('click, touch and command controls', () => {
  beforeEach(() => {
    document.body.innerHTML = bodyHtml
    document.body.className = ''
    installFullscreenMock()
  })

  afterEach(() => {
    for (const ui of activeUis) ui.destroy()
    activeUis = []
  })

  it('moves with the on-screen direction pad', () => {
    const ui = makeUi()
    showFixture(ui)
    const north = ui.elements.dpad.querySelector('[data-direction="north"]')

    north.click()

    expect(ui.game.player.location).toMatchObject({ row: 2, col: 0 })
    expect(ui.game.turns).toBe(1)
  })

  it('takes an item with a Take button in the location panel', () => {
    const ui = makeUi()
    const game = showFixture(ui)
    placePlayer(game, 2, 0)
    ui.renderGame()

    ui.elements.locationContents.querySelector('[data-take-item]').click()

    expect(game.player.inventory.map((item) => item.id)).toEqual(['ember-shard-1'])
    expect(ui.elements.inventoryList.querySelectorAll('.inventory-item')).toHaveLength(1)
    expect(ui.elements.locationContents.querySelector('[data-take-item]')).toBeNull()
  })

  it('uses a herb with the inventory Use button', () => {
    const ui = makeUi()
    const game = showFixture(ui, {
      health: 3,
      inventory: [createItem('meadowwort-1')]
    })

    ui.elements.inventoryList.querySelector('.button--use').click()

    expect(game.player.health).toBe(5)
    expect(game.player.inventory).toEqual([])
    expect(ui.elements.inventoryEmpty.hidden).toBe(false)
    expect(ui.elements.healthDisplay.querySelectorAll('.heart--full')).toHaveLength(5)
  })

  it('fights with the location Fight button', () => {
    const ui = makeUi()
    const game = showFixture(ui, { inventory: [createItem('sunblade')] })
    placePlayer(game, 2, 2)
    ui.renderGame()

    ui.elements.locationContents.querySelector('[data-attack]').click()

    expect(game.world.locationAt(2, 2).hazards).toEqual([])
    expect(ui.elements.locationContents.querySelector('[data-attack]')).toBeNull()
  })

  it('moves when an adjacent tile is clicked', () => {
    const ui = makeUi()
    showFixture(ui)

    tile(ui, 3, 1).click()

    expect(ui.game.player.location).toMatchObject({ row: 3, col: 1 })
  })

  it('does not move to a distant tile and explains why', () => {
    const ui = makeUi()
    showFixture(ui)

    tile(ui, 1, 0).click()

    expect(ui.game.player.location).toMatchObject({ row: 3, col: 0 })
    expect(ui.elements.toast.hidden).toBe(false)
    expect(ui.elements.toast.textContent).toContain('neighbouring tile')
  })

  it('looks around when the current tile is clicked', () => {
    const ui = makeUi()
    showFixture(ui)

    tile(ui, 3, 0).click()

    expect(ui.game.log.at(-1).text).toContain('Test terrain at 3,0.')
    expect(ui.game.turns).toBe(0)
  })

  it('runs typed commands and clears/blurs the field', () => {
    const ui = makeUi()
    showFixture(ui)
    ui.elements.commandInput.focus()

    const event = submitCommand(ui, 'go north')

    expect(event.defaultPrevented).toBe(true)
    expect(ui.game.player.location).toMatchObject({ row: 2, col: 0 })
    expect(ui.elements.commandInput.value).toBe('')
    expect(document.activeElement).not.toBe(ui.elements.commandInput)
    expect(ui.elements.log.querySelector('.log-entry--latest').textContent)
      .toContain('You travel north')
  })

  it('keeps command history and recalls it with arrow keys', () => {
    const ui = makeUi()
    showFixture(ui)
    submitCommand(ui, 'look')
    submitCommand(ui, 'status')
    ui.elements.commandInput.focus()

    const up = new KeyboardEvent('keydown', {
      key: 'ArrowUp',
      bubbles: true,
      cancelable: true
    })
    ui.elements.commandInput.dispatchEvent(up)

    expect(up.defaultPrevented).toBe(true)
    expect(ui.elements.commandInput.value).toBe('status')

    ui.elements.commandInput.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'ArrowUp',
      bubbles: true,
      cancelable: true
    }))
    expect(ui.elements.commandInput.value).toBe('look')

    ui.elements.commandInput.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true
    }))
    expect(ui.elements.commandInput.value).toBe('status')

    ui.elements.commandInput.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true
    }))
    expect(ui.elements.commandInput.value).toBe('')
  })

  it('does nothing for an empty command', () => {
    const ui = makeUi()
    showFixture(ui)
    const logLength = ui.game.log.length

    submitCommand(ui, '   ')

    expect(ui.game.log).toHaveLength(logLength)
    expect(ui.game.turns).toBe(0)
  })

  it('shows an unknown-command hint in the journal', () => {
    const ui = makeUi()
    showFixture(ui)

    submitCommand(ui, 'dance')

    expect(ui.game.log.at(-1).type).toBe('hint')
    expect(ui.game.log.at(-1).text).toContain('I do not understand')
  })

  it('shows a save button that asks the server to persist the snapshot', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response({ saved: true }))
    const ui = makeUi({ fetchImpl })
    const game = showFixture(ui)
    placePlayer(game, 2, 0)
    ui.renderGame()

    ui.elements.saveButton.click()

    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(1))

    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toBe(SAVE_API_URL)
    expect(options.method).toBe('POST')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(options.body)).toEqual(game.toJSON())
    await vi.waitFor(() => expect(ui.elements.toast.hidden).toBe(false))
    expect(ui.elements.toast.textContent).toContain('Journey saved')
    expect(ui.elements.toast.classList.contains('toast--success')).toBe(true)
    await vi.waitFor(() => expect(ui.elements.saveButton.disabled).toBe(false))
  })

  it('shows an error toast when saving fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchImpl = vi.fn().mockResolvedValue(response({ error: 'Nope' }, { status: 500 }))
    const ui = makeUi({ fetchImpl })
    showFixture(ui)

    ui.elements.saveButton.click()

    await vi.waitFor(() => expect(ui.elements.toast.hidden).toBe(false))
    expect(ui.elements.toast.textContent).toContain('could not be saved')
    expect(ui.elements.toast.classList.contains('toast--error')).toBe(true)
    expect(consoleError).toHaveBeenCalled()
    expect(window.localStorage.getItem(BROWSER_SAVE_KEY)).toBeNull()
  })

  it('does not save when no journey is active', async () => {
    const fetchImpl = vi.fn()
    const ui = makeUi({ fetchImpl })

    const saved = await ui.saveJourney()

    expect(saved).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(ui.elements.toast.textContent).toContain('Only an active journey')
  })
})

describe('overlays and game-over flow', () => {
  beforeEach(() => {
    document.body.innerHTML = bodyHtml
    document.body.className = ''
    installFullscreenMock()
  })

  afterEach(() => {
    for (const ui of activeUis) ui.destroy()
    activeUis = []
  })

  it('shows a victory dialog with stats and focuses New journey', () => {
    const ui = makeUi()
    const game = showFixture(ui, {
      inventory: [
        createItem('ember-shard-1'),
        createItem('ember-shard-2'),
        createItem('ember-shard-3')
      ]
    })
    placePlayer(game, 0, 3)
    ui.renderGame()

    ui.elements.interactButton.click()

    expect(ui.elements.gameOver.hidden).toBe(false)
    expect(ui.elements.gameOver.classList.contains('overlay--won')).toBe(true)
    expect(ui.elements.gameOverEyebrow.textContent).toBe('Victory')
    expect(ui.elements.gameOverTitle.textContent).toBe('The valley is alight.')
    expect(ui.elements.overlayTurns.textContent).toBe('1')
    expect(ui.elements.overlayHealth.textContent).toBe('6/6')
    expect(ui.elements.overlayShards.textContent).toBe('3/3')
    expect(ui.elements.gameOverText.textContent).toContain('Ember Beacon burns again')
    expect(document.activeElement).toBe(ui.elements.newJourneyButton)
  })

  it('shows a defeat dialog with a different message', () => {
    const ui = makeUi()
    const game = createTestGame({ health: 1 })
    placePlayer(game, 3, 1)
    game.move('north')
    ui.game = game
    ui.overlayWasVisible = false
    ui.showGame()

    expect(game.status).toBe('lost')
    expect(ui.elements.gameOver.hidden).toBe(false)
    expect(ui.elements.gameOver.classList.contains('overlay--lost')).toBe(true)
    expect(ui.elements.gameOverEyebrow.textContent).toBe('Defeat')
    expect(ui.elements.gameOverTitle.textContent).toBe('Your ember fades.')
    expect(ui.elements.overlayHealth.textContent).toBe('0/6')
    expect(ui.elements.overlayShards.textContent).toBe('0/3')
  })

  it('keeps Tab focus inside the game-over dialog', () => {
    const ui = makeUi()
    const game = showFixture(ui, {
      inventory: [createItem('ember-shard-1'), createItem('ember-shard-2'), createItem('ember-shard-3')]
    })
    placePlayer(game, 0, 3)
    ui.renderGame()
    ui.elements.interactButton.click()

    const tab = (target, shiftKey = false) => {
      target.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey,
        bubbles: true,
        cancelable: true
      }))
    }

    expect(document.activeElement).toBe(ui.elements.newJourneyButton)
    tab(ui.elements.newJourneyButton)
    expect(document.activeElement).toBe(ui.elements.returnTitleButton)
    tab(ui.elements.returnTitleButton)
    expect(document.activeElement).toBe(ui.elements.newJourneyButton)
    tab(ui.elements.newJourneyButton, true)
    expect(document.activeElement).toBe(ui.elements.returnTitleButton)
  })

  it('starts a fresh game from the victory dialog', () => {
    const seedFactory = vi.fn(() => 202020)
    const ui = makeUi({ seedFactory })
    const game = showFixture(ui, {
      inventory: [createItem('ember-shard-1'), createItem('ember-shard-2'), createItem('ember-shard-3')]
    })
    placePlayer(game, 0, 3)
    ui.renderGame()
    ui.elements.interactButton.click()

    ui.elements.newJourneyButton.click()

    expect(seedFactory).toHaveBeenCalledTimes(1)
    expect(ui.game).not.toBe(game)
    expect(ui.game.status).toBe('playing')
    expect(ui.game.world.seed).toBe(202020)
    expect(ui.elements.gameOver.hidden).toBe(true)
    expect(ui.elements.gameOver.classList.contains('overlay--won')).toBe(false)
    expect(ui.elements.map.querySelectorAll('.tile')).toHaveLength(42)
    expect(ui.showingGame).toBe(true)
  })

  it('returns to the title screen from the dialog', () => {
    const ui = makeUi()
    const game = showFixture(ui, {
      inventory: [createItem('ember-shard-1'), createItem('ember-shard-2'), createItem('ember-shard-3')]
    })
    placePlayer(game, 0, 3)
    ui.renderGame()
    ui.elements.interactButton.click()

    ui.elements.returnTitleButton.click()

    expect(ui.game).toBeNull()
    expect(ui.showingWelcome).toBe(true)
    expect(ui.showingGame).toBe(false)
    expect(ui.elements.gameOver.hidden).toBe(true)
    expect(document.activeElement).toBe(ui.elements.startButton)
  })
})

describe('save and continue with mocked fetch', () => {
  beforeEach(() => {
    document.body.innerHTML = bodyHtml
    document.body.className = ''
    installFullscreenMock()
  })

  afterEach(() => {
    for (const ui of activeUis) ui.destroy()
    activeUis = []
  })

  it('loads a saved journey into the game screen', async () => {
    const savedGame = createTestGame()
    savedGame.move('north')
    savedGame.take()
    const snapshot = JSON.parse(JSON.stringify(savedGame.toJSON()))
    const fetchImpl = vi.fn().mockResolvedValue(response(snapshot))
    const ui = makeUi({ fetchImpl })

    ui.elements.continueButton.click()

    await vi.waitFor(() => expect(ui.showingGame).toBe(true))

    expect(fetchImpl).toHaveBeenCalledWith(SAVE_API_URL, {
      headers: { Accept: 'application/json' }
    })
    expect(ui.game).toBeInstanceOf(Game)
    expect(ui.game.world.seed).toBe(4242)
    expect(ui.game.player.location).toMatchObject({ row: 2, col: 0 })
    expect(ui.game.player.inventory.map((item) => item.id)).toEqual(['ember-shard-1'])
    expect(ui.game.log[0].text).toContain('return to the valley')
    expect(ui.elements.map.querySelectorAll('.tile')).toHaveLength(16)
    expect(ui.elements.inventoryList.querySelectorAll('.inventory-item')).toHaveLength(1)
    expect(ui.elements.continueButton.disabled).toBe(false)
  })

  it('explains that there is no save yet', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response({ error: 'none' }, { status: 404 }))
    const ui = makeUi({ fetchImpl })

    ui.elements.continueButton.click()

    await vi.waitFor(() => expect(ui.elements.continueButton.disabled).toBe(false))
    expect(ui.showingWelcome).toBe(true)
    expect(ui.elements.welcomeStatus.textContent).toContain('No saved journey yet')
    expect(ui.elements.welcomeStatus.classList.contains('welcome__status--info')).toBe(true)
  })

  it('shows an error when the save server fails with a server error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchImpl = vi.fn().mockResolvedValue(
      response({ error: 'Storage exploded' }, { status: 500 })
    )
    const ui = makeUi({ fetchImpl })

    await ui.loadSavedJourney()

    expect(ui.showingWelcome).toBe(true)
    expect(ui.elements.welcomeStatus.textContent).toContain('could not be restored')
    expect(ui.elements.welcomeStatus.classList.contains('welcome__status--error')).toBe(true)
  })

  it('treats a missing API as no save when browser storage is empty', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'))
    const ui = makeUi({ fetchImpl })

    await ui.loadSavedJourney()

    expect(ui.showingWelcome).toBe(true)
    expect(ui.elements.welcomeStatus.textContent).toContain('No saved journey yet')
    expect(ui.elements.welcomeStatus.classList.contains('welcome__status--info')).toBe(true)
  })

  it('falls back to browser storage when the save API is unavailable', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      response({ error: 'No API on this host' }, { status: 404 })
    )
    const ui = makeUi({ fetchImpl })
    const game = showFixture(ui)
    placePlayer(game, 2, 0)
    ui.renderGame()

    const saved = await ui.saveJourney()

    expect(saved).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(fetchImpl.mock.calls[0][0]).toBe(SAVE_API_URL)
    expect(JSON.parse(window.localStorage.getItem(BROWSER_SAVE_KEY))).toEqual(game.toJSON())
    expect(ui.elements.toast.textContent).toContain('saved in this browser')
    expect(ui.elements.toast.classList.contains('toast--success')).toBe(true)
  })

  it('continues a browser-stored journey when the server has no save', async () => {
    const savedGame = createTestGame()
    savedGame.move('north')
    savedGame.take()
    window.localStorage.setItem(
      BROWSER_SAVE_KEY,
      JSON.stringify(savedGame.toJSON())
    )
    const fetchImpl = vi.fn().mockResolvedValue(
      response({ error: 'No saved journey was found.' }, { status: 404 })
    )
    const ui = makeUi({ fetchImpl })

    const game = await ui.loadSavedJourney()

    expect(game).toBeInstanceOf(Game)
    expect(ui.showingGame).toBe(true)
    expect(game.world.seed).toBe(4242)
    expect(game.player.location).toMatchObject({ row: 2, col: 0 })
    expect(game.player.inventory.map((item) => item.id)).toEqual(['ember-shard-1'])
  })

  it('falls back to browser storage when the save request rejects', async () => {
    const savedGame = createTestGame()
    window.localStorage.setItem(BROWSER_SAVE_KEY, JSON.stringify(savedGame.toJSON()))
    const fetchImpl = vi.fn().mockRejectedValue(new Error('offline'))
    const ui = makeUi({ fetchImpl })

    const game = await ui.loadSavedJourney()

    expect(game).toBeInstanceOf(Game)
    expect(ui.showingGame).toBe(true)
    expect(ui.elements.map.querySelectorAll('.tile')).toHaveLength(16)
  })

  it('prefers a server save over an older browser save', async () => {
    const browserGame = createTestGame()
    browserGame.move('north')
    window.localStorage.setItem(
      BROWSER_SAVE_KEY,
      JSON.stringify(browserGame.toJSON())
    )
    const serverGame = createTestGame()
    const fetchImpl = vi.fn().mockResolvedValue(
      response(JSON.parse(JSON.stringify(serverGame.toJSON())))
    )
    const ui = makeUi({ fetchImpl })

    const game = await ui.loadSavedJourney()

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(game.player.location).toMatchObject({ row: 3, col: 0 })
    expect(ui.showingGame).toBe(true)
  })

  it('mocks the global fetch object for the default save transport', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ saved: true }))
    vi.stubGlobal('fetch', fetchMock)

    try {
      const ui = new GameUI({
        document,
        seedFactory: vi.fn(() => 482913),
        setTimeoutFn: vi.fn(),
        clearTimeoutFn: vi.fn()
      }).init()
      activeUis.push(ui)
      showFixture(ui)

      const saved = await ui.saveJourney()

      expect(saved).toBe(true)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(fetchMock.mock.calls[0][0]).toBe(SAVE_API_URL)
      expect(fetchMock.mock.calls[0][1].method).toBe('POST')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rejects a reachable but invalid save payload', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchImpl = vi.fn().mockResolvedValue(response({ version: 99 }))
    const ui = makeUi({ fetchImpl })

    await ui.loadSavedJourney()

    expect(ui.showingWelcome).toBe(true)
    expect(ui.game).toBeNull()
    expect(ui.elements.welcomeStatus.classList.contains('welcome__status--error')).toBe(true)
  })

  it('restores a won game and shows its dialog', async () => {
    const savedGame = createTestGame({
      inventory: [createItem('ember-shard-1'), createItem('ember-shard-2'), createItem('ember-shard-3')]
    })
    placePlayer(savedGame, 0, 3)
    savedGame.igniteBeacon()
    const fetchImpl = vi.fn().mockResolvedValue(
      response(JSON.parse(JSON.stringify(savedGame.toJSON())))
    )
    const ui = makeUi({ fetchImpl })

    ui.elements.continueButton.click()

    await vi.waitFor(() => expect(ui.showingGame).toBe(true))
    expect(ui.game.status).toBe('won')
    expect(ui.elements.gameOver.hidden).toBe(false)
    expect(ui.elements.gameOver.classList.contains('overlay--won')).toBe(true)
  })
})

describe('fullscreen in the UI', () => {
  beforeEach(() => {
    document.body.innerHTML = bodyHtml
    document.body.className = ''
    installFullscreenMock()
  })

  afterEach(() => {
    for (const ui of activeUis) ui.destroy()
    activeUis = []
  })

  it('enters and exits fullscreen from the topbar button', async () => {
    const ui = makeUi()

    ui.elements.fullscreenButton.click()

    await vi.waitFor(() =>
      expect(document.documentElement.requestFullscreen).toHaveBeenCalledTimes(1))
    expect(ui.fullscreen.isFullscreen).toBe(true)
    expect(ui.elements.fullscreenButton.textContent).toBe('Exit fullscreen')
    expect(ui.elements.fullscreenButton.getAttribute('aria-pressed')).toBe('true')
    expect(document.body.classList.contains('is-fullscreen')).toBe(true)

    ui.elements.fullscreenButton.click()

    await vi.waitFor(() => expect(document.exitFullscreen).toHaveBeenCalledTimes(1))
    expect(ui.elements.fullscreenButton.textContent).toBe('Enter fullscreen')
    expect(ui.elements.fullscreenButton.getAttribute('aria-pressed')).toBe('false')
    expect(document.body.classList.contains('is-fullscreen')).toBe(false)
  })

  it('reacts to a browser fullscreenchange event', () => {
    const ui = makeUi()
    fullscreenElement = document.documentElement
    document.dispatchEvent(new Event('fullscreenchange'))

    expect(ui.elements.fullscreenButton.textContent).toBe('Exit fullscreen')
    expect(document.body.classList.contains('is-fullscreen')).toBe(true)
  })

  it('reports a rejected fullscreen request as a toast', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    document.documentElement.requestFullscreen = vi.fn().mockRejectedValue(
      new Error('Fullscreen was blocked.')
    )
    const ui = makeUi()

    ui.elements.fullscreenButton.click()

    await vi.waitFor(() => expect(ui.elements.toast.hidden).toBe(false))
    expect(ui.elements.toast.textContent).toContain('Fullscreen was blocked.')
    expect(ui.elements.toast.classList.contains('toast--error')).toBe(true)
    expect(ui.elements.fullscreenButton.textContent).toBe('Enter fullscreen')
  })
})

describe('getAdjacentDirection', () => {
  const origin = { row: 2, col: 2 }

  it.each([
    [{ row: 1, col: 2 }, 'north'],
    [{ row: 3, col: 2 }, 'south'],
    [{ row: 2, col: 3 }, 'east'],
    [{ row: 2, col: 1 }, 'west']
  ])('finds the direction to %o', (target, expected) => {
    expect(getAdjacentDirection(origin, target)).toBe(expected)
  })

  it('returns null for non-adjacent, diagonal and missing targets', () => {
    expect(getAdjacentDirection(origin, origin)).toBeNull()
    expect(getAdjacentDirection(origin, { row: 1, col: 1 })).toBeNull()
    expect(getAdjacentDirection(origin, { row: 4, col: 2 })).toBeNull()
    expect(getAdjacentDirection(null, origin)).toBeNull()
    expect(getAdjacentDirection(origin, null)).toBeNull()
  })

  it('agrees with the direction helper used by tests', () => {
    const world = createTestGame().world
    const from = world.locationAt(1, 1)

    for (const { direction, location } of world.neighbors(from)) {
      expect(directionBetween(from, location)).toBe(direction)
      expect(getAdjacentDirection(from, location)).toBe(direction)
    }
  })
})
