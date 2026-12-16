import { describe, expect, it } from 'vitest'
import { COMMAND_HELP, parseCommand } from '../src/core/commands.js'

describe('parseCommand movement', () => {
  it.each([
    ['north', 'north'],
    ['N', 'north'],
    ['up', 'north'],
    ['u', 'north'],
    ['south', 'south'],
    ['down', 'south'],
    ['e', 'east'],
    ['right', 'east'],
    ['west', 'west'],
    ['left', 'west']
  ])('maps "%s" to a move %s command', (input, direction) => {
    expect(parseCommand(input)).toMatchObject({ type: 'move', direction })
  })

  it.each([
    ['go north', 'north'],
    ['move south', 'south'],
    ['walk east', 'east'],
    ['head west', 'west'],
    ['travel to north', 'north'],
    ['MOVE  TO  EAST', 'east']
  ])('understands the phrase "%s"', (input, direction) => {
    expect(parseCommand(input)).toMatchObject({ type: 'move', direction })
  })

  it('keeps a readable copy of the original input', () => {
    expect(parseCommand('  Walk To East  ')).toMatchObject({
      type: 'move',
      direction: 'east',
      raw: 'Walk To East'
    })
  })

  it('rejects movement phrases without a valid direction', () => {
    expect(parseCommand('go sideways')).toEqual({
      type: 'unknown',
      raw: 'go sideways'
    })
    expect(parseCommand('go')).toMatchObject({ type: 'unknown' })
    expect(parseCommand('go north east')).toMatchObject({ type: 'unknown' })
  })
})

describe('parseCommand actions', () => {
  it('parses take commands, including pick up', () => {
    expect(parseCommand('take ember shard')).toMatchObject({
      type: 'take',
      query: 'ember shard'
    })
    expect(parseCommand('get sunblade')).toMatchObject({
      type: 'take',
      query: 'sunblade'
    })
    expect(parseCommand('pick up the sword')).toMatchObject({
      type: 'take',
      query: 'the sword'
    })
    expect(parseCommand('take')).toMatchObject({ type: 'take', query: '' })
  })

  it('parses use and its synonyms', () => {
    expect(parseCommand('use meadowwort')).toMatchObject({
      type: 'use',
      query: 'meadowwort'
    })
    expect(parseCommand('eat herb')).toMatchObject({
      type: 'use',
      query: 'herb'
    })
    expect(parseCommand('activate shard')).toMatchObject({
      type: 'use',
      query: 'shard'
    })
    expect(parseCommand('use')).toMatchObject({ type: 'use', query: '' })
  })

  it('parses attack and its synonyms, keeping the target text', () => {
    expect(parseCommand('attack')).toMatchObject({ type: 'attack', target: '' })
    expect(parseCommand('strike the wraith')).toMatchObject({
      type: 'attack',
      target: 'the wraith'
    })
    expect(parseCommand('fight')).toMatchObject({ type: 'attack' })
  })

  it('parses ignite and its synonyms', () => {
    expect(parseCommand('ignite')).toMatchObject({ type: 'ignite' })
    expect(parseCommand('light the beacon')).toMatchObject({ type: 'ignite' })
    expect(parseCommand('kindle')).toMatchObject({ type: 'ignite' })
  })

  it('parses observation and help commands', () => {
    expect(parseCommand('look')).toMatchObject({ type: 'look' })
    expect(parseCommand('look around')).toMatchObject({ type: 'look' })
    expect(parseCommand('inventory')).toMatchObject({ type: 'inventory' })
    expect(parseCommand('pack')).toMatchObject({ type: 'inventory' })
    expect(parseCommand('status')).toMatchObject({ type: 'status' })
    expect(parseCommand('health')).toMatchObject({ type: 'status' })
    expect(parseCommand('help')).toMatchObject({ type: 'help' })
    expect(parseCommand('?')).toMatchObject({ type: 'help' })
    expect(parseCommand('interact')).toMatchObject({ type: 'interact' })
  })

  it('returns an empty command for blank input', () => {
    expect(parseCommand('')).toEqual({ type: 'empty', raw: '' })
    expect(parseCommand('   \n\t ')).toEqual({ type: 'empty', raw: '' })
    expect(parseCommand(null)).toEqual({ type: 'empty', raw: '' })
  })

  it('returns an unknown command for unrecognised text', () => {
    expect(parseCommand('dance wildly')).toEqual({
      type: 'unknown',
      raw: 'dance wildly'
    })
  })

  it('describes the command language for the help command', () => {
    expect(COMMAND_HELP).toContain('take [item]')
    expect(COMMAND_HELP).toContain('ignite')
    expect(COMMAND_HELP).toContain('inventory')
  })
})
