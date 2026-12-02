import { CheckIcon } from './icons'

export interface BarOption {
  id: string
  text: string
}

interface PollBarsProps {
  options: BarOption[]
  counts: Record<string, number>
  total: number
  leaderId?: string | null
  youId?: string
  winners?: string[]
  flashKey?: number
  size?: 'sm' | 'md' | 'lg'
}

const sizes = {
  sm: { row: 'gap-2.5', label: 'text-[12px]', bar: 'h-7', pct: 'text-[12px]' },
  md: { row: 'gap-3', label: 'text-[13px]', bar: 'h-9', pct: 'text-[13px]' },
  lg: { row: 'gap-3.5', label: 'text-[15px]', bar: 'h-11', pct: 'text-[15px]' },
}

export function PollBars({ options, counts, total, leaderId, youId, winners, flashKey, size = 'md' }: PollBarsProps) {
  const s = sizes[size]
  return (
    <ul className={`flex flex-col ${s.row}`}>
      {options.map((o) => {
        const n = counts[o.id] ?? 0
        const pct = total > 0 ? Math.round((n / total) * 100) : 0
        const lead = leaderId === o.id
        const won = winners?.includes(o.id)
        return (
          <li key={o.id} className={`relative overflow-hidden rounded-[10px] bg-white/[0.04] ${s.bar}`}>
            <div
              className={`absolute inset-y-0 left-0 rounded-[10px] transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                lead || won ? 'bg-gradient-to-r from-[#7e3f53] to-[#b4657b]' : 'bg-white/[0.13]'
              }`}
              style={{ width: `${Math.max(pct, 2)}%` }}
            />
            <div className="relative flex h-full items-center justify-between gap-3 px-3">
              <span className={`flex min-w-0 items-center gap-2 text-ink ${s.label}`}>
                <span className="truncate font-medium">{o.text}</span>
                {youId === o.id && <span className="shrink-0 text-[11px] text-soft/80">you</span>}
                {won && <CheckIcon size={13} className="shrink-0 text-rose" />}
              </span>
              <span className={`tabular shrink-0 font-medium ${s.pct} ${lead || won ? 'text-ink' : 'text-soft'}`}>
                {pct}%
              </span>
            </div>
            {lead && flashKey !== undefined && flashKey > 0 && (
              <span
                key={flashKey}
                className="anim-flash pointer-events-none absolute -top-0.5 right-12 rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-[#120b0f]"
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
