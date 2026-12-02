import { useEffect, useRef, useState } from 'react'

export interface DemoOption {
  id: string
  text: string
  start: number
}

interface DemoState {
  counts: Record<string, number>
  total: number
  leader: string | null
  leaderChanges: number
}

function leaderOf(counts: Record<string, number>): string | null {
  let best: string | null = null
  let max = -1
  let tied = false
  for (const [id, n] of Object.entries(counts)) {
    if (n > max) {
      max = n
      best = id
      tied = false
    } else if (n === max) {
      tied = true
    }
  }
  return tied || max <= 0 ? null : best
}

function initial(options: DemoOption[]): DemoState {
  const counts = Object.fromEntries(options.map((o) => [o.id, o.start]))
  return {
    counts,
    total: options.reduce((sum, o) => sum + o.start, 0),
    leader: leaderOf(counts),
    leaderChanges: 0,
  }
}

export function useDemoVotes(options: DemoOption[], running: boolean, maxTotal = 240) {
  const [state, setState] = useState(() => initial(options))
  const started = useRef(performance.now())

  useEffect(() => {
    if (!running) return
    let timer: number
    const tick = () => {
      setState((prev) => {
        if (prev.total >= maxTotal) return prev
        const t = (performance.now() - started.current) / 1000
        const weights = options.map((_, i) => 1 + 0.85 * Math.sin(t / 7 + i * 1.9) + (i === 0 ? 0.25 : 0))
        const sum = weights.reduce((a, b) => a + Math.max(0.05, b), 0)
        let pick = Math.random() * sum
        let chosen = options[0].id
        for (let i = 0; i < options.length; i++) {
          pick -= Math.max(0.05, weights[i])
          if (pick <= 0) {
            chosen = options[i].id
            break
          }
        }
        const counts = { ...prev.counts, [chosen]: prev.counts[chosen] + 1 }
        const leader = leaderOf(counts)
        const changed = leader !== null && prev.leader !== null && leader !== prev.leader
        return {
          counts,
          total: prev.total + 1,
          leader: leader ?? prev.leader,
          leaderChanges: prev.leaderChanges + (changed ? 1 : 0),
        }
      })
      timer = window.setTimeout(tick, 520 + Math.random() * 900)
    }
    timer = window.setTimeout(tick, 1400)
    return () => window.clearTimeout(timer)
  }, [running, options, maxTotal])

  return state
}
