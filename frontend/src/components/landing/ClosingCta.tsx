import { RevealResultCard } from './mockups'
import { useCreateHref } from '../../auth/AuthContext'
import { Container, DuskScene, PillLink, TwoTone } from './ui'

export function ClosingCta() {
  const createHref = useCreateHref()
  return (
    <section aria-labelledby="closing-title" className="bg-night">
      <DuskScene variant="dunes" className="pb-24 pt-24 sm:pb-36 sm:pt-32">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-night to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-28 bg-gradient-to-t from-night to-transparent"
        />
        <Container className="grid items-center gap-14 md:grid-cols-[1.1fr_1fr]">
          <div>
            <TwoTone
              id="closing-title"
              first="Start a poll"
              second="and share the link."
              className="text-[2.4rem] leading-[1.04] sm:text-[3.4rem]"
            />
            <p className="mt-6 max-w-[26rem] text-pretty text-[16px] leading-relaxed text-soft/85">
              Watch the answers arrive on every screen. It is free, and voters never sign up.
            </p>
            <PillLink href={createHref} className="mt-9">
              Create a poll
            </PillLink>
          </div>
          <div className="flex justify-center md:justify-end">
            <RevealResultCard />
          </div>
        </Container>
      </DuskScene>
    </section>
  )
}
