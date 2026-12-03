import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRightIcon } from './icons'
import { HillsBack } from './Hills'

function Anchor({ href, ...rest }: { href: string; id?: string; className: string; children: ReactNode }) {
  return href.startsWith('/') ? <Link to={href} {...rest} /> : <a href={href} {...rest} />
}

export function TwoTone({
  first,
  second,
  as: Tag = 'h2',
  id,
  className = '',
}: {
  first: string
  second: string
  as?: 'h1' | 'h2' | 'h3'
  id?: string
  className?: string
}) {
  return (
    <Tag id={id} className={`text-balance font-medium tracking-[-0.035em] ${className}`}>
      <span className="block text-ink">{first}</span>
      <span className="block text-muted">{second}</span>
    </Tag>
  )
}

export function PillLink({
  href,
  children,
  className = '',
  id,
}: {
  href: string
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <Anchor
      id={id}
      href={href}
      className={`group inline-flex h-11 items-center gap-2 rounded-full bg-pill pl-5 pr-4 text-[14px] font-medium text-[#0d0b0c] shadow-[inset_0_-1px_0_rgba(0,0,0,0.12),0_8px_24px_-10px_rgba(232,166,182,0.45)] transition-[background-color,box-shadow,transform] duration-300 hover:bg-white hover:shadow-[inset_0_-1px_0_rgba(0,0,0,0.12),0_10px_30px_-8px_rgba(232,166,182,0.6)] active:translate-y-px ${className}`}
    >
      {children}
      <ArrowRightIcon size={15} className="transition-transform duration-300 group-hover:translate-x-0.5" />
    </Anchor>
  )
}

export function GhostLink({
  href,
  children,
  className = '',
}: {
  href: string
  children: ReactNode
  className?: string
}) {
  return (
    <Anchor
      href={href}
      className={`inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[14px] font-medium text-soft transition-colors duration-300 hover:border-white/25 hover:text-ink ${className}`}
    >
      {children}
    </Anchor>
  )
}

export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1120px] px-5 sm:px-8 ${className}`}>{children}</div>
}

export function SectionHead({
  id,
  first,
  second,
  aside,
}: {
  id: string
  first: string
  second: string
  aside: string
}) {
  return (
    <div className="grid gap-6 md:grid-cols-[1.25fr_1fr] md:items-end">
      <TwoTone id={id} first={first} second={second} className="text-[2rem] leading-[1.08] sm:text-[2.6rem]" />
      <p className="max-w-[26rem] text-[15px] leading-relaxed text-muted md:justify-self-end">{aside}</p>
    </div>
  )
}

export function DuskScene({
  variant = 'valley',
  className = '',
  children,
}: {
  variant?: 'valley' | 'dunes'
  className?: string
  children?: ReactNode
}) {
  return (
    <div className={`relative isolate overflow-hidden ${className}`}>
      <div
        aria-hidden="true"
        className={`absolute inset-0 -z-10 ${
          variant === 'dunes'
            ? 'bg-[linear-gradient(180deg,#121519_0%,#1f2228_34%,#3e3540_62%,#7a5560_86%,#3a2730_100%)]'
            : 'bg-[linear-gradient(180deg,#14171a_0%,#202227_32%,#3b323d_60%,#6a4c5a_82%,#2b1e26_100%)]'
        }`}
      />
      <HillsBack variant={variant} className="absolute inset-x-0 bottom-0 -z-10 h-[78%] w-full" />
      <div aria-hidden="true" className="grain pointer-events-none absolute inset-0 -z-10" />
      {children}
    </div>
  )
}
