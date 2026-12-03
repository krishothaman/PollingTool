import { useEffect, useMemo, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useDemoVotes, type DemoOption } from '../../hooks/useDemoVotes'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { Digits } from '../ui/Clock'
import { PollBars } from './PollBars'
import { CheckIcon, ClockIcon, EyeIcon, EyeOffIcon, SparkIcon } from './icons'

const frame =
  'rounded-[18px] border border-line-strong bg-[#0c0b0c]/92 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85),0_10px_24px_-12px_rgba(0,0,0,0.55)] backdrop-blur-sm'

function LivePill() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose/30 bg-rose/10 px-2.5 py-1 text-[11px] font-medium text-rose">
      <span className="live-dot size-1.5 rounded-full bg-rose" />
      Live
    </span>
  )
}

function Watching({ n }: { n: number }) {
  return (
    <span className="tabular inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] text-soft">
      <EyeIcon size={13} />
      {n} watching
    </span>
  )
}

function useTicker(start: number, running: boolean, every = 1400, cap = 99) {
  const [n, setN] = useState(start)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setN((v) => (v >= cap ? v : v + 1)), every)
    return () => window.clearInterval(id)
  }, [running, every, cap])
  return n
}

function useCountdown(from: number, running: boolean) {
  const [s, setS] = useState(from)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setS((v) => (v <= 0 ? from : v - 1)), 1000)
    return () => window.clearInterval(id)
  }, [running, from])
  return `00:${String(s).padStart(2, '0')}`
}

const MEETUP: DemoOption[] = [
  { id: 'a', text: 'Shipping side projects', start: 14 },
  { id: 'b', text: 'Design systems at scale', start: 12 },
  { id: 'c', text: 'Life after bootcamp', start: 6 },
]

export function LiveCard({ active = true }: { active?: boolean }) {
  const reduced = useReducedMotion()
  const options = useMemo(() => MEETUP, [])
  const { counts, total, leader, leaderChanges } = useDemoVotes(options, active && !reduced, 160)
  return (
    <div className={`${frame} w-full max-w-[540px] p-5 sm:p-6`}>
      <div className="flex items-center justify-between gap-3">
        <LivePill />
        <Watching n={27} />
      </div>
      <p className="mt-5 text-[18px] font-medium tracking-[-0.02em] text-ink sm:text-[20px]">
        Which talk should open the meetup?
      </p>
      <div className="mt-4">
        <PollBars
          options={options}
          counts={counts}
          total={total}
          leaderId={leader}
          youId="a"
          flashKey={leaderChanges}
        />
      </div>
      <p className="mt-4 text-[12.5px] text-muted">
        <span className="tabular font-medium text-ink">{total}</span> votes · results update live
      </p>
    </div>
  )
}

const CUP = ['Brazil', 'France', 'Argentina']

export function RevealOpenCard({ active = true }: { active?: boolean }) {
  const reduced = useReducedMotion()
  const votes = useTicker(37, active && !reduced, 1300, 88)
  const clock = useCountdown(42, active && !reduced)
  return (
    <div className={`${frame} w-full max-w-[540px] p-5 sm:p-6`}>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-2.5 py-1 text-[11px] font-medium text-soft">
          <EyeOffIcon size={13} />
          Reveal poll
        </span>
        <span className="inline-flex items-center gap-1.5 text-[12px] text-soft">
          <ClockIcon size={14} />
          <Digits value={clock} />
        </span>
      </div>
      <p className="mt-5 text-[18px] font-medium tracking-[-0.02em] text-ink sm:text-[20px]">
        Who wins the next World Cup?
      </p>
      <div className="mt-6 flex items-baseline gap-3">
        <span className="tabular text-[3.4rem] font-medium leading-none tracking-[-0.04em] text-ink">{votes}</span>
        <span className="text-[15px] text-soft">votes in</span>
      </div>
      <p className="mt-1.5 text-[13px] text-muted">results reveal at the end</p>
      <ul className="mt-6 flex flex-col gap-2">
        {CUP.map((c) => (
          <li
            key={c}
            className="flex h-9 items-center justify-between rounded-[10px] border border-dashed border-white/[0.12] px-3 text-[13px] text-soft"
          >
            {c}
            <EyeOffIcon size={14} className="text-dim" />
          </li>
        ))}
      </ul>
    </div>
  )
}

const REVEAL_COUNTS = { a: 52, b: 31, c: 17 }
const REVEAL_OPTIONS = CUP.map((text, i) => ({ id: 'abc'[i], text }))

export function RevealResultCard({ className = '' }: { className?: string }) {
  return (
    <div className={`${frame} w-full max-w-[420px] p-5 sm:p-6 ${className}`}>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose/15 px-2.5 py-1 text-[11px] font-medium text-rose">
        <SparkIcon size={13} />
        The reveal
      </span>
      <p className="mt-4 text-[17px] font-medium tracking-[-0.02em] text-ink">Who wins the next World Cup?</p>
      <div className="mt-4">
        <PollBars options={REVEAL_OPTIONS} counts={REVEAL_COUNTS} total={100} winners={['a']} youId="b" size="sm" />
      </div>
      <div className="mt-5 rounded-[12px] border border-rose/25 bg-rose/[0.07] p-3.5">
        <p className="flex items-center gap-2 text-[14px] font-medium text-ink">
          <CheckIcon size={16} className="text-rose" />
          You read the room
        </p>
        <p className="mt-1 text-[12.5px] text-soft">Only 41% of the room called it</p>
      </div>
    </div>
  )
}

export function PredictionCard() {
  return (
    <div className={`${frame} w-full max-w-[300px] p-5`}>
      <p className="text-[11px] text-muted">Step 2 of 2</p>
      <p className="mt-2 text-[16px] font-medium tracking-[-0.02em] text-ink">What will the room pick?</p>
      <p className="mt-1 text-[12px] text-muted">Your answer: France</p>
      <ul className="mt-4 flex flex-col gap-2">
        {CUP.map((c) => {
          const on = c === 'Brazil'
          return (
            <li
              key={c}
              className={`flex h-10 items-center justify-between rounded-[11px] border px-3 text-[13px] ${
                on ? 'border-rose/50 bg-rose/10 text-ink' : 'border-line text-soft'
              }`}
            >
              {c}
              {on && <CheckIcon size={15} className="text-rose" />}
            </li>
          )
        })}
      </ul>
      <span className="mt-4 flex h-10 items-center justify-center rounded-full bg-pill text-[13px] font-medium text-[#0d0b0c]">
        Lock in my guess
      </span>
    </div>
  )
}

export function ReadTheRoomPair() {
  return (
    <div className="flex w-full items-center justify-center gap-5">
      <div className="hidden sm:block">
        <PredictionCard />
      </div>
      <RevealResultCard />
    </div>
  )
}

const STANDUP: DemoOption[] = [
  { id: 'a', text: 'Ship it Friday', start: 19 },
  { id: 'b', text: 'One more week', start: 15 },
  { id: 'c', text: 'Cut the scope', start: 8 },
]

export function PresenterCard({ active = true }: { active?: boolean }) {
  const reduced = useReducedMotion()
  const options = useMemo(() => STANDUP, [])
  const { counts, total, leader, leaderChanges } = useDemoVotes(options, active && !reduced, 140)
  const origin = typeof window === 'undefined' ? 'https://example.com' : window.location.origin
  return (
    <div className={`${frame} w-full max-w-[760px] p-5 sm:p-7`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] text-muted">Presenter view</span>
        <span className="flex items-center gap-2">
          <LivePill />
          <Watching n={64} />
        </span>
      </div>
      <div className="mt-5 grid gap-6 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <p className="text-[22px] font-medium leading-tight tracking-[-0.025em] text-ink sm:text-[26px]">
            Are we ready to launch?
          </p>
          <div className="mt-5">
            <PollBars
              options={options}
              counts={counts}
              total={total}
              leaderId={leader}
              flashKey={leaderChanges}
              size="lg"
            />
          </div>
          <p className="mt-4 text-[13px] text-muted">
            <span className="tabular font-medium text-ink">{total}</span> votes
          </p>
        </div>
        <div className="hidden flex-col items-center gap-3 rounded-[14px] border border-line bg-white/[0.03] p-4 sm:flex">
          <span className="rounded-[10px] bg-[#f2f0f1] p-2.5">
            <QRCodeSVG value={origin} size={116} bgColor="#f2f0f1" fgColor="#0b0a0b" level="M" />
          </span>
          <span className="text-[12px] font-medium text-ink">Scan to vote</span>
          <span className="text-[11px] text-muted">or open the link</span>
        </div>
      </div>
    </div>
  )
}

export function CreateFormMock() {
  const durations = ['Off', '1', '2', '5', '10', '30']
  return (
    <div className={`${frame} w-full max-w-[400px] p-5`}>
      <p className="text-[12px] text-muted">Question</p>
      <p className="mt-1.5 rounded-[10px] border border-line-strong bg-white/[0.03] px-3 py-2.5 text-[14px] text-ink">
        Best snack for movie night?
      </p>
      <p className="mt-4 text-[12px] text-muted">Options</p>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {['Popcorn', 'Nachos', 'Something sweet'].map((o) => (
          <li key={o} className="rounded-[10px] border border-line bg-white/[0.02] px-3 py-2 text-[13px] text-soft">
            {o}
          </li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-2 rounded-full border border-line p-1 text-center text-[12px]">
        <span className="rounded-full py-1.5 text-muted">Live</span>
        <span className="rounded-full bg-white/[0.09] py-1.5 font-medium text-ink">Reveal</span>
      </div>
      <div className="mt-3 flex items-center justify-between rounded-[10px] border border-line px-3 py-2.5">
        <span className="text-[13px] text-ink">Read the Room</span>
        <span className="relative h-5 w-9 rounded-full bg-rose/80">
          <span className="absolute right-0.5 top-0.5 size-4 rounded-full bg-white" />
        </span>
      </div>
      <p className="mt-4 text-[12px] text-muted">Closes in (minutes)</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {durations.map((d) => (
          <span
            key={d}
            className={`tabular rounded-full border px-2.5 py-1 text-[12px] ${
              d === '5' ? 'border-rose/50 bg-rose/10 text-ink' : 'border-line text-muted'
            }`}
          >
            {d}
          </span>
        ))}
      </div>
    </div>
  )
}

export function VoterPhoneMock() {
  return (
    <div className="w-[240px] rounded-[34px] border border-line-strong bg-[#0a090a] p-2.5 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85)]">
      <div className="rounded-[26px] border border-line bg-[#0f0e0f] px-4 pb-5 pt-3">
        <div className="mx-auto h-1.5 w-14 rounded-full bg-white/10" />
        <p className="mt-5 text-[16px] font-medium leading-snug tracking-[-0.02em] text-ink">
          Where should the team eat?
        </p>
        <ul className="mt-4 flex flex-col gap-2">
          {['Ramen place', 'Taco truck', 'Salad bar'].map((o) => {
            const on = o === 'Taco truck'
            return (
              <li
                key={o}
                className={`flex h-10 items-center justify-between rounded-[12px] border px-3 text-[13px] ${
                  on ? 'border-rose/50 bg-rose/10 text-ink' : 'border-line text-soft'
                }`}
              >
                {o}
                {on && <CheckIcon size={15} className="text-rose" />}
              </li>
            )
          })}
        </ul>
        <span className="mt-4 flex h-10 items-center justify-center rounded-full bg-pill text-[13px] font-medium text-[#0d0b0c]">
          Vote
        </span>
        <p className="mt-3 text-center text-[11px] text-muted">No account needed</p>
      </div>
    </div>
  )
}
