import { describe, expect, it, vi } from 'vitest'
import { Game } from '../src/core/game.js'
import { createItem, REQUIRED_SHARDS } from '../src/core/items.js'
import { Player } from '../src/core/player.js'
import { World } from '../src/core/world.js'
import { createTestGame, createTestWorld, placePlayer } from './helpers.js'

function withShards (count) {
  return Array.from({ length: count }, (_value, index) =>
    createItem(`ember-shard-${index + 1}`))
}

function atBeaconWithShards (count) {
  const game = createTestGame({ inventory: withShards(count) })
  placePlayer(game, 0, 3)
  return game
}

describe('Game setup and state machine', () => {
  it('starts in the welcome state before any command is accepted', () => {
    const game = new Game({ seed: 12345 })

    expect(game.status).toBe('welcome')
    expect(game.isPlaying).toBe(false)
    expect(game.isOver).toBe(false)
    expect(game.turns).toBe(0)
    expect(game.log).toEqual([])
    expect(game.player.location).toBe(game.world.startLocation)

    const result = game.executeCommand('look')

    expect(result.ok).toBe(false)
    expect(result.status).toBe('welcome')
    expect(result.message).toContain('has not started')
    expect(game.log).toEqual([])
  })

  it('starts on request, records the objective and becomes playable', () => {
    const game = new Game({ seed: 12345 })
    const result = game.start()

    expect(result.ok).toBe(true)
    expect(result.status).toBe('playing')
    expect(game.isPlaying).toBe(true)
    expect(game.log.length).toBeGreaterThanOrEqual(3)
    expect(game.log.some((entry) => entry.type === 'objective')).toBe(true)
    expect(game.log[1].text).toContain('Ember Shards')
  })

  it('refuses to start twice', () => {
    const game = createTestGame()

    const result = game.start()

    expect(result.ok).toBe(false)
    expect(result.message).toContain('already begun')
    expect(game.status).toBe('playing')
  })

  it('supports a fresh random map when no seed or world is supplied', () => {
    const game = new Game()

    expect(game.world).toBeInstanceOf(World)
    expect(game.status).toBe('welcome')
    expect(game.world.seed).toBeGreaterThanOrEqual(0)
  })

  it('puts a player without a location at the start camp', () => {
    const world = createTestWorld()
    const player = new Player()
    new Game({ world, player })

    expect(player.location).toBe(world.startLocation)
  })

  it('validates constructor arguments', () => {
    expect(() => new Game({ seed: 1, status: 'sleeping' })).toThrow(RangeError)
    expect(() => new Game({ seed: 1, turns: -1 })).toThrow(TypeError)
    expect(() => new Game({ seed: 1, turns: 1.5 })).toThrow(TypeError)
    expect(() => new Game({ seed: 1, world: {} })).toThrow(TypeError)
  })

  it('caps the log so a long game cannot grow without bound', () => {
    const game = createTestGame()

    for (let index = 0; index < 140; index += 1) {
      game.record(`Message ${index}`)
    }

    expect(game.log).toHaveLength(120)
    expect(game.log.at(-1).text).toBe('Message 139')
    expect(game.log[0].text).toBe('Message 20')
  })

  it('ignores empty log messages', () => {
    const game = createTestGame()
    const before = game.log.length

    expect(game.record('')).toBeNull()
    expect(game.record('   ')).toBeNull()
    expect(game.log).toHaveLength(before)
  })
})

describe('movement', () => {
  it('moves to an adjacent location, marks it and spends a turn', () => {
    const game = createTestGame()

    const result = game.move('north')

    expect(result.ok).toBe(true)
    expect(result.status).toBe('playing')
    expect(game.player.location).toBe(game.world.locationAt(2, 0))
    expect(game.world.locationAt(2, 0).visited).toBe(true)
    expect(game.turns).toBe(1)
    expect(game.log.at(-1).text).toContain('Sunlit Glade')
  })

  it('moves in every cardinal direction', () => {
    const game = createTestGame()

    placePlayer(game, 1, 1)
    expect(game.move('north').ok).toBe(true)
    expect(game.player.location).toBe(game.world.locationAt(0, 1))
    expect(game.move('east').ok).toBe(false)

    placePlayer(game, 1, 1)
    expect(game.move('south').ok).toBe(true)
    expect(game.player.location).toBe(game.world.locationAt(2, 1))

    placePlayer(game, 1, 1)
    expect(game.move('east').ok).toBe(true)
    expect(game.player.location).toBe(game.world.locationAt(1, 2))

    placePlayer(game, 1, 1)
    expect(game.move('west').ok).toBe(true)
    expect(game.player.location).toBe(game.world.locationAt(1, 0))
  })

  it('does not move beyond the edge of the map', () => {
    const game = createTestGame()

    const before = game.turns
    const result = game.move('west')

    expect(result.ok).toBe(false)
    expect(result.message).toContain('mist')
    expect(game.player.location).toBe(game.world.startLocation)
    expect(game.turns).toBe(before)
  })

  it('does not enter blocked terrain', () => {
    const game = createTestGame()
    placePlayer(game, 1, 2)

    const result = game.move('north')

    expect(result.ok).toBe(false)
    expect(result.message).toBe('Jagged Cliff blocks your path.')
    expect(game.player.location).toBe(game.world.locationAt(1, 2))
    expect(game.turns).toBe(0)
  })

  it('treats an unknown direction as no move', () => {
    const game = createTestGame()

    const result = game.move('sideways')

    expect(result.ok).toBe(false)
    expect(game.player.location).toBe(game.world.startLocation)
  })

  it('does not move after the game ends', () => {
    const game = atBeaconWithShards(3)
    game.igniteBeacon()

    const result = game.move('south')

    expect(result.ok).toBe(false)
    expect(result.status).toBe('won')
    expect(game.player.location).toBe(game.world.beaconLocation)
  })
})

describe('hazards and health', () => {
  it('applies a mire when the player enters it', () => {
    const game = createTestGame()
    placePlayer(game, 3, 1)

    const result = game.move('north')

    expect(result.ok).toBe(true)
    expect(result.type).toBe('danger')
    expect(game.player.health).toBe(5)
    expect(game.log.some((entry) => entry.text.includes('Drowning Mire'))).toBe(true)
  })

  it('lets a wraith ambush the player on entry', () => {
    const game = createTestGame()
    placePlayer(game, 1, 2)

    game.move('south')

    expect(game.player.location).toBe(game.world.locationAt(2, 2))
    expect(game.player.health).toBe(5)
    expect(game.world.locationAt(2, 2).hasLivingMonster()).toBe(true)
    expect(game.log.some((entry) => entry.text.includes('Gloom Wraith'))).toBe(true)
  })

  it('can kill the player with a hazard and switch to lost', () => {
    const game = createTestGame({ health: 1 })
    placePlayer(game, 3, 1)

    const result = game.move('north')

    expect(result.status).toBe('lost')
    expect(game.status).toBe('lost')
    expect(game.player.health).toBe(0)
    expect(game.player.isAlive).toBe(false)
    expect(game.checkLossCondition()).toBe(true)
    expect(game.log.at(-1).text).toContain('last ember')
  })

  it('refuses commands after a loss without changing the state', () => {
    const game = createTestGame({ health: 1 })
    placePlayer(game, 3, 1)
    game.move('north')
    const logLength = game.log.length
    const turns = game.turns

    const result = game.executeCommand('attack')

    expect(result).toEqual({
      ok: false,
      message: 'This journey is over. Begin a new one to play again.',
      type: 'info',
      status: 'lost'
    })
    expect(game.log).toHaveLength(logLength)
    expect(game.turns).toBe(turns)
  })

  it('applies hazards through applyHazards and reports outcomes', () => {
    const game = createTestGame()
    const wraithLocation = game.world.locationAt(2, 2)

    const results = game.applyHazards(wraithLocation)

    expect(results).toHaveLength(1)
    expect(results[0].damage).toBe(1)
    expect(game.player.health).toBe(5)
  })

  it('stops applying hazards once the player is dead', () => {
    const game = createTestGame({ health: 1 })
    const location = game.world.locationAt(2, 1)
    location.addHazard(
      game.world.locationAt(2, 2).hazards[0]
    )

    const results = game.applyHazards(location)

    expect(results).toHaveLength(1)
    expect(game.player.health).toBe(0)
  })
})

describe('taking items', () => {
  it('takes a shard with a loose query and spends a turn', () => {
    const game = createTestGame()
    placePlayer(game, 2, 0)

    const result = game.executeCommand('take shard')

    expect(result.ok).toBe(true)
    expect(result.type).toBe('success')
    expect(game.player.inventory.map((item) => item.id)).toEqual(['ember-shard-1'])
    expect(game.world.locationAt(2, 0).items).toEqual([])
    expect(game.turns).toBe(1)
    expect(game.log.at(-1).text).toBe('You take the Ember Shard.')
  })

  it('takes the first item when no query is given', () => {
    const game = createTestGame()
    placePlayer(game, 1, 0)

    const result = game.take()

    expect(result.ok).toBe(true)
    expect(game.player.inventory.map((item) => item.id)).toEqual(['meadowwort-1'])
  })

  it('fails when there is nothing to take', () => {
    const game = createTestGame()
    placePlayer(game, 3, 1)

    const result = game.take()

    expect(result.ok).toBe(false)
    expect(result.message).toBe('There is nothing here to take.')
    expect(game.turns).toBe(0)
  })

  it('fails when the named item is not at this location', () => {
    const game = createTestGame()
    placePlayer(game, 2, 0)

    const result = game.take('sword')

    expect(result.ok).toBe(false)
    expect(result.message).toContain('no "sword"')
    expect(game.world.locationAt(2, 0).items).toHaveLength(1)
  })

  it('announces when the third shard is collected', () => {
    const game = createTestGame({ inventory: withShards(2) })
    placePlayer(game, 0, 0)

    game.take('shard')

    expect(game.shardCount).toBe(REQUIRED_SHARDS)
    expect(game.log.some((entry) =>
      entry.text.includes('All three Ember Shards are yours')
    )).toBe(true)
  })
})

describe('using items', () => {
  it('heals with a herb and consumes it', () => {
    const game = createTestGame({
      health: 3,
      inventory: [createItem('meadowwort-1')]
    })
    placePlayer(game, 3, 1)

    const result = game.useItem('herb')

    expect(result.ok).toBe(true)
    expect(game.player.health).toBe(5)
    expect(game.player.inventory).toEqual([])
    expect(game.turns).toBe(1)
    expect(result.message).toContain('recover 2 health')
  })

  it('does not consume a herb at full health', () => {
    const game = createTestGame({ inventory: [createItem('meadowwort-1')] })

    const result = game.useItem('herb')

    expect(result.ok).toBe(false)
    expect(result.message).toContain('perfect health')
    expect(game.player.inventory.map((item) => item.id)).toEqual(['meadowwort-1'])
    expect(game.turns).toBe(0)
  })

  it('fails on an empty query or unknown item', () => {
    const game = createTestGame({ inventory: [createItem('sunblade')] })

    expect(game.useItem('')).toMatchObject({
      ok: false,
      message: 'Use what? Try "use ember shard" or "use meadowwort".'
    })
    expect(game.useItem('potion')).toMatchObject({
      ok: false,
      message: 'You are not carrying anything called "potion".'
    })
  })

  it('uses the blade action without consuming it', () => {
    const game = createTestGame({ inventory: [createItem('sunblade')] })

    const result = game.useItem('sword')

    expect(result.ok).toBe(true)
    expect(result.message).toContain('2 damage')
    expect(game.player.inventory.map((item) => item.id)).toEqual(['sunblade'])
    expect(game.turns).toBe(1)
  })

  it('fails for an item with no use action', () => {
    const game = createTestGame({
      inventory: [{ id: 'stone', name: 'Stone', type: 'misc', hasAction: () => false }]
    })

    expect(game.useItem('stone')).toMatchObject({
      ok: false,
      message: 'Stone has no use here.'
    })
  })

  it('does not ignite a shard away from the Beacon', () => {
    const game = createTestGame({ inventory: withShards(3) })

    const result = game.useItem('ember shard')

    expect(result.ok).toBe(false)
    expect(result.status).toBe('playing')
    expect(game.beaconLit).toBe(false)
    expect(game.turns).toBe(0)
  })

  it('ignites the Beacon by using a shard while standing there with all three', () => {
    const game = atBeaconWithShards(3)

    const result = game.useItem('shard')

    expect(result.ok).toBe(true)
    expect(result.status).toBe('won')
    expect(game.status).toBe('won')
    expect(game.beaconLit).toBe(true)
    expect(game.checkWinCondition()).toBe(true)
    expect(game.checkLossCondition()).toBe(false)
    expect(game.turns).toBe(1)
    expect(game.log.at(-1).type).toBe('victory')
    expect(game.player.inventory).toHaveLength(3)
  })
})

describe('combat', () => {
  it('fails with nothing to fight and spends no turn', () => {
    const game = createTestGame()

    const result = game.attack()

    expect(result.ok).toBe(false)
    expect(result.message).toBe('There is nothing here to fight.')
    expect(game.turns).toBe(0)
  })

  it('fights a wraith over two turns and removes it when defeated', () => {
    const game = createTestGame()
    placePlayer(game, 2, 2)

    const first = game.attack()

    expect(first.ok).toBe(true)
    expect(first.type).toBe('combat')
    expect(game.world.locationAt(2, 2).hazards[0].hp).toBe(1)
    expect(game.player.health).toBe(5)
    expect(game.turns).toBe(1)

    const second = game.attack()

    expect(second.ok).toBe(true)
    expect(second.type).toBe('success')
    expect(game.world.locationAt(2, 2).hazards).toEqual([])
    expect(game.player.health).toBe(5)
    expect(game.turns).toBe(2)
    expect(game.log.some((entry) => entry.text.includes('dissolves'))).toBe(true)
  })

  it('kills a wraith in one strike with the Sunforged Blade', () => {
    const game = createTestGame({ inventory: [createItem('sunblade')] })
    placePlayer(game, 1, 2)
    game.move('south')

    const result = game.attack()

    expect(result.damage).toBe(2)
    expect(game.world.locationAt(2, 2).hazards).toEqual([])
    expect(game.player.health).toBe(5)
  })

  it('lets a monster kill the player with its counterattack', () => {
    const game = createTestGame({ health: 1 })
    placePlayer(game, 2, 2)

    const result = game.attack()

    expect(result.status).toBe('lost')
    expect(game.player.health).toBe(0)
    expect(game.world.locationAt(2, 2).hasLivingMonster()).toBe(true)
    expect(game.log.some((entry) => entry.text.includes('last ember'))).toBe(true)
  })

  it('fails to attack once the monster is gone', () => {
    const game = createTestGame()
    placePlayer(game, 2, 2)
    game.attack()
    game.attack()

    const result = game.attack()

    expect(result.ok).toBe(false)
    expect(result.message).toBe('There is nothing here to fight.')
  })
})

describe('igniting the Beacon and winning', () => {
  it('fails away from the Beacon', () => {
    const game = createTestGame({ inventory: withShards(3) })

    const result = game.igniteBeacon()

    expect(result.ok).toBe(false)
    expect(result.message).toContain('no brazier here')
    expect(game.beaconLit).toBe(false)
    expect(game.turns).toBe(0)
  })

  it('explains how many shards are still missing', () => {
    const game = atBeaconWithShards(2)

    const result = game.igniteBeacon()

    expect(result.ok).toBe(false)
    expect(result.message).toBe('The great brazier is cold. It still needs 1 Ember Shard.')
    expect(game.status).toBe('playing')
  })

  it('wins when all three shards are used at the Beacon', () => {
    const game = atBeaconWithShards(3)

    const result = game.executeCommand('ignite')

    expect(result.ok).toBe(true)
    expect(result.status).toBe('won')
    expect(game.status).toBe('won')
    expect(game.beaconLit).toBe(true)
    expect(game.isOver).toBe(true)
    expect(game.turns).toBe(1)
    expect(game.log.at(-1)).toMatchObject({ type: 'victory' })
  })

  it('turns the arrival hint into an ignite hint at the Beacon', () => {
    const game = createTestGame({ inventory: withShards(3) })
    placePlayer(game, 1, 3)

    game.move('north')

    expect(game.player.location).toBe(game.world.beaconLocation)
    expect(game.log.at(-1).text).toContain('Use an Ember Shard here')
    expect(game.status).toBe('playing')
  })

  it('refuses commands after a win', () => {
    const game = atBeaconWithShards(3)
    game.igniteBeacon()
    const logLength = game.log.length

    const result = game.executeCommand('ignite')

    expect(result.ok).toBe(false)
    expect(result.status).toBe('won')
    expect(game.log).toHaveLength(logLength)
  })

  it('reports winning and losing conditions separately', () => {
    const game = atBeaconWithShards(3)

    expect(game.checkWinCondition()).toBe(false)
    game.igniteBeacon()
    expect(game.checkWinCondition()).toBe(true)
    expect(game.checkLossCondition()).toBe(false)
  })
})

describe('interact', () => {
  it('takes an item first when one is present', () => {
    const game = createTestGame()
    placePlayer(game, 2, 0)

    const result = game.interact()

    expect(result.ok).toBe(true)
    expect(game.player.inventory.map((item) => item.id)).toEqual(['ember-shard-1'])
  })

  it('attacks a monster when there is no item', () => {
    const game = createTestGame()
    placePlayer(game, 2, 2)

    const result = game.interact()

    expect(result.ok).toBe(true)
    expect(game.world.locationAt(2, 2).hazards[0].hp).toBe(1)
    expect(game.player.health).toBe(5)
  })

  it('ignites the Beacon when all three shards are carried', () => {
    const game = atBeaconWithShards(3)

    const result = game.interact()

    expect(result.ok).toBe(true)
    expect(result.status).toBe('won')
    expect(game.beaconLit).toBe(true)
  })

  it('tries to ignite at the Beacon, explaining what is missing', () => {
    const game = createTestGame()
    placePlayer(game, 0, 3)

    const result = game.interact()

    expect(result.ok).toBe(false)
    expect(result.message).toContain('still needs 3 Ember Shards')
  })

  it('looks around at an empty location without spending a turn', () => {
    const game = createTestGame()
    placePlayer(game, 3, 1)

    const result = game.interact()

    expect(result.ok).toBe(true)
    expect(result.message).toContain('Test terrain at 3,1.')
    expect(game.turns).toBe(0)
  })
})

describe('observing and commands', () => {
  it('looks at the current location including items and hazards', () => {
    const game = createTestGame()

    expect(game.executeCommand('look').message).toContain('Base Camp')

    placePlayer(game, 2, 0)
    expect(game.executeCommand('look').message).toContain('You see Ember Shard here.')

    placePlayer(game, 2, 1)
    expect(game.executeCommand('look').message).toContain('Danger: Drowning Mire.')

    placePlayer(game, 2, 2)
    expect(game.executeCommand('look').message).toContain('A Gloom Wraith lurks here')
  })

  it('describes the Beacon state in look output', () => {
    const game = createTestGame()
    placePlayer(game, 0, 3)
    expect(game.describeLocation()).toContain('It needs 3 Ember Shards (0/3).')

    const ready = atBeaconWithShards(3)
    expect(ready.describeLocation()).toContain('The brazier is ready.')
  })

  it('describes an empty and a full pack', () => {
    const game = createTestGame()
    expect(game.describeInventory()).toBe('Your pack is empty.')

    placePlayer(game, 1, 0)
    game.take()
    expect(game.describeInventory()).toContain('Your pack holds:')
    expect(game.describeInventory()).toContain('Meadowwort')
  })

  it('describes health, shards and turns', () => {
    const game = createTestGame({ inventory: withShards(2) })
    expect(game.describeStatus()).toBe('Health 6/6. Ember Shards 2/3. Turns 0.')
  })

  it('answers help, inventory and status commands', () => {
    const game = createTestGame()

    expect(game.executeCommand('help').message).toContain('take [item]')
    expect(game.executeCommand('inventory').message).toBe('Your pack is empty.')
    expect(game.executeCommand('status').message).toContain('Health 6/6.')
  })

  it('explains an unknown command in the journal', () => {
    const game = createTestGame()

    const result = game.executeCommand('dance')

    expect(result.ok).toBe(false)
    expect(result.message).toContain('I do not understand "dance"')
    expect(game.log.at(-1).type).toBe('hint')
  })

  it('returns an empty result for an empty command and does not log it', () => {
    const game = createTestGame()
    const before = game.log.length

    const result = game.executeCommand('   ')

    expect(result).toEqual({
      ok: false,
      message: '',
      type: 'empty',
      status: 'playing'
    })
    expect(game.log).toHaveLength(before)
    expect(game.turns).toBe(0)
  })

  it('supports parser aliases through executeCommand', () => {
    const game = createTestGame()

    expect(game.executeCommand('go north').ok).toBe(true)
    expect(game.player.location).toBe(game.world.locationAt(2, 0))
    expect(game.executeCommand('pick up ember shard').ok).toBe(true)
    expect(game.player.inventory).toHaveLength(1)
    expect(game.executeCommand('pack').message).toContain('Ember Shard')
  })
})

describe('status summary', () => {
  it('summarises a fresh game', () => {
    const game = createTestGame({ inventory: withShards(1) })
    placePlayer(game, 3, 1)
    game.turns = 4

    expect(game.getStatusSummary()).toEqual({
      status: 'playing',
      seed: 4242,
      health: 6,
      maxHealth: 6,
      shards: 1,
      requiredShards: 3,
      turns: 4,
      atBeacon: false,
      beaconLit: false,
      canIgnite: false
    })
  })

  it('flags when the Beacon can be ignited', () => {
    const game = atBeaconWithShards(3)
    const summary = game.getStatusSummary()

    expect(summary.atBeacon).toBe(true)
    expect(summary.canIgnite).toBe(true)
    expect(summary.shards).toBe(3)
  })

  it('updates the summary after winning', () => {
    const game = atBeaconWithShards(3)
    game.igniteBeacon()
    const summary = game.getStatusSummary()

    expect(summary.status).toBe('won')
    expect(summary.beaconLit).toBe(true)
    expect(summary.canIgnite).toBe(false)
  })
})

describe('Game serialisation', () => {
  function playSome () {
    const game = createTestGame()
    placePlayer(game, 3, 0)
    game.move('north')
    game.take('shard')
    game.move('east')
    return game
  }

  it('round-trips all gameplay state through JSON', () => {
    const game = playSome()
    const snapshot = JSON.parse(JSON.stringify(game.toJSON()))
    const restored = Game.fromJSON(snapshot)

    expect(restored).toBeInstanceOf(Game)
    expect(restored).not.toBe(game)
    expect(restored.status).toBe('playing')
    expect(restored.turns).toBe(game.turns)
    expect(restored.beaconLit).toBe(false)
    expect(restored.player.health).toBe(5)
    expect(restored.player.location.row).toBe(2)
    expect(restored.player.location.col).toBe(1)
    expect(restored.player.inventory.map((item) => item.id)).toEqual(['ember-shard-1'])
    expect(restored.world.locationAt(2, 0).items).toEqual([])
    expect(restored.world.locationAt(2, 0).visited).toBe(true)
    expect(restored.world.locationAt(2, 1).hazards[0].type).toBe('mire')
    expect(restored.world.seed).toBe(game.world.seed)
    expect(restored.log).toHaveLength(1)
    expect(restored.log[0].text).toContain('return to the valley')
  })

  it('continues playing after being restored', () => {
    const game = playSome()
    const restored = Game.fromJSON(JSON.stringify(game.toJSON()))

    const result = restored.move('east')

    expect(result.ok).toBe(true)
    expect(restored.player.health).toBe(4)
    expect(restored.player.location).toBe(restored.world.locationAt(2, 2))
  })

  it('round-trips a won game', () => {
    const game = atBeaconWithShards(3)
    game.igniteBeacon()

    const restored = Game.fromJSON(game.toJSON())

    expect(restored.status).toBe('won')
    expect(restored.beaconLit).toBe(true)
    expect(restored.checkWinCondition()).toBe(true)
    expect(restored.player.location).toBe(restored.world.beaconLocation)
  })

  it('restores a monster at its saved health', () => {
    const game = createTestGame()
    placePlayer(game, 2, 2)
    game.attack()
    const restored = Game.fromJSON(game.toJSON())
    const wraith = restored.world.locationAt(2, 2).hazards[0]

    expect(wraith.hp).toBe(1)
    expect(wraith.isMonster).toBe(true)
    expect(restored.player.health).toBe(5)
  })

  it('rejects invalid snapshots', () => {
    const valid = createTestGame().toJSON()

    expect(() => Game.fromJSON(null)).toThrow(TypeError)
    expect(() => Game.fromJSON('not json')).toThrow()
    expect(() => Game.fromJSON({ ...valid, version: 2 })).toThrow(RangeError)
    expect(() => Game.fromJSON({ ...valid, status: 'welcome' })).toThrow(RangeError)
    expect(() => Game.fromJSON({ ...valid, status: 'sleeping' })).toThrow(RangeError)
    expect(() => Game.fromJSON({ ...valid, world: null })).toThrow(TypeError)
    expect(() => Game.fromJSON({ ...valid, player: null })).toThrow(TypeError)
    expect(() => Game.fromJSON({ ...valid, turns: -1 })).toThrow(TypeError)

    const badLocation = structuredClone(valid)
    badLocation.player.location = { row: 99, col: 99 }
    expect(() => Game.fromJSON(badLocation)).toThrow(RangeError)

    const noLocation = structuredClone(valid)
    delete noLocation.player.location
    expect(() => Game.fromJSON(noLocation)).toThrow(TypeError)

    const badInventory = structuredClone(valid)
    badInventory.player.inventory = ['not-an-item']
    expect(() => Game.fromJSON(badInventory)).toThrow(RangeError)

    const badHealth = structuredClone(valid)
    badHealth.player.health = 99
    expect(() => Game.fromJSON(badHealth)).toThrow(RangeError)

    const badWorld = structuredClone(valid)
    badWorld.world.locations[0][0].terrain = 'lava'
    expect(() => Game.fromJSON(badWorld)).toThrow(RangeError)
  })
})

describe('useItem errors', () => {
  it('throws when a custom item action returns a non-object', () => {
    const game = createTestGame({
      inventory: [{
        id: 'broken',
        name: 'Broken Thing',
        type: 'misc',
        hasAction: () => true,
        use: () => 'nope'
      }]
    })

    expect(() => game.useItem('broken')).toThrow(TypeError)
  })
})

describe('ensurePlaying', () => {
  it('returns null while playing and a result otherwise', () => {
    const game = createTestGame()

    expect(game.ensurePlaying()).toBeNull()
    game.status = 'won'
    expect(game.ensurePlaying()).toMatchObject({ ok: false, status: 'won' })
  })
})

describe('item use failure callback', () => {
  it('calls game methods through the arrow action context', () => {
    const game = createTestGame()
    const spy = vi.spyOn(game, 'igniteBeacon')
    game.player.addItem(createItem('ember-shard-1'))

    game.useItem('shard')

    expect(spy).toHaveBeenCalledTimes(1)
  })
})
