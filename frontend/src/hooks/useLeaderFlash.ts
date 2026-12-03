import { useEffect, useRef, useState } from 'react'
import { nextLeaderState } from '../lib/leader'

export function useLeaderFlash(counts: Record<string, number> | undefined) {
  const leaderRef = useRef<string | null>(null)
  const [flashKey, setFlashKey] = useState(0)

  useEffect(() => {
    const next = nextLeaderState(leaderRef.current, counts)
    leaderRef.current = next.leader
    if (next.changed) setFlashKey((k) => k + 1)
  }, [counts])

  return flashKey
}
