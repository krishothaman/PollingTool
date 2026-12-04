import { useEffect, useMemo, useRef, useState } from 'react'
import { APP_NAME } from '../../config'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { Container } from './ui'

const PARAGRAPHS = [
  `${APP_NAME} is a live polling tool for classrooms, meetups and team calls. Votes show up on every screen without anyone refreshing, and voters never need an app or an account.`,
  'And when you want a little suspense, switch to a reveal poll. Results stay hidden until you close it, and with Read the Room on, voters also guess what the room will pick.',
]

export function IntroStatement() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const [progress, setProgress] = useState(0)

  const words = useMemo(() => PARAGRAPHS.map((p) => p.split(' ')), [])
  const total = words.reduce((n, w) => n + w.length, 0)

  useEffect(() => {
    if (reduced) return
    let frame = 0
    const update = () => {
      frame = 0
      const el = ref.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight
      const start = vh * 0.82
      const span = rect.height + vh * 0.32
      setProgress(Math.min(1, Math.max(0, (start - rect.top) / span)))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [reduced])

  const lit = reduced ? total : Math.round(progress * total * 1.08)
  let index = 0

  return (
    <section aria-label={`About ${APP_NAME}`} className="bg-night pb-20 pt-16 sm:pb-32 sm:pt-24">
      <Container>
        <div ref={ref} className="mx-auto max-w-[820px]">
          {words.map((paragraph, p) => (
            <p
              key={p}
              className={`text-pretty text-[1.55rem] font-medium leading-[1.32] tracking-[-0.025em] sm:text-[2.1rem] ${
                p > 0 ? 'mt-8 sm:mt-10' : ''
              }`}
            >
              {paragraph.map((word, w) => {
                const on = index++ < lit
                return (
                  <span
                    key={w}
                    className="transition-colors duration-500"
                    style={{ color: on ? '#f5f5f5' : '#6b6668' }}
                  >
                    {word}
                    {w < paragraph.length - 1 ? ' ' : ''}
                  </span>
                )
              })}
            </p>
          ))}
        </div>
      </Container>
    </section>
  )
}
