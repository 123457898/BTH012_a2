import { describe, expect, it } from 'vitest'
import { createItem } from '../src/core/items.js'
import { Player } from '../src/core/player.js'

describe('Player', () => {
  it('has sensible defaults', () => {
    const player = new Player()

    expect(player.name).toBe('Wanderer')
    expect(player.health).toBe(6)
    expect(player.maxHealth).toBe(6)
    expect(player.inventory).toEqual([])
    expect(player.location).toBeNull()
    expect(player.isAlive).toBe(true)
    expect(player.attackPower).toBe(1)
  })

  it('validates health bounds', () => {
    expect(() => new Player({ maxHealth: 0 })).toThrow(TypeError)
    expect(() => new Player({ maxHealth: 5, health: -1 })).toThrow(RangeError)
    expect(() => new Player({ maxHealth: 5, health: 6 })).toThrow(RangeError)
    expect(() => new Player({ health: 2.5 })).toThrow(RangeError)
  })

  it('takes damage and clamps health at zero', () => {
    const player = new Player({ health: 3 })

    expect(player.takeDamage(2)).toBe(2)
    expect(player.health).toBe(1)
    expect(player.takeDamage(5)).toBe(1)
    expect(player.health).toBe(0)
    expect(player.isAlive).toBe(false)
  })

  it('heals and clamps health at the maximum', () => {
    const player = new Player({ health: 3 })

    expect(player.heal(2)).toBe(2)
    expect(player.health).toBe(5)
    expect(player.heal(5)).toBe(1)
    expect(player.health).toBe(6)
  })

  it('validates damage and healing amounts', () => {
    const player = new Player()

    expect(() => player.takeDamage(-1)).toThrow(TypeError)
    expect(() => player.takeDamage(1.5)).toThrow(TypeError)
    expect(() => player.heal(-1)).toThrow(TypeError)
    expect(() => player.heal(1.5)).toThrow(TypeError)
  })

  it('adds items and refuses duplicates', () => {
    const player = new Player()
    const shard = createItem('ember-shard-1')

    expect(player.addItem(shard)).toBe(shard)
    expect(player.inventory).toEqual([shard])
    expect(() => player.addItem(createItem('ember-shard-1'))).toThrow(Error)
  })

  it('rejects malformed items', () => {
    expect(() => new Player().addItem({ name: 'No id' })).toThrow(TypeError)
  })

  it('finds items by id, type and alias', () => {
    const player = new Player({ inventory: [createItem('sunblade'), createItem('meadowwort-1')] })

    expect(player.findItem('sunblade')?.id).toBe('sunblade')
    expect(player.findItem('sword')?.id).toBe('sunblade')
    expect(player.findItem('herb')?.id).toBe('meadowwort-1')
    expect(player.findItem('shard')).toBeNull()
    expect(player.hasItem('herb')).toBe(true)
    expect(player.hasItem('shard')).toBe(false)
  })

  it('removes an item by id or query and returns null when missing', () => {
    const player = new Player({ inventory: [createItem('meadowwort-1'), createItem('sunblade')] })

    expect(player.removeItem('sword')?.id).toBe('sunblade')
    expect(player.inventory.map((item) => item.id)).toEqual(['meadowwort-1'])
    expect(player.removeItem('herb')?.id).toBe('meadowwort-1')
    expect(player.inventory).toEqual([])
    expect(player.removeItem('herb')).toBeNull()
  })

  it('counts items by type', () => {
    const player = new Player({
      inventory: [
        createItem('ember-shard-1'),
        createItem('ember-shard-2'),
        createItem('sunblade')
      ]
    })

    expect(player.countType('shard')).toBe(2)
    expect(player.countType('weapon')).toBe(1)
    expect(player.countType('heal')).toBe(0)
  })

  it('adds weapon bonuses to attack power', () => {
    const player = new Player({ inventory: [createItem('sunblade')] })

    expect(player.attackPower).toBe(2)
  })

  it('moves to a location', () => {
    const player = new Player()
    const location = { row: 1, col: 2 }

    expect(player.moveTo(location)).toBe(player)
    expect(player.location).toBe(location)
  })

  it('serialises its state', () => {
    const player = new Player({
      name: 'Ari',
      health: 4,
      location: { row: 2, col: 1 },
      inventory: [createItem('ember-shard-1')]
    })

    expect(player.toJSON()).toEqual({
      name: 'Ari',
      health: 4,
      maxHealth: 6,
      location: { row: 2, col: 1 },
      inventory: ['ember-shard-1']
    })
  })

  it('serialises a null location', () => {
    expect(new Player().toJSON().location).toBeNull()
  })
})
