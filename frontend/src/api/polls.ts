import type { CreatePollInput, Poll, PollSummary, PollView } from '../types/api'
import { apiRequest } from './client'

export const createPoll = (input: CreatePollInput) =>
  apiRequest<{ poll: Poll }>('/polls', { method: 'POST', body: input }).then((r) => r.poll)

export const listMyPolls = () => apiRequest<{ polls: PollSummary[] | null }>('/polls/mine').then((r) => r.polls ?? [])

export const getPoll = (id: string) => apiRequest<PollView>(`/polls/${id}`)

export const castVote = (id: string, optionId: string, predictedOptionId?: string) =>
  apiRequest<PollView>(`/polls/${id}/vote`, {
    method: 'POST',
    body: predictedOptionId ? { optionId, predictedOptionId } : { optionId },
  })

export const closePoll = (id: string) => apiRequest<PollView>(`/polls/${id}/close`, { method: 'POST' })

export const deletePoll = (id: string) => apiRequest<void>(`/polls/${id}`, { method: 'DELETE' })
