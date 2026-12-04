export const STAR_GAP = 24
export const STAR_CLEARANCE = 20
const EDGE = 8

export interface Star {
  x: number
  y: number
  size: number
  alpha: number
  twinkle: number
  delay: number
}

export interface Sky {
  width: number
  height: number
  keepOut: { left: number; top: number; right: number; bottom: number } | null
}

function seeded(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), h | 1)
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61)
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296
  }
}

export function layoutStars(seed: string, { width, height, keepOut }: Sky, max: number): Star[] {
  const rand = seeded(seed)
  const stars: Star[] = []
  for (let tries = 0; stars.length < max && tries < max * 40; tries++) {
    const x = EDGE + rand() * (width - 2 * EDGE)
    const y = EDGE + rand() * (height - 2 * EDGE)
    const [r, a, t, d] = [rand(), rand(), rand(), rand()]
    const blocked =
      keepOut &&
      x > keepOut.left - STAR_CLEARANCE &&
      x < keepOut.right + STAR_CLEARANCE &&
      y > keepOut.top - STAR_CLEARANCE &&
      y < keepOut.bottom + STAR_CLEARANCE
    if (blocked || stars.some((s) => Math.hypot(s.x - x, s.y - y) < STAR_GAP)) continue
    stars.push({
      x,
      y,
      size: r < 0.5 ? 4 : r < 0.85 ? 5 : 6.5,
      alpha: 0.6 + a * 0.4,
      twinkle: 3.5 + t * 5,
      delay: d * -8,
    })
  }
  const fx = width / 2
  const fy = height * 0.3
  return stars.sort((p, q) => Math.hypot(p.x - fx, (p.y - fy) * 1.6) - Math.hypot(q.x - fx, (q.y - fy) * 1.6))
}
