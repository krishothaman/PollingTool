import type { PollSummary } from '../types/api'

export const RECENT_LIMIT = 8

export interface PollStats {
  polls: number
  open: number
  votes: number
  average: number
  busiest: PollSummary | null
  recent: PollSummary[]
  reveal: number
  readTheRoom: number
}

export function summarize(polls: PollSummary[]): PollStats {
  const newestFirst = [...polls].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const votes = polls.reduce((sum, p) => sum + p.total, 0)
  const busiest = newestFirst.reduce<PollSummary | null>((best, p) => (p.total > (best?.total ?? 0) ? p : best), null)
  return {
    polls: polls.length,
    open: polls.filter((p) => p.status === 'open').length,
    votes,
    average: polls.length ? Math.round((votes / polls.length) * 10) / 10 : 0,
    busiest,
    recent: newestFirst.slice(0, RECENT_LIMIT),
    reveal: polls.filter((p) => p.mode === 'reveal').length,
    readTheRoom: polls.filter((p) => p.readTheRoom).length,
  }
}
