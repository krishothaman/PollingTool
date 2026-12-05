import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { getPoll } from '../api/polls'
import { useAuth, useCreateHref } from '../auth/AuthContext'
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, SparkIcon } from '../components/landing/icons'
import { ConnectionBanner, LiveMeta } from '../components/poll/LiveMeta'
import { OwnerActions } from '../components/poll/OwnerActions'
import { PollBackdrop, RidgeStage, SceneMessage, SceneTop, scenePanelClass } from '../components/poll/PollScene'
import { ResultBars } from '../components/poll/ResultBars'
import { HiddenTally, RevealPanel } from '../components/poll/RevealPanel'
import { CopyLinkButton, SharePanel } from '../components/poll/SharePanel'
import { StarSky } from '../components/poll/StarSky'
import { VoteForm } from '../components/poll/VoteForm'
import { Button, ButtonLink } from '../components/ui/Button'
import { ModePill } from '../components/ui/Pill'
import { useCountdown } from '../hooks/useCountdown'
import { useLeaderFlash } from '../hooks/useLeaderFlash'
import { APP_NAME } from '../config'
import { clockTime, plural } from '../lib/format'
import { leaderOf } from '../lib/leader'
import { useLivePoll } from '../live/useLivePoll'
import type { PollView } from '../types/api'

const SKY = 'h-[clamp(140px,20dvh,176px)] sm:h-[clamp(160px,26dvh,260px)]'
const PANEL_PAD = 'px-5 pb-7 pt-6 sm:px-10 sm:pb-10 sm:pt-9'

type Load =
  { kind: 'loading' } | { kind: 'ready'; view: PollView } | { kind: 'missing' } | { kind: 'error'; message: string }

export default function PollPage() {
  const { id = '' } = useParams()
  const [load, setLoad] = useState<Load>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoad({ kind: 'loading' })
    getPoll(id)
      .then((view) => !cancelled && setLoad({ kind: 'ready', view }))
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) setLoad({ kind: 'missing' })
        else setLoad({ kind: 'error', message: err instanceof ApiError ? err.message : 'Something went wrong.' })
      })
    return () => {
      cancelled = true
    }
  }, [id, attempt])

  if (load.kind === 'loading') return <PollSkeleton />
  if (load.kind === 'missing') {
    return (
      <SceneMessage
        title="This poll doesn't exist"
        body="The link may be mistyped, or the poll was deleted by its creator."
        action={<ButtonLink to="/">Go to the home page</ButtonLink>}
      />
    )
  }
  if (load.kind === 'error') {
    return (
      <SceneMessage
        title="We couldn't load this poll"
        body={`${load.message} Check your connection, then try again.`}
        action={<Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}
      />
    )
  }
  return <LivePoll key={id} initial={load.view} />
}

function LivePoll({ initial }: { initial: PollView }) {
  const { user } = useAuth()
  const createHref = useCreateHref()
  const { state, applyView, markDeleted } = useLivePoll(initial.poll.id)
  const [peeking, setPeeking] = useState(false)
  const [ownerVoting, setOwnerVoting] = useState(false)
  const [justVoted, setJustVoted] = useState(false)

  useEffect(() => applyView(initial), [initial, applyView])

  const view = state.view ?? initial
  const { poll } = view
  const open = poll.status === 'open'
  const isOwner = user?.id === poll.ownerId
  const secondsLeft = useCountdown(open ? poll.closesAt : null)
  const liveCounts = open && poll.mode === 'live' ? view.counts : undefined
  const flashKey = useLeaderFlash(liveCounts)

  const refresh = useCallback(
    () =>
      getPoll(poll.id)
        .then(applyView)
        .catch((err: unknown) => {
          if (err instanceof ApiError && err.status === 404) markDeleted()
        }),
    [poll.id, applyView, markDeleted],
  )

  useEffect(() => {
    document.title = `${poll.question} · ${APP_NAME}`
  }, [poll.question])

  useEffect(() => {
    if (!open || secondsLeft !== 0) return
    const id = window.setTimeout(refresh, 2500)
    return () => window.clearTimeout(id)
  }, [open, secondsLeft, refresh])

  if (state.deleted) {
    return (
      <SceneMessage
        title="This poll was deleted"
        body="Its creator removed it, along with every vote."
        action={<ButtonLink to={createHref}>Create your own poll</ButtonLink>}
      />
    )
  }

  const onVoted = (next: PollView) => {
    applyView(next)
    setJustVoted(true)
    setOwnerVoting(false)
  }

  const showBallot = open && !view.myVote && (isOwner ? ownerVoting : !peeking)

  let body
  if (!open) {
    body = (
      <div className="flex flex-col gap-6">
        <ResultBars
          options={poll.options}
          counts={view.counts ?? {}}
          total={view.total}
          myOptionId={view.myVote?.optionId}
          winners={view.reveal?.winners}
          animateIn={poll.mode === 'reveal'}
        />
        {poll.readTheRoom && view.reveal && (
          <RevealPanel reveal={view.reveal} options={poll.options} myVote={view.myVote} />
        )}
      </div>
    )
  } else if (showBallot) {
    body = (
      <>
        <VoteForm poll={poll} onVoted={onVoted} onStale={refresh} />
        {!isOwner && poll.mode === 'live' && (
          <button
            type="button"
            onClick={() => setPeeking(true)}
            className="mt-5 text-[13px] text-muted underline decoration-white/20 underline-offset-4 transition-colors hover:text-soft"
          >
            See live results without voting
          </button>
        )}
        {isOwner && (
          <Button variant="quiet" size="sm" className="mt-4" onClick={() => setOwnerVoting(false)}>
            Back to results
          </Button>
        )}
      </>
    )
  } else if (poll.mode === 'reveal') {
    body = <HiddenTally options={poll.options} total={view.total} myVote={view.myVote} />
  } else {
    body = (
      <ResultBars
        options={poll.options}
        counts={view.counts ?? {}}
        total={view.total}
        myOptionId={view.myVote?.optionId}
        leaderId={leaderOf(view.counts)}
        flashKey={flashKey}
      />
    )
  }

  const tie = !open && (view.reveal?.winners.length ?? 0) > 1

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-night">
      <PollBackdrop />
      <ConnectionBanner connection={state.connection} />
      <SceneTop>
        <LiveMeta status={poll.status} secondsLeft={secondsLeft} />
        <span className="hidden sm:block">
          <CopyLinkButton pollId={poll.id} />
        </span>
      </SceneTop>

      <StarSky
        seed={poll.id}
        viewers={state.viewers}
        total={view.total}
        connected={state.connection === 'open'}
        closed={!open}
        className={SKY}
      />

      <main id="main" className="relative z-10 mx-auto w-full max-w-[760px] px-3 sm:px-6">
        <RidgeStage>
          <article className={scenePanelClass(PANEL_PAD)}>
            <h1 className="text-balance break-words text-[24px] font-medium leading-[1.2] tracking-[-0.028em] text-ink sm:text-[30px]">
              {poll.question}
            </h1>
            <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-muted sm:text-[14px]">
              {open && poll.mode === 'reveal' ? (
                <span>
                  {poll.readTheRoom
                    ? 'Vote, then guess what the room will pick.'
                    : 'Vote now. Everyone sees the results together at the end.'}
                </span>
              ) : open ? (
                <>
                  <span>
                    <span className="tabular font-medium text-soft">{view.total.toLocaleString()}</span>{' '}
                    {view.total === 1 ? 'vote' : 'votes'}
                  </span>
                  <span className="text-dim">·</span>
                  <span>results update as votes land</span>
                </>
              ) : (
                <>
                  <span>{poll.closedAt ? `Closed at ${clockTime(poll.closedAt)}` : 'Closed'}</span>
                  <span className="text-dim">·</span>
                  <span>{plural(view.total, 'vote')}</span>
                  <span className="text-dim">·</span>
                  <span>{tie ? "it's a tie" : 'final results'}</span>
                </>
              )}
              {(poll.mode === 'reveal' || poll.readTheRoom) && (
                <span className="inline-flex items-center gap-2 sm:ml-1">
                  <ModePill mode={poll.mode} />
                  {poll.readTheRoom && (
                    <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-line-strong px-2.5 text-[12px] font-medium text-soft">
                      <SparkIcon size={12} />
                      Read the Room
                    </span>
                  )}
                </span>
              )}
            </p>
            {justVoted && view.myVote && (
              <p className="anim-fade-up mt-4 inline-flex items-center gap-2 rounded-full border border-rose/30 bg-rose/10 px-3 py-1 text-[13px] text-ink">
                <CheckIcon size={14} className="text-rose" />
                Vote counted
                <span className="text-soft/80">· your star just lit up</span>
              </p>
            )}

            <div className="mt-7">{body}</div>

            {isOwner && open && !view.myVote && !ownerVoting && (
              <Button variant="ghost" size="sm" className="mt-5" onClick={() => setOwnerVoting(true)}>
                <CheckIcon size={14} />
                Cast your own vote
              </Button>
            )}
            {peeking && !view.myVote && open && (
              <Button variant="ghost" size="sm" className="mt-5" onClick={() => setPeeking(false)}>
                Back to voting
              </Button>
            )}
            {!open && user && (
              <ButtonLink to="/dashboard" variant="ghost" size="sm" className="mt-6">
                <ArrowLeftIcon size={14} />
                Back to my polls
              </ButtonLink>
            )}

            {isOwner && (
              <div className="mt-8 border-t border-line pt-5">
                <OwnerActions poll={poll} onClosed={applyView} />
              </div>
            )}
          </article>
        </RidgeStage>
      </main>

      <div className="flex-1 bg-night">
        <div className="mx-auto w-full max-w-[760px] px-5 pb-16 pt-12 sm:px-6 sm:pt-16">
          {isOwner ? (
            <SharePanel pollId={poll.id} closed={!open} />
          ) : (
            <div className="flex flex-col items-start justify-between gap-4 border-t border-line pt-6 sm:flex-row sm:items-center">
              <p className="text-[13.5px] text-muted">Ask a room something of your own. Free, and it takes a minute.</p>
              <div className="flex items-center gap-2">
                <span className="sm:hidden">
                  <CopyLinkButton pollId={poll.id} />
                </span>
                <Link
                  to={createHref}
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-soft transition-colors hover:text-ink"
                >
                  Create a poll
                  <ArrowRightIcon size={14} />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function PollSkeleton() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-night" aria-busy="true">
      <PollBackdrop />
      <SceneTop />
      <div className={`flex items-end justify-center pb-7 ${SKY}`}>
        <span className="h-7 w-40 animate-pulse rounded-full bg-white/[0.07]" />
      </div>
      <main id="main" className="relative z-10 mx-auto w-full max-w-[760px] px-3 sm:px-6">
        <RidgeStage>
          <div className={scenePanelClass(PANEL_PAD)}>
            <span className="sr-only">Loading the poll</span>
            <div className="h-8 w-3/4 animate-pulse rounded-lg bg-white/[0.08]" />
            <div className="mt-3 h-4 w-48 animate-pulse rounded bg-white/[0.06]" />
            <div className="mt-8 flex flex-col gap-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[52px] animate-pulse rounded-[11px] bg-white/[0.05]" />
              ))}
            </div>
          </div>
        </RidgeStage>
      </main>
      <div className="flex-1 bg-night" />
    </div>
  )
}
