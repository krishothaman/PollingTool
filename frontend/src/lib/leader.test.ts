import { describe, expect, it } from 'vitest'
import { leaderOf, nextLeaderState } from './leader'

describe('leaderOf', () => {
  it('picks the single highest option', () => {
    expect(leaderOf({ a: 3, b: 5, c: 1 })).toBe('b')
  })
  it('has no leader on a tie for first', () => {
    expect(leaderOf({ a: 4, b: 4, c: 1 })).toBeNull()
  })
  it('has no leader with no votes', () => {
    expect(leaderOf({ a: 0, b: 0 })).toBeNull()
    expect(leaderOf(undefined)).toBeNull()
  })
})

describe('nextLeaderState', () => {
  it('does not flash for the first leader', () => {
    expect(nextLeaderState(null, { a: 1, b: 0 })).toEqual({ leader: 'a', changed: false })
  })
  it('flashes when the leader changes to another option', () => {
    expect(nextLeaderState('a', { a: 2, b: 3 })).toEqual({ leader: 'b', changed: true })
  })
  it('keeps the previous leader through a tie, then flashes only if someone else pulls ahead', () => {
    const tie = nextLeaderState('a', { a: 3, b: 3 })
    expect(tie).toEqual({ leader: 'a', changed: false })
    expect(nextLeaderState(tie.leader, { a: 4, b: 3 })).toEqual({ leader: 'a', changed: false })
    expect(nextLeaderState(tie.leader, { a: 3, b: 4 })).toEqual({ leader: 'b', changed: true })
  })
})
