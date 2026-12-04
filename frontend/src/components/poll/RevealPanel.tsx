import type { MyVote, PollOption, Reveal } from '../../types/api'
import { CheckIcon, CrossIcon, EyeOffIcon } from '../landing/icons'

export function HiddenTally({
  options,
  total,
  myVote,
  size = 'md',
}: {
  options: PollOption[]
  total: number
  myVote?: MyVote
  size?: 'md' | 'lg'
}) {
  const big = size === 'lg'
  const guess = options.find((o) => o.id === myVote?.predictedOptionId)
  return (
    <div>
      <div className="flex items-baseline gap-3">
        <span
          className={`tabular font-medium leading-none tracking-[-0.045em] text-ink ${big ? 'text-[7rem] lg:text-[9rem]' : 'text-[3.6rem] sm:text-[4.2rem]'}`}
        >
          {total}
        </span>
        <span className={`text-soft ${big ? 'text-[28px]' : 'text-[17px]'}`}>
          {total === 1 ? 'vote in' : 'votes in'}
        </span>
      </div>
      <p className={`mt-2 text-muted ${big ? 'text-[20px]' : 'text-[13.5px]'}`}>
        Results stay hidden until the poll closes.
      </p>
      {!big && (
        <ul className="mt-6 flex flex-col gap-2.5" aria-label="Options">
          {options.map((o) => {
            const mine = myVote?.optionId === o.id
            return (
              <li
                key={o.id}
                className={`flex min-h-[52px] items-center justify-between gap-4 rounded-[11px] border border-dashed px-4 py-3 text-[15px] ${
                  mine ? 'border-rose/45 text-ink' : 'border-white/[0.13] text-soft'
                }`}
              >
                <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="break-words font-medium">{o.text}</span>
                  {mine && <span className="text-[12px] font-medium text-rose/90">your vote</span>}
                </span>
                <EyeOffIcon size={16} className="shrink-0 text-dim" />
              </li>
            )
          })}
        </ul>
      )}
      {guess && (
        <p className="mt-4 text-[13.5px] text-muted">
          Your guess for the room: <span className="text-soft">{guess.text}</span>
        </p>
      )}
    </div>
  )
}

export function RevealPanel({
  reveal,
  options,
  myVote,
  size = 'md',
}: {
  reveal: Reveal
  options: PollOption[]
  myVote?: MyVote
  size?: 'md' | 'lg'
}) {
  const big = size === 'lg'
  const guessed = myVote?.predictedOptionId
  const guessText = options.find((o) => o.id === guessed)?.text
  const accuracy = reveal.roomAccuracy === null ? null : Math.round(reveal.roomAccuracy * 100)
  const winnerText =
    options
      .filter((o) => reveal.winners.includes(o.id))
      .map((o) => o.text)
      .join(' or ') || 'the winner'
  if (!guessed && accuracy === null) return null

  return (
    <div className={`anim-panel rounded-[14px] border border-rose/25 bg-rose/[0.07] ${big ? 'p-6' : 'p-4 sm:p-5'}`}>
      {guessed && myVote?.calledIt !== undefined && (
        <div className="mb-3 last:mb-0">
          <p className={`flex items-center gap-2 font-medium text-ink ${big ? 'text-[22px]' : 'text-[16px]'}`}>
            {myVote.calledIt ? (
              <CheckIcon size={big ? 22 : 17} className="text-rose" />
            ) : (
              <CrossIcon size={big ? 22 : 17} className="text-soft" />
            )}
            {myVote.calledIt ? 'You read the room' : 'The room surprised you'}
          </p>
          <p className="mt-1 text-[13px] text-soft/80">You guessed {guessText}.</p>
        </div>
      )}
      {accuracy !== null && (
        <p className={`text-soft ${big ? 'text-[20px]' : 'text-[14px]'}`}>
          <span className="tabular font-medium text-ink">{accuracy}%</span> guessed the room would pick{' '}
          <span className="font-medium text-ink">{winnerText}</span>{' '}
          <span className="tabular whitespace-nowrap text-muted">
            ({reveal.correctPredictions} of {reveal.totalPredictions}{' '}
            {reveal.totalPredictions === 1 ? 'guess' : 'guesses'} right)
          </span>
        </p>
      )}
    </div>
  )
}
