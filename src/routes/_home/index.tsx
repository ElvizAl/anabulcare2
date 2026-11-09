import { AboutSection } from '#/components/home/about-section'
import { CallToActionSection } from '#/components/home/call-to-action-section'
import { DemoSection } from '#/components/home/demo-section'
import { FaqSection } from '#/components/home/faq-section'
import { FeaturesSection } from '#/components/home/features-section'
import { HeroSection } from '#/components/home/hero-section'
import { HowItWorksSection } from '#/components/home/how-it-works-section'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/_home/')({ component: Home })

function Home() {
  return (
    <main className="[&_em]:font-serif [&_em]:font-normal [&_em]:text-[#718567] [&_h2]:my-4 [&_h2]:font-heading [&_h2]:text-[34px] [&_h2]:leading-[1.2] [&_h2]:font-medium [&_h2]:tracking-[-1.3px] md:[&_h2]:text-[39px]">
      <HeroSection />
      <FeaturesSection />
      <AboutSection />
      <HowItWorksSection />
      <DemoSection />
      <FaqSection />
      <CallToActionSection />
    </main>
  )
}
