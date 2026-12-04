"use client"

import { usePathname } from "next/navigation"
import { useEffect } from "react"

import { captureLandingAttribution } from "@/lib/attribution-client"

function isStaffPath(pathname: string) {
  const path = pathname.split("?")[0] || "/"
  return (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/driver" ||
    path.startsWith("/driver/")
  )
}

export function AttributionTracker() {
  const pathname = usePathname() || "/"

  useEffect(() => {
    if (isStaffPath(pathname)) return
    captureLandingAttribution()
  }, [pathname])

  return null
}
