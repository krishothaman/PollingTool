import { useState, type FormEvent } from 'react'
import { castVote } from '../../api/polls'
import { ApiError, sentence } from '../../api/client'
import type { Poll, PollView } from '../../types/api'
import { ArrowLeftIcon, CheckIcon } from '../landing/icons'
import { Button } from '../ui/Button'
import { FormAlert } from '../ui/Field'

interface VoteFormProps {
  poll: Poll
  onVoted: (view: PollView) => void
  onStale: () => void
}

function voteError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 429) return "You're voting too fast. Wait a few seconds and try again."
    if (err.status === 0) return err.message
    return sentence(err.message)
  }
  return 'Your vote did not go through. Try again.'
}

function OptionRows({
  name,
  options,
  value,
  onChange,
  legend,
}: {
  name: string
  options: Poll['options']
  value: string
  onChange: (id: string) => void
  legend: string
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-col gap-2.5">
        {options.map((o) => {
          const on = value === o.id
          return (
            <label
              key={o.id}
              className={`group relative flex min-h-[52px] cursor-pointer items-center justify-between gap-4 rounded-[11px] border px-4 py-3 transition-[border-color,background-color] duration-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-rose ${
                on
                  ? 'border-rose/50 bg-rose/10'
                  : 'border-white/[0.09] bg-white/[0.04] hover:border-white/20 hover:bg-white/[0.06]'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={o.id}
                checked={on}
                onChange={() => onChange(o.id)}
                className="peer sr-only"
              />
              <span
                className={`break-words text-[15px] font-medium tracking-[-0.01em] sm:text-[16px] ${on ? 'text-ink' : 'text-soft'}`}
              >
                {o.text}
              </span>
              <span
                aria-hidden="true"
                className={`grid size-5 shrink-0 place-items-center rounded-full border transition-colors duration-200 ${
                  on
                    ? 'border-rose bg-rose text-[#120b0f]'
                    : 'border-white/25 text-transparent group-hover:border-white/40'
                }`}
              >
                <CheckIcon size={12} strokeWidth={2.4} />
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function VoteForm({ poll, onVoted, onStale }: VoteFormProps) {
  const [step, setStep] = useState<'pick' | 'guess'>('pick')
  const [choice, setChoice] = useState('')
  const [guess, setGuess] = useState('')
  const [busy, setBusy] = useState<'vote' | 'skip' | null>(null)
  const [error, setError] = useState('')
  const twoStep = poll.readTheRoom

  const submit = async (prediction: string | undefined, kind: 'vote' | 'skip') => {
    setBusy(kind)
    setError('')
    try {
      onVoted(await castVote(poll.id, choice, prediction))
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 409 || err.status === 404)) {
        onStale()
        return
      }
      setError(voteError(err))
      setBusy(null)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!choice) return
    if (twoStep && step === 'pick') {
      setStep('guess')
      return
    }
    void submit(step === 'guess' ? guess || undefined : undefined, 'vote')
  }

  const chosenText = poll.options.find((o) => o.id === choice)?.text

  return (
    <form onSubmit={onSubmit} noValidate>
      {twoStep && (
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <p className="text-[15px] font-medium text-ink">
            {step === 'pick' ? 'Your answer' : 'What will the room pick?'}
          </p>
          <p className="tabular text-[12.5px] text-muted">Step {step === 'pick' ? 1 : 2} of 2</p>
        </div>
      )}
      {step === 'guess' && (
        <p className="-mt-2 mb-4 text-[13.5px] leading-relaxed text-muted">
          You picked <span className="text-soft">{chosenText}</span>. Now guess what most people chose. You find out
          when the poll closes.
        </p>
      )}

      {step === 'pick' ? (
        <OptionRows name="vote" legend="Your answer" options={poll.options} value={choice} onChange={setChoice} />
      ) : (
        <OptionRows
          name="guess"
          legend="What will the room pick?"
          options={poll.options}
          value={guess}
          onChange={setGuess}
        />
      )}

      {error && (
        <div className="mt-4">
          <FormAlert>{error}</FormAlert>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {step === 'pick' ? (
          <Button type="submit" disabled={!choice} loading={busy === 'vote'}>
            {twoStep ? 'Next: guess the room' : 'Cast my vote'}
          </Button>
        ) : (
          <>
            <Button type="submit" disabled={!guess || busy !== null} loading={busy === 'vote'}>
              Lock in my guess
            </Button>
            <Button
              variant="quiet"
              disabled={busy !== null}
              loading={busy === 'skip'}
              onClick={() => void submit(undefined, 'skip')}
            >
              Skip and vote
            </Button>
            <Button
              variant="quiet"
              size="sm"
              disabled={busy !== null}
              onClick={() => setStep('pick')}
              className="ml-auto"
            >
              <ArrowLeftIcon size={14} />
              Change answer
            </Button>
          </>
        )}
        {step === 'pick' && <p className="text-[12.5px] text-muted">No account needed. One vote per browser.</p>}
      </div>
    </form>
  )
}
