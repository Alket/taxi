"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import {
  AlertCircleIcon,
  ArrowUpDownIcon,
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleDollarSignIcon,
  ListFilterIcon,
  PlaneIcon,
  RefreshCwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react"

import { fetcher } from "@/lib/api"
import { BOOKING_STATUS_FLOW } from "@/lib/booking-status"
import {
  BOOKING_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  VEHICLE_LABELS,
  formatDateTime,
  formatMoney,
} from "@/lib/format"
import type { Booking, Driver, PaymentStatus } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/admin/page-header"
import { AdminDateField, toDateInputValue } from "@/components/admin/date-field"
import {
  AdminDriverField,
  type DriverFilterValue,
} from "@/components/admin/driver-field"
import { AdminFilterSelectField } from "@/components/admin/filter-select-field"
import { DirectionIndicator } from "@/components/admin/direction-indicator"
import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "@/components/admin/status-badges"
import { BookingDetail } from "@/components/bookings/booking-detail"
import { NewBookingSheet } from "@/components/bookings/new-booking-sheet"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Empty, EmptyDescription, EmptyTitle } from "@/components/ui/empty"

const PAGE_SIZE = 20

const SORT_OPTIONS = [
  { value: "pickup_asc", label: "Pickup soonest" },
  { value: "pickup_desc", label: "Pickup latest" },
  { value: "created_desc", label: "Newest created" },
  { value: "created_asc", label: "Oldest created" },
] as const

type SortValue = (typeof SORT_OPTIONS)[number]["value"]

function isSortValue(value: string | null): value is SortValue {
  return SORT_OPTIONS.some((o) => o.value === value)
}

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All statuses" },
  ...BOOKING_STATUS_FLOW.map((s) => ({
    value: s,
    label: BOOKING_STATUS_LABELS[s],
  })),
  { value: "cancelled", label: BOOKING_STATUS_LABELS.cancelled },
  { value: "abandoned", label: BOOKING_STATUS_LABELS.abandoned },
]

const PAYMENT_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All payments" },
  ...(Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[]).map((s) => ({
    value: s,
    label: PAYMENT_STATUS_LABELS[s],
  })),
]

const PROFIT_LABELS: Record<string, string> = {
  due: "Profit due",
  collected: "Profit collected",
}

type BookingsResponse = {
  bookings: Booking[]
  total: number
  page: number
  pageSize: number
}

function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = React.useState(value)
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return debounced
}

function normalizeDriverFilter(value: string | null): DriverFilterValue {
  if (!value || value === "all") return "all"
  if (value === "null") return "unassigned"
  return value
}

export function BookingsView() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [status, setStatus] = React.useState(
    () => searchParams.get("status") ?? "all",
  )
  const [paymentStatus, setPaymentStatus] = React.useState("all")
  const [driverId, setDriverId] = React.useState(() =>
    normalizeDriverFilter(
      searchParams.get("driverId") ?? searchParams.get("driver"),
    ),
  )
  const [dateFrom, setDateFrom] = React.useState(
    () => searchParams.get("dateFrom") ?? toDateInputValue(new Date()),
  )
  const [dateTo, setDateTo] = React.useState(
    () => searchParams.get("dateTo") ?? "",
  )
  const [searchInput, setSearchInput] = React.useState(
    searchParams.get("ref") ?? "",
  )
  const [sort, setSort] = React.useState<SortValue>(() => {
    const fromUrl = searchParams.get("sort")
    return isSortValue(fromUrl) ? fromUrl : "pickup_asc"
  })
  const [profitCollected, setProfitCollected] = React.useState(
    () => searchParams.get("profitCollected") ?? "all",
  )
  const [page, setPage] = React.useState(1)
  const [filtersOpen, setFiltersOpen] = React.useState(false)
  const search = useDebounced(searchInput)

  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const bookingId =
      searchParams.get("bookingId") ?? searchParams.get("booking")
    if (bookingId) {
      setSelectedId(bookingId)
    }
    // Only sync dates from the URL when present so we keep the "from today"
    // default when landing without date params.
    if (searchParams.has("dateFrom")) {
      setDateFrom(searchParams.get("dateFrom") ?? "")
    }
    if (searchParams.has("dateTo")) {
      setDateTo(searchParams.get("dateTo") ?? "")
    }
    const nextStatus = searchParams.get("status")
    if (nextStatus) setStatus(nextStatus)
    const nextDriver = normalizeDriverFilter(
      searchParams.get("driverId") ?? searchParams.get("driver"),
    )
    if (searchParams.has("driverId") || searchParams.has("driver")) {
      setDriverId(nextDriver)
    }
    if (searchParams.has("profitCollected")) {
      setProfitCollected(searchParams.get("profitCollected") ?? "all")
    }
  }, [searchParams])

  const statusSelectValue =
    status.includes(",") || !STATUS_OPTIONS.some((o) => o.value === status)
      ? "all"
      : status

  const { data: driverData } = useSWR<{ drivers: Driver[] }>(
    "/api/admin/drivers",
    fetcher,
  )
  const drivers = driverData?.drivers ?? []

  React.useEffect(() => {
    setPage(1)
  }, [
    status,
    paymentStatus,
    driverId,
    search,
    dateFrom,
    dateTo,
    sort,
    profitCollected,
  ])

  // Keep range valid when "From" moves past "To" (string YYYY-MM-DD compares safely).
  React.useEffect(() => {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setDateTo(dateFrom)
    }
  }, [dateFrom, dateTo])

  const query = React.useMemo(() => {
    const params = new URLSearchParams()
    if (status !== "all") params.set("status", status)
    if (paymentStatus !== "all") params.set("paymentStatus", paymentStatus)
    if (driverId !== "all") params.set("driverId", driverId)
    if (search.trim()) params.set("search", search.trim())
    if (dateFrom) params.set("dateFrom", dateFrom)
    if (dateTo) params.set("dateTo", dateTo)
    if (sort !== "pickup_asc") params.set("sort", sort)
    if (profitCollected === "due" || profitCollected === "collected") {
      params.set("profitCollected", profitCollected)
    }
    params.set("page", String(page))
    params.set("pageSize", String(PAGE_SIZE))
    return params.toString()
  }, [
    status,
    paymentStatus,
    driverId,
    search,
    dateFrom,
    dateTo,
    sort,
    profitCollected,
    page,
  ])

  const { data, error, isLoading, isValidating, mutate } =
    useSWR<BookingsResponse>(`/api/admin/bookings?${query}`, fetcher)

  const bookings = data?.bookings ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const todayKey = toDateInputValue(new Date())

  // Detect active quick view preset
  const activePreset = React.useMemo(() => {
    const noExtra =
      status === "all" && paymentStatus === "all" && !searchInput.trim()
    if (
      noExtra &&
      driverId === "all" &&
      profitCollected === "all" &&
      dateFrom === todayKey &&
      !dateTo
    ) {
      return "upcoming"
    }
    if (
      noExtra &&
      driverId === "all" &&
      profitCollected === "all" &&
      dateFrom === todayKey &&
      dateTo === todayKey
    ) {
      return "today"
    }
    if (
      noExtra &&
      driverId === "unassigned" &&
      profitCollected === "all" &&
      dateFrom === todayKey &&
      !dateTo
    ) {
      return "unassigned"
    }
    if (
      noExtra &&
      driverId === "all" &&
      profitCollected === "due" &&
      !dateFrom &&
      !dateTo
    ) {
      return "profit_due"
    }
    if (
      noExtra &&
      driverId === "all" &&
      profitCollected === "all" &&
      !dateFrom &&
      !dateTo
    ) {
      return "all_time"
    }
    return null
  }, [
    status,
    paymentStatus,
    driverId,
    profitCollected,
    dateFrom,
    dateTo,
    todayKey,
    searchInput,
  ])

  function applyPreset(
    preset: "upcoming" | "today" | "unassigned" | "profit_due" | "all_time",
  ) {
    setStatus("all")
    setPaymentStatus("all")
    setSearchInput("")
    setPage(1)
    if (preset === "upcoming") {
      setDriverId("all")
      setProfitCollected("all")
      setDateFrom(todayKey)
      setDateTo("")
      setSort("pickup_asc")
    } else if (preset === "today") {
      setDriverId("all")
      setProfitCollected("all")
      setDateFrom(todayKey)
      setDateTo(todayKey)
      setSort("pickup_asc")
    } else if (preset === "unassigned") {
      setDriverId("unassigned")
      setProfitCollected("all")
      setDateFrom(todayKey)
      setDateTo("")
      setSort("pickup_asc")
    } else if (preset === "profit_due") {
      setDriverId("all")
      setProfitCollected("due")
      setDateFrom("")
      setDateTo("")
      setSort("pickup_desc")
    } else if (preset === "all_time") {
      setDriverId("all")
      setProfitCollected("all")
      setDateFrom("")
      setDateTo("")
      setSort("pickup_desc")
    }
  }

  const advancedFilterCount = [
    status !== "all",
    paymentStatus !== "all",
    driverId !== "all",
    profitCollected !== "all",
    dateFrom !== todayKey,
    !!dateTo,
  ].filter(Boolean).length

  const hasFilters =
    advancedFilterCount > 0 || !!searchInput || sort !== "pickup_asc"

  function resetFilters() {
    setStatus("all")
    setPaymentStatus("all")
    setDriverId("all")
    setProfitCollected("all")
    setDateFrom(toDateInputValue(new Date()))
    setDateTo("")
    setSearchInput("")
    setSort("pickup_asc")
    setPage(1)
    router.replace("/admin/bookings")
  }

  // Removable filter chips shown whenever non-default filters are active
  const activeChips = React.useMemo(() => {
    const chips: { id: string; label: string; onRemove: () => void }[] = []
    if (status !== "all") {
      const label =
        STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status
      chips.push({
        id: "status",
        label: `Status: ${label}`,
        onRemove: () => setStatus("all"),
      })
    }
    if (paymentStatus !== "all") {
      const label =
        PAYMENT_OPTIONS.find((o) => o.value === paymentStatus)?.label ??
        paymentStatus
      chips.push({
        id: "payment",
        label: `Payment: ${label}`,
        onRemove: () => setPaymentStatus("all"),
      })
    }
    if (driverId !== "all") {
      const label =
        driverId === "unassigned"
          ? "Unassigned"
          : (drivers.find((d) => d.id === driverId)?.name ?? "Driver")
      chips.push({
        id: "driver",
        label: `Driver: ${label}`,
        onRemove: () => setDriverId("all"),
      })
    }
    if (profitCollected !== "all") {
      chips.push({
        id: "profit",
        label: PROFIT_LABELS[profitCollected] ?? profitCollected,
        onRemove: () => setProfitCollected("all"),
      })
    }
    if (dateFrom !== todayKey) {
      chips.push({
        id: "dateFrom",
        label: dateFrom ? `From: ${dateFrom}` : "From: Any date",
        onRemove: () => setDateFrom(todayKey),
      })
    }
    if (dateTo) {
      chips.push({
        id: "dateTo",
        label: `To: ${dateTo}`,
        onRemove: () => setDateTo(""),
      })
    }
    return chips
  }, [status, paymentStatus, driverId, drivers, profitCollected, dateFrom, dateTo, todayKey])

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Manage upcoming pickups, driver assignments, and fare settlements."
        actions={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => void mutate()}
              disabled={isValidating}
              aria-label="Refresh bookings"
              title="Refresh bookings"
              className="h-10 w-10 shrink-0 sm:h-8 sm:w-8"
            >
              <RefreshCwIcon
                className={cn("size-4", isValidating && "animate-spin")}
              />
            </Button>
            <NewBookingSheet
              onCreated={() => {
                void mutate()
              }}
            />
          </div>
        }
      />

      <div className="flex flex-col gap-4 p-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-4 md:p-6">
        {/* Quick views + Search + Filters */}
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:p-4">
          {/* Quick view presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "upcoming", label: "Upcoming" },
                { id: "today", label: "Today" },
                { id: "unassigned", label: "Unassigned" },
                { id: "profit_due", label: "Profit due" },
                { id: "all_time", label: "All time" },
              ] as const
            ).map((preset) => {
              const active = activePreset === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyPreset(preset.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors touch-manipulation",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          {/* Search + Filters toggle + Sort */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="relative flex-1">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search reference, customer, phone, or email…"
                className="h-11 pl-9 pr-9 text-base md:h-10 md:text-sm"
                aria-label="Search bookings"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-4" />
                </button>
              ) : null}
            </div>

            <div className="flex items-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1 touch-manipulation justify-between md:h-10 sm:flex-none"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontalIcon className="size-4" />
                  Filters
                  {advancedFilterCount > 0 ? (
                    <Badge variant="secondary" className="tabular-nums">
                      {advancedFilterCount}
                    </Badge>
                  ) : null}
                </span>
                <ChevronDownIcon
                  className={cn(
                    "size-4 text-muted-foreground transition-transform",
                    filtersOpen && "rotate-180",
                  )}
                />
              </Button>

              <div className="w-44 shrink-0 sm:w-52">
                <AdminFilterSelectField
                  label="Sort"
                  value={sort}
                  onChange={(value) => {
                    if (isSortValue(value)) setSort(value)
                  }}
                  options={[...SORT_OPTIONS]}
                  icon={ArrowUpDownIcon}
                  allValue="pickup_asc"
                />
              </div>
            </div>
          </div>

          {/* Expanded filter controls */}
          <div
            className={cn(
              "grid grid-cols-1 gap-3 border-t pt-3 sm:grid-cols-2 lg:grid-cols-4",
              !filtersOpen && "hidden",
            )}
          >
            <AdminFilterSelectField
              label="Status"
              value={statusSelectValue}
              onChange={setStatus}
              options={STATUS_OPTIONS}
              icon={ListFilterIcon}
            />
            <AdminFilterSelectField
              label="Payment"
              value={paymentStatus}
              onChange={setPaymentStatus}
              options={PAYMENT_OPTIONS}
              icon={CircleDollarSignIcon}
            />
            <AdminDriverField
              label="Driver"
              value={driverId}
              onChange={setDriverId}
              drivers={drivers}
            />
            <AdminFilterSelectField
              label="Profit"
              value={profitCollected}
              onChange={setProfitCollected}
              options={[
                { value: "all", label: "All profit" },
                { value: "due", label: "Uncollected (completed)" },
                { value: "collected", label: "Profit collected" },
              ]}
              icon={CircleDollarSignIcon}
            />
            <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
              <AdminDateField
                label="From"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={setDateFrom}
                placeholder="Start date"
              />
              <AdminDateField
                label="To"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={setDateTo}
                placeholder="End date"
              />
            </div>
          </div>

          {/* Results count + active filter chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {!isLoading && !error ? (
                <span className="font-medium text-muted-foreground tabular-nums">
                  {total} {total === 1 ? "booking" : "bookings"}
                </span>
              ) : (
                <span className="text-muted-foreground">Loading…</span>
              )}

              {activeChips.map((chip) => (
                <span
                  key={chip.id}
                  className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground"
                >
                  {chip.label}
                  <button
                    type="button"
                    onClick={chip.onRemove}
                    aria-label={`Remove ${chip.label} filter`}
                    className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-3" />
                  </button>
                </span>
              ))}
            </div>

            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="font-medium text-primary hover:underline"
              >
                Reset all
              </button>
            ) : null}
          </div>
        </div>

        {/* Error state */}
        {error ? (
          <Card className="flex flex-col items-center gap-3 p-8 text-center">
            <AlertCircleIcon className="size-8 text-destructive" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Couldn’t load bookings
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {(error as Error).message || "Check your connection and retry."}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void mutate()}
              disabled={isValidating}
            >
              <RefreshCwIcon
                className={cn("size-3.5", isValidating && "animate-spin")}
                data-icon="inline-start"
              />
              Retry
            </Button>
          </Card>
        ) : (
          <>
            {/* Mobile card list */}
            <div className="flex flex-col gap-2.5 md:hidden">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-32 w-full rounded-xl" />
                ))
              ) : bookings.length > 0 ? (
                bookings.map((b) => (
                  <BookingMobileCard
                    key={b.id}
                    booking={b}
                    selected={selectedId === b.id}
                    onSelect={() => setSelectedId(b.id)}
                    showCreated={
                      sort === "created_desc" || sort === "created_asc"
                    }
                  />
                ))
              ) : (
                <div className="rounded-xl border border-dashed bg-card py-12">
                  <Empty>
                    <CalendarIcon
                      className="size-8 text-muted-foreground"
                      aria-hidden
                    />
                    <EmptyTitle>No bookings found</EmptyTitle>
                    <EmptyDescription>
                      {hasFilters
                        ? "No bookings match these filters. Try switching to All time or clearing filters."
                        : "There are no upcoming bookings yet."}
                    </EmptyDescription>
                  </Empty>
                </div>
              )}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="pl-4">Reference</TableHead>
                    <TableHead>Customer & route</TableHead>
                    <TableHead className="text-center">Dir</TableHead>
                    <TableHead>Pickup</TableHead>
                    <TableHead>Flight</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Driver</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Profit</TableHead>
                    <TableHead className="pr-4">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell colSpan={11} className="pl-4">
                          <Skeleton className="h-9 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : bookings.length > 0 ? (
                    bookings.map((b) => {
                      const isMuted =
                        b.status === "cancelled" || b.status === "abandoned"
                      return (
                        <TableRow
                          key={b.id}
                          tabIndex={0}
                          onClick={() => setSelectedId(b.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault()
                              setSelectedId(b.id)
                            }
                          }}
                          className={cn(
                            "cursor-pointer transition-colors hover:bg-muted/40 focus-visible:bg-muted/50 focus-visible:outline-none",
                            isMuted && "opacity-65",
                          )}
                          data-state={
                            selectedId === b.id ? "selected" : undefined
                          }
                        >
                          <TableCell className="pl-4 font-mono text-xs font-medium whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <span>{b.referenceCode}</span>
                              {sort === "created_desc" ||
                              sort === "created_asc" ? (
                                <span className="font-sans text-[11px] font-normal text-muted-foreground">
                                  Booked {formatDateTime(b.createdAt)}
                                </span>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="max-w-[240px]">
                            <div className="flex flex-col">
                              <span className="truncate font-medium">
                                {b.customer.name}
                              </span>
                              <span
                                className="truncate text-xs text-muted-foreground"
                                title={`${b.pickupAddress} → ${b.dropoffAddress}`}
                              >
                                {b.pickupAddress} → {b.dropoffAddress}
                              </span>
                              <span className="text-[11px] text-muted-foreground/80">
                                {b.passengerCount} pax · {b.luggageCount} bags
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <DirectionIndicator
                              direction={b.direction}
                              className="justify-center"
                            />
                          </TableCell>
                          <TableCell className="whitespace-nowrap tabular-nums">
                            <span className="text-sm font-medium">
                              {formatDateTime(b.pickupDateTime)}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {b.flightNumber ? (
                              <span className="inline-flex items-center gap-1 rounded bg-muted/60 px-1.5 py-0.5 font-mono text-xs">
                                <PlaneIcon
                                  className="size-3 text-muted-foreground"
                                  aria-hidden
                                />
                                {b.flightNumber}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm whitespace-nowrap text-muted-foreground">
                            {VEHICLE_LABELS[b.vehicleType]}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {b.driver ? (
                              <span className="text-sm font-medium">
                                {b.driver.name}
                              </span>
                            ) : (
                              <Badge
                                variant="destructive"
                                className="font-normal"
                              >
                                Unassigned
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <PaymentStatusBadge status={b.paymentStatus} />
                          </TableCell>
                          <TableCell className="text-right text-sm font-semibold whitespace-nowrap tabular-nums">
                            {formatMoney(b.totalPrice, b.currency)}
                          </TableCell>
                          <TableCell className="text-right text-sm whitespace-nowrap tabular-nums">
                            {(() => {
                              const amount =
                                b.profitCollected &&
                                b.profitCollectedAmount != null
                                  ? b.profitCollectedAmount
                                  : b.profit
                              if (amount == null) {
                                return (
                                  <span className="text-muted-foreground">
                                    —
                                  </span>
                                )
                              }
                              return (
                                <div className="flex flex-col items-end gap-0.5">
                                  <span
                                    className={
                                      b.profitCollected
                                        ? "font-medium"
                                        : "font-medium text-muted-foreground"
                                    }
                                  >
                                    {formatMoney(amount, b.currency)}
                                  </span>
                                  {b.profitCollected ? (
                                    <Badge
                                      variant="secondary"
                                      className="h-4 px-1.5 text-[10px] font-normal"
                                    >
                                      Collected
                                    </Badge>
                                  ) : (
                                    <span className="text-[11px] text-muted-foreground">
                                      Due
                                    </span>
                                  )}
                                </div>
                              )
                            })()}
                          </TableCell>
                          <TableCell className="pr-4 whitespace-nowrap">
                            <BookingStatusBadge status={b.status} />
                          </TableCell>
                        </TableRow>
                      )
                    })
                  ) : (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={11}>
                        <Empty className="py-12">
                          <CalendarIcon
                            className="size-8 text-muted-foreground"
                            aria-hidden
                          />
                          <EmptyTitle>No bookings found</EmptyTitle>
                          <EmptyDescription>
                            {hasFilters
                              ? "No bookings match these filters. Try switching to All time or clearing filters."
                              : "There are no upcoming bookings yet."}
                          </EmptyDescription>
                        </Empty>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {!isLoading && total > 0 && (
              <div className="flex items-center justify-between gap-3">
                <p className="hidden text-sm text-muted-foreground tabular-nums sm:block">
                  Showing {(page - 1) * PAGE_SIZE + 1}–
                  {Math.min(page * PAGE_SIZE, total)} of {total}
                </p>
                <p className="text-sm text-muted-foreground tabular-nums sm:hidden">
                  Page {page}/{totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-10 touch-manipulation sm:size-8 sm:w-auto sm:px-3"
                    disabled={page <= 1}
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
                    aria-label="Previous page"
                  >
                    <ChevronLeftIcon />
                    <span className="hidden sm:inline">Previous</span>
                  </Button>
                  <span className="hidden text-sm text-muted-foreground tabular-nums sm:inline">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-10 touch-manipulation sm:size-8 sm:w-auto sm:px-3"
                    disabled={page >= totalPages}
                    onClick={() =>
                      setPage((current) => Math.min(totalPages, current + 1))
                    }
                    aria-label="Next page"
                  >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRightIcon />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <BookingDetail
        bookingId={selectedId}
        open={!!selectedId}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedId(null)
            if (
              searchParams.has("bookingId") ||
              searchParams.has("booking")
            ) {
              const params = new URLSearchParams(searchParams.toString())
              params.delete("bookingId")
              params.delete("booking")
              const query = params.toString()
              router.replace(
                query ? `/admin/bookings?${query}` : "/admin/bookings",
                { scroll: false },
              )
            }
          }
        }}
        onMutated={() => mutate()}
      />
    </>
  )
}

function BookingMobileCard({
  booking: b,
  selected,
  onSelect,
  showCreated = false,
}: {
  booking: Booking
  selected: boolean
  onSelect: () => void
  showCreated?: boolean
}) {
  const isMuted = b.status === "cancelled" || b.status === "abandoned"

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full flex-col gap-2.5 rounded-xl border bg-card p-3.5 text-left shadow-xs transition-colors touch-manipulation active:bg-muted/40",
        selected && "ring-2 ring-ring/40",
        isMuted && "opacity-70",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">
            {b.customer.name}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs text-muted-foreground">
              {b.referenceCode}
            </span>
            {b.flightNumber ? (
              <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                <PlaneIcon
                  className="size-2.5 text-muted-foreground"
                  aria-hidden
                />
                {b.flightNumber}
              </span>
            ) : null}
          </div>
          {showCreated ? (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Booked {formatDateTime(b.createdAt)}
            </p>
          ) : null}
        </div>
        <BookingStatusBadge status={b.status} />
      </div>

      <div className="flex items-center gap-2 text-sm">
        <DirectionIndicator direction={b.direction} />
        <span className="min-w-0 truncate font-medium tabular-nums">
          {formatDateTime(b.pickupDateTime)}
        </span>
      </div>

      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {b.pickupAddress} → {b.dropoffAddress}
      </p>

      <div className="flex items-center justify-between gap-2 border-t pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <PaymentStatusBadge status={b.paymentStatus} />
          {b.driver ? (
            <Badge variant="secondary" className="font-normal">
              {b.driver.name}
            </Badge>
          ) : (
            <Badge variant="destructive" className="font-normal">
              Unassigned
            </Badge>
          )}
        </div>

        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums">
            {formatMoney(b.totalPrice, b.currency)}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {VEHICLE_LABELS[b.vehicleType]}
          </p>
        </div>
      </div>
    </button>
  )
}
