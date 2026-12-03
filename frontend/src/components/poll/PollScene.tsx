import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { Foliage, HillsBack } from '../landing/Hills'
import { Logo } from '../landing/Logo'

export function PollBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[max(100dvh,760px)]">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#121417_0%,#1c1e23_30%,#352d38_56%,#5f4452_80%,#2b1e26_100%)]" />
      <HillsBack variant="valley" className="absolute inset-x-0 bottom-0 h-[62%] w-full" />
      <div className="grain absolute inset-0" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-night" />
    </div>
  )
}

export function RidgeStage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <Foliage
        viewBox="0 360 1600 340"
        className="pointer-events-none absolute left-1/2 -bottom-2 h-[max(150px,21vw)] w-screen -translate-x-1/2 sm:-bottom-8"
      />
      <div className="relative">{children}</div>
    </div>
  )
}

export function SceneTop({ children }: { children?: ReactNode }) {
  const { user } = useAuth()
  return (
    <header className="relative z-30 mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-8">
      <Link to={user ? '/dashboard' : '/'} aria-label={user ? 'My polls' : 'Home'} className="rounded-lg">
        <Logo />
      </Link>
      <div className="flex min-w-0 items-center gap-2">{children}</div>
    </header>
  )
}

export function scenePanelClass(extra = '') {
  return `relative rounded-[18px] border border-line-strong bg-[#0c0b0c]/[0.92] shadow-[0_50px_120px_-30px_rgba(0,0,0,0.85),0_12px_30px_-12px_rgba(0,0,0,0.6)] backdrop-blur-sm ${extra}`
}

export function SceneMessage({ title, body, action }: { title: string; body: string; action: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-night">
      <PollBackdrop />
      <SceneTop />
      <main id="main" className="relative z-10 mx-auto mt-auto w-full max-w-[520px] px-4 pt-[18vh]">
        <RidgeStage className="pb-[max(56px,11dvh)]">
          <div className={scenePanelClass('px-7 pb-9 pt-8 text-center sm:px-9 sm:pb-10 sm:pt-10')}>
            <h1 className="text-balance text-[24px] font-medium tracking-[-0.025em] text-ink sm:text-[28px]">
              {title}
            </h1>
            <p className="mx-auto mt-3 max-w-[34ch] text-[14.5px] leading-relaxed text-muted">{body}</p>
            <div className="mt-7 flex justify-center">{action}</div>
          </div>
        </RidgeStage>
      </main>
    </div>
  )
}
