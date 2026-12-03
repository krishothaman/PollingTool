import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/AuthContext'
import { Logo } from './Logo'
import { Container } from './ui'

const LINKS = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#features', label: 'Features' },
  { href: '#faq', label: 'FAQ' },
]

export function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const { user } = useAuth()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500 ${
        scrolled ? 'border-b border-line bg-night/75 backdrop-blur-xl' : 'border-b border-transparent'
      }`}
    >
      <Container className="flex h-16 items-center justify-between gap-6">
        <a href="#top" aria-label="Back to top" className="rounded-lg">
          <Logo />
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-8 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-[13.5px] text-soft transition-colors hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            to={user ? '/dashboard' : '/login'}
            className="px-2 text-[13.5px] text-soft transition-colors hover:text-ink"
          >
            {user ? 'My polls' : 'Log in'}
          </Link>
          <Link
            to={user ? '/new' : '/signup'}
            className="inline-flex h-9 items-center rounded-full bg-pill px-4 text-[13px] font-medium text-[#0d0b0c] transition-colors hover:bg-white"
          >
            Create a poll
          </Link>
        </div>
      </Container>
    </header>
  )
}
