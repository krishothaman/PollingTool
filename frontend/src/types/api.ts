export type PollMode = 'live' | 'reveal'
export type PollStatus = 'open' | 'closed'

export interface User {
  id: string
  name: string
  email: string
  createdAt: string
}

export interface PollOption {
  id: string
  text: string
}

export interface Poll {
  id: string
  ownerId: string
  question: string
  options: PollOption[]
  mode: PollMode
  readTheRoom: boolean
  status: PollStatus
  closesAt: string | null
  closedAt: string | null
  createdAt: string
}

export interface Reveal {
  winners: string[]
  predictions?: Record<string, number>
  totalPredictions: number
  correctPredictions: number
  roomAccuracy: number | null
}

export interface MyVote {
  optionId: string
  predictedOptionId?: string
  calledIt?: boolean
}

export interface PollView {
  poll: Poll
  counts?: Record<string, number>
  total: number
  reveal?: Reveal
  myVote?: MyVote
}

export type PollSummary = Poll & { total: number }

export interface CreatePollInput {
  question: string
  options: string[]
  mode: PollMode
  readTheRoom: boolean
  durationMinutes: number | null
}

export type LiveMessage =
  | ({ type: 'snapshot'; viewers: number } & PollView)
  | { type: 'votes'; total: number; counts?: Record<string, number> }
  | { type: 'presence'; viewers: number }
  | { type: 'closed'; poll: Poll; counts: Record<string, number>; total: number; reveal: Reveal }
  | { type: 'deleted' }
