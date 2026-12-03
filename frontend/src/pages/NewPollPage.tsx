import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, fieldMessage, generalMessage } from '../api/client'
import { createPoll } from '../api/polls'
import { PageBody, PageHeader } from '../components/AppShell'
import { ClockIcon, CrossIcon, EyeIcon, EyeOffIcon, PlusIcon, SparkIcon } from '../components/landing/icons'
import { Button } from '../components/ui/Button'
import { Segmented, Switch } from '../components/ui/Choice'
import { FieldError, FormAlert, TextAreaField, controlClass } from '../components/ui/Field'
import type { PollMode } from '../types/api'

const MIN_QUESTION = 5
const MAX_QUESTION = 200
const MIN_OPTIONS = 2
const MAX_OPTIONS = 6
const MAX_OPTION_LEN = 80
const DURATIONS = ['off', '1', '2', '5', '10', '30'] as const
type Duration = (typeof DURATIONS)[number]

const LETTERS = 'ABCDEF'
const clean = (s: string) => s.trim().replace(/\s+/g, ' ')
const runes = (s: string) => [...s].length

interface Errors {
  question?: string
  options?: string
  option?: Record<number, string>
  durationMinutes?: string
  mode?: string
}

function validate(question: string, options: string[]): Errors {
  const errs: Errors = {}
  const q = runes(clean(question))
  if (q < MIN_QUESTION) errs.question = `Question must be at least ${MIN_QUESTION} characters`
  else if (q > MAX_QUESTION) errs.question = `Question must be at most ${MAX_QUESTION} characters`

  const option: Record<number, string> = {}
  const seen = new Map<string, number>()
  options.forEach((raw, i) => {
    const o = clean(raw)
    if (!o) option[i] = 'Fill this in or remove it'
    else if (runes(o) > MAX_OPTION_LEN) option[i] = `Keep it under ${MAX_OPTION_LEN} characters`
    else if (seen.has(o.toLowerCase())) option[i] = `Same as option ${LETTERS[seen.get(o.toLowerCase())!]}`
    else seen.set(o.toLowerCase(), i)
  })
  if (Object.keys(option).length) errs.option = option
  return errs
}

function Preview({
  question,
  options,
  mode,
  readTheRoom,
  duration,
}: {
  question: string
  options: string[]
  mode: PollMode
  readTheRoom: boolean
  duration: Duration
}) {
  const q = clean(question)
  return (
    <div aria-hidden="true" className="sticky top-8">
      <p className="text-[12px] text-muted">What voters see</p>
      <div className="mt-3 rounded-[18px] border border-line-strong bg-[#0c0b0c]/92 p-5 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85),0_10px_24px_-12px_rgba(0,0,0,0.55)]">
        <div className="flex items-center justify-between gap-3">
          {mode === 'reveal' ? (
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-line-strong px-2.5 text-[11.5px] font-medium text-soft">
              <EyeOffIcon size={12} />
              Results at the end
            </span>
          ) : (
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-rose/30 bg-rose/10 px-2.5 text-[11.5px] font-medium text-rose">
              <span className="size-1.5 rounded-full bg-rose" />
              Live results
            </span>
          )}
          {duration !== 'off' && (
            <span className="tabular inline-flex items-center gap-1.5 text-[12px] text-soft">
              <ClockIcon size={13} />
              {duration}:00
            </span>
          )}
        </div>
        <p
          className={`mt-4 text-pretty text-[18px] font-medium leading-snug tracking-[-0.02em] ${q ? 'text-ink' : 'text-dim'}`}
        >
          {q || 'Your question shows up here'}
        </p>
        <ul className="mt-4 flex flex-col gap-2">
          {options.map((o, i) => (
            <li
              key={i}
              className="flex min-h-10 items-center gap-2.5 rounded-[11px] border border-line px-3 py-2 text-[13.5px] text-soft"
            >
              <span className="tabular text-[11px] font-medium text-muted">{LETTERS[i]}</span>
              <span className={`min-w-0 break-words ${clean(o) ? '' : 'text-dim'}`}>
                {clean(o) || `Option ${i + 1}`}
              </span>
            </li>
          ))}
        </ul>
        {mode === 'reveal' && readTheRoom && (
          <p className="mt-4 flex items-center gap-2 text-[12.5px] text-soft">
            <SparkIcon size={14} className="text-rose" />
            Then: what will the room pick?
          </p>
        )}
        <span className="mt-5 flex h-10 items-center justify-center rounded-full bg-pill text-[13px] font-medium text-[#0d0b0c]">
          Cast my vote
        </span>
      </div>
    </div>
  )
}

export default function NewPollPage() {
  const navigate = useNavigate()
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [mode, setMode] = useState<PollMode>('live')
  const [readTheRoom, setReadTheRoom] = useState(true)
  const [duration, setDuration] = useState<Duration>('off')
  const [errors, setErrors] = useState<Errors>({})
  const [alert, setAlert] = useState('')
  const [busy, setBusy] = useState(false)
  const optionRefs = useRef<(HTMLInputElement | null)[]>([])
  const pendingFocus = useRef<number | null>(null)

  const setOption = (i: number, v: string) => {
    setOptions((o) => o.map((x, j) => (j === i ? v : x)))
    if (errors.option?.[i] || errors.options) setErrors((e) => ({ ...e, options: undefined, option: undefined }))
  }

  const addOption = () => {
    if (options.length >= MAX_OPTIONS) return
    pendingFocus.current = options.length
    setOptions((o) => [...o, ''])
  }

  const removeOption = (i: number) => {
    if (options.length <= MIN_OPTIONS) return
    setOptions((o) => o.filter((_, j) => j !== i))
    setErrors((e) => ({ ...e, options: undefined, option: undefined }))
    optionRefs.current[Math.max(0, i - 1)]?.focus()
  }

  const bindOptionRef = (i: number) => (el: HTMLInputElement | null) => {
    optionRefs.current[i] = el
    if (el && pendingFocus.current === i) {
      pendingFocus.current = null
      el.focus()
    }
  }

  const onOptionKey = (e: KeyboardEvent<HTMLInputElement>, i: number) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (i < options.length - 1) optionRefs.current[i + 1]?.focus()
    else if (options.length < MAX_OPTIONS && clean(options[i])) addOption()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setAlert('')
    const local = validate(question, options)
    setErrors(local)
    if (Object.keys(local).length) return

    setBusy(true)
    try {
      const poll = await createPoll({
        question: clean(question),
        options: options.map(clean),
        mode,
        readTheRoom: mode === 'reveal' && readTheRoom,
        durationMinutes: duration === 'off' ? null : Number(duration),
      })
      navigate(`/p/${poll.id}`)
    } catch (err) {
      const f = err instanceof ApiError ? err.fields : undefined
      setErrors({
        question: fieldMessage('Question', f?.question),
        options: fieldMessage('Options', f?.options),
        mode: fieldMessage('Mode', f?.mode ?? f?.readTheRoom),
        durationMinutes: fieldMessage('Countdown', f?.durationMinutes),
      })
      setAlert(generalMessage(err))
      setBusy(false)
    }
  }

  const qLen = runes(clean(question))

  return (
    <PageBody>
      <PageHeader
        title="New poll"
        description="Ask a question, then share the link. Votes show up the moment they land."
      />
      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
        <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-9">
          <FormAlert>{alert}</FormAlert>

          <TextAreaField
            label="Question"
            placeholder="What should we build at the hackathon?"
            rows={2}
            autoFocus
            maxLength={MAX_QUESTION + 40}
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value)
              if (errors.question) setErrors((x) => ({ ...x, question: undefined }))
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                optionRefs.current[0]?.focus()
              }
            }}
            error={errors.question}
            aside={
              <span className={`tabular text-[12px] ${qLen > MAX_QUESTION ? 'text-danger' : 'text-muted'}`}>
                {qLen}/{MAX_QUESTION}
              </span>
            }
          />

          <fieldset>
            <legend className="text-[13.5px] font-medium text-soft">Options</legend>
            <ol className="mt-2 flex flex-col gap-2">
              {options.map((o, i) => {
                const err = errors.option?.[i]
                return (
                  <li key={i}>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="tabular pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[12px] font-medium text-muted"
                      >
                        {LETTERS[i]}
                      </span>
                      <input
                        ref={bindOptionRef(i)}
                        aria-label={`Option ${LETTERS[i]}`}
                        aria-invalid={err ? true : undefined}
                        aria-describedby={err ? `option-${i}-error` : undefined}
                        placeholder={`Option ${i + 1}`}
                        maxLength={MAX_OPTION_LEN + 20}
                        value={o}
                        onChange={(e) => setOption(i, e.target.value)}
                        onKeyDown={(e) => onOptionKey(e, i)}
                        className={`h-11 pl-9 ${options.length > MIN_OPTIONS ? 'pr-11' : ''} ${controlClass(!!err)}`}
                      />
                      {options.length > MIN_OPTIONS && (
                        <button
                          type="button"
                          onClick={() => removeOption(i)}
                          aria-label={`Remove option ${LETTERS[i]}`}
                          className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.06] hover:text-ink"
                        >
                          <CrossIcon size={14} />
                        </button>
                      )}
                    </div>
                    <FieldError id={`option-${i}-error`}>{err}</FieldError>
                  </li>
                )
              })}
            </ol>
            <FieldError>{errors.options}</FieldError>
            <div className="mt-3 flex items-center justify-between gap-4">
              <Button
                variant="quiet"
                size="sm"
                onClick={addOption}
                disabled={options.length >= MAX_OPTIONS}
                className="-ml-2"
              >
                <PlusIcon size={15} />
                Add option
              </Button>
              <span className="tabular text-[12px] text-muted">
                {options.length} of {MAX_OPTIONS}
              </span>
            </div>
          </fieldset>

          <div className="flex flex-col gap-3">
            <p className="text-[13.5px] font-medium text-soft">Results</p>
            <Segmented
              label="Results"
              value={mode}
              onChange={setMode}
              className="w-full sm:w-[22rem]"
              options={[
                {
                  value: 'live',
                  label: (
                    <>
                      <EyeIcon size={15} />
                      Live
                    </>
                  ),
                },
                {
                  value: 'reveal',
                  label: (
                    <>
                      <EyeOffIcon size={15} />
                      Reveal
                    </>
                  ),
                },
              ]}
            />
            <p className="text-[13px] leading-snug text-muted">
              {mode === 'live'
                ? 'Everyone watches the bars move as votes land.'
                : 'Only the vote count shows until you close the poll. Then the room sees the results together.'}
            </p>
            <FieldError>{errors.mode}</FieldError>
            {mode === 'reveal' && (
              <div className="anim-panel mt-2 rounded-[14px] border border-line bg-white/[0.02] p-4">
                <Switch
                  label="Read the Room"
                  description="Voters also guess what the room will pick. The reveal shows who called it."
                  checked={readTheRoom}
                  onChange={setReadTheRoom}
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-[13.5px] font-medium text-soft">Countdown</p>
            <Segmented
              label="Countdown"
              value={duration}
              onChange={setDuration}
              className="w-full sm:w-[26rem]"
              options={DURATIONS.map((d) => ({ value: d, label: d === 'off' ? 'Off' : `${d}m` }))}
            />
            <p className="text-[13px] leading-snug text-muted">
              {duration === 'off'
                ? 'The poll stays open until you close it.'
                : `The poll closes on its own ${duration} ${duration === '1' ? 'minute' : 'minutes'} after you create it.`}
            </p>
            <FieldError>{errors.durationMinutes}</FieldError>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-7">
            <Button type="submit" loading={busy}>
              Create poll
            </Button>
            <Button variant="quiet" onClick={() => navigate(-1)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </form>

        <div className="hidden lg:block">
          <Preview question={question} options={options} mode={mode} readTheRoom={readTheRoom} duration={duration} />
        </div>
      </div>
    </PageBody>
  )
}
