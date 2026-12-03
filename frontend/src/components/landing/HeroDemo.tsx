import { useEffect, useMemo, useState } from 'react'
import { useDemoVotes, type DemoOption } from '../../hooks/useDemoVotes'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { LogoMark } from './Logo'
import { PollBars } from './PollBars'
import { BarsIcon, EyeIcon, GridIcon, LinkIcon, ScreenIcon } from './icons'

const OPTIONS: DemoOption[] = [
  { id: 'a', text: 'AI study buddy', start: 21 },
  { id: 'b', text: 'Campus marketplace', start: 17 },
  { id: 'c', text: 'Event check-in app', start: 11 },
  { id: 'd', text: 'Carpool matcher', start: 7 },
]

const SIDEBAR = [
  { label: 'Overview', icon: GridIcon },
  { label: 'My polls', icon: BarsIcon, active: true },
  { label: 'Presenter', icon: ScreenIcon },
]

const LIVE_NOW = [
  { label: 'Hackathon theme vote', live: true },
  { label: 'Friday lunch spot', live: true },
  { label: 'Sprint retro mood', live: false },
]

function useWatching(running: boolean) {
  const [n, setN] = useState(38)
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setN((v) => Math.min(46, Math.max(33, v + (Math.random() < 0.55 ? 1 : -1))))
    }, 2600)
    return () => window.clearInterval(id)
  }, [running])
  return n
}

export function HeroDemo() {
  const reduced = useReducedMotion()
  const options = useMemo(() => OPTIONS, [])
  const { counts, total, leader, leaderChanges } = useDemoVotes(options, !reduced)
  const watching = useWatching(!reduced)

  return (
    <div
      role="img"
      aria-label="Demo of a live poll: votes for a hackathon theme arrive and the bars update in real time."
      className="overflow-hidden rounded-[18px] border border-line-strong bg-[#0c0b0c]/95 text-left shadow-[0_50px_120px_-30px_rgba(0,0,0,0.85),0_12px_30px_-12px_rgba(0,0,0,0.6)]"
    >
      <div aria-hidden="true" className="grid md:grid-cols-[208px_1fr]">
        <aside className="hidden border-r border-line bg-[#0f0e0f] p-4 md:block">
          <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <LogoMark size={20} />
            <span className="text-[13px] font-medium text-ink">Design Club</span>
          </div>
          <nav className="mt-4 flex flex-col gap-0.5">
            {SIDEBAR.map(({ label, icon: Icon, active }) => (
              <span
                key={label}
                className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[12.5px] ${
                  active ? 'bg-white/[0.07] text-ink' : 'text-muted'
                }`}
              >
                <Icon size={15} />
                {label}
              </span>
            ))}
          </nav>
          <p className="mt-6 px-2 text-[11px] text-muted">Live now</p>
          <ul className="mt-1.5 flex flex-col gap-0.5">
            {LIVE_NOW.map((p, i) => (
              <li
                key={p.label}
                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] ${
                  i === 0 ? 'text-ink' : 'text-muted'
                }`}
              >
                <span className={`size-1.5 shrink-0 rounded-full ${p.live ? 'bg-rose' : 'bg-dim'}`} />
                <span className="truncate">{p.label}</span>
              </li>
            ))}
          </ul>
        </aside>

        <div className="p-4 pb-14 sm:p-6 sm:pb-36">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-muted">
              My polls <span className="px-1 text-dim">/</span>
              <span className="text-soft">Hackathon theme vote</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose/30 bg-rose/10 px-2.5 py-1 text-[11px] font-medium text-rose">
                <span className="live-dot size-1.5 rounded-full bg-rose" />
                Live
              </span>
              <span className="tabular inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] text-soft">
                <EyeIcon size={13} />
                {watching} watching
              </span>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-muted">Demo</span>
            </span>
          </div>

          <div className="mt-6 sm:mt-7">
            <p className="text-[19px] font-medium tracking-[-0.02em] text-ink sm:text-[22px]">
              What should we build at the hackathon?
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
              <span>
                <span className="tabular font-medium text-ink">{total}</span> votes
              </span>
              <span className="hidden text-dim sm:inline">·</span>
              <span className="hidden sm:inline">results update as votes land</span>
              <span className="text-dim">·</span>
              <span className="inline-flex items-center gap-1 text-soft">
                <LinkIcon size={12} />
                Share link
              </span>
            </p>
          </div>

          <div className="mt-5">
            <PollBars
              options={options}
              counts={counts}
              total={total}
              leaderId={leader}
              youId="b"
              flashKey={leaderChanges}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
