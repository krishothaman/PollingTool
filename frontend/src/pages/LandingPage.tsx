import { ClosingCta } from '../components/landing/ClosingCta'
import { Faq } from '../components/landing/Faq'
import { FeatureSplits } from '../components/landing/FeatureSplits'
import { Footer } from '../components/landing/Footer'
import { FreeStatement } from '../components/landing/FreeStatement'
import { Hero } from '../components/landing/Hero'
import { IntroStatement } from '../components/landing/IntroStatement'
import { Nav } from '../components/landing/Nav'
import { Showcase } from '../components/landing/Showcase'

export default function LandingPage() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-pill focus:px-4 focus:py-2 focus:text-[13px] focus:text-[#0d0b0c]"
      >
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Hero />
        <IntroStatement />
        <Showcase />
        <FeatureSplits />
        <FreeStatement />
        <Faq />
        <ClosingCta />
      </main>
      <Footer />
    </>
  )
}
