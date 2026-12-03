import { useEffect, useState } from 'react'
import type { PollOption } from '../../types/api'
import { StarIcon } from '../landing/icons'

interface ResultBarsProps {
  options: PollOption[]
  counts: Record<string, number>
  total: number
  myOptionId?: string
  winners?: string[]
  leaderId?: string | null
  flashKey?: number
  animateIn?: boolean
  size?: 'md' | 'lg'
}

const sizes = {
  md: { row: 'min-h-[52px] px-4 py-3', label: 'text-[15px] sm:text-[16px]', pct: 'text-[15px]', gap: 'gap-2.5' },
  lg: {
    row: 'min-h-[68px] px-5 py-4',
    label: 'text-[20px] lg:text-[24px]',
    pct: 'text-[20px] lg:text-[24px]',
    gap: 'gap-3.5',
  },
}

export function ResultBars({
  options,
  counts,
  total,
  myOptionId,
  winners,
  leaderId,
  flashKey = 0,
  animateIn = false,
  size = 'md',
}: ResultBarsProps) {
  const [grown, setGrown] = useState(!animateIn)
  useEffect(() => {
    if (!animateIn) return
    const id = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setGrown(true)))
    return () => window.cancelAnimationFrame(id)
  }, [animateIn])

  const s = sizes[size]
  return (
    <ul className={`flex flex-col ${s.gap}`} aria-label="Results">
      {options.map((o) => {
        const n = counts[o.id] ?? 0
        const pct = total > 0 ? Math.round((n / total) * 100) : 0
        const won = winners?.includes(o.id) ?? false
        const hot = won || leaderId === o.id
        const mine = myOptionId === o.id
        return (
          <li
            key={o.id}
            className={`relative overflow-hidden rounded-[11px] border bg-white/[0.04] ${mine ? 'border-rose/40' : 'border-white/[0.07]'}`}
          >
            <div
              aria-hidden="true"
              className={`absolute inset-y-0 left-0 rounded-[10px] transition-[width] duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
                hot ? 'bg-gradient-to-r from-[#7e3f53] to-[#b4657b]' : 'bg-white/[0.12]'
              }`}
              style={{ width: grown ? `${n > 0 ? Math.max(pct, 2) : 0}%` : '0%' }}
            />
            <div className={`relative flex items-center justify-between gap-4 ${s.row}`}>
              <span className={`flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 ${s.label}`}>
                <span className={`break-words font-medium tracking-[-0.01em] ${hot ? 'text-ink' : 'text-soft'}`}>
                  {o.text}
                </span>
                {won && (
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-rose">
                    <StarIcon size={13} fill="currentColor" />
                    {winners && winners.length > 1 ? 'Tied for first' : 'Winner'}
                  </span>
                )}
                {mine && <span className="text-[12px] font-medium text-rose/90">your vote</span>}
              </span>
              <span className={`tabular flex shrink-0 items-baseline gap-2 font-medium ${s.pct}`}>
                <span className="text-[12.5px] font-normal text-soft/70">{n}</span>
                <span className={hot ? 'text-ink' : 'text-soft'}>{pct}%</span>
              </span>
            </div>
            {leaderId === o.id && flashKey > 0 && (
              <span
                key={flashKey}
                className="anim-flash pointer-events-none absolute right-24 top-[calc(50%-10px)] rounded-full bg-ink px-2 py-0.5 text-[10.5px] font-semibold text-[#120b0f]"
              >
                New leader!
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
