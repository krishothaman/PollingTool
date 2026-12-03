import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useReducedMotion } from '../../hooks/useReducedMotion'

const MAX_STARS = 140

interface Star {
  x: number
  y: number
  size: number
  alpha: number
  twinkle: number
  delay: number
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

function layout(seed: string): Star[] {
  const rand = seeded(seed)
  const stars: Star[] = []
  while (stars.length < MAX_STARS) {
    const x = 2 + rand() * 96
    const y = 4 + rand() * 88
    if (x > 22 && x < 78 && y > 46) continue
    const r = rand()
    stars.push({
      x,
      y,
      size: r < 0.5 ? 4 : r < 0.85 ? 5 : 6.5,
      alpha: 0.6 + rand() * 0.4,
      twinkle: 3.5 + rand() * 5,
      delay: rand() * -8,
    })
  }
  return stars.sort((a, b) => Math.hypot(a.x - 50, (a.y - 30) * 1.6) - Math.hypot(b.x - 50, (b.y - 30) * 1.6))
}

function useVotePulse(total: number, visible: number) {
  const reduced = useReducedMotion()
  const last = useRef(total)
  const [pulse, setPulse] = useState<{ index: number; key: number } | null>(null)

  useEffect(() => {
    const grew = total > last.current
    last.current = total
    if (!grew || reduced || visible === 0) return
    setPulse((p) => ({ index: Math.floor(Math.random() * visible), key: (p?.key ?? 0) + 1 }))
  }, [total, visible, reduced])

  return pulse
}

interface StarSkyProps {
  seed: string
  viewers: number
  total: number
  connected: boolean
  closed?: boolean
  presenter?: boolean
  className?: string
}

export function StarSky({
  seed,
  viewers,
  total,
  connected,
  closed = false,
  presenter = false,
  className = '',
}: StarSkyProps) {
  const stars = useMemo(() => layout(seed), [seed])
  const visible = Math.min(viewers, MAX_STARS)
  const pulse = useVotePulse(total, visible)
  const alone = viewers <= 1

  return (
    <div className={`relative ${className}`}>
      <div aria-hidden="true" className="absolute inset-0">
        {stars.map((s, i) => {
          const on = i < visible
          const you = i === 0 && !presenter
          const glowing = on && pulse?.index === i
          const size = you ? 9 : s.size
          const style = {
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: size,
            height: size,
            opacity: on ? (you ? 1 : s.alpha) : 0,
            '--tw': `${s.twinkle}s`,
            '--tw-delay': `${s.delay}s`,
          } as CSSProperties
          return (
            <span
              key={glowing ? `${i}-${pulse.key}` : i}
              style={style}
              className={`star absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${you ? 'bg-rose shadow-[0_0_0_4px_rgba(232,166,182,0.14),0_0_18px_4px_rgba(232,166,182,0.45)]' : 'bg-white'} ${on ? (you ? 'scale-100' : 'star-on scale-100 shadow-[0_0_8px_1px_rgba(255,255,255,0.35)]') : 'scale-50'} ${
                glowing ? 'star-glow' : ''
              }`}
            />
          )
        })}
      </div>

      <div className="absolute inset-x-0 bottom-5 flex flex-col items-center px-5 text-center sm:bottom-7">
        <p
          role="status"
          aria-live="polite"
          className="text-[22px] font-medium tracking-[-0.025em] text-ink sm:text-[28px]"
        >
          {!connected && viewers === 0 ? (
            'Finding the room'
          ) : alone ? (
            closed ? (
              'Just you here'
            ) : (
              'Just you, for now'
            )
          ) : (
            <>
              <span className="tabular">{viewers}</span> watching
            </>
          )}
        </p>
        <p className="mt-1.5 text-[13px] text-soft/70">
          {presenter
            ? 'Each star is someone in the room with the poll open'
            : closed
              ? alone
                ? 'The rose star is you.'
                : 'Each star is someone here for the results. The rose one is you.'
              : alone
                ? 'The rose star is you. Share the link and the sky fills up.'
                : 'Each star is someone here right now. The rose one is you.'}
        </p>
      </div>
    </div>
  )
}
