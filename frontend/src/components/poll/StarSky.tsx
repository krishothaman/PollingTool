import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { layoutStars, type Sky } from '../../lib/stars'

const MAX_STARS = 140

function useSky(sky: RefObject<HTMLDivElement | null>, caption: RefObject<HTMLDivElement | null>) {
  const [box, setBox] = useState<Sky | null>(null)
  useLayoutEffect(() => {
    const el = sky.current
    const cap = caption.current
    if (!el || !cap) return
    const measure = () => {
      const b = el.getBoundingClientRect()
      const c = cap.getBoundingClientRect()
      const next: Sky = {
        width: Math.round(b.width),
        height: Math.round(b.height),
        keepOut: {
          left: Math.round(c.left - b.left),
          top: Math.round(c.top - b.top),
          right: Math.round(c.right - b.left),
          bottom: Math.round(c.bottom - b.top),
        },
      }
      setBox((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    ro.observe(cap)
    return () => ro.disconnect()
  }, [sky, caption])
  return box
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
  const skyRef = useRef<HTMLDivElement>(null)
  const captionRef = useRef<HTMLDivElement>(null)
  const box = useSky(skyRef, captionRef)
  const stars = useMemo(() => (box ? layoutStars(seed, box, MAX_STARS) : []), [seed, box])
  const visible = Math.min(viewers, stars.length)
  const pulse = useVotePulse(total, visible)
  const alone = viewers <= 1

  return (
    <div ref={skyRef} className={`relative ${className}`}>
      <div aria-hidden="true" className="absolute inset-0">
        {stars.map((s, i) => {
          const on = i < visible
          const you = i === 0 && !presenter
          const glowing = on && pulse?.index === i
          const size = you ? 9 : s.size
          const style = {
            left: s.x,
            top: s.y,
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

      <div
        ref={captionRef}
        className="absolute inset-x-0 bottom-5 mx-auto flex max-w-[30rem] flex-col items-center px-5 text-center sm:bottom-7"
      >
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
