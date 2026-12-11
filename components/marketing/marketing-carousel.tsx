"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from "react"
import useEmblaCarousel from "embla-carousel-react"
import type { EmblaCarouselType, EmblaOptionsType } from "embla-carousel"

import { cn } from "@/lib/utils"

/**
 * Embla “Slides Per View” pattern:
 * https://www.embla-carousel.com/docs/examples/predefined
 *
 * Options: align start (not center) + default containScroll trimSnaps.
 * Sizes: 1 → 2 → 3 slides (100% / 50% / calc(100%/3)).
 * Gaps: padding-left on slides + matching negative margin on the track.
 */
export const MARKETING_CAROUSEL_SLIDE =
  "box-border min-w-0 shrink-0 grow-0 " +
  "flex-[0_0_100%] pl-4 " +
  "min-[750px]:flex-[0_0_50%] min-[750px]:pl-[1.6rem] " +
  "min-[1200px]:flex-[0_0_calc(100%/3)] min-[1200px]:pl-8"

const DEFAULT_OPTIONS: EmblaOptionsType = {
  align: "start",
  containScroll: "trimSnaps",
  duration: 22,
}

export function useMarketingCarousel(options?: EmblaOptionsType) {
  const [isNearViewport, setIsNearViewport] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [emblaHookRef, emblaApi] = useEmblaCarousel({
    ...DEFAULT_OPTIONS,
    ...options,
    active: isNearViewport,
  })
  const [canScroll, setCanScroll] = useState(false)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)

  const emblaRef = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node
      emblaHookRef(node)
    },
    [emblaHookRef],
  )

  // Activate Embla only once the carousel is near the viewport so below-the-fold
  // carousels do not trigger forced reflows (offsetWidth) during initial hydration.
  useEffect(() => {
    if (isNearViewport) return
    const node = containerRef.current
    if (!node) return
    if (typeof IntersectionObserver === "undefined") {
      setIsNearViewport(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsNearViewport(true)
          io.disconnect()
        }
      },
      { rootMargin: "300px 0px" },
    )
    io.observe(node)
    return () => io.disconnect()
  }, [isNearViewport])

  const sync = useCallback((api: EmblaCarouselType) => {
    setCanScroll(api.canScrollPrev() || api.canScrollNext())
    setCanScrollPrev(api.canScrollPrev())
    setCanScrollNext(api.canScrollNext())
  }, [])

  useEffect(() => {
    if (!emblaApi || !isNearViewport) return
    sync(emblaApi)
    emblaApi.on("reInit", sync)
    emblaApi.on("select", sync)
    return () => {
      emblaApi.off("reInit", sync)
      emblaApi.off("select", sync)
    }
  }, [emblaApi, isNearViewport, sync])

  const scrollPrev = useCallback(() => {
    emblaApi?.scrollPrev()
  }, [emblaApi])

  const scrollNext = useCallback(() => {
    emblaApi?.scrollNext()
  }, [emblaApi])

  return {
    emblaRef,
    emblaApi,
    canScroll,
    canScrollPrev,
    canScrollNext,
    scrollPrev,
    scrollNext,
  }
}

export function MarketingCarousel({
  emblaRef,
  children,
  className,
  viewportClassName,
}: {
  emblaRef: Ref<HTMLDivElement>
  children: ReactNode
  className?: string
  viewportClassName?: string
}) {
  return (
    <div
      className={cn("overflow-hidden touch-pan-y", viewportClassName)}
      style={{ touchAction: "pan-y pinch-zoom" }}
      ref={emblaRef}
    >
      <div
        className={cn(
          "flex touch-pan-y",
          "-ml-4 min-[750px]:-ml-[1.6rem] min-[1200px]:-ml-8",
          className,
        )}
      >
        {children}
      </div>
    </div>
  )
}
