export function leaderOf(counts: Record<string, number> | undefined): string | null {
  if (!counts) return null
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

export function nextLeaderState(prev: string | null, counts: Record<string, number> | undefined) {
  const leader = leaderOf(counts)
  if (leader === null) return { leader: prev, changed: false }
  return { leader, changed: prev !== null && leader !== prev }
}
