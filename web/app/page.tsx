"use client";

import {
  LandingNav,
  LandingHero,
  LandingHowItWorks,
  LandingMembershipBuilder,
  LandingTrainers,
  LandingBonuses,
  LandingAIAgent,
  LandingFAQ,
  LandingCTAFooter,
} from "@/components/landing";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNav />
      <main>
        <LandingHero />
        <LandingHowItWorks />
        <LandingMembershipBuilder />
        <LandingTrainers />
        <LandingBonuses />
        <LandingAIAgent />
        <LandingFAQ />
        <LandingCTAFooter />
      </main>
    </div>
  );
}
