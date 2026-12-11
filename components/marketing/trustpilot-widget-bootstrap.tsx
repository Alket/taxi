"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

import { isTrustpilotStaffPath } from "@/lib/trustpilot"

const TRUSTPILOT_WIDGET_SRC =
  "https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js"

/**
 * Trustpilot TrustBox bootstrap (widgets). Distinct from invitejs.
 * Deferred until first user interaction or idle fallback after load so it
 * never competes with LCP or TBT on mobile, and skipped on /admin and /driver.
 */
export function TrustpilotWidgetBootstrap() {
  const pathname = usePathname() || "/"
  const staff = isTrustpilotStaffPath(pathname)

  useEffect(() => {
    if (staff) return
    if (document.getElementById("trustpilot-widget-bootstrap")) return

    let loaded = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const events: (keyof WindowEventMap)[] = [
      "pointerdown",
      "touchstart",
      "keydown",
      "scroll",
      "mousemove",
      "wheel",
    ]

    const cleanup = () => {
      if (timer !== undefined) clearTimeout(timer)
      for (const ev of events) {
        window.removeEventListener(ev, loadScript)
      }
      window.removeEventListener("load", scheduleFallback)
    }

    function loadScript() {
      if (loaded) return
      loaded = true
      cleanup()
      if (document.getElementById("trustpilot-widget-bootstrap")) return
      const script = document.createElement("script")
      script.id = "trustpilot-widget-bootstrap"
      script.async = true
      script.src = TRUSTPILOT_WIDGET_SRC
      document.head.appendChild(script)
    }

    function scheduleFallback() {
      if (loaded) return
      timer = setTimeout(loadScript, 6000)
    }

    for (const ev of events) {
      window.addEventListener(ev, loadScript, { passive: true, once: true })
    }
    if (document.readyState === "complete") {
      scheduleFallback()
    } else {
      window.addEventListener("load", scheduleFallback, { once: true })
    }

    return cleanup
  }, [staff])

  return null
}
