"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import useSWR from "swr"
import { toast } from "sonner"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
} from "lucide-react"

import { fetcher } from "@/lib/api"
import { formatMoney } from "@/lib/format"
import {
  useBookingStore,
} from "@/lib/store/booking-store"
import {
  useBookingStepSync,
  useBookingWizardNav,
} from "@/hooks/use-booking-step-sync"
import {
  useBookingLeaveGuard,
  enableBookingLeaveGuard,
  isBookingLeaveGuardBypassed,
} from "@/hooks/use-booking-leave-guard"
import { forceUnlockDocumentScroll } from "@/hooks/use-body-scroll-lock"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { BookingHeaderBenefits } from "@/components/booking/booking-header-benefits"
import { BookingStepIndicator } from "@/components/booking/booking-step-indicator"
import {
  BookingSummaryContent,
  BookingSummaryPanel,
  SummaryEditDialog,
} from "@/components/booking/booking-summary-panel"
import { RouteStep } from "@/components/booking/steps/RouteStep"
import { DetailsStep } from "@/components/booking/steps/DetailsStep"
import { PaymentStep } from "@/components/booking/steps/PaymentStep"
import { MARKETING_CONTAINER } from "@/components/marketing/marketing-container"
import { localePath } from "@/lib/i18n/locales"
import { useLocale, useT } from "@/lib/i18n/use-locale"
import { cn } from "@/lib/utils"

import { getFirstInvalidBookingField } from "@/lib/booking-validation"
import { dispatchBookingFieldFocus } from "@/lib/booking-field-focus"
import { trackGaEvent } from "@/components/marketing/google-tag-manager"

function MobileSummaryBar({
  open,
  onOpenChange,
  onEditTrip,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onEditTrip: () => void
}) {
  const tr = useT()
  const quotedPrice = useBookingStore((s) => s.quotedPrice)
  const vehicleQuotes = useBookingStore((s) => s.vehicleQuotes)
  const quoteStatus = useBookingStore((s) => s.quoteStatus)
  const infantCarrierCount = useBookingStore((s) => s.infantCarrierCount)
  const childSeatCount = useBookingStore((s) => s.childSeatCount)
  const boosterCount = useBookingStore((s) => s.boosterCount)
  const createdBookingId = useBookingStore((s) => s.createdBookingId)
  const { data: seatConfig } = useSWR<{
    infantCarrierPrice?: number
    childSeatPrice?: number
    boosterSeatPrice?: number
  }>("/api/booking/config", fetcher)

  const seatAddon =
    createdBookingId
      ? 0
      : (infantCarrierCount * (seatConfig?.infantCarrierPrice ?? 0) +
        childSeatCount * (seatConfig?.childSeatPrice ?? 0) +
        boosterCount * (seatConfig?.boosterSeatPrice ?? 0))

  const fromPrice = Object.values(vehicleQuotes)
    .map((q) => q?.price)
    .filter((price): price is number => typeof price === "number")
  const basePrice =
    quotedPrice ?? (fromPrice.length > 0 ? Math.min(...fromPrice) : null)
  const mobilePrice =
    basePrice == null ? null : Number((basePrice + seatAddon).toFixed(2))

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/95 pt-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md supports-backdrop-filter:bg-background/80 lg:hidden">
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger
          render={
            <button
              type="button"
              className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-3 rounded-2xl border border-border/80 bg-brand-surface px-4 py-2.5 text-left shadow-xs transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
              aria-expanded={open}
            />
          }
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              {quotedPrice !== null
                ? tr("book.estimatedTotal")
                : tr("book.fromLabel")}
            </p>
            {quoteStatus === "loading" ? (
              <Skeleton className="mt-1 h-6 w-20" />
            ) : (
              <p className="text-lg font-extrabold text-brand tabular-nums">
                {mobilePrice === null ? "—" : formatMoney(mobilePrice)}
              </p>
            )}
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-brand-accent/20 bg-brand-accent/10 px-3 py-1 text-xs font-bold text-brand-accent">
            <span>{tr("book.summary")}</span>
            <ChevronUpIcon
              className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")}
              aria-hidden
            />
          </span>
        </SheetTrigger>
        <SheetContent
          side="bottom"
          className="max-h-[min(85dvh,42rem)] gap-0 rounded-t-3xl pb-[env(safe-area-inset-bottom)]"
        >
          <SheetHeader className="border-b border-border/80 pb-3 text-left">
            <div className="mx-auto w-full max-w-2xl">
              <SheetTitle className="font-brand font-extrabold text-brand">
                {tr("book.tripSummary")}
              </SheetTitle>
            </div>
          </SheetHeader>
          <div className="overflow-y-auto overscroll-contain p-4">
            <div className="mx-auto w-full max-w-2xl">
              <BookingSummaryContent
                onEditClick={() => {
                  onOpenChange(false)
                  window.setTimeout(onEditTrip, 220)
                }}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export function BookingShell({
  variant = "page",
}: {
  /** `hero` hides the page title and tightens chrome for the homepage. */
  variant?: "page" | "hero"
}) {
  const router = useRouter()
  const locale = useLocale()
  const tr = useT()
  const [hydrated, setHydrated] = React.useState(false)
  const [summaryOpen, setSummaryOpen] = React.useState(false)
  const [editTripOpen, setEditTripOpen] = React.useState(false)
  const isHero = variant === "hero"
  const startedFromHero = useBookingStore((s) => s.startedFromHero)

  React.useEffect(() => {
    const result = useBookingStore.persist.rehydrate()
    void Promise.resolve(result).finally(() => {
      enableBookingLeaveGuard()
      setHydrated(true)
    })
  }, [])

  // Flush the latest draft to storage right before iOS/Android in-app browsers
  // suspend or discard the WebView when the user switches to another app.
  React.useEffect(() => {
    if (!hydrated || isHero) return
    const flushDraft = () => {
      const state = useBookingStore.getState()
      if (!state.startedFromHero) return
      useBookingStore.setState({ currentStep: state.currentStep })
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushDraft()
    }
    document.addEventListener("visibilitychange", onVisibilityChange)
    window.addEventListener("pagehide", flushDraft)
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange)
      window.removeEventListener("pagehide", flushDraft)
    }
  }, [hydrated, isHero])

  // /book is only for customers who continued from the homepage form.
  // Skip when checkout just succeeded — resetBooking() clears startedFromHero
  // and would otherwise race navigateToBookingConfirmation() back to /#book.
  React.useEffect(() => {
    if (!hydrated || isHero) return
    if (startedFromHero) return
    if (isBookingLeaveGuardBypassed()) return
    router.replace(localePath("/#book", locale))
  }, [hydrated, isHero, startedFromHero, router, locale])

  useBookingStepSync(hydrated)
  const { dialog: leaveDialog } = useBookingLeaveGuard(hydrated)
  const { currentStep, canGoNext, goNext, goPrev } = useBookingWizardNav()

  // Step URL sync uses scroll: false — bring the page back to the top on /book.
  React.useEffect(() => {
    if (!hydrated || isHero) return
    forceUnlockDocumentScroll({ scrollTop: 0 })
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [currentStep, hydrated, isHero])

  // Safety net: homepage sheets can leave body locked after client navigation.
  React.useEffect(() => {
    if (!hydrated || isHero) return
    forceUnlockDocumentScroll({ scrollTop: 0 })
    const t = window.setTimeout(() => {
      forceUnlockDocumentScroll({ scrollTop: 0 })
    }, 50)
    return () => window.clearTimeout(t)
  }, [hydrated, isHero])

  const stepTitle =
    currentStep === 1 && startedFromHero
      ? tr("book.completeTitle")
      : currentStep === 1
        ? tr("book.stepDetailsTitle")
        : tr("book.stepPaymentTitle")

  const trackedDetailsRef = React.useRef(false)
  React.useEffect(() => {
    if (!hydrated || isHero || !startedFromHero) return
    if (currentStep !== 1 || trackedDetailsRef.current) return
    trackedDetailsRef.current = true
    const state = useBookingStore.getState()
    trackGaEvent("booking_details_viewed", {
      direction: state.direction ?? undefined,
      vehicle_type: state.vehicleType ?? undefined,
      is_round_trip: state.isRoundTrip,
      value: state.quotedPrice ?? undefined,
      currency: "EUR",
    })
  }, [hydrated, isHero, startedFromHero, currentStep])

  function handleContinue() {
    const state = useBookingStore.getState()
    const invalid = getFirstInvalidBookingField(state)

    if (invalid) {
      trackGaEvent("booking_validation_error", {
        field: invalid.field,
        direction: state.direction ?? undefined,
      })
      toast.error(invalid.message)
      dispatchBookingFieldFocus({
        field: invalid.field,
        message: invalid.message,
      })
      return
    }

    if (!canGoNext) {
      toast.error(tr("book.completeFields"))
      return
    }

    trackGaEvent("booking_payment_step", {
      direction: state.direction ?? undefined,
      vehicle_type: state.vehicleType ?? undefined,
      is_round_trip: state.isRoundTrip,
      flight_number_unknown: state.flightNumberUnknown,
      value: state.quotedPrice ?? undefined,
      currency: "EUR",
    })
    goNext()
  }

  if (!hydrated || (!isHero && !startedFromHero)) {
    return (
      <div
        className={
          isHero
            ? "flex w-full flex-col gap-4"
            : cn(MARKETING_CONTAINER, "flex flex-col gap-6 py-6 md:py-10")
        }
      >
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    )
  }

  return (
    <div
      className={
        isHero
          ? "flex w-full flex-col gap-4 pb-24 lg:pb-0"
          : cn(
            MARKETING_CONTAINER,
            "flex flex-col gap-5 py-4 pb-28 sm:py-6 lg:gap-6 lg:py-6 lg:pb-10",
          )
      }
    >
      {leaveDialog}

      {!isHero && (
        <header className="flex flex-col gap-4 pt-3 sm:pt-5 lg:gap-5 lg:pt-6">
          <BookingStepIndicator />
          <BookingHeaderBenefits />
        </header>
      )}

      <div
        className={
          isHero
            ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]"
            : "grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]"
        }
      >
        <section className="flex min-w-0 flex-col gap-4 md:gap-6">
          <div
            className={
              isHero
                ? "rounded-2xl border border-black/5 bg-brand-surface p-4 text-brand shadow-sm sm:p-5"
                : "rounded-2xl border border-border/80 bg-brand-surface p-4 shadow-xs sm:p-8"
            }
          >
            {!isHero && (
              <div className="mb-6">
                {currentStep === 2 && (
                  <button
                    type="button"
                    onClick={goPrev}
                    className="mb-2 -ml-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-bold text-muted-foreground touch-manipulation transition-colors hover:bg-muted/60 hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  >
                    <ChevronLeftIcon className="size-4" />
                    {tr("book.backToDetails")}
                  </button>
                )}
                <h2 className="font-brand text-2xl font-extrabold tracking-tight text-brand md:text-3xl">
                  {stepTitle}
                </h2>
              </div>
            )}

            {currentStep === 1 ? (
              <div className="flex flex-col gap-10">
                <RouteStep onEditTrip={() => setEditTripOpen(true)} />
                <div className={startedFromHero ? undefined : "border-t border-border/80 pt-8"}>
                  {!startedFromHero && (
                    <h3 className="mb-6 font-brand text-lg font-bold tracking-tight text-brand md:text-xl">
                      {tr("book.yourDetails")}
                    </h3>
                  )}
                  <DetailsStep />
                </div>
                {!isHero && (
                  <Button
                    type="button"
                    size="lg"
                    className="h-12 w-full rounded-full font-extrabold bg-brand-accent text-white shadow-[0_4px_14px_color-mix(in_srgb,var(--brand-accent)_35%,transparent)] transition-all duration-200 active:scale-[0.98] hover:-translate-y-0.5 hover:bg-brand-accent-hover hover:brightness-95 hover:shadow-[0_6px_20px_color-mix(in_srgb,var(--brand-accent)_45%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2"
                    onClick={handleContinue}
                  >
                    <span>{tr("book.continue")}</span>
                    <ChevronRightIcon data-icon="inline-end" />
                  </Button>
                )}
              </div>
            ) : (
              <PaymentStep />
            )}
          </div>

          {currentStep < 2 && isHero && (
            <div className="flex items-center justify-end gap-3">
              <Button
                type="button"
                className="rounded font-extrabold bg-brand-accent text-white hover:bg-brand-accent-hover"
                onClick={handleContinue}
              >
                {tr("book.continue")}
                <ChevronRightIcon data-icon="inline-end" />
              </Button>
            </div>
          )}
        </section>

        <div className="hidden lg:block">
          <BookingSummaryPanel
            className={isHero ? "border-black/5 bg-brand-surface shadow-sm" : undefined}
            onEditClick={() => setEditTripOpen(true)}
          />
        </div>
      </div>

      <MobileSummaryBar
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        onEditTrip={() => setEditTripOpen(true)}
      />
      <SummaryEditDialog open={editTripOpen} onOpenChange={setEditTripOpen} />
    </div>
  )
}
