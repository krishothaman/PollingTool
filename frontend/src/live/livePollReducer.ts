import type { LiveMessage, MyVote, PollView } from '../types/api'

export type Connection = 'connecting' | 'open' | 'reconnecting'

export interface LiveState {
  view: PollView | null
  viewers: number
  connection: Connection
  deleted: boolean
}

export type LiveAction =
  | { kind: 'message'; msg: LiveMessage }
  | { kind: 'view'; view: PollView }
  | { kind: 'connection'; connection: Connection }
  | { kind: 'deleted' }

export const initialLiveState: LiveState = { view: null, viewers: 0, connection: 'connecting', deleted: false }

export function liveReducer(state: LiveState, action: LiveAction): LiveState {
  switch (action.kind) {
    case 'connection':
      return { ...state, connection: action.connection }
    case 'view':
      return { ...state, view: mergeView(state.view, action.view) }
    case 'message':
      return applyMessage(state, action.msg)
    case 'deleted':
      return { ...state, deleted: true }
  }
}

function withMyVote(next: PollView, previous: MyVote | undefined): PollView {
  const mine = next.myVote ?? previous
  if (!mine?.predictedOptionId || !next.reveal || mine.calledIt !== undefined) return { ...next, myVote: mine }
  return { ...next, myVote: { ...mine, calledIt: next.reveal.winners.includes(mine.predictedOptionId) } }
}

function mergeView(current: PollView | null, next: PollView): PollView {
  const merged = withMyVote(next, current?.myVote)
  const newerLive = current?.poll.status === 'open' && next.poll.status === 'open' && current.total > next.total
  if (!newerLive) return merged
  return { ...merged, total: current.total, counts: current.counts ?? next.counts }
}

function applyMessage(state: LiveState, msg: LiveMessage): LiveState {
  const view = state.view
  switch (msg.type) {
    case 'snapshot': {
      const { type: _type, viewers, ...snap } = msg
      return { ...state, viewers, view: withMyVote(snap, view?.myVote) }
    }
    case 'votes':
      if (!view || view.poll.status === 'closed' || msg.total < view.total) return state
      return { ...state, view: { ...view, total: msg.total, counts: msg.counts } }
    case 'presence':
      return { ...state, viewers: msg.viewers }
    case 'closed': {
      const { type: _type, ...closed } = msg
      const previous = view?.myVote && { ...view.myVote, calledIt: undefined }
      return { ...state, view: withMyVote(closed, previous) }
    }
    case 'deleted':
      return { ...state, deleted: true }
  }
}
