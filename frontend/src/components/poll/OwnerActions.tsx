import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, sentence } from '../../api/client'
import { closePoll, deletePoll } from '../../api/polls'
import type { Poll, PollView } from '../../types/api'
import { LockIcon, TrashIcon } from '../landing/icons'
import { Button } from '../ui/Button'

type Confirming = 'close' | 'delete' | null

interface OwnerActionsProps {
  poll: Poll
  onClosed: (view: PollView) => void
  closeOnly?: boolean
}

export function OwnerActions({ poll, onClosed, closeOnly = false }: OwnerActionsProps) {
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState<Confirming>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (action: 'close' | 'delete') => {
    setBusy(true)
    setError('')
    try {
      if (action === 'close') {
        onClosed(await closePoll(poll.id))
        setConfirming(null)
      } else {
        await deletePoll(poll.id)
        navigate('/dashboard', { replace: true })
        return
      }
    } catch (err) {
      setError(err instanceof ApiError ? sentence(err.message) : 'That did not work. Try again.')
    }
    setBusy(false)
  }

  if (confirming) {
    const closing = confirming === 'close'
    return (
      <div
        role="group"
        aria-label={closing ? 'Confirm closing' : 'Confirm delete'}
        className={`anim-panel flex flex-wrap items-center gap-3 ${closeOnly ? 'justify-center' : ''}`}
      >
        <p className="mr-auto text-[14px] text-soft">
          {closing
            ? 'Close voting now? Everyone sees the final results.'
            : 'Delete this poll and all its votes? This cannot be undone.'}
        </p>
        <Button variant="quiet" size="sm" disabled={busy} onClick={() => setConfirming(null)}>
          Cancel
        </Button>
        <Button variant={closing ? 'primary' : 'danger'} size="sm" loading={busy} onClick={() => void run(confirming)}>
          {closing ? 'Close voting' : 'Delete poll'}
        </Button>
        {error && (
          <p role="alert" className="w-full text-[13px] text-danger">
            {error}
          </p>
        )}
      </div>
    )
  }

  if (closeOnly && poll.status !== 'open') return null

  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${closeOnly ? 'justify-center' : ''}`}>
      {poll.status === 'open' && (
        <Button variant="ghost" size="sm" onClick={() => setConfirming('close')}>
          <LockIcon size={14} />
          Close voting
        </Button>
      )}
      {!closeOnly && (
        <Button
          variant="quiet"
          size="sm"
          onClick={() => setConfirming('delete')}
          className="ml-auto text-muted hover:text-danger"
        >
          <TrashIcon size={15} />
          Delete
        </Button>
      )}
    </div>
  )
}
