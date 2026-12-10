"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { MenuIcon, TicketIcon, XIcon } from "lucide-react"

import { HashLink } from "@/components/marketing/hash-link"
import { LanguageSwitcher } from "@/components/marketing/language-switcher"
import { MarketingContainer } from "@/components/marketing/marketing-container"
import { useLocale } from "@/lib/i18n/use-locale"
import { localePath, stripLocalePrefix } from "@/lib/i18n/locales"
import { t } from "@/lib/i18n/t"
import { cn } from "@/lib/utils"

export function SiteHeader({ className }: { className?: string }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const locale = useLocale()
  const pathname = usePathname() || "/"
  const isCheckout = stripLocalePrefix(pathname) === "/book"

  useEffect(() => {
    if (!menuOpen) return

    function onPointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null
      if (headerRef.current && target && !headerRef.current.contains(target)) {
        setMenuOpen(false)
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false)
    }

    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("touchstart", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("touchstart", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [menuOpen])

  const nav = [
    {
      href: localePath("/destinations", locale),
      label: t(locale, "nav.destinations"),
      kind: "link" as const,
    },
    {
      href: localePath("/blog", locale),
      label: t(locale, "nav.blog"),
      kind: "link" as const,
    },
    {
      href: localePath("/#faq", locale),
      label: t(locale, "nav.faq"),
      kind: "hash" as const,
    },
    {
      href: localePath("/my-booking", locale),
      label: t(locale, "nav.myBooking"),
      kind: "myBooking" as const,
    },
  ] as const

  const bookNowLabel = t(locale, "cta.bookNow")
  const compactBookLabel =
    bookNowLabel.length > 14 ? t(locale, "nav.book") : bookNowLabel

  return (
    <header ref={headerRef} className={cn("sticky top-2 z-50 sm:top-4", className)}>
      <MarketingContainer>
        <div className="relative grid h-16 grid-cols-[1fr_auto] items-center gap-2 rounded-full border border-border bg-white px-4 shadow-lg sm:h-20 sm:gap-4 sm:px-8">
          {/* Left: logo */}
          <div className="flex min-w-0 items-center">
            <Link
              href={localePath("/", locale)}
              className="flex shrink-0 items-center gap-2.5 font-brand text-xl font-extrabold tracking-tight text-brand sm:gap-3 sm:text-2xl"
            >
              <Image
                src="/marketing/logo.svg"
                alt="Landed Albania"
                width={207}
                height={150}
                className="h-8 w-auto shrink-0 sm:h-10"
                priority
              />
            </Link>
          </div>

          {/* Right: menu + language + Book now */}
          <div className="flex items-center gap-2 sm:gap-5 lg:gap-6 xl:gap-8">
            <nav className="hidden items-center gap-5 lg:flex lg:gap-6 xl:gap-8">
              {nav.map(({ href, label, kind }) =>
                kind === "hash" ? (
                  <HashLink
                    key={label}
                    href={href}
                    className="whitespace-nowrap text-sm font-bold text-brand transition-colors hover:text-primary"
                  >
                    {label}
                  </HashLink>
                ) : (
                  <Link
                    key={label}
                    href={href}
                    className="whitespace-nowrap text-sm font-bold text-brand transition-colors hover:text-primary"
                  >
                    {label}
                  </Link>
                ),
              )}
            </nav>

            <LanguageSwitcher className="hidden lg:inline-block" />

            {!isCheckout ? (
              <HashLink
                href={localePath("/#book", locale)}
                onClick={() => setMenuOpen(false)}
                className="shrink-0 whitespace-nowrap rounded-full bg-primary px-3.5 py-2 text-xs font-extrabold tracking-wide text-primary-foreground shadow-md shadow-primary/20 touch-manipulation transition-colors hover:bg-brand-accent-hover sm:px-6 sm:py-2.5 sm:text-sm"
              >
                {compactBookLabel !== bookNowLabel ? (
                  <>
                    <span className="sm:hidden">{compactBookLabel}</span>
                    <span className="hidden sm:inline">{bookNowLabel}</span>
                  </>
                ) : (
                  bookNowLabel
                )}
              </HashLink>
            ) : null}

            <button
              type="button"
              className="relative size-11 touch-manipulation p-2 text-brand lg:hidden"
              aria-label={
                menuOpen
                  ? t(locale, "nav.closeMenu")
                  : t(locale, "nav.openMenu")
              }
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <MenuIcon
                className={cn(
                  "absolute inset-0 m-auto size-6 transition-all duration-300 ease-out",
                  menuOpen
                    ? "scale-75 rotate-90 opacity-0"
                    : "scale-100 rotate-0 opacity-100",
                )}
                strokeWidth={2}
              />
              <XIcon
                className={cn(
                  "absolute inset-0 m-auto size-6 transition-all duration-300 ease-out",
                  menuOpen
                    ? "scale-100 rotate-0 opacity-100"
                    : "scale-75 -rotate-90 opacity-0",
                )}
                strokeWidth={2}
              />
            </button>
          </div>

          <div
            className={cn(
              "absolute top-[calc(100%+0.75rem)] right-0 left-0 origin-top lg:hidden",
              "transition-[opacity,transform] duration-300 ease-out",
              menuOpen
                ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                : "pointer-events-none -translate-y-2 scale-[0.98] opacity-0",
            )}
            aria-hidden={!menuOpen}
          >
            <div className="rounded-3xl border border-border bg-white p-4 shadow-lg">
              <nav className="flex flex-col gap-1">
                {nav.map(({ href, label, kind }, index) => {
                  const linkClass = cn(
                    "flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-bold text-brand transition-all duration-300 ease-out hover:bg-accent hover:text-primary",
                    menuOpen
                      ? "translate-y-0 opacity-100"
                      : "translate-y-1 opacity-0",
                  )
                  const style = {
                    transitionDelay: menuOpen ? `${80 + index * 40}ms` : "0ms",
                  } as const

                  return kind === "hash" ? (
                    <HashLink
                      key={label}
                      href={href}
                      className={linkClass}
                      style={style}
                      onClick={() => setMenuOpen(false)}
                    >
                      {label}
                    </HashLink>
                  ) : (
                    <Link
                      key={label}
                      href={href}
                      className={linkClass}
                      style={style}
                      onClick={() => setMenuOpen(false)}
                    >
                      {kind === "myBooking" ? (
                        <TicketIcon
                          className="size-4 shrink-0 text-primary"
                          aria-hidden
                        />
                      ) : null}
                      <span>{label}</span>
                    </Link>
                  )
                })}
                <div
                  className={cn(
                    "mt-2 border-t border-border px-2 pt-3 transition-all duration-300 ease-out",
                    menuOpen
                      ? "translate-y-0 opacity-100"
                      : "translate-y-1 opacity-0",
                  )}
                  style={{
                    transitionDelay: menuOpen ? "240ms" : "0ms",
                  }}
                >
                  <p className="mb-2 px-2 text-[10px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
                    {t(locale, "lang.label")}
                  </p>
                  <LanguageSwitcher
                    variant="chips"
                    className="px-2"
                    onNavigate={() => setMenuOpen(false)}
                  />
                </div>
              </nav>
            </div>
          </div>
        </div>
      </MarketingContainer>
    </header>
  )
}
