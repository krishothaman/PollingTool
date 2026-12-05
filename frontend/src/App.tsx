import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { AppShell } from './components/AppShell'
import { RequireLogin } from './components/RequireLogin'
import AnalyticsPage from './pages/AnalyticsPage'
import { LoginPage, SignupPage } from './pages/AuthPages'
import DashboardPage from './pages/DashboardPage'
import LandingPage from './pages/LandingPage'
import NewPollPage from './pages/NewPollPage'
import NotFoundPage from './pages/NotFoundPage'
import PollPage from './pages/PollPage'
import PresentPage from './pages/PresentPage'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route
          element={
            <RequireLogin>
              <AppShell />
            </RequireLogin>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/new" element={<NewPollPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
        </Route>
        <Route path="/p/:id" element={<PollPage />} />
        <Route
          path="/p/:id/present"
          element={
            <RequireLogin>
              <PresentPage />
            </RequireLogin>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  )
}
