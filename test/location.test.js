import { describe, expect, it } from 'vitest'
import { createItem } from '../src/core/items.js'
import { createHazard } from '../src/core/hazards.js'
import { Location } from '../src/core/location.js'

describe('Location', () => {
  it('stores coordinates, terrain and description', () => {
    const location = new Location({ row: 2, col: 3, terrain: 'forest', description: 'Tall pines.' })

    expect(location.row).toBe(2)
    expect(location.col).toBe(3)
    expect(location.terrain).toBe('forest')
    expect(location.description).toBe('Tall pines.')
    expect(location.key).toBe('2,3')
    expect(location.isWalkable).toBe(true)
    expect(location.visited).toBe(false)
  })

  it('rejects invalid coordinates', () => {
    expect(() => new Location({ row: -1, col: 0 })).toThrow(TypeError)
    expect(() => new Location({ row: 0, col: 1.5 })).toThrow(TypeError)
  })

  it('tracks blocked terrain', () => {
    const location = new Location({ row: 0, col: 0, terrain: 'water', blocked: true })

    expect(location.isWalkable).toBe(false)
  })

  it('adds items and finds them by id or loose query', () => {
    const location = new Location({ row: 0, col: 0 })
    const shard = createItem('ember-shard-1')

    location.addItem(shard)

    expect(location.findItem('ember-shard-1')).toBe(shard)
    expect(location.findItem('shard')).toBe(shard)
    expect(location.findItem('sword')).toBeNull()
  })

  it('does not allow two items with the same id', () => {
    const location = new Location({ row: 0, col: 0 })
    location.addItem(createItem('sunblade'))

    expect(() => location.addItem(createItem('sunblade'))).toThrow(Error)
  })

  it('rejects malformed items', () => {
    const location = new Location({ row: 0, col: 0 })

    expect(() => location.addItem({ name: 'No id' })).toThrow(TypeError)
  })

  it('removes an item by id and returns null when it is missing', () => {
    const location = new Location({ row: 0, col: 0 })
    const herb = createItem('meadowwort-1')
    location.addItem(herb)

    expect(location.removeItem('meadowwort-1')).toBe(herb)
    expect(location.items).toEqual([])
    expect(location.removeItem('meadowwort-1')).toBeNull()
  })

  it('adds hazards with unique ids and exposes living monsters', () => {
    const location = new Location({ row: 0, col: 0 })
    const mire = createHazard('mire', { id: 'mire-1' })
    const wraith = createHazard('wraith', { id: 'wraith-1' })

    location.addHazard(mire)
    location.addHazard(wraith)

    expect(location.getMonsters()).toEqual([wraith])
    expect(location.hasLivingMonster()).toBe(true)
    expect(location.hazards).toHaveLength(2)
  })

  it('does not report a defeated monster as living', () => {
    const location = new Location({ row: 0, col: 0 })
    const wraith = createHazard('wraith', { id: 'wraith-1' })
    location.addHazard(wraith)
    wraith.takeDamage(2)

    expect(location.getMonsters()).toEqual([])
    expect(location.hasLivingMonster()).toBe(false)
  })

  it('rejects duplicate hazard ids and malformed hazards', () => {
    const location = new Location({ row: 0, col: 0 })
    location.addHazard(createHazard('mire', { id: 'mire-1' }))

    expect(() => location.addHazard(createHazard('mire', { id: 'mire-1' }))).toThrow(Error)
    expect(() => location.addHazard({ name: 'No id' })).toThrow(TypeError)
  })

  it('removes a hazard by id', () => {
    const location = new Location({ row: 0, col: 0 })
    const wraith = createHazard('wraith', { id: 'wraith-1' })
    location.addHazard(wraith)

    expect(location.removeHazard('wraith-1')).toBe(wraith)
    expect(location.removeHazard('wraith-1')).toBeNull()
  })

  it('can be marked as visited', () => {
    const location = new Location({ row: 0, col: 0 })

    expect(location.markVisited()).toBe(location)
    expect(location.visited).toBe(true)
  })

  it('serialises its contents by id and type', () => {
    const location = new Location({ row: 1, col: 2, terrain: 'ruins', description: 'Old stones.' })
    location.addItem(createItem('ember-shard-1'))
    location.addHazard(createHazard('wraith', { id: 'wraith-1' }))
    location.addHazard(createHazard('mire', { id: 'mire-1' }))
    location.markVisited()

    expect(location.toJSON()).toEqual({
      terrain: 'ruins',
      description: 'Old stones.',
      blocked: false,
      visited: true,
      items: ['ember-shard-1'],
      hazards: [
        { id: 'wraith-1', type: 'wraith', hp: 2 },
        { id: 'mire-1', type: 'mire', hp: 0 }
      ]
    })
  })
})
