import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { QRCodeSVG } from 'qrcode.react'
import { ApiError } from '../api/client'
import { getPoll } from '../api/polls'
import { useAuth } from '../auth/AuthContext'
import { ArrowLeftIcon, ScreenIcon } from '../components/landing/icons'
import { ConnectionBanner, LiveMeta } from '../components/poll/LiveMeta'
import { OwnerActions } from '../components/poll/OwnerActions'
import { PollBackdrop, RidgeStage, SceneMessage, SceneTop, scenePanelClass } from '../components/poll/PollScene'
import { ResultBars } from '../components/poll/ResultBars'
import { HiddenTally, RevealPanel } from '../components/poll/RevealPanel'
import { pollUrl } from '../components/poll/SharePanel'
import { StarSky } from '../components/poll/StarSky'
import { Button, ButtonLink } from '../components/ui/Button'
import { FullPageLoader } from '../components/RequireLogin'
import { useCountdown } from '../hooks/useCountdown'
import { useLeaderFlash } from '../hooks/useLeaderFlash'
import { plural } from '../lib/format'
import { leaderOf } from '../lib/leader'
import { useLivePoll } from '../live/useLivePoll'
import type { PollView } from '../types/api'

export default function PresentPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const [view, setView] = useState<PollView | null>(null)
  const [failed, setFailed] = useState<'missing' | 'error' | null>(null)

  useEffect(() => {
    let cancelled = false
    getPoll(id)
      .then((v) => !cancelled && setView(v))
      .catch(
        (err) =>
          !cancelled &&
          setFailed(err instanceof ApiError && (err.status === 404 || err.status === 400) ? 'missing' : 'error'),
      )
    return () => {
      cancelled = true
    }
  }, [id])

  if (failed === 'missing') {
    return (
      <SceneMessage
        title="This poll doesn't exist"
        body="It may have been deleted. Your other polls are on your dashboard."
        action={<ButtonLink to="/dashboard">Go to my polls</ButtonLink>}
      />
    )
  }
  if (failed === 'error') {
    return (
      <SceneMessage
        title="We couldn't load this poll"
        body="Check your connection, then reload the page."
        action={<Button onClick={() => window.location.reload()}>Reload</Button>}
      />
    )
  }
  if (!view) return <FullPageLoader label="Opening presenter view" />
  if (view.poll.ownerId !== user?.id) {
    return (
      <SceneMessage
        title="Only the poll's creator can present it"
        body="You can still vote and watch the results on the poll page."
        action={<ButtonLink to={`/p/${id}`}>Open the poll</ButtonLink>}
      />
    )
  }
  return <Presenter initial={view} />
}

function Presenter({ initial }: { initial: PollView }) {
  const { state, applyView } = useLivePoll(initial.poll.id)
  useEffect(() => applyView(initial), [initial, applyView])

  const view = state.view ?? initial
  const { poll } = view
  const open = poll.status === 'open'
  const secondsLeft = useCountdown(open ? poll.closesAt : null)
  const flashKey = useLeaderFlash(open && poll.mode === 'live' ? view.counts : undefined)
  const url = pollUrl(poll.id)

  useEffect(() => {
    document.title = `Presenting: ${poll.question}`
  }, [poll.question])

  if (state.deleted) {
    return (
      <SceneMessage
        title="This poll was deleted"
        body="It no longer exists, so there is nothing to present."
        action={<ButtonLink to="/dashboard">Go to my polls</ButtonLink>}
      />
    )
  }

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.()
  }

  let body
  if (!open) {
    body = (
      <div className="flex flex-col gap-7">
        <ResultBars
          options={poll.options}
          counts={view.counts ?? {}}
          total={view.total}
          winners={view.reveal?.winners}
          animateIn={poll.mode === 'reveal'}
          size="lg"
        />
        {poll.readTheRoom && view.reveal && <RevealPanel reveal={view.reveal} options={poll.options} size="lg" />}
      </div>
    )
  } else if (poll.mode === 'reveal') {
    body = <HiddenTally options={poll.options} total={view.total} size="lg" />
  } else {
    body = (
      <ResultBars
        options={poll.options}
        counts={view.counts ?? {}}
        total={view.total}
        leaderId={leaderOf(view.counts)}
        flashKey={flashKey}
        size="lg"
      />
    )
  }

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-night">
      <PollBackdrop />
      <ConnectionBanner connection={state.connection} />
      <SceneTop>
        <LiveMeta status={poll.status} secondsLeft={secondsLeft} />
        <span className="hidden md:block">
          <Button variant="quiet" size="sm" onClick={fullscreen}>
            <ScreenIcon size={15} />
            Full screen
          </Button>
        </span>
        <ButtonLink to={`/p/${poll.id}`} variant="ghost" size="sm">
          <ArrowLeftIcon size={14} />
          Exit
        </ButtonLink>
      </SceneTop>

      <StarSky
        seed={poll.id}
        viewers={state.viewers}
        total={view.total}
        connected={state.connection === 'open'}
        closed={!open}
        presenter
        className="h-[150px] lg:h-[190px]"
      />

      <main id="main" className="relative z-10 mx-auto w-full max-w-[1320px] px-4 sm:px-8">
        <RidgeStage>
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_300px] lg:gap-8">
            <article className={scenePanelClass('px-6 pb-8 pt-8 sm:px-12 sm:pb-11 sm:pt-11')}>
              <h1 className="text-balance break-words text-[32px] font-medium leading-[1.1] tracking-[-0.035em] text-ink sm:text-[44px] xl:text-[54px]">
                {poll.question}
              </h1>
              <p className="mt-3 text-[17px] text-muted lg:text-[19px]">
                {open ? (
                  poll.mode === 'live' ? (
                    <>
                      <span className="tabular">{view.total.toLocaleString()}</span>{' '}
                      {view.total === 1 ? 'vote' : 'votes'} so far
                    </>
                  ) : (
                    'Results are hidden until voting closes'
                  )
                ) : (
                  `Final results · ${plural(view.total, 'vote')}`
                )}
              </p>
              <div className="mt-9">{body}</div>
            </article>

            <aside className={scenePanelClass('flex flex-col items-center gap-4 p-6 text-center lg:sticky lg:top-6')}>
              <p className="text-[19px] font-medium tracking-[-0.02em] text-ink">
                {open ? 'Scan to vote' : 'Voting is closed'}
              </p>
              <span className={`rounded-[16px] bg-[#f2f0f1] p-3.5 transition-opacity ${open ? '' : 'opacity-40'}`}>
                <QRCodeSVG
                  value={url}
                  size={228}
                  bgColor="#f2f0f1"
                  fgColor="#0b0a0b"
                  level="M"
                  title="QR code for the poll link"
                />
              </span>
              <p className="break-all text-[15px] font-medium text-soft">{url.replace(/^https?:\/\//, '')}</p>
              <p className="text-[13px] text-muted">No account needed</p>
              <div className="mt-1 w-full border-t border-line pt-4">
                {open ? (
                  <OwnerActions poll={poll} onClosed={applyView} closeOnly />
                ) : (
                  <ButtonLink to="/dashboard" variant="ghost" size="sm">
                    <ArrowLeftIcon size={14} />
                    Back to my polls
                  </ButtonLink>
                )}
              </div>
            </aside>
          </div>
        </RidgeStage>
      </main>

      <div className="min-h-24 flex-1 bg-night" />
    </div>
  )
}
