import { HeroSection } from '@/components/landing/HeroSection'
import { FeaturesSection } from '@/components/landing/FeaturesSection'
import { AboutSection } from '@/components/landing/AboutSection'
import { ContactSection } from '@/components/landing/ContactSection'

export function LandingPage() {
  return (
    <>
      <HeroSection />
      <FeaturesSection />
      <AboutSection />
      <ContactSection />
    </>
  )
}
