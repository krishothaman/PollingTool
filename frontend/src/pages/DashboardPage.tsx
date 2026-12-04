import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { PageBody, PageHeader } from '../components/AppShell'
import { ArrowRightIcon, ClockIcon, LinkIcon, PlusIcon, BarsIcon } from '../components/landing/icons'
import { useMyPolls } from '../components/MyPolls'
import { Button, ButtonLink } from '../components/ui/Button'
import { FormAlert } from '../components/ui/Field'
import { ModePill, StatusPill } from '../components/ui/Pill'
import { clockTime, plural, shortDate } from '../lib/format'
import type { PollSummary } from '../types/api'

function PollRow({ poll }: { poll: PollSummary }) {
  return (
    <li>
      <Link
        to={`/p/${poll.id}`}
        className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 px-5 py-4 transition-colors duration-200 hover:bg-white/[0.03] focus-visible:bg-white/[0.03] sm:px-6"
      >
        <div className="min-w-0">
          <p className="line-clamp-2 text-[15px] font-medium leading-snug tracking-[-0.01em] text-ink">
            {poll.question}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted">
            <span>{shortDate(poll.createdAt)}</span>
            <span aria-hidden="true" className="text-dim">
              ·
            </span>
            <span>{plural(poll.options.length, 'option')}</span>
            {poll.status === 'open' && poll.closesAt && (
              <>
                <span aria-hidden="true" className="text-dim">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <ClockIcon size={12} />
                  ends {clockTime(poll.closesAt)}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="hidden items-center gap-1.5 sm:flex">
            <ModePill mode={poll.mode} />
            <StatusPill status={poll.status} />
          </span>
          <span className="tabular w-[5.5rem] text-right text-[14px] text-soft">
            <span className="font-medium text-ink">{poll.total.toLocaleString()}</span>{' '}
            {poll.total === 1 ? 'vote' : 'votes'}
          </span>
          <ArrowRightIcon
            size={15}
            className="hidden text-dim transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-soft sm:block"
          />
        </div>
        <span className="flex items-center gap-1.5 sm:hidden">
          <ModePill mode={poll.mode} />
          <StatusPill status={poll.status} />
        </span>
      </Link>
    </li>
  )
}

function Group({ title, polls }: { title: string; polls: PollSummary[] }) {
  if (polls.length === 0) return null
  return (
    <section aria-label={title} className="mt-10 first:mt-0">
      <h2 className="flex items-baseline gap-2 text-[13.5px] font-medium text-soft">
        {title}
        <span className="tabular text-[12.5px] font-normal text-muted">{polls.length}</span>
      </h2>
      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-[#0c0b0c]/80">
        {polls.map((p) => (
          <PollRow key={p.id} poll={p} />
        ))}
      </ul>
    </section>
  )
}

function Skeleton() {
  return (
    <div
      aria-hidden="true"
      className="divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-[#0c0b0c]/80"
    >
      {[0.8, 0.55, 0.7].map((w) => (
        <div key={w} className="flex items-center justify-between gap-6 px-6 py-5">
          <div className="flex-1">
            <div className="h-3.5 animate-pulse rounded bg-white/[0.07]" style={{ width: `${w * 100}%` }} />
            <div className="mt-2.5 h-2.5 w-28 animate-pulse rounded bg-white/[0.05]" />
          </div>
          <div className="h-3.5 w-16 animate-pulse rounded bg-white/[0.06]" />
        </div>
      ))}
    </div>
  )
}

const STEPS = [
  { icon: PlusIcon, title: 'Ask', text: 'Write a question and up to six options.' },
  { icon: LinkIcon, title: 'Share', text: 'Send the link or put the QR code on screen.' },
  { icon: BarsIcon, title: 'Watch', text: 'Results update on every screen while people vote.' },
]

function EmptyState() {
  return (
    <div className="rounded-[18px] border border-line bg-[#0c0b0c]/80 px-6 py-12 sm:px-10 sm:py-16">
      <h2 className="text-[22px] font-medium tracking-[-0.025em] text-ink">No polls yet</h2>
      <p className="mt-2 max-w-[30rem] text-[14.5px] leading-relaxed text-muted">
        Your first poll takes about a minute. Nobody needs an account to vote.
      </p>
      <ol className="mt-8 grid gap-6 sm:grid-cols-3 sm:gap-8">
        {STEPS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-soft">
              <Icon size={15} />
            </span>
            <span>
              <span className="block text-[14px] font-medium text-ink">{title}</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <ButtonLink to="/new" className="mt-10">
        <PlusIcon size={16} />
        Create your first poll
      </ButtonLink>
    </div>
  )
}

function DashboardBody() {
  const { user } = useAuth()
  const { polls, loading, error, refresh } = useMyPolls()
  const live = polls.filter((p) => p.status === 'open')
  const closed = polls.filter((p) => p.status === 'closed')
  const votes = polls.reduce((n, p) => n + p.total, 0)

  return (
    <PageBody>
      <PageHeader
        title="My polls"
        description={
          polls.length > 0
            ? `${live.length ? `${live.length} live now · ` : ''}${plural(votes, 'vote')} across ${plural(polls.length, 'poll')}`
            : `Signed in as ${user?.name ?? ''}`
        }
        actions={
          <ButtonLink to="/new">
            <PlusIcon size={16} />
            New poll
          </ButtonLink>
        }
      />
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
          <EmptyState />
        ) : (
          <>
            <Group title="Live" polls={live} />
            <Group title="Closed" polls={closed} />
          </>
        )}
      </div>
    </PageBody>
  )
}

export default DashboardBody
