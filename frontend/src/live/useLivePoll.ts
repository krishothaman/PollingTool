import { useCallback, useEffect, useReducer } from 'react'
import { ApiError } from '../api/client'
import { getPoll } from '../api/polls'
import { WS_BASE_URL } from '../config'
import type { LiveMessage, PollView } from '../types/api'
import { initialLiveState, liveReducer } from './livePollReducer'

const PING_EVERY_MS = 20_000
const BACKOFF_MS = [1000, 2000, 4000, 8000, 15000]

export function useLivePoll(pollId: string) {
  const [state, dispatch] = useReducer(liveReducer, initialLiveState)
  const deleted = state.deleted

  useEffect(() => {
    if (deleted) return
    let socket: WebSocket | null = null
    let pingTimer: number | undefined
    let retryTimer: number | undefined
    let attempt = 0
    let stopped = false

    const recheck = () =>
      getPoll(pollId).then(
        (view) => {
          if (!stopped) dispatch({ kind: 'view', view })
        },
        (err: unknown) => {
          if (!stopped && err instanceof ApiError && err.status === 404) dispatch({ kind: 'deleted' })
        },
      )

    const connect = () => {
      socket = new WebSocket(`${WS_BASE_URL}/ws/polls/${pollId}`)

      socket.onopen = () => {
        attempt = 0
        dispatch({ kind: 'connection', connection: 'open' })
        pingTimer = window.setInterval(() => socket?.send('{"type":"ping"}'), PING_EVERY_MS)
      }

      socket.onmessage = (event) => {
        try {
          dispatch({ kind: 'message', msg: JSON.parse(event.data) as LiveMessage })
        } catch {
          console.warn('ignored a malformed live message')
        }
      }

      socket.onclose = () => {
        window.clearInterval(pingTimer)
        if (stopped) return
        dispatch({ kind: 'connection', connection: 'reconnecting' })
        if (attempt > 0) void recheck()
        const delay = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)]
        attempt += 1
        retryTimer = window.setTimeout(connect, delay)
      }
    }

    dispatch({ kind: 'connection', connection: 'connecting' })
    connect()

    return () => {
      stopped = true
      window.clearInterval(pingTimer)
      window.clearTimeout(retryTimer)
      socket?.close()
    }
  }, [pollId, deleted])

  const applyView = useCallback((view: PollView) => dispatch({ kind: 'view', view }), [])
  const markDeleted = useCallback(() => dispatch({ kind: 'deleted' }), [])

  return { state, applyView, markDeleted }
}
