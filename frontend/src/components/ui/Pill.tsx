import type { ReactNode } from 'react'
import type { PollMode, PollStatus } from '../../types/api'
import { EyeOffIcon, LockIcon } from '../landing/icons'

export function Chip({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`tabular inline-flex h-6 items-center gap-1.5 rounded-full border border-line px-2.5 text-[12px] text-soft ${className}`}
    >
      {children}
    </span>
  )
}

export function StatusPill({ status }: { status: PollStatus }) {
  if (status === 'open') {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-rose/30 bg-rose/10 px-2.5 text-[12px] font-medium text-rose">
        <span className="live-dot size-1.5 rounded-full bg-rose" />
        Live
      </span>
    )
  }
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 text-[12px] font-medium text-soft">
      <LockIcon size={12} />
      Closed
    </span>
  )
}

export function ModePill({ mode }: { mode: PollMode }) {
  if (mode !== 'reveal') return null
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-line-strong px-2.5 text-[12px] font-medium text-soft">
      <EyeOffIcon size={12} />
      Reveal
    </span>
  )
}
