import { Foliage } from './Hills'
import { HeroDemo } from './HeroDemo'
import { useCreateHref } from '../../auth/AuthContext'
import { DuskScene, GhostLink, PillLink } from './ui'

export function Hero() {
  const createHref = useCreateHref()
  return (
    <DuskScene className="pt-32 sm:pt-40">
      <section id="top" aria-labelledby="hero-title" className="relative">
        <div className="mx-auto max-w-[860px] px-5 text-center">
          <h1
            id="hero-title"
            className="anim-fade-up text-balance text-[2.6rem] font-medium leading-[1.02] tracking-[-0.045em] text-ink sm:text-[3.6rem] lg:text-[4.4rem]"
          >
            Ask the room.
            <span className="block">Watch it answer live.</span>
          </h1>
          <p
            className="anim-fade-up mx-auto mt-6 max-w-[34rem] text-pretty text-[16px] leading-relaxed text-soft/85 sm:text-[17px]"
            style={{ animationDelay: '120ms' }}
          >
            Share one link and every vote lands on every screen the moment it is cast. Want suspense? Hide the results
            until the end and let everyone guess what the room will pick.
          </p>
          <div
            className="anim-fade-up mt-9 flex flex-wrap items-center justify-center gap-3"
            style={{ animationDelay: '220ms' }}
          >
            <PillLink id="primary-cta" href={createHref}>
              Create a poll
            </PillLink>
            <GhostLink href="#how-it-works">See how it works</GhostLink>
          </div>
        </div>

        <Foliage
          viewBox="0 340 1600 360"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[max(200px,22.5vw)] w-full"
        />

        <div className="anim-rise relative mx-auto mt-16 max-w-[980px] px-4 pb-14 sm:mt-20 sm:px-6 sm:pb-20">
          <HeroDemo />
        </div>
      </section>
    </DuskScene>
  )
}
