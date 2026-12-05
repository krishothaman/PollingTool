import { Link } from 'react-router'
import { PageBody, PageHeader } from '../components/AppShell'
import { ArrowRightIcon, PlusIcon } from '../components/landing/icons'
import { useMyPolls } from '../components/MyPolls'
import { Button, ButtonLink } from '../components/ui/Button'
import { FormAlert } from '../components/ui/Field'
import { StatusPill } from '../components/ui/Pill'
import { summarize, type PollStats } from '../lib/analytics'
import { plural, shortDate } from '../lib/format'
import type { PollSummary } from '../types/api'

const card = 'rounded-[18px] border border-line bg-[#0c0b0c]/80'
const heading = 'text-[15px] font-medium tracking-[-0.01em] text-ink'

function Tiles({ stats }: { stats: PollStats }) {
  const tiles = [
    { label: 'Polls created', value: stats.polls },
    { label: 'Total votes', value: stats.votes },
    { label: 'Average per poll', value: stats.average },
    { label: 'Live now', value: stats.open, live: stats.open > 0 },
  ]
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className={`${card} px-5 py-4`}>
          <dt className="flex items-center gap-2 text-[12.5px] text-muted">
            {t.live && <span aria-hidden="true" className="live-dot size-1.5 rounded-full bg-rose" />}
            {t.label}
          </dt>
          <dd className="tabular mt-1.5 text-[28px] font-medium leading-none tracking-[-0.03em] text-ink">
            {t.value.toLocaleString()}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function VotesPerPoll({ stats }: { stats: PollStats }) {
  const max = Math.max(0, ...stats.recent.map((p) => p.total))
  return (
    <section aria-labelledby="votes-per-poll" className={`${card} p-5 sm:p-6`}>
      <h2 id="votes-per-poll" className={heading}>
        Votes per poll
      </h2>
      <p className="mt-1 text-[13px] text-muted">
        {stats.recent.length < stats.polls
          ? `Your latest ${stats.recent.length} polls, newest first`
          : 'All your polls, newest first'}
      </p>
      <ul className="mt-5 flex flex-col gap-2">
        {stats.recent.map((p) => {
          const top = stats.busiest?.id === p.id
          const width = max > 0 && p.total > 0 ? Math.max((p.total / max) * 100, 2) : 0
          return (
            <li key={p.id}>
              <Link
                to={`/p/${p.id}`}
                aria-label={`${p.question}: ${plural(p.total, 'vote')}`}
                className="relative block overflow-hidden rounded-[11px] border border-white/[0.07] bg-white/[0.04] transition-colors duration-200 hover:border-white/[0.16]"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 rounded-[10px] ${
                    top ? 'bg-gradient-to-r from-[#7e3f53] to-[#b4657b]' : 'bg-white/[0.12]'
                  }`}
                  style={{ width: `${width}%` }}
                />
                <span className="relative flex items-center justify-between gap-4 px-4 py-2.5">
                  <span className={`truncate text-[13.5px] ${top ? 'text-ink' : 'text-soft'}`}>{p.question}</span>
                  <span className="tabular shrink-0 text-[13.5px] font-medium text-ink">
                    {p.total.toLocaleString()}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function MostVoted({ poll }: { poll: PollSummary | null }) {
  return (
    <section aria-labelledby="most-voted" className={`${card} p-5 sm:p-6`}>
      <h2 id="most-voted" className={heading}>
        Most voted
      </h2>
      {poll ? (
        <>
          <p className="mt-3 line-clamp-3 text-[15px] leading-snug text-soft">{poll.question}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[13px] text-muted">
            <span className="tabular font-medium text-ink">{plural(poll.total, 'vote')}</span>
            <span aria-hidden="true" className="text-dim">
              ·
            </span>
            <span>{shortDate(poll.createdAt)}</span>
            <StatusPill status={poll.status} />
          </p>
          <Link
            to={`/p/${poll.id}`}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md text-[13.5px] text-soft transition-colors hover:text-ink"
          >
            Open poll
            <ArrowRightIcon size={14} />
          </Link>
        </>
      ) : (
        <p className="mt-3 text-[13.5px] leading-snug text-muted">No votes yet. Share a poll and it shows up here.</p>
      )}
    </section>
  )
}

function PollTypes({ stats }: { stats: PollStats }) {
  const rows = [
    { label: 'Live', value: stats.polls - stats.reveal },
    { label: 'Reveal', value: stats.reveal },
    { label: 'Read the Room', value: stats.readTheRoom },
  ]
  return (
    <section aria-labelledby="poll-types" className={`${card} p-5 sm:p-6`}>
      <h2 id="poll-types" className={heading}>
        Poll types
      </h2>
      <ul className="mt-4 flex flex-col gap-3.5">
        {rows.map((r) => (
          <li key={r.label}>
            <span className="flex items-baseline justify-between text-[13.5px]">
              <span className="text-soft">{r.label}</span>
              <span className="tabular text-muted">
                <span className="font-medium text-ink">{r.value.toLocaleString()}</span> of{' '}
                {stats.polls.toLocaleString()}
              </span>
            </span>
            <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <span
                className="block h-full rounded-full bg-white/[0.3]"
                style={{ width: `${stats.polls ? (r.value / stats.polls) * 100 : 0}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={`${card} px-5 py-4`}>
          <div className="h-2.5 w-20 animate-pulse rounded bg-white/[0.06]" />
          <div className="mt-3 h-6 w-12 animate-pulse rounded bg-white/[0.08]" />
        </div>
      ))}
    </div>
  )
}

function Empty() {
  return (
    <div className={`${card} px-6 py-12 sm:px-10 sm:py-16`}>
      <h2 className="text-[22px] font-medium tracking-[-0.025em] text-ink">No numbers yet</h2>
      <p className="mt-2 max-w-[30rem] text-[14.5px] leading-relaxed text-muted">
        Create a poll and share it. Votes, your busiest poll and your poll mix show up here.
      </p>
      <ButtonLink to="/new" className="mt-8">
        <PlusIcon size={16} />
        New poll
      </ButtonLink>
    </div>
  )
}

export default function AnalyticsPage() {
  const { polls, loading, error, refresh } = useMyPolls()
  const stats = summarize(polls)
  return (
    <PageBody>
      <PageHeader title="Analytics" description="How your polls are doing." />
      <div className="mt-10">
        {loading ? (
          <Skeleton />
        ) : error ? (
          <div className="flex flex-col items-start gap-4">
            <FormAlert>{error}</FormAlert>
            <Button variant="ghost" size="sm" onClick={refresh}>
              Try again
            </Button>
          </div>
        ) : polls.length === 0 ? (
          <Empty />
        ) : (
          <>
            <Tiles stats={stats} />
            <div className="mt-3 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
              <VotesPerPoll stats={stats} />
              <div className="flex flex-col gap-3">
                <MostVoted poll={stats.busiest} />
                <PollTypes stats={stats} />
              </div>
            </div>
          </>
        )}
      </div>
    </PageBody>
  )
}
