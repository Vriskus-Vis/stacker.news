/* eslint-env jest */

import { GqlInputError } from './error'
import { decodeCursor, encodeCursor, LIMIT } from './cursor.js'

describe('decodeCursor', () => {
  it('returns defaults without a cursor', () => {
    const decoded = decodeCursor()
    expect(decoded.offset).toBe(0)
    expect(decoded.time).toBeInstanceOf(Date)
    expect(decodeCursor(null).offset).toBe(0)
    expect(decodeCursor('').offset).toBe(0)
  })

  it('roundtrips cursors made by encodeCursor/nextCursorEncoded', () => {
    const cursor = { offset: LIMIT, time: new Date('2026-01-02T03:04:05.000Z') }
    const decoded = decodeCursor(encodeCursor(cursor))
    expect(decoded.offset).toBe(LIMIT)
    expect(decoded.time.getTime()).toBe(cursor.time.getTime())
  })

  it('coerces numeric string offsets', () => {
    const decoded = decodeCursor(encodeCursor({ offset: '42', time: '2026-01-01T00:00:00.000Z' }))
    expect(decoded.offset).toBe(42)
    expect(decoded.time).toBeInstanceOf(Date)
  })

  // https://github.com/stackernews/stacker.news regression:
  // attacker-controlled cursors used to crash resolvers with unhandled
  // SyntaxErrors/TypeErrors or leak Invalid Dates into SQL parameters
  const malformedCases = [
    ['non-base64 garbage', '!!!!'],
    ['base64 of invalid JSON', Buffer.from('{not json').toString('base64')],
    ['base64 of null', Buffer.from('null').toString('base64')],
    ['base64 of a number', Buffer.from('5').toString('base64')],
    ['base64 of a plain string', Buffer.from('"abc"').toString('base64')],
    ['JSON array', encodeCursor([1, 2])],
    ['unparseable time', JSON.stringify({ offset: 0, time: 'banana' })],
    ['negative offset', JSON.stringify({ offset: -99, time: new Date().toISOString() })],
    ['fractional offset', JSON.stringify({ offset: 1.5, time: new Date().toISOString() })],
    ['infinite offset', JSON.stringify({ offset: '1e999', time: new Date().toISOString() })]
  ]

  test.each(malformedCases)('%s throws GqlInputError', (_label, bad) => {
    expect(() => decodeCursor(bad)).toThrow(GqlInputError)
    try {
      decodeCursor(bad)
    } catch (e) {
      expect(e.extensions?.code).toBe('E_BAD_INPUT')
    }
  })
})
