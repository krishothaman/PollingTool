import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError, fieldMessage, generalMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { FullPageLoader } from '../components/RequireLogin'
import { Foliage } from '../components/landing/Hills'
import { Logo } from '../components/landing/Logo'
import { LiveCard } from '../components/landing/mockups'
import { DuskScene, TwoTone } from '../components/landing/ui'
import { Button } from '../components/ui/Button'
import { FormAlert, TextField } from '../components/ui/Field'
import { APP_NAME } from '../config'

function AuthLayout({
  first,
  second,
  lead,
  swap,
  children,
}: {
  first: string
  second: string
  lead: string
  swap: ReactNode
  children: ReactNode
}) {
  return (
    <DuskScene className="min-h-dvh">
      <div className="relative z-20 mx-auto flex min-h-dvh w-full max-w-[1120px] flex-col px-5 sm:px-8">
        <header className="flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-label={`${APP_NAME} home`} className="rounded-lg">
            <Logo />
          </Link>
          <p className="text-[13.5px] text-soft">{swap}</p>
        </header>
        <main
          id="main"
          className="grid flex-1 items-center gap-16 pb-40 pt-8 sm:pb-52 lg:grid-cols-[minmax(0,440px)_1fr] lg:pt-0"
        >
          <div className="anim-fade-up w-full max-w-[440px]">
            <TwoTone as="h1" first={first} second={second} className="text-[2.1rem] leading-[1.05] sm:text-[2.5rem]" />
            <p className="mt-4 max-w-[26rem] text-pretty text-[15px] leading-relaxed text-soft/85">{lead}</p>
            <div className="mt-8 rounded-[18px] border border-line-strong bg-[#0c0b0c]/92 p-6 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85),0_10px_24px_-12px_rgba(0,0,0,0.55)] backdrop-blur-sm sm:p-7">
              {children}
            </div>
          </div>
          <div aria-hidden="true" className="anim-rise hidden justify-end lg:flex">
            <LiveCard />
          </div>
        </main>
      </div>
      <Foliage
        viewBox="0 360 1600 340"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[max(150px,21vw)] w-full"
      />
    </DuskScene>
  )
}

function useAfterAuth() {
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  return () => navigate(from && from.startsWith('/') ? from : '/dashboard', { replace: true })
}

function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={shown}
      className="rounded text-[12.5px] text-muted transition-colors hover:text-ink"
    >
      {shown ? 'Hide' : 'Show'}
    </button>
  )
}

export function LoginPage() {
  const { user, loading, login } = useAuth()
  const done = useAfterAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [error, setError] = useState('')

  if (loading) return <FullPageLoader label="Checking your session" />
  if (user) return <Navigate to="/dashboard" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setFields({})
    setError('')
    try {
      await login(email, password)
      done()
    } catch (err) {
      setFields(err instanceof ApiError ? (err.fields ?? {}) : {})
      setError(generalMessage(err))
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      first="Welcome back,"
      second="log in to see your polls."
      lead="Create polls, share them with the room and watch the results update live."
      swap={
        <>
          New here?{' '}
          <Link to="/signup" state={location.state} className="font-medium text-ink underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <FormAlert>{error}</FormAlert>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldMessage('Email', fields.email)}
        />
        <TextField
          label="Password"
          type={shown ? 'text' : 'password'}
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldMessage('Password', fields.password)}
          aside={<PasswordToggle shown={shown} onToggle={() => setShown((s) => !s)} />}
        />
        <Button type="submit" loading={busy} className="mt-1 w-full">
          Log in
        </Button>
      </form>
    </AuthLayout>
  )
}

export function SignupPage() {
  const { user, loading, signup } = useAuth()
  const done = useAfterAuth()
  const location = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [emailTaken, setEmailTaken] = useState(false)

  if (loading) return <FullPageLoader label="Checking your session" />
  if (user) return <Navigate to="/dashboard" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const local: Record<string, string> = {}
    if (name.trim().length < 2) local.name = 'must be at least 2 characters'
    if (password.length < 8) local.password = 'must be at least 8 characters'
    setEmailTaken(false)
    setError('')
    if (Object.keys(local).length) {
      setFields(local)
      return
    }
    setBusy(true)
    setFields({})
    try {
      await signup(name, email, password)
      done()
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setEmailTaken(true)
      } else {
        setFields(err instanceof ApiError ? (err.fields ?? {}) : {})
        setError(generalMessage(err))
      }
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      first="Create your account"
      second="and make your first poll."
      lead="Voters never need an account. You only need one to keep your polls in one place."
      swap={
        <>
          Have an account?{' '}
          <Link to="/login" state={location.state} className="font-medium text-ink underline-offset-4 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <FormAlert>{error}</FormAlert>
        <TextField
          label="Name"
          autoComplete="name"
          required
          autoFocus
          maxLength={50}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={fieldMessage('Name', fields.name)}
        />
        <div>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setEmailTaken(false)
            }}
            error={emailTaken ? 'An account with this email already exists.' : fieldMessage('Email', fields.email)}
          />
          {emailTaken && (
            <Link
              to="/login"
              state={location.state}
              className="mt-1.5 inline-block text-[13px] font-medium text-ink underline-offset-4 hover:underline"
            >
              Log in instead
            </Link>
          )}
        </div>
        <TextField
          label="Password"
          type={shown ? 'text' : 'password'}
          autoComplete="new-password"
          required
          maxLength={72}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 8 characters."
          error={fieldMessage('Password', fields.password)}
          aside={<PasswordToggle shown={shown} onToggle={() => setShown((s) => !s)} />}
        />
        <Button type="submit" loading={busy} className="mt-1 w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
