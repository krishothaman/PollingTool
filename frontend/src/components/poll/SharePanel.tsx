import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { CheckIcon, CopyIcon, ScreenIcon } from '../landing/icons'
import { Button, ButtonLink } from '../ui/Button'

export const pollUrl = (pollId: string) => `${window.location.origin}/p/${pollId}`

export function useCopy() {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      return false
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1800)
    return true
  }
  return { copied, copy }
}

export function CopyLinkButton({ pollId, className = '' }: { pollId: string; className?: string }) {
  const { copied, copy } = useCopy()
  return (
    <Button variant="ghost" size="sm" onClick={() => void copy(pollUrl(pollId))} className={className}>
      {copied ? <CheckIcon size={14} className="text-rose" /> : <CopyIcon size={14} />}
      <span aria-live="polite">{copied ? 'Copied' : 'Copy link'}</span>
    </Button>
  )
}

export function SharePanel({ pollId, closed = false }: { pollId: string; closed?: boolean }) {
  const url = pollUrl(pollId)
  const { copied, copy } = useCopy()
  return (
    <section aria-labelledby="share-title" className="grid gap-7 sm:grid-cols-[1fr_auto] sm:items-center">
      <div className="min-w-0">
        <h2 id="share-title" className="text-[20px] font-medium tracking-[-0.02em] text-ink">
          {closed ? 'Share the results' : 'Bring the room in'}
        </h2>
        <p className="mt-2 max-w-[30rem] text-[14px] leading-relaxed text-muted">
          {closed
            ? 'Anyone with the link sees the final results, and the presenter view shows the reveal on the big screen.'
            : 'Send the link, or put the presenter view on the big screen so everyone can scan the code. Nobody needs an account.'}
        </p>
        <div className="mt-5 flex max-w-[30rem] items-center gap-2 rounded-full border border-line-strong bg-white/[0.03] p-1 pl-4">
          <span className="min-w-0 flex-1 truncate text-[13.5px] text-soft" title={url}>
            {url.replace(/^https?:\/\//, '')}
          </span>
          <Button size="sm" onClick={() => void copy(url)}>
            {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
            <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
          </Button>
        </div>
        <ButtonLink to={`/p/${pollId}/present`} variant="ghost" size="sm" className="mt-3">
          <ScreenIcon size={15} />
          Open presenter view
        </ButtonLink>
      </div>
      <div className="flex flex-col items-center gap-2.5 justify-self-start sm:justify-self-end">
        <span className="rounded-[14px] bg-[#f2f0f1] p-3">
          <QRCodeSVG
            value={url}
            size={148}
            bgColor="#f2f0f1"
            fgColor="#0b0a0b"
            level="M"
            title="QR code for the poll link"
          />
        </span>
        <span className="text-[12px] text-muted">{closed ? 'Scan to see results' : 'Scan to vote'}</span>
      </div>
    </section>
  )
}
