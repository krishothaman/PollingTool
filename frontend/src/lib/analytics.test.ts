import { describe, expect, it } from 'vitest'
import type { PollSummary } from '../types/api'
import { RECENT_LIMIT, summarize } from './analytics'

let seq = 0
function poll(over: Partial<PollSummary> = {}): PollSummary {
  seq++
  return {
    id: `p${seq}`,
    ownerId: 'u1',
    question: `Question ${seq}?`,
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    mode: 'live',
    readTheRoom: false,
    status: 'closed',
    closesAt: null,
    closedAt: null,
    createdAt: `2026-12-0${(seq % 5) + 1}T10:00:00Z`,
    total: 0,
    ...over,
  }
}

describe('summarize', () => {
  it('returns zeros for no polls', () => {
    expect(summarize([])).toEqual({
      polls: 0,
      open: 0,
      votes: 0,
      average: 0,
      busiest: null,
      recent: [],
      reveal: 0,
      readTheRoom: 0,
    })
  })

  it('counts polls, open polls, votes and the average per poll', () => {
    const s = summarize([poll({ total: 3, status: 'open' }), poll({ total: 4 }), poll({ total: 0 })])
    expect(s.polls).toBe(3)
    expect(s.open).toBe(1)
    expect(s.votes).toBe(7)
    expect(s.average).toBe(2.3)
  })

  it('picks the poll with the most votes, newer one on a tie', () => {
    const older = poll({ total: 9, createdAt: '2026-12-01T10:00:00Z' })
    const newer = poll({ total: 9, createdAt: '2026-12-03T10:00:00Z' })
    const small = poll({ total: 2, createdAt: '2026-12-04T10:00:00Z' })
    expect(summarize([older, small, newer]).busiest?.id).toBe(newer.id)
  })

  it('has no busiest poll when nobody voted', () => {
    expect(summarize([poll(), poll()]).busiest).toBeNull()
  })

  it('lists recent polls newest first, capped', () => {
    const polls = Array.from({ length: RECENT_LIMIT + 3 }, (_, i) =>
      poll({ createdAt: new Date(Date.UTC(2026, 11, 1, i)).toISOString() }),
    )
    const recent = summarize(polls).recent
    expect(recent).toHaveLength(RECENT_LIMIT)
    expect(recent[0].id).toBe(polls[polls.length - 1].id)
    expect(recent.map((p) => p.createdAt)).toEqual([...recent.map((p) => p.createdAt)].sort().reverse())
  })

  it('counts reveal polls and Read the Room polls', () => {
    const s = summarize([poll({ mode: 'reveal', readTheRoom: true }), poll({ mode: 'reveal' }), poll()])
    expect(s.reveal).toBe(2)
    expect(s.readTheRoom).toBe(1)
  })
})
