"use client"

import { usePathname } from "next/navigation"

import { trackGaEvent } from "@/components/marketing/google-tag-manager"
import { trackConversionEvent } from "@/lib/attribution-client"
import { stripLocalePrefix } from "@/lib/i18n/locales"
import { useT } from "@/lib/i18n/use-locale"
import { cn } from "@/lib/utils"

function normalizePath(pathname: string) {
  return stripLocalePrefix(pathname.split("?")[0] || "/")
}

function isHiddenPath(pathname: string) {
  const path = normalizePath(pathname)
  return (
    path === "/bookings" ||
    path.startsWith("/bookings/") ||
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/driver" ||
    path.startsWith("/driver/")
  )
}

function isBookingWizardPath(pathname: string) {
  return normalizePath(pathname) === "/book"
}

function WhatsAppLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M16.01 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.26.59 4.46 1.71 6.4L3.1 29l6.78-1.78a12.74 12.74 0 0 0 6.13 1.56h.01c7.06 0 12.8-5.73 12.8-12.8 0-3.42-1.33-6.64-3.75-9.05A12.71 12.71 0 0 0 16.01 3.2zm0 23.43h-.01c-1.91 0-3.78-.51-5.41-1.48l-.39-.23-4.02 1.06 1.07-3.92-.25-.4a10.58 10.58 0 0 1-1.63-5.66c0-5.86 4.77-10.63 10.64-10.63 2.84 0 5.51 1.11 7.52 3.12a10.57 10.57 0 0 1 3.11 7.52c0 5.87-4.77 10.62-10.63 10.62zm5.83-7.97c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.51-.16-.72.16-.21.32-.83 1.04-1.02 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.89-1.78-2.21-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.99-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.09 1.31 3.3c.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.67.77.24 1.46.21 2.01.13.61-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37z" />
    </svg>
  )
}

const SAFE_WHATSAPP_URL_RE = /^https:\/\/wa\.me\/\d{6,20}(?:\?.*)?$/

export function WhatsAppBubble({
  whatsappUrl,
}: {
  whatsappUrl: string | null
}) {
  const pathname = usePathname() || "/"
  const tr = useT()

  if (
    !whatsappUrl ||
    !SAFE_WHATSAPP_URL_RE.test(whatsappUrl) ||
    isHiddenPath(pathname)
  ) {
    return null
  }

  const onBookPage = isBookingWizardPath(pathname)
  const location = onBookPage ? "booking_floating_bubble" : "floating_bubble"

  function handleClick() {
    trackConversionEvent("whatsapp_click", {
      path: pathname,
      location,
    })
    trackGaEvent("whatsapp_click", {
      location,
      page_path: pathname,
    })
  }

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      aria-label={tr("footer.whatsappAria")}
      title={tr("footer.whatsapp")}
      className={cn(
        "fixed right-3 z-40 flex size-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(37,211,102,0.4)] transition-transform duration-200 hover:scale-105 hover:bg-[#1ebe5d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366] active:scale-95 sm:right-4 xl:right-6 xl:size-14",
        onBookPage
          ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] lg:bottom-4 xl:bottom-6"
          : "bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-4 xl:bottom-6",
      )}
    >
      <WhatsAppLogo className="size-6 xl:size-7" />
    </a>
  )
}
