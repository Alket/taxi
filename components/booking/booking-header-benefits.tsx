"use client"

import * as React from "react"
import {
  ClockIcon,
  StarIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n/use-locale"

function BenefitCard({
  icon: Icon,
  title,
  description,
  className,
}: {
  icon: LucideIcon
  title: string
  description: string
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-brand-accent/20 bg-brand-accent/10 p-4 text-brand",
        className,
      )}
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-accent shadow-xs">
        <Icon className="size-5" strokeWidth={2} />
      </div>
      <p className="min-w-0 text-xs leading-snug sm:text-[13px]">
        <span className="font-bold text-brand">{title}</span>{" "}
        <span className="text-brand/80">{description}</span>
      </p>
    </div>
  )
}

export function BookingHeaderBenefits() {
  const tr = useT()
  const scrollerRef = React.useRef<HTMLDivElement>(null)
  const [active, setActive] = React.useState(0)

  const benefits: {
    icon: LucideIcon
    title: string
    description: string
  }[] = [
    {
      icon: UsersIcon,
      title: tr("book.benefit1Title"),
      description: tr("book.benefit1Desc"),
    },
    {
      icon: StarIcon,
      title: tr("book.benefit2Title"),
      description: tr("book.benefit2Desc"),
    },
    {
      icon: ClockIcon,
      title: tr("book.benefit3Title"),
      description: tr("book.benefit3Desc"),
    },
  ]

  function onScroll() {
    const el = scrollerRef.current
    if (!el) return
    const width = el.clientWidth
    if (width <= 0) return
    const next = Math.round(el.scrollLeft / width)
    setActive(Math.min(benefits.length - 1, Math.max(0, next)))
  }

  function goTo(index: number) {
    const el = scrollerRef.current
    if (!el) return
    el.scrollTo({ left: index * el.clientWidth, behavior: "smooth" })
    setActive(index)
  }

  return (
    <div className="font-brand" style={{ fontFamily: "var(--font-brand)" }}>
      {/* Mobile slider */}
      <div className="sm:hidden">
        <div
          ref={scrollerRef}
          onScroll={onScroll}
          className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {benefits.map((benefit) => (
            <div
              key={benefit.title}
              className="w-full shrink-0 snap-center px-0"
            >
              <BenefitCard {...benefit} />
            </div>
          ))}
        </div>

        <div className="mt-1 flex items-center justify-center">
          {benefits.map((benefit, index) => {
            const isActive = index === active
            return (
              <button
                key={benefit.title}
                type="button"
                aria-label={`Show benefit ${index + 1}`}
                aria-current={isActive ? "true" : undefined}
                onClick={() => goTo(index)}
                className="flex min-h-8 min-w-8 items-center justify-center p-2 touch-manipulation"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all duration-300",
                    isActive ? "w-5" : "w-1.5",
                  )}
                  style={{
                    backgroundColor: isActive
                      ? "var(--brand-accent)"
                      : "var(--brand-ink)",
                    opacity: isActive ? 1 : 0.35,
                  }}
                />
              </button>
            )
          })}
        </div>
      </div>

      {/* Desktop / tablet grid */}
      <div className="hidden rounded-2xl border border-border/80 bg-brand-surface p-3.5 text-brand shadow-xs sm:block md:p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:gap-6">
          {benefits.map(({ icon: Icon, title, description }) => (
            <div key={title} className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent">
                <Icon className="size-5" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold leading-tight text-brand sm:text-[13px]">
                  {title}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-brand/75 dark:text-muted-foreground sm:text-xs">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
