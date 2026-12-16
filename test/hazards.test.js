import { describe, expect, it } from 'vitest'
import {
  createHazard,
  HAZARD_TYPES,
  Hazard
} from '../src/core/hazards.js'
import { Player } from '../src/core/player.js'

describe('hazard catalogue', () => {
  it('contains mire and wraith definitions', () => {
    expect(HAZARD_TYPES.slice().sort()).toEqual(['mire', 'wraith'])
  })

  it('creates a non-monster mire with unique instance ids', () => {
    const first = createHazard('mire', { id: 'mire-1' })
    const second = createHazard('mire', { id: 'mire-2' })

    expect(first.id).toBe('mire-1')
    expect(second.id).toBe('mire-2')
    expect(first.isMonster).toBe(false)
    expect(first.damage).toBe(1)
  })

  it('creates a wraith with two health', () => {
    const wraith = createHazard('wraith', { id: 'wraith-1' })

    expect(wraith.isMonster).toBe(true)
    expect(wraith.hp).toBe(2)
    expect(wraith.maxHp).toBe(2)
    expect(wraith.damage).toBe(1)
  })

  it('accepts a health override for restoring a saved monster', () => {
    expect(createHazard('wraith', { id: 'wraith-1', hp: 1 }).hp).toBe(1)
    expect(createHazard('wraith', { id: 'wraith-1', hp: 0 }).isDefeated).toBe(true)
  })

  it('rejects unknown hazard types', () => {
    expect(() => createHazard('dragon')).toThrow(RangeError)
  })
})

describe('Hazard', () => {
  it('applies a mire to a player', () => {
    const player = new Player({ health: 5 })
    const mire = createHazard('mire', { id: 'mire-1' })
    const result = mire.apply({ player })

    expect(player.health).toBe(4)
    expect(result.damage).toBe(1)
    expect(result.message).toContain('lose 1 health')
  })

  it('applies a wraith as a monster attack', () => {
    const player = new Player({ health: 5 })
    const wraith = createHazard('wraith', { id: 'wraith-1' })
    const result = wraith.apply({ player })

    expect(player.health).toBe(4)
    expect(result.damage).toBe(1)
    expect(result.message).toContain('Gloom Wraith')
  })

  it('deals damage to a monster and reports the amount actually dealt', () => {
    const wraith = createHazard('wraith', { id: 'wraith-1' })

    expect(wraith.takeDamage(1)).toBe(1)
    expect(wraith.hp).toBe(1)
    expect(wraith.takeDamage(5)).toBe(1)
    expect(wraith.hp).toBe(0)
    expect(wraith.isDefeated).toBe(true)
  })

  it('does not let a non-monster take damage', () => {
    const mire = createHazard('mire', { id: 'mire-1' })

    expect(mire.takeDamage(2)).toBe(0)
    expect(mire.hp).toBe(0)
    expect(mire.isDefeated).toBe(false)
  })

  it('does nothing when a defeated monster is applied', () => {
    const player = new Player({ health: 5 })
    const wraith = createHazard('wraith', { id: 'wraith-1' })
    wraith.takeDamage(2)

    const result = wraith.apply({ player })

    expect(player.health).toBe(5)
    expect(result).toEqual({ damage: 0, message: '' })
  })

  it('returns an empty result when there is no effect function', () => {
    const hazard = new Hazard({ id: 'trap', type: 'trap', name: 'Trap' })

    expect(hazard.apply({ player: new Player() })).toEqual({ damage: 0, message: '' })
  })

  it('validates its constructor inputs', () => {
    expect(() => new Hazard({ id: '', type: 'x', name: 'X' })).toThrow(TypeError)
    expect(() => new Hazard({ id: 'x', type: '', name: 'X' })).toThrow(TypeError)
    expect(() => new Hazard({ id: 'x', type: 'x', name: '' })).toThrow(TypeError)
    expect(() => new Hazard({ id: 'x', type: 'x', name: 'X', damage: -1 })).toThrow(TypeError)
    expect(() => new Hazard({ id: 'x', type: 'x', name: 'X', effect: 'boom' })).toThrow(TypeError)
    expect(() => new Hazard({ id: 'x', type: 'x', name: 'X', kind: 'monster', maxHp: 0 })).toThrow(RangeError)
    expect(() => new Hazard({
      id: 'x',
      type: 'x',
      name: 'X',
      kind: 'monster',
      maxHp: 2,
      hp: 3
    })).toThrow(RangeError)
  })

  it('validates damage amounts', () => {
    const wraith = createHazard('wraith', { id: 'wraith-1' })

    expect(() => wraith.takeDamage(-1)).toThrow(TypeError)
    expect(() => wraith.takeDamage(1.5)).toThrow(TypeError)
  })

  it('serialises only the data needed to restore it', () => {
    const wraith = createHazard('wraith', { id: 'wraith-7', hp: 1 })

    expect(wraith.toJSON()).toEqual({ id: 'wraith-7', type: 'wraith', hp: 1 })
  })
})
