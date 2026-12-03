import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { Spinner } from './ui/Button'

export function FullPageLoader({ label }: { label: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-night text-muted">
      <span className="flex items-center gap-2.5 text-[13.5px]">
        <Spinner />
        {label}
      </span>
    </div>
  )
}

export function RequireLogin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageLoader label="Checking your session" />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}
