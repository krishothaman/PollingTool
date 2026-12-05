import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { BarsIcon, ChartIcon, LogOutIcon, PlusIcon } from './landing/icons'
import { Logo, LogoMark } from './landing/Logo'
import { MyPollsProvider, useMyPolls } from './MyPolls'
import { APP_NAME } from '../config'

const NAV = [
  { to: '/dashboard', label: 'My polls', icon: BarsIcon },
  { to: '/new', label: 'New poll', icon: PlusIcon },
  { to: '/analytics', label: 'Analytics', icon: ChartIcon },
]

const navItem = ({ isActive }: { isActive: boolean }) =>
  `flex h-9 items-center gap-2.5 rounded-[10px] px-2 text-[13px] transition-colors md:px-2.5 md:text-[13.5px] duration-200 ${
    isActive ? 'bg-white/[0.07] text-ink' : 'text-muted hover:bg-white/[0.04] hover:text-ink'
  }`

function useLogout() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  return {
    busy,
    run: async () => {
      setBusy(true)
      try {
        await logout()
        navigate('/login', { replace: true })
      } finally {
        setBusy(false)
      }
    },
  }
}

function LiveNow() {
  const { polls, loading } = useMyPolls()
  const live = polls.filter((p) => p.status === 'open').slice(0, 6)
  return (
    <div className="mt-7">
      <p className="px-2.5 text-[12px] text-muted">Live now</p>
      {loading ? (
        <div className="mt-2 flex flex-col gap-2 px-2.5" aria-hidden="true">
          <span className="h-3 w-4/5 animate-pulse rounded bg-white/[0.06]" />
          <span className="h-3 w-3/5 animate-pulse rounded bg-white/[0.06]" />
        </div>
      ) : live.length === 0 ? (
        <p className="mt-2 px-2.5 text-[12.5px] leading-snug text-muted">No poll is open right now.</p>
      ) : (
        <ul className="mt-1.5 flex flex-col gap-0.5">
          {live.map((p) => (
            <li key={p.id}>
              <NavLink
                to={`/p/${p.id}`}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-[12.5px] transition-colors ${
                    isActive ? 'bg-white/[0.07] text-ink' : 'text-soft hover:bg-white/[0.04] hover:text-ink'
                  }`
                }
              >
                <span className="live-dot size-1.5 shrink-0 rounded-full bg-rose" />
                <span className="truncate">{p.question}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Account() {
  const { user } = useAuth()
  const logout = useLogout()
  if (!user) return null
  return (
    <div className="mt-auto flex items-center gap-2.5 border-t border-line pt-4">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-mauve text-[13px] font-semibold text-ink"
      >
        {user.name.charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-ink">{user.name}</span>
        <span className="block truncate text-[12px] text-muted">{user.email}</span>
      </span>
      <button
        type="button"
        onClick={logout.run}
        disabled={logout.busy}
        aria-label="Log out"
        title="Log out"
        className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.06] hover:text-ink disabled:opacity-50"
      >
        <LogOutIcon size={16} />
      </button>
    </div>
  )
}

function MobileBar() {
  const logout = useLogout()
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-night/85 backdrop-blur-xl md:hidden">
      <div className="flex h-14 items-center justify-between gap-3 px-4">
        <Link to="/" aria-label={`${APP_NAME} home`} className="rounded-lg">
          <LogoMark />
        </Link>
        <nav aria-label="App" className="flex items-center gap-0.5">
          {NAV.map(({ to, label }) => (
            <NavLink key={to} to={to} className={navItem}>
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={logout.run}
            disabled={logout.busy}
            aria-label="Log out"
            className="ml-1 grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.06] hover:text-ink"
          >
            <LogOutIcon size={16} />
          </button>
        </nav>
      </div>
    </header>
  )
}

export function AppShell() {
  return (
    <MyPollsProvider>
      <div className="min-h-dvh bg-night md:grid md:grid-cols-[236px_1fr]">
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-[#0b0a0b] p-4 md:flex">
          <Link to="/" aria-label={`${APP_NAME} home`} className="self-start rounded-lg px-1 py-1">
            <Logo />
          </Link>
          <nav aria-label="App" className="mt-6 flex flex-col gap-0.5">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end className={navItem}>
                <Icon size={16} />
                {label}
              </NavLink>
            ))}
          </nav>
          <LiveNow />
          <Account />
        </aside>
        <div className="relative isolate min-w-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(80%_100%_at_50%_0%,rgba(106,76,90,0.22),transparent_70%)]"
          />
          <MobileBar />
          <main id="main">
            <Outlet />
          </main>
        </div>
      </div>
    </MyPollsProvider>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[26px] font-medium leading-tight tracking-[-0.03em] text-ink sm:text-[30px]">{title}</h1>
        {description && <p className="mt-1.5 text-[14.5px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function PageBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1040px] px-5 pb-20 pt-8 sm:px-8 sm:pt-12 ${className}`}>{children}</div>
}
