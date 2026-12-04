import { describe, expect, it } from 'vitest'
import type { Poll, PollView } from '../types/api'
import { initialLiveState, liveReducer, type LiveState } from './livePollReducer'

const poll: Poll = {
  id: 'p1',
  ownerId: 'u1',
  question: 'Best snack?',
  options: [
    { id: 'a', text: 'Popcorn' },
    { id: 'b', text: 'Nachos' },
  ],
  mode: 'live',
  readTheRoom: false,
  status: 'open',
  closesAt: null,
  closedAt: null,
  createdAt: '2026-12-03T10:00:00Z',
}

const view = (over: Partial<PollView> = {}): PollView => ({ poll, counts: { a: 3, b: 2 }, total: 5, ...over })

const withView = (v: PollView, extra: Partial<LiveState> = {}): LiveState => ({
  ...initialLiveState,
  view: v,
  ...extra,
})

describe('liveReducer', () => {
  it('snapshot sets the view and viewers', () => {
    const s = liveReducer(initialLiveState, { kind: 'message', msg: { type: 'snapshot', viewers: 4, ...view() } })
    expect(s.view?.total).toBe(5)
    expect(s.view?.counts).toEqual({ a: 3, b: 2 })
    expect(s.viewers).toBe(4)
  })

  it('snapshot keeps the previous myVote when it has none', () => {
    const start = withView(view({ myVote: { optionId: 'a' } }))
    const s = liveReducer(start, { kind: 'message', msg: { type: 'snapshot', viewers: 1, ...view({ total: 6 }) } })
    expect(s.view?.myVote).toEqual({ optionId: 'a' })
  })

  it('snapshot replaces totals even when lower (server rebuild)', () => {
    const start = withView(view({ total: 9, counts: { a: 5, b: 4 } }))
    const s = liveReducer(start, { kind: 'message', msg: { type: 'snapshot', viewers: 1, ...view() } })
    expect(s.view?.total).toBe(5)
    expect(s.view?.counts).toEqual({ a: 3, b: 2 })
  })

  it('votes updates total and counts', () => {
    const s = liveReducer(withView(view()), {
      kind: 'message',
      msg: { type: 'votes', total: 6, counts: { a: 4, b: 2 } },
    })
    expect(s.view?.total).toBe(6)
    expect(s.view?.counts).toEqual({ a: 4, b: 2 })
  })

  it('votes with a lower total than the current one is ignored', () => {
    const start = withView(view({ total: 7, counts: { a: 4, b: 3 } }))
    const s = liveReducer(start, { kind: 'message', msg: { type: 'votes', total: 6, counts: { a: 4, b: 2 } } })
    expect(s).toBe(start)
  })

  it('votes without counts leaves counts undefined (reveal poll)', () => {
    const start = withView(view({ poll: { ...poll, mode: 'reveal' }, counts: undefined }))
    const s = liveReducer(start, { kind: 'message', msg: { type: 'votes', total: 6 } })
    expect(s.view?.total).toBe(6)
    expect(s.view?.counts).toBeUndefined()
  })

  it('votes after the poll closed are ignored', () => {
    const start = withView(view({ poll: { ...poll, status: 'closed' } }))
    const s = liveReducer(start, { kind: 'message', msg: { type: 'votes', total: 8, counts: { a: 5, b: 3 } } })
    expect(s).toBe(start)
  })

  it('presence updates viewers only', () => {
    const start = withView(view(), { viewers: 2 })
    const s = liveReducer(start, { kind: 'message', msg: { type: 'presence', viewers: 7 } })
    expect(s.viewers).toBe(7)
    expect(s.view).toBe(start.view)
  })

  it('closed sets status, counts and reveal, and keeps myVote', () => {
    const start = withView(view({ myVote: { optionId: 'a' } }))
    const closedPoll: Poll = { ...poll, status: 'closed', closedAt: '2026-12-03T10:05:00Z' }
    const reveal = { winners: ['a'], totalPredictions: 0, correctPredictions: 0, roomAccuracy: null }
    const s = liveReducer(start, {
      kind: 'message',
      msg: { type: 'closed', poll: closedPoll, counts: { a: 4, b: 2 }, total: 6, reveal },
    })
    expect(s.view?.poll.status).toBe('closed')
    expect(s.view?.counts).toEqual({ a: 4, b: 2 })
    expect(s.view?.total).toBe(6)
    expect(s.view?.reveal).toEqual(reveal)
    expect(s.view?.myVote?.optionId).toBe('a')
  })

  it('closed works out whether my prediction called it', () => {
    const start = withView(view({ myVote: { optionId: 'b', predictedOptionId: 'a' } }))
    const reveal = { winners: ['a'], totalPredictions: 3, correctPredictions: 2, roomAccuracy: 2 / 3 }
    const s = liveReducer(start, {
      kind: 'message',
      msg: { type: 'closed', poll: { ...poll, status: 'closed' }, counts: { a: 4, b: 2 }, total: 6, reveal },
    })
    expect(s.view?.myVote?.calledIt).toBe(true)
  })

  it('a deleted poll found by a recheck sets deleted', () => {
    const s = liveReducer(withView(view(), { connection: 'reconnecting' }), { kind: 'deleted' })
    expect(s.deleted).toBe(true)
  })

  it('deleted sets deleted', () => {
    const s = liveReducer(withView(view()), { kind: 'message', msg: { type: 'deleted' } })
    expect(s.deleted).toBe(true)
  })

  it('view action merges REST data including myVote', () => {
    const s = liveReducer(withView(view()), {
      kind: 'view',
      view: view({ total: 6, counts: { a: 4, b: 2 }, myVote: { optionId: 'a' } }),
    })
    expect(s.view?.total).toBe(6)
    expect(s.view?.myVote).toEqual({ optionId: 'a' })
  })

  it('view action keeps a newer live total that arrived first', () => {
    const start = withView(view({ total: 8, counts: { a: 5, b: 3 } }))
    const s = liveReducer(start, {
      kind: 'view',
      view: view({ total: 6, counts: { a: 4, b: 2 }, myVote: { optionId: 'a' } }),
    })
    expect(s.view?.total).toBe(8)
    expect(s.view?.counts).toEqual({ a: 5, b: 3 })
    expect(s.view?.myVote).toEqual({ optionId: 'a' })
  })

  it('view action without myVote (owner close response) keeps mine and works out calledIt', () => {
    const start = withView(view({ myVote: { optionId: 'b', predictedOptionId: 'a' } }))
    const reveal = { winners: ['b'], totalPredictions: 1, correctPredictions: 0, roomAccuracy: 0 }
    const s = liveReducer(start, {
      kind: 'view',
      view: view({ poll: { ...poll, status: 'closed' }, reveal }),
    })
    expect(s.view?.myVote).toEqual({ optionId: 'b', predictedOptionId: 'a', calledIt: false })
  })

  it('connection action sets connection', () => {
    const s = liveReducer(initialLiveState, { kind: 'connection', connection: 'reconnecting' })
    expect(s.connection).toBe('reconnecting')
  })
})
