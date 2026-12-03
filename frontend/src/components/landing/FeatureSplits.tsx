import type { ComponentType, ReactNode } from 'react'
import { ClockIcon, PhoneIcon } from './icons'
import { CreateFormMock, VoterPhoneMock } from './mockups'
import { Container, DuskScene, SectionHead } from './ui'

function Split({
  title,
  body,
  note,
  noteIcon: NoteIcon,
  visual,
  flip = false,
  variant,
}: {
  title: string
  body: string
  note: string
  noteIcon: ComponentType<{ size?: number; className?: string }>
  visual: ReactNode
  flip?: boolean
  variant: 'valley' | 'dunes'
}) {
  return (
    <article className="grid overflow-hidden rounded-panel border border-line bg-surface/60 md:grid-cols-2">
      <div className={`flex flex-col justify-between gap-10 p-7 sm:p-10 ${flip ? 'md:order-2' : ''}`}>
        <div>
          <h3 className="text-balance text-[1.6rem] font-medium leading-[1.12] tracking-[-0.03em] text-ink sm:text-[1.85rem]">
            {title}
          </h3>
          <p className="mt-4 max-w-[26rem] text-pretty text-[15px] leading-relaxed text-muted">{body}</p>
        </div>
        <p className="flex items-center gap-2 text-[13px] text-soft">
          <NoteIcon size={15} className="text-rose" />
          {note}
        </p>
      </div>
      <DuskScene
        variant={variant}
        className="flex min-h-[380px] items-center justify-center p-6 sm:min-h-[460px] sm:p-10"
      >
        {visual}
      </DuskScene>
    </article>
  )
}

export function FeatureSplits() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-20 bg-night py-24 sm:py-32">
      <Container>
        <SectionHead
          id="features-title"
          first="Set up in seconds."
          second="Run it however you like."
          aside="Two to six options, a live or reveal poll, and an optional countdown. That is the whole setup."
        />
        <div className="mt-12 flex flex-col gap-5">
          <Split
            title="Write a question. Pick a mode. Share."
            body="Choose a live poll when you want the room to watch the bars move, or a reveal poll for suspense. Turn on Read the Room so voters also guess the winner, and set a countdown if you want the poll to close itself."
            note="Closes itself on a countdown"
            noteIcon={ClockIcon}
            visual={<CreateFormMock />}
            variant="dunes"
          />
          <Split
            flip
            title="Voting takes one tap."
            body="Voters open the link or scan the code and tap their answer. No app, no account, no waiting. One vote per phone keeps the results honest."
            note="Works on any phone"
            noteIcon={PhoneIcon}
            visual={<VoterPhoneMock />}
            variant="valley"
          />
        </div>
      </Container>
    </section>
  )
}
