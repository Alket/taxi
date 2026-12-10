import * as React from "react"

const MOBILE_BREAKPOINT = 768

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined)

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }
    mql.addEventListener("change", onChange)
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return !!isMobile
}

/**
 * True when booking pickers (places, date/time) should open in a touch-friendly
 * sheet instead of a desktop dropdown:
 * - Narrow viewports (< 768px: phones, iPad Mini portrait, split view)
 * - Touch-first portrait tablets (pointer: coarse and width < 1024px)
 * - Short touch-first landscape tablets (pointer: coarse and height <= 850px),
 *   where the virtual keyboard and viewport height otherwise obscure dropdowns.
 */
const TOUCH_SHEET_MEDIA_QUERY =
  "(max-width: 767px), (pointer: coarse) and (max-width: 1023px), (pointer: coarse) and (max-height: 850px)"

export function useIsTouchSheetViewport() {
  const [matches, setMatches] = React.useState(false)

  React.useEffect(() => {
    const mql = window.matchMedia(TOUCH_SHEET_MEDIA_QUERY)
    const onChange = () => setMatches(mql.matches)
    mql.addEventListener("change", onChange)
    setMatches(mql.matches)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return matches
}
