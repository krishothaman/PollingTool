import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { listMyPolls } from '../api/polls'
import { ApiError } from '../api/client'
import type { PollSummary } from '../types/api'

interface MyPollsValue {
  polls: PollSummary[]
  loading: boolean
  error: string | null
  refresh: () => void
}

const MyPollsContext = createContext<MyPollsValue | null>(null)

export function MyPollsProvider({ children }: { children: ReactNode }) {
  const [polls, setPolls] = useState<PollSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    listMyPolls()
      .then((p) => {
        if (cancelled) return
        setPolls(p)
        setError(null)
      })
      .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : 'Could not load your polls'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [version])

  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  const value = useMemo(() => ({ polls, loading, error, refresh }), [polls, loading, error, refresh])
  return <MyPollsContext.Provider value={value}>{children}</MyPollsContext.Provider>
}

export function useMyPolls() {
  const ctx = useContext(MyPollsContext)
  if (!ctx) throw new Error('useMyPolls must be used inside MyPollsProvider')
  return ctx
}
