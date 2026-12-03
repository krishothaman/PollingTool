import { EyeOffIcon, PhoneIcon, UsersIcon } from './icons'
import { Container, PillLink, TwoTone } from './ui'

const POINTS = [
  { icon: UsersIcon, text: 'Voters join with a link or a QR code' },
  { icon: EyeOffIcon, text: 'Live polls and reveal polls' },
  { icon: PhoneIcon, text: 'Works on any phone or laptop' },
]

export function FreeStatement() {
  return (
    <section aria-labelledby="free-title" className="bg-night py-20 sm:py-28">
      <Container className="flex flex-col items-center text-center">
        <TwoTone
          id="free-title"
          first="Free to use."
          second="Nothing to install."
          className="text-[2.2rem] leading-[1.06] sm:text-[3rem]"
        />
        <p className="mt-5 max-w-[30rem] text-pretty text-[15px] leading-relaxed text-muted">
          Only the person running the poll signs in. Everyone else just opens the link and taps.
        </p>
        <ul className="mt-12 grid w-full max-w-[880px] overflow-hidden rounded-panel border border-line bg-surface/50 sm:grid-cols-3">
          {POINTS.map(({ icon: Icon, text }, i) => (
            <li
              key={text}
              className={`flex items-center gap-3 px-6 py-5 text-left text-[14px] text-soft ${
                i > 0 ? 'border-t border-line sm:border-l sm:border-t-0' : ''
              }`}
            >
              <Icon size={18} className="shrink-0 text-rose" />
              {text}
            </li>
          ))}
        </ul>
        <PillLink href="/signup" className="mt-10">
          Create your first poll
        </PillLink>
      </Container>
    </section>
  )
}
