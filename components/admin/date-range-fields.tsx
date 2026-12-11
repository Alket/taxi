"use client"

import * as React from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react"

import { useIsMobile } from "@/hooks/use-mobile"
import {
  parseDateInputValue,
  toDateInputValue,
} from "@/components/admin/date-field"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

type ActiveField = "start" | "end"

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function formatTriggerDate(value: string): string | null {
  const d = parseDateInputValue(value)
  if (!d) return null
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function formatShortTabDate(value: string): string {
  const d = parseDateInputValue(value)
  if (!d) return "Select"
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })
}

function getInclusiveDayCount(startDate: string, endDate: string): number | null {
  const s = parseDateInputValue(startDate)
  const e = parseDateInputValue(endDate)
  if (!s || !e) return null
  const ms = startOfDay(e).getTime() - startOfDay(s).getTime()
  if (ms < 0) return null
  return Math.round(ms / 86_400_000) + 1
}

type AdminDateRangeFieldsProps = {
  startDate: string
  endDate: string
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  startId?: string
  endId?: string
  startLabel?: string
  endLabel?: string
  className?: string
}

/**
 * Paired Start/End date range picker with visual range highlighting,
 * month/year selectors, and Base UI Popover (desktop) / Sheet (mobile).
 * Safe to use inside Base UI Dialogs.
 */
export function AdminDateRangeFields({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  startId = "date-range-start",
  endId = "date-range-end",
  startLabel = "Start date",
  endLabel = "End date",
  className,
}: AdminDateRangeFieldsProps) {
  const isMobile = useIsMobile()
  const [activeField, setActiveField] = React.useState<ActiveField | null>(null)
  const [hoveredDay, setHoveredDay] = React.useState<Date | null>(null)
  const anchorRef = React.useRef<HTMLDivElement>(null)

  const open = activeField !== null
  const todayDate = React.useMemo(() => startOfDay(new Date()), [])

  const parsedStart = React.useMemo(
    () => (startDate ? parseDateInputValue(startDate) : null),
    [startDate],
  )
  const parsedEnd = React.useMemo(
    () => (endDate ? parseDateInputValue(endDate) : null),
    [endDate],
  )

  const [view, setView] = React.useState<Date>(() => {
    const base = parsedStart ?? parsedEnd ?? todayDate
    return new Date(base.getFullYear(), base.getMonth(), 1)
  })

  function jumpViewForField(field: ActiveField) {
    const target =
      field === "start"
        ? (parsedStart ?? parsedEnd ?? todayDate)
        : (parsedEnd ?? parsedStart ?? todayDate)
    setView(new Date(target.getFullYear(), target.getMonth(), 1))
  }

  function toggleField(field: ActiveField) {
    setHoveredDay(null)
    if (activeField === field) {
      setActiveField(null)
      return
    }
    jumpViewForField(field)
    setActiveField(field)
  }

  function switchField(field: ActiveField) {
    setHoveredDay(null)
    jumpViewForField(field)
    setActiveField(field)
  }

  const year = view.getFullYear()
  const month = view.getMonth()
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7
  const totalDays = new Date(year, month + 1, 0).getDate()

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ]

  const currentYear = todayDate.getFullYear()
  const yearOptions = React.useMemo(() => {
    const years = new Set<number>()
    for (let y = currentYear - 2; y <= currentYear + 5; y++) years.add(y)
    years.add(year)
    if (parsedStart) years.add(parsedStart.getFullYear())
    if (parsedEnd) years.add(parsedEnd.getFullYear())
    return Array.from(years).sort((a, b) => a - b)
  }, [currentYear, year, parsedStart, parsedEnd])

  const startDayObj = parsedStart ? startOfDay(parsedStart) : null
  const endDayObj = parsedEnd ? startOfDay(parsedEnd) : null
  const minEndDay = activeField === "end" ? startDayObj : null

  const previewRange = React.useMemo(() => {
    if (activeField === "end" && startDayObj && hoveredDay) {
      if (hoveredDay >= startDayObj) {
        return { start: startDayObj, end: hoveredDay, isPreview: true }
      }
    }
    if (activeField === "start" && endDayObj && hoveredDay) {
      if (hoveredDay <= endDayObj) {
        return { start: hoveredDay, end: endDayObj, isPreview: true }
      }
    }
    if (startDayObj && endDayObj && endDayObj >= startDayObj) {
      return { start: startDayObj, end: endDayObj, isPreview: false }
    }
    return {
      start: startDayObj,
      end: endDayObj,
      isPreview: false,
    }
  }, [activeField, startDayObj, endDayObj, hoveredDay])

  function handleSelectDay(day: Date) {
    const iso = toDateInputValue(day)
    setHoveredDay(null)

    if (activeField === "start") {
      onStartDateChange(iso)
      if (!endDate || iso > endDate) {
        onEndDateChange(iso)
        setActiveField("end")
      } else {
        setActiveField(null)
      }
      return
    }

    if (activeField === "end") {
      if (startDate && iso < startDate) return
      onEndDateChange(iso)
      if (!startDate) {
        onStartDateChange(iso)
      }
      setActiveField(null)
    }
  }

  const dayCount = getInclusiveDayCount(startDate, endDate)
  const canPickToday =
    activeField !== "end" || !startDayObj || todayDate >= startDayObj

  const startDisplay = formatTriggerDate(startDate)
  const endDisplay = formatTriggerDate(endDate)

  const calendarContent = (
    <div className="flex flex-col">
      {/* Start / End step switcher */}
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-muted/70 p-1">
        <button
          type="button"
          onClick={() => switchField("start")}
          className={cn(
            "flex flex-col items-start rounded-md px-2.5 py-1.5 text-left transition-all",
            activeField === "start"
              ? "bg-background text-foreground shadow-xs ring-1 ring-border/70"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span className="text-[10px] font-medium tracking-wide uppercase opacity-75">
            Start
          </span>
          <span className="text-xs font-semibold tabular-nums">
            {formatShortTabDate(startDate)}
          </span>
        </button>
        <button
          type="button"
          onClick={() => switchField("end")}
          className={cn(
            "flex flex-col items-start rounded-md px-2.5 py-1.5 text-left transition-all",
            activeField === "end"
              ? "bg-background text-foreground shadow-xs ring-1 ring-border/70"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span className="text-[10px] font-medium tracking-wide uppercase opacity-75">
            End
          </span>
          <span className="text-xs font-semibold tabular-nums">
            {formatShortTabDate(endDate)}
          </span>
        </button>
      </div>

      {/* Month & Year navigation */}
      <div className="mb-2.5 flex items-center justify-between gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("touch-manipulation", isMobile ? "size-9" : "size-7")}
          aria-label="Previous month"
          onClick={() => setView(new Date(year, month - 1, 1))}
        >
          <ChevronLeftIcon className="size-4" />
        </Button>

        <div className="flex items-center gap-1">
          <div className="relative">
            <select
              aria-label="Select month"
              value={month}
              onChange={(e) => setView(new Date(year, Number(e.target.value), 1))}
              className="h-7 cursor-pointer appearance-none rounded-md bg-transparent py-0.5 pr-5 pl-2 text-xs font-semibold text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
            <ChevronDownIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-1 size-3 -translate-y-1/2 text-muted-foreground"
            />
          </div>

          <div className="relative">
            <select
              aria-label="Select year"
              value={year}
              onChange={(e) => setView(new Date(Number(e.target.value), month, 1))}
              className="h-7 cursor-pointer appearance-none rounded-md bg-transparent py-0.5 pr-5 pl-2 text-xs font-semibold tabular-nums text-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <ChevronDownIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-1 size-3 -translate-y-1/2 text-muted-foreground"
            />
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={cn("touch-manipulation", isMobile ? "size-9" : "size-7")}
          aria-label="Next month"
          onClick={() => setView(new Date(year, month + 1, 1))}
        >
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>

      {/* Weekday headers */}
      <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div
        className="grid grid-cols-7 gap-y-0.5"
        onMouseLeave={() => setHoveredDay(null)}
      >
        {cells.map((day, idx) => {
          if (day == null) {
            return (
              <div
                key={`empty-${idx}`}
                className={isMobile ? "h-10" : "h-8"}
              />
            )
          }

          const date = new Date(year, month, day)
          const disabled = Boolean(minEndDay && date < minEndDay)
          const colIdx = idx % 7
          const isStart = Boolean(
            previewRange.start && sameDay(date, previewRange.start),
          )
          const isEnd = Boolean(
            previewRange.end && sameDay(date, previewRange.end),
          )
          const hasSpan = Boolean(
            previewRange.start &&
              previewRange.end &&
              !sameDay(previewRange.start, previewRange.end),
          )
          const isInRange = Boolean(
            hasSpan &&
              previewRange.start &&
              previewRange.end &&
              date > previewRange.start &&
              date < previewRange.end,
          )
          const isToday = sameDay(date, todayDate)
          const isEndpoint = isStart || isEnd
          const isHoverEndpoint =
            previewRange.isPreview &&
            hoveredDay != null &&
            sameDay(date, hoveredDay)

          const roundLeft = colIdx === 0 || day === 1
          const roundRight = colIdx === 6 || day === totalDays

          return (
            <div
              key={day}
              className={cn(
                "relative flex items-center justify-center",
                isMobile ? "h-10" : "h-8",
              )}
            >
              {/* Continuous range connector */}
              {isInRange ? (
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-y-0.5 inset-x-0",
                    previewRange.isPreview ? "bg-primary/10" : "bg-primary/14",
                    roundLeft && "rounded-l-lg",
                    roundRight && "rounded-r-lg",
                  )}
                />
              ) : null}
              {hasSpan && isStart && !roundRight ? (
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-y-0.5 right-0 left-1/2",
                    previewRange.isPreview ? "bg-primary/10" : "bg-primary/14",
                  )}
                />
              ) : null}
              {hasSpan && isEnd && !roundLeft ? (
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-y-0.5 right-1/2 left-0",
                    previewRange.isPreview ? "bg-primary/10" : "bg-primary/14",
                  )}
                />
              ) : null}

              <button
                type="button"
                disabled={disabled}
                onMouseEnter={() => {
                  if (!disabled && !isMobile) setHoveredDay(date)
                }}
                onClick={() => handleSelectDay(date)}
                className={cn(
                  "relative z-10 flex items-center justify-center rounded-lg font-medium tabular-nums touch-manipulation transition-colors",
                  isMobile ? "size-9 text-sm" : "size-8 text-xs",
                  disabled && "cursor-not-allowed text-muted-foreground/30",
                  !disabled &&
                    !isEndpoint &&
                    !isInRange &&
                    "text-foreground hover:bg-muted",
                  !disabled &&
                    isInRange &&
                    "text-primary hover:bg-primary/20",
                  isEndpoint &&
                    (isHoverEndpoint
                      ? "bg-primary/80 font-semibold text-primary-foreground"
                      : "bg-primary font-semibold text-primary-foreground shadow-xs"),
                  !isEndpoint &&
                    isToday &&
                    "font-semibold text-primary ring-1 ring-inset ring-primary/45",
                )}
              >
                {day}
              </button>
            </div>
          )
        })}
      </div>

      {/* Footer summary + quick Today */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t pt-2.5">
        <span className="truncate text-[11px] text-muted-foreground tabular-nums">
          {startDate && endDate && dayCount != null ? (
            <span className="inline-flex items-center gap-1">
              <span>{formatShortTabDate(startDate)}</span>
              <ArrowRightIcon className="size-3 shrink-0 opacity-60" />
              <span>{formatShortTabDate(endDate)}</span>
              <span className="font-medium text-foreground">
                · {dayCount} {dayCount === 1 ? "day" : "days"}
              </span>
            </span>
          ) : activeField === "end" ? (
            "Select an end date"
          ) : (
            "Select a start date"
          )}
        </span>

        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={!canPickToday}
          onClick={() => {
            setView(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1))
            handleSelectDay(todayDate)
          }}
        >
          Today
        </Button>
      </div>
    </div>
  )

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div ref={anchorRef} className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={startId}>{startLabel}</Label>
          <button
            id={startId}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={activeField === "start"}
            onClick={() => toggleField("start")}
            className={cn(
              "flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-sm transition-colors outline-none touch-manipulation hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8 dark:bg-input/30 dark:hover:bg-input/50",
              activeField === "start" &&
                "border-ring bg-background ring-3 ring-ring/50",
            )}
          >
            <CalendarIcon
              className={cn(
                "size-3.5 shrink-0 transition-colors",
                activeField === "start"
                  ? "text-primary"
                  : "text-muted-foreground",
              )}
            />
            <span
              className={cn(
                "truncate tabular-nums",
                startDisplay
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {startDisplay ?? "Pick date"}
            </span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <Label htmlFor={endId}>{endLabel}</Label>
            {dayCount != null ? (
              <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                {dayCount} {dayCount === 1 ? "day" : "days"}
              </span>
            ) : null}
          </div>
          <button
            id={endId}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={activeField === "end"}
            onClick={() => toggleField("end")}
            className={cn(
              "flex h-9 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-sm transition-colors outline-none touch-manipulation hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8 dark:bg-input/30 dark:hover:bg-input/50",
              activeField === "end" &&
                "border-ring bg-background ring-3 ring-ring/50",
            )}
          >
            <CalendarIcon
              className={cn(
                "size-3.5 shrink-0 transition-colors",
                activeField === "end"
                  ? "text-primary"
                  : "text-muted-foreground",
              )}
            />
            <span
              className={cn(
                "truncate tabular-nums",
                endDisplay
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {endDisplay ?? "Pick date"}
            </span>
          </button>
        </div>
      </div>

      {!isMobile ? (
        <PopoverPrimitive.Root
          open={open}
          onOpenChange={(next, details) => {
            if (!next && details.reason === "outside-press") {
              const target = details.event?.target
              if (target instanceof Node && anchorRef.current?.contains(target)) {
                return
              }
            }
            if (!next) {
              setActiveField(null)
              setHoveredDay(null)
            }
          }}
        >
          <PopoverPrimitive.Portal>
            <PopoverPrimitive.Positioner
              anchor={anchorRef}
              side="bottom"
              align="center"
              sideOffset={6}
              collisionPadding={12}
              className="isolate z-[210]"
            >
              <PopoverPrimitive.Popup className="w-[18.5rem] origin-(--transform-origin) rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
                {calendarContent}
              </PopoverPrimitive.Popup>
            </PopoverPrimitive.Positioner>
          </PopoverPrimitive.Portal>
        </PopoverPrimitive.Root>
      ) : (
        <Sheet
          open={open}
          onOpenChange={(next) => {
            if (!next) {
              setActiveField(null)
              setHoveredDay(null)
            }
          }}
        >
          <SheetContent
            side="bottom"
            className="max-h-[min(92dvh,40rem)] gap-0 rounded-t-2xl p-0"
          >
            <SheetHeader className="border-b p-4 pr-12 text-left">
              <SheetTitle className="text-base">
                {activeField === "end" ? endLabel : startLabel}
              </SheetTitle>
            </SheetHeader>
            <div className="overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {calendarContent}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}
