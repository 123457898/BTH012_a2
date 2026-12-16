import { describe, expect, it, vi } from 'vitest'
import {
  createItem,
  Item,
  ITEM_IDS,
  matchesItem,
  normalizeItemQuery,
  REQUIRED_SHARDS
} from '../src/core/items.js'
import { Player } from '../src/core/player.js'

describe('item catalogue', () => {
  it('contains three shards, one blade and two herbs', () => {
    const items = ITEM_IDS.map((id) => createItem(id))

    expect(items.filter((item) => item.type === 'shard')).toHaveLength(REQUIRED_SHARDS)
    expect(items.filter((item) => item.type === 'weapon')).toHaveLength(1)
    expect(items.filter((item) => item.type === 'heal')).toHaveLength(2)
  })

  it('gives every catalogue item a unique id', () => {
    expect(new Set(ITEM_IDS).size).toBe(ITEM_IDS.length)
  })

  it('creates a new instance each time', () => {
    const first = createItem('sunblade')
    const second = createItem('sunblade')

    expect(first).not.toBe(second)
    expect(first).toEqual(second)
  })

  it('rejects unknown ids', () => {
    expect(() => createItem('mystery-box')).toThrow(RangeError)
  })

  it('uses arrow functions for every item action', () => {
    for (const id of ITEM_IDS) {
      const item = createItem(id)

      for (const name of item.actionNames) {
        expect(typeof item.actions[name]).toBe('function')
        expect(item.actions[name].prototype).toBeUndefined()
      }
    }
  })
})

describe('Item', () => {
  it('exposes its properties and action names', () => {
    const item = createItem('ember-shard-1')

    expect(item.id).toBe('ember-shard-1')
    expect(item.name).toBe('Ember Shard')
    expect(item.type).toBe('shard')
    expect(item.actionNames).toEqual(['use'])
    expect(item.hasAction('use')).toBe(true)
    expect(item.hasAction('dance')).toBe(false)
  })

  it('validates the required fields', () => {
    expect(() => new Item({ id: '', name: 'x' })).toThrow(TypeError)
    expect(() => new Item({ id: 'x', name: ' ' })).toThrow(TypeError)
    expect(() => new Item({ id: 'x', name: 'X', actions: [] })).toThrow(TypeError)
  })

  it('returns a friendly failure for an unknown action', () => {
    const item = createItem('sunblade')

    expect(item.use('dance', {})).toEqual({
      ok: false,
      message: 'Sunforged Blade cannot be used that way.',
      handled: false
    })
  })

  it('serialises to its id', () => {
    expect(createItem('meadowwort-1').toJSON()).toEqual({ id: 'meadowwort-1' })
  })
})

describe('item use actions', () => {
  it('lets an Ember Shard delegate to game.igniteBeacon', () => {
    const game = {
      igniteBeacon: vi.fn(() => ({ ok: true, message: 'Lit', status: 'won' }))
    }
    const result = createItem('ember-shard-1').use('use', { game })

    expect(game.igniteBeacon).toHaveBeenCalledTimes(1)
    expect(result).toEqual({
      ok: true,
      message: 'Lit',
      status: 'won',
      handled: true
    })
  })

  it('heals two health with Meadowwort and asks to be consumed', () => {
    const player = new Player({ health: 3 })
    const result = createItem('meadowwort-1').use('use', { player })

    expect(player.health).toBe(5)
    expect(result.ok).toBe(true)
    expect(result.consume).toBe(true)
    expect(result.message).toContain('recover 2 health')
  })

  it('does not consume Meadowwort at full health', () => {
    const player = new Player({ health: 6 })
    const result = createItem('meadowwort-1').use('use', { player })

    expect(player.health).toBe(6)
    expect(result.ok).toBe(false)
    expect(result.consume).toBe(false)
    expect(result.message).toContain('perfect health')
  })

  it('describes the blade damage bonus', () => {
    const player = new Player({ inventory: [createItem('sunblade')] })
    const result = createItem('sunblade').use('use', { player })

    expect(result.ok).toBe(true)
    expect(result.consume).toBe(false)
    expect(result.message).toContain('2 damage')
  })
})

describe('item matching', () => {
  it('normalises case, underscores and extra spaces', () => {
    expect(normalizeItemQuery('  EMBER__SHARD  ')).toBe('ember shard')
  })

  it('matches a shard by id, name, type or alias', () => {
    const shard = createItem('ember-shard-2')

    expect(matchesItem(shard, 'ember-shard-2')).toBe(true)
    expect(matchesItem(shard, 'ember shard')).toBe(true)
    expect(matchesItem(shard, 'shard')).toBe(true)
    expect(matchesItem(shard, 'crystal')).toBe(true)
  })

  it('matches the blade by its common names', () => {
    const blade = createItem('sunblade')

    expect(matchesItem(blade, 'sunblade')).toBe(true)
    expect(matchesItem(blade, 'sword')).toBe(true)
    expect(matchesItem(blade, 'weapon')).toBe(true)
    expect(matchesItem(blade, 'herb')).toBe(false)
  })

  it('matches the herb by "herb"', () => {
    expect(matchesItem(createItem('meadowwort-2'), 'herb')).toBe(true)
  })

  it('matches an empty query and rejects a missing item', () => {
    expect(matchesItem(createItem('sunblade'), '')).toBe(true)
    expect(matchesItem(null, 'sword')).toBe(false)
  })
})
