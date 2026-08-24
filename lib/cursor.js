import { GqlInputError } from './error'

export const LIMIT = 21

export function decodeCursor (cursor) {
  if (!cursor) {
    return { offset: 0, time: new Date() }
  }

  let res
  try {
    res = JSON.parse(Buffer.from(cursor, 'base64').toString())
  } catch {
    throw new GqlInputError('invalid cursor')
  }

  if (typeof res !== 'object' || res === null || Array.isArray(res)) {
    throw new GqlInputError('invalid cursor')
  }

  if (res.offset != null) {
    res.offset = Number(res.offset)
    if (!Number.isSafeInteger(res.offset) || res.offset < 0) {
      throw new GqlInputError('invalid cursor')
    }
  }

  if ('time' in res) {
    res.time = new Date(res.time)
    if (Number.isNaN(res.time.getTime())) {
      throw new GqlInputError('invalid cursor')
    }
  }

  return res
}

export function encodeCursor (cursor) {
  return Buffer.from(JSON.stringify(cursor)).toString('base64')
}

export function nextCursorEncoded (cursor, limit = LIMIT) {
  const nextCursor = { ...cursor }
  nextCursor.offset += limit
  return encodeCursor(nextCursor)
}

export function nextNoteCursorEncoded (cursor, notifications = [], limit = LIMIT) {
  const nextCursor = { ...cursor }
  // what we are looking for this oldest sort time for every table we are looking at
  nextCursor.time = new Date(notifications.slice(-1).pop()?.sortTime ?? cursor.time)
  nextCursor.offset += limit
  return encodeCursor(nextCursor)
}
