import { Link } from 'react-router'
import { APP_NAME } from '../../config'
import { Logo } from './Logo'
import { Container } from './ui'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { href: '#how-it-works', label: 'How it works' },
      { href: '#features', label: 'Features' },
      { href: '#faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/login', label: 'Log in' },
      { href: '/signup', label: 'Create an account' },
    ],
  },
]

export function Footer() {
  return (
    <footer className="border-t border-line bg-night">
      <Container className="py-14">
        <div className="flex flex-col justify-between gap-12 sm:flex-row">
          <div className="max-w-[18rem]">
            <Logo />
            <p className="mt-4 text-[13.5px] leading-relaxed text-muted">
              Live polls and reveal polls for classrooms, meetups and team calls.
            </p>
          </div>
          <div className="flex gap-16 sm:gap-24">
            {COLUMNS.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <p className="text-[13px] font-medium text-ink">{col.title}</p>
                <ul className="mt-4 flex flex-col gap-3">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      {l.href.startsWith('/') ? (
                        <Link to={l.href} className="text-[13.5px] text-muted transition-colors hover:text-ink">
                          {l.label}
                        </Link>
                      ) : (
                        <a href={l.href} className="text-[13.5px] text-muted transition-colors hover:text-ink">
                          {l.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-col justify-between gap-3 border-t border-line pt-6 text-[12.5px] text-muted sm:flex-row">
          <p>
            © {new Date().getFullYear()} {APP_NAME}
          </p>
          <p>
            Built with React, Go, MongoDB and Redis. Type: Gros Ventre by Dimitri Antonov / Blue Curve Designstudio,{' '}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 transition-colors hover:text-ink"
            >
              CC BY 4.0
            </a>
            .
          </p>
        </div>
      </Container>
    </footer>
  )
}
