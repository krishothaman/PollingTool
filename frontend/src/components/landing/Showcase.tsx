import { useRef, useState, type KeyboardEvent } from 'react'
import { ArrowLeftIcon, ArrowRightIcon } from './icons'
import { LiveCard, PresenterCard, ReadTheRoomPair, RevealOpenCard } from './mockups'
import { Container, DuskScene, SectionHead } from './ui'

const TABS = [
  {
    id: 'live',
    label: 'Live polls',
    caption: 'Everyone watches the bars move as each vote lands. No refresh, ever.',
  },
  {
    id: 'reveal',
    label: 'Reveal polls',
    caption: 'Results stay hidden while the count climbs. Close the poll, and the room finds out together.',
  },
  {
    id: 'room',
    label: 'Read the Room',
    caption: 'Voters guess what the room will pick. The reveal shows who called it.',
  },
  {
    id: 'presenter',
    label: 'Presenter',
    caption: 'Put it on the big screen. The room scans the code and votes from their phones.',
  },
] as const

type TabId = (typeof TABS)[number]['id']

function Panel({ tab }: { tab: TabId }) {
  if (tab === 'live') return <LiveCard />
  if (tab === 'reveal') return <RevealOpenCard />
  if (tab === 'room') return <ReadTheRoomPair />
  return <PresenterCard />
}

export function Showcase() {
  const [index, setIndex] = useState(0)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const tab = TABS[index]

  const go = (next: number, focus = false) => {
    const i = (next + TABS.length) % TABS.length
    setIndex(i)
    if (focus) tabRefs.current[i]?.focus()
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') go(index + 1, true)
    else if (e.key === 'ArrowLeft') go(index - 1, true)
    else if (e.key === 'Home') go(0, true)
    else if (e.key === 'End') go(TABS.length - 1, true)
    else return
    e.preventDefault()
  }

  return (
    <section id="how-it-works" aria-labelledby="showcase-title" className="scroll-mt-20 bg-night py-24 sm:py-32">
      <Container>
        <SectionHead
          id="showcase-title"
          first="One link."
          second="Every voice in the room."
          aside="Run an open live poll, keep results under wraps for a big reveal, or turn it into a guessing game. Same link, same code, same instant updates."
        />

        <div
          role="tablist"
          aria-label="Ways to run a poll"
          onKeyDown={onKey}
          className="mt-12 grid grid-cols-2 gap-1 rounded-[22px] border border-line bg-surface/70 p-1 sm:flex sm:rounded-full"
        >
          {TABS.map((t, i) => {
            const selected = i === index
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[i] = el
                }}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={selected}
                aria-controls={`panel-${t.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => go(i)}
                className={`h-10 flex-1 rounded-full px-4 text-[13.5px] sm:min-w-[8.5rem] font-medium transition-colors duration-300 ${
                  selected ? 'bg-white/[0.09] text-ink' : 'text-muted hover:text-soft'
                }`}
              >
                {t.label}
              </button>
            )
          })}
        </div>

        <div
          role="tabpanel"
          id={`panel-${tab.id}`}
          aria-labelledby={`tab-${tab.id}`}
          className="mt-4 overflow-hidden rounded-panel border border-line"
        >
          <DuskScene
            variant={index % 2 === 0 ? 'valley' : 'dunes'}
            className="flex min-h-[460px] items-center justify-center px-4 py-12 sm:min-h-[540px] sm:px-10"
          >
            <div key={tab.id} className="anim-panel flex w-full justify-center">
              <Panel tab={tab.id} />
            </div>
          </DuskScene>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-soft transition-colors hover:border-white/25 hover:text-ink"
          >
            <ArrowLeftIcon size={16} />
          </button>
          <p aria-live="polite" className="text-pretty text-center text-[14.5px] text-soft">
            {tab.caption}
          </p>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next"
            className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-soft transition-colors hover:border-white/25 hover:text-ink"
          >
            <ArrowRightIcon size={16} />
          </button>
        </div>
      </Container>
    </section>
  )
}
