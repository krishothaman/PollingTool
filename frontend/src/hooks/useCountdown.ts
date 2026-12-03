import { useEffect, useState } from 'react'

const secondsUntil = (closesAt: string | null) =>
  closesAt === null ? null : Math.max(0, Math.floor((Date.parse(closesAt) - Date.now()) / 1000))

export function useCountdown(closesAt: string | null): number | null {
  const [left, setLeft] = useState(() => secondsUntil(closesAt))

  useEffect(() => {
    setLeft(secondsUntil(closesAt))
    if (closesAt === null) return
    const id = window.setInterval(() => setLeft(secondsUntil(closesAt)), 1000)
    return () => window.clearInterval(id)
  }, [closesAt])

  return left
}
