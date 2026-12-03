import type { PollStatus } from '../../types/api'
import { countdown } from '../../lib/format'
import { ClockIcon } from '../landing/icons'
import { Digits } from '../ui/Clock'
import { StatusPill } from '../ui/Pill'
import type { Connection } from '../../live/livePollReducer'

export function LiveMeta({ status, secondsLeft }: { status: PollStatus; secondsLeft: number | null }) {
  const urgent = secondsLeft !== null && secondsLeft <= 10
  return (
    <span className="flex items-center gap-2">
      <StatusPill status={status} />
      {status === 'open' && secondsLeft !== null && (
        <span
          className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12px] ${
            urgent ? 'border-rose/40 text-rose' : 'border-line-strong text-soft'
          }`}
        >
          <ClockIcon size={13} />
          {secondsLeft === 0 ? (
            'Closing'
          ) : (
            <>
              <Digits value={countdown(secondsLeft)} /> left
            </>
          )}
        </span>
      )}
    </span>
  )
}

export function ConnectionBanner({ connection }: { connection: Connection }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[4.5rem] z-50 flex justify-center px-4"
    >
      {connection === 'reconnecting' && (
        <span className="anim-fade-up inline-flex items-center gap-2 rounded-full border border-line-strong bg-raised/95 px-3.5 py-1.5 text-[13px] text-soft shadow-[0_12px_30px_-12px_rgba(0,0,0,0.7)] backdrop-blur">
          <span className="live-dot size-1.5 rounded-full bg-rose" />
          Reconnecting. Live updates will catch up.
        </span>
      )}
    </div>
  )
}
