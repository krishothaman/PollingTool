import { useId, useState } from 'react'
import { APP_NAME } from '../../config'
import { Link } from 'react-router'
import { useCreateHref } from '../../auth/AuthContext'
import { ArrowRightIcon, ChevronDownIcon } from './icons'
import { Container, SectionHead } from './ui'

const GROUPS = [
  {
    id: 'general',
    label: 'General',
    items: [
      {
        q: `What is ${APP_NAME}?`,
        a: 'A live polling tool. You create a poll, share a link or QR code, and everyone sees the results update the moment votes come in.',
      },
      {
        q: 'What is the difference between a live poll and a reveal poll?',
        a: 'In a live poll, everyone watches the bars move as votes arrive. In a reveal poll, only the vote count ticks up. The results stay hidden until you close the poll.',
      },
      {
        q: 'What is Read the Room?',
        a: 'An optional twist for reveal polls. Voters also guess which option the room will pick. When the poll closes, each voter sees whether they called it, and everyone sees how much of the room did.',
      },
      {
        q: 'Does it cost anything?',
        a: 'No. Creating polls and voting are both free.',
      },
    ],
  },
  {
    id: 'voting',
    label: 'Voting',
    items: [
      {
        q: 'Do voters need an account?',
        a: 'No. Only the person creating the poll signs in. Voters open the link, tap an answer, and they are done.',
      },
      {
        q: 'Can someone vote twice?',
        a: 'Each phone or browser gets one vote per poll. A second attempt is turned away.',
      },
      {
        q: 'Can I close a poll early?',
        a: 'Yes. Close it any time from the poll page or the presenter view, or set a countdown so it closes on its own.',
      },
      {
        q: 'Will it work if everyone is on the same Wi-Fi?',
        a: 'Yes. A full classroom on one network can vote at the same time.',
      },
    ],
  },
  {
    id: 'privacy',
    label: 'Privacy',
    items: [
      {
        q: 'What do you store about voters?',
        a: 'Only the answer, the guess if they made one, and an anonymous ID kept in a cookie so the same phone cannot vote twice. No names and no emails.',
      },
      {
        q: 'Who can see the guesses in Read the Room?',
        a: 'Nobody, until the poll closes. Not even the person who created it. The server keeps them hidden until the reveal.',
      },
      {
        q: 'How are accounts protected?',
        a: 'Passwords are never stored, only a one-way bcrypt hash of them, and you stay signed in with a secure cookie that page scripts cannot read.',
      },
    ],
  },
]

function Item({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <li className="rounded-[16px] border border-line bg-surface/60 transition-colors duration-300 hover:border-line-strong">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-6 rounded-[16px] px-5 py-4 text-left text-[15px] font-medium text-ink sm:px-6 sm:py-5"
        >
          {q}
          <ChevronDownIcon
            size={18}
            className={`shrink-0 text-muted transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h3>
      <div
        id={id}
        role="region"
        className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden" inert={!open}>
          <p className="max-w-[60ch] px-5 pb-5 text-[14.5px] leading-relaxed text-muted sm:px-6">{a}</p>
        </div>
      </div>
    </li>
  )
}

export function Faq() {
  const createHref = useCreateHref()
  const [group, setGroup] = useState(0)
  const current = GROUPS[group]

  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 bg-night py-20 sm:py-28">
      <Container>
        <SectionHead
          id="faq-title"
          first="Questions people ask"
          second="before their first poll."
          aside="How voting, reveal polls and voter privacy work."
        />

        <div className="mt-12 grid gap-6 md:grid-cols-[240px_1fr] md:gap-8">
          <div className="flex flex-col gap-6">
            <div role="tablist" aria-label="Question topics" className="flex gap-1 md:flex-col">
              {GROUPS.map((g, i) => (
                <button
                  key={g.id}
                  role="tab"
                  aria-selected={i === group}
                  aria-controls="faq-panel"
                  onClick={() => setGroup(i)}
                  className={`h-10 rounded-full px-4 text-left text-[13.5px] font-medium transition-colors duration-300 md:w-full ${
                    i === group ? 'bg-white/[0.08] text-ink' : 'text-muted hover:text-soft'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <div className="hidden rounded-[18px] border border-line bg-surface/60 p-5 md:mt-auto md:block">
              <p className="text-[15px] font-medium text-ink">See it on your phone</p>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
                Create a poll and open the link on your phone. Seeing it live answers most questions.
              </p>
              <Link
                to={createHref}
                className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-rose transition-colors hover:text-ink"
              >
                Try it now
                <ArrowRightIcon size={14} />
              </Link>
            </div>
          </div>

          <ul
            id="faq-panel"
            role="tabpanel"
            aria-label={`${current.label} questions`}
            key={current.id}
            className="anim-panel flex flex-col gap-3"
          >
            {current.items.map((item) => (
              <Item key={item.q} q={item.q} a={item.a} />
            ))}
          </ul>
        </div>
      </Container>
    </section>
  )
}
