import { Suspense, type ReactNode } from "react"
import dynamic from "next/dynamic"
import Image from "next/image"

import { ComparisonSection } from "@/components/marketing/comparison-section"
import { CookieConsentBanner } from "@/components/marketing/cookie-consent-banner"
import { HeroBookingCard } from "@/components/marketing/hero-booking-card"
import { InitialHashScroll } from "@/components/marketing/initial-hash-scroll"
import { MarketingContainer } from "@/components/marketing/marketing-container"
import { TrustpilotReviewCollector } from "@/components/marketing/trustpilot-review-collector"
import { MarketingPageEnter } from "@/components/marketing/marketing-page-enter"
import { MarketingPreloader } from "@/components/marketing/marketing-preloader"
import { PeaceOfMindSection } from "@/components/marketing/peace-of-mind-section"
import { SiteHeader } from "@/components/marketing/site-header"
import { UberAltSection } from "@/components/marketing/uber-alt-section"
import { Skeleton } from "@/components/ui/skeleton"
import type { Destination } from "@/lib/destinations"
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/locales"
import type { HomeMarketingCopy } from "@/lib/page-content-shared"
import type { PublicReviewItem } from "@/lib/reviews"

const DestinationsSection = dynamic(() =>
  import("@/components/marketing/destinations-section").then(
    (m) => m.DestinationsSection,
  ),
)
const TestimonialsSection = dynamic(() =>
  import("@/components/marketing/testimonials-section").then(
    (m) => m.TestimonialsSection,
  ),
)
const FaqSection = dynamic(() =>
  import("@/components/marketing/faq-section").then((m) => m.FaqSection),
)

function HeroBookingFallback() {
  return (
    <div className="rounded-2xl bg-brand-surface p-6 shadow-xl">
      <div className="space-y-4">
        <Skeleton className="h-11 w-full rounded-full" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
        <Skeleton className="h-12 w-full rounded-xl bg-brand-accent/20" />
      </div>
    </div>
  )
}

function headingLines(text: string) {
  return text.split("\n").map((line, i, arr) => (
    <span key={`${line}-${i}`}>
      {line}
      {i < arr.length - 1 ? <br /> : null}
    </span>
  ))
}

export function HomeLanding({
  copy,
  destinations,
  footer,
  locale = DEFAULT_LOCALE,
  showCustomerReviews = true,
  showTrustpilotTestimonials = false,
  initialReviews,
  initialConsent = false,
}: {
  copy: HomeMarketingCopy
  destinations: Destination[]
  footer?: ReactNode
  locale?: Locale
  showCustomerReviews?: boolean
  showTrustpilotTestimonials?: boolean
  initialReviews?: PublicReviewItem[]
  initialConsent?: boolean
}) {
  return (
    <div className="brand-frontend min-h-svh bg-white font-brand text-brand antialiased">
      <InitialHashScroll />
      <MarketingPreloader scope="home" />

      <SiteHeader />

      <MarketingPageEnter>
        <section className="relative isolate z-20 -mt-20 sm:-mt-24 sm:max-lg:flex sm:max-lg:min-h-[calc(100svh+6rem)] sm:max-lg:flex-col sm:max-lg:justify-center lg:flex lg:min-h-[calc(100svh+6rem)] lg:flex-col lg:justify-center">
          {/* Mobile (< sm): shorter image + overlapping card. Tablet (sm..lg) & Desktop (lg+): full-bleed hero image (6rem offsets -mt-24). */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[48svh] min-h-[18.5rem] sm:max-lg:inset-0 sm:max-lg:h-auto sm:max-lg:min-h-0 lg:inset-0 lg:h-auto lg:min-h-0">
            <Image
              src={copy.hero.image}
              alt={copy.hero.imageAlt || "Albania private airport transfer"}
              fill
              priority
              fetchPriority="high"
              quality={60}
              sizes="(max-width: 640px) 260px, 100vw"
              className="object-cover object-[72%_center] lg:object-[80%_center]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,18,22,0.62)_0%,rgba(8,18,22,0.38)_45%,rgba(8,18,22,0.75)_100%)] lg:bg-[linear-gradient(105deg,rgba(8,18,22,0.8)_0%,rgba(8,18,22,0.58)_45%,rgba(8,18,22,0.25)_100%)]" />
          </div>

          <MarketingContainer className="relative z-20 pb-8 sm:max-lg:flex sm:max-lg:flex-1 sm:max-lg:items-center sm:max-lg:pt-32 sm:max-lg:pb-14 lg:flex lg:flex-1 lg:items-center lg:pb-8 lg:pt-28 xl:pb-12 xl:pt-36">
            <div className="grid w-full gap-0 sm:max-lg:gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(22rem,25.5rem)] lg:items-center lg:gap-10 xl:grid-cols-[minmax(0,1.15fr)_minmax(22rem,26rem)] xl:gap-14">
              <div className="flex min-h-[max(48svh,18.5rem)] w-full flex-col items-start justify-center pt-[calc(68px+2rem)] pb-10 text-white sm:max-lg:mx-auto sm:max-lg:min-h-0 sm:max-lg:max-w-2xl sm:max-lg:items-center sm:max-lg:pt-0 sm:max-lg:pb-0 sm:max-lg:text-center lg:mx-0 lg:block lg:min-h-0 lg:max-w-3xl lg:pt-0 lg:pb-0 lg:text-left">
                <h1 className="font-brand text-[1.85rem] font-extrabold leading-[1.1] tracking-tight text-white text-balance break-words sm:max-lg:text-4xl lg:text-[clamp(2.35rem,4.3vw,4.25rem)] lg:leading-[1.06]">
                  {headingLines(copy.hero.heading)}
                </h1>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/90 sm:max-lg:mt-4 sm:max-lg:max-w-xl sm:max-lg:text-lg lg:mt-4 lg:max-w-xl lg:text-lg">
                  {copy.hero.text}
                </p>
                {copy.hero.showTrustpilot ? (
                  <TrustpilotReviewCollector className="mt-4 -ml-4 w-fit max-w-full sm:max-lg:mx-auto sm:max-lg:mt-6 lg:mx-0 lg:-ml-4 lg:mt-8" />
                ) : null}
              </div>

              <div
                id="book"
                className="-mt-6 w-full max-w-none scroll-mt-28 justify-self-stretch sm:max-lg:mx-auto sm:max-lg:mt-0 sm:max-lg:max-w-xl lg:mx-0 lg:mt-0 lg:max-w-none lg:justify-self-end"
              >
                <Suspense fallback={<HeroBookingFallback />}>
                  <HeroBookingCard />
                </Suspense>
              </div>
            </div>
          </MarketingContainer>
        </section>

        <UberAltSection copy={copy.uberAlt} />

        <DestinationsSection
          heading={copy.destinations.heading}
          text={copy.destinations.text}
          destinations={destinations}
        />

        <ComparisonSection copy={copy.compare} locale={locale} />

        <PeaceOfMindSection copy={copy.peace} />

        {showCustomerReviews || showTrustpilotTestimonials ? (
          <TestimonialsSection
            eyebrow={copy.testimonials.eyebrow}
            heading={copy.testimonials.heading}
            showCustomerReviews={showCustomerReviews}
            showTrustpilotTestimonials={showTrustpilotTestimonials}
            initialReviews={initialReviews}
          />
        ) : null}

        <FaqSection items={copy.faq} />
      </MarketingPageEnter>

      {footer}
      <CookieConsentBanner initialConsent={initialConsent} />
    </div>
  )
}
