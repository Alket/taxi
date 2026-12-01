"use client"

import * as React from "react"
import useSWR, { useSWRConfig } from "swr"
import {
  AlertCircleIcon,
  BanIcon,
  BellIcon,
  CalendarClockIcon,
  CalendarPlusIcon,
  CheckCheckIcon,
  CheckIcon,
  ChevronRightIcon,
  CircleDollarSignIcon,
  FlagIcon,
  InboxIcon,
  Loader2Icon,
  MapPinIcon,
  RefreshCwIcon,
  SearchIcon,
  Trash2Icon,
  UserXIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { apiDelete, apiPatch, fetcher } from "@/lib/api"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useAdminSession } from "@/hooks/use-admin-session"
import { PageHeader } from "@/components/admin/page-header"
import { BookingDetail } from "@/components/bookings/booking-detail"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type StaffNotificationItem = {
  id: string
  type: string
  title: string
  body: string
  url: string
  bookingId: string | null
  read: boolean
  readAt: string | null
  createdAt: string
}

type NotificationsPayload = {
  unreadCount: number
  notifications: StaffNotificationItem[]
}

type CategoryFilter = "all" | "bookings" | "drivers" | "payments" | "alerts"

const CATEGORY_FILTERS: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "All types" },
  { id: "bookings", label: "Bookings" },
  { id: "drivers", label: "Drivers" },
  { id: "payments", label: "Payments" },
  { id: "alerts", label: "Alerts" },
]

function categoryForType(type: string): Exclude<CategoryFilter, "all"> {
  if (type === "driver_rejected" || type === "booking_cancelled") {
    return "alerts"
  }
  if (
    type === "driver_accepted" ||
    type === "driver_arrived" ||
    type === "trip_completed"
  ) {
    return "drivers"
  }
  if (type === "payment" || type === "cash_paid") {
    return "payments"
  }
  return "bookings"
}

function typeMeta(type: string): { label: string; toneClass: string } {
  switch (type) {
    case "driver_rejected":
      return {
        label: "Driver declined",
        toneClass: "bg-destructive/10 text-destructive",
      }
    case "booking_cancelled":
      return {
        label: "Cancelled",
        toneClass: "bg-destructive/10 text-destructive",
      }
    case "driver_accepted":
      return {
        label: "Driver accepted",
        toneClass: "bg-success/15 text-success",
      }
    case "trip_completed":
      return {
        label: "Completed",
        toneClass: "bg-success/15 text-success",
      }
    case "cash_paid":
      return {
        label: "Cash paid",
        toneClass: "bg-success/15 text-success",
      }
    case "payment":
      return {
        label: "Payment",
        toneClass: "bg-success/15 text-success",
      }
    case "date_change":
      return {
        label: "Rescheduled",
        toneClass: "bg-warning/15 text-warning-foreground",
      }
    case "driver_arrived":
      return {
        label: "Driver arrived",
        toneClass: "bg-primary/10 text-primary",
      }
    case "new_booking":
      return {
        label: "New booking",
        toneClass: "bg-primary/10 text-primary",
      }
    default:
      return {
        label: "Update",
        toneClass: "bg-muted text-muted-foreground",
      }
  }
}

function TypeIcon({ type }: { type: string }) {
  const className = "size-4"
  if (type === "driver_rejected") return <UserXIcon className={className} aria-hidden />
  if (type === "driver_accepted") return <CheckCheckIcon className={className} aria-hidden />
  if (type === "driver_arrived") return <MapPinIcon className={className} aria-hidden />
  if (type === "cash_paid") return <CircleDollarSignIcon className={className} aria-hidden />
  if (type === "trip_completed") return <FlagIcon className={className} aria-hidden />
  if (type === "payment") return <CircleDollarSignIcon className={className} aria-hidden />
  if (type === "new_booking") return <CalendarPlusIcon className={className} aria-hidden />
  if (type === "date_change") return <CalendarClockIcon className={className} aria-hidden />
  if (type === "booking_cancelled") return <BanIcon className={className} aria-hidden />
  return <BellIcon className={className} aria-hidden />
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso)
  const diffMs = Date.now() - date.getTime()
  if (!Number.isFinite(diffMs) || diffMs < 0) return formatDateTime(iso)
  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return formatDateTime(iso)
}

function dayGroupLabel(iso: string): "Today" | "Yesterday" | "Earlier" {
  const d = new Date(iso)
  const now = new Date()
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime()
  const startOfYesterday = startOfToday - 86_400_000
  const ts = d.getTime()
  if (ts >= startOfToday) return "Today"
  if (ts >= startOfYesterday) return "Yesterday"
  return "Earlier"
}

export function NotificationsView() {
  const { isAdmin } = useAdminSession()
  const { mutate: mutateMatching } = useSWRConfig()
  const { data, error, isLoading, isValidating, mutate } =
    useSWR<NotificationsPayload>("/api/admin/notifications?limit=80", fetcher, {
      refreshInterval: 15_000,
    })

  const [readFilter, setReadFilter] = React.useState<"all" | "unread">("all")
  const [categoryFilter, setCategoryFilter] =
    React.useState<CategoryFilter>("all")
  const [search, setSearch] = React.useState("")
  const [pending, setPending] = React.useState(false)
  const [markingId, setMarkingId] = React.useState<string | null>(null)
  const [clearOpen, setClearOpen] = React.useState(false)
  const [clearing, setClearing] = React.useState(false)
  const [selectedBookingId, setSelectedBookingId] = React.useState<
    string | null
  >(null)

  const allItems = data?.notifications ?? []
  const unreadCount = data?.unreadCount ?? 0
  const totalCount = allItems.length

  const filteredItems = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return allItems.filter((n) => {
      if (readFilter === "unread" && n.read) return false
      if (categoryFilter !== "all" && categoryForType(n.type) !== categoryFilter)
        return false
      if (q) {
        const hay = `${n.title} ${n.body} ${typeMeta(n.type).label}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allItems, readFilter, categoryFilter, search])

  const groupedItems = React.useMemo(() => {
    const buckets: Record<"Today" | "Yesterday" | "Earlier", StaffNotificationItem[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    }
    for (const item of filteredItems) {
      buckets[dayGroupLabel(item.createdAt)].push(item)
    }
    return (["Today", "Yesterday", "Earlier"] as const)
      .filter((label) => buckets[label].length > 0)
      .map((label) => ({ label, items: buckets[label] }))
  }, [filteredItems])

  const hasActiveFilters =
    readFilter !== "all" ||
    categoryFilter !== "all" ||
    search.trim().length > 0

  async function refreshNotificationCaches() {
    await mutateMatching(
      (key) =>
        typeof key === "string" && key.startsWith("/api/admin/notifications"),
    )
  }

  async function markAllRead() {
    if (unreadCount === 0) return
    setPending(true)
    try {
      await apiPatch("/api/admin/notifications")
      await refreshNotificationCaches()
      toast.success("All notifications marked as read")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  async function markOneRead(
    item: StaffNotificationItem,
    event?: React.MouseEvent,
  ) {
    event?.stopPropagation()
    if (item.read) return
    setMarkingId(item.id)
    try {
      await apiPatch(`/api/admin/notifications/${item.id}`)
      await refreshNotificationCaches()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setMarkingId((curr) => (curr === item.id ? null : curr))
    }
  }

  async function clearAllNotifications() {
    setClearing(true)
    try {
      const res = await apiDelete<{ deleted: number }>(
        "/api/admin/notifications",
      )
      setClearOpen(false)
      await refreshNotificationCaches()
      toast.success(
        res.deleted === 0
          ? "Inbox already empty"
          : `Cleared ${res.deleted} notification${res.deleted === 1 ? "" : "s"}`,
      )
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setClearing(false)
    }
  }

  function openNotification(item: StaffNotificationItem) {
    // Open the booking immediately for zero-latency triage; sync read state in background.
    if (!item.read) {
      void apiPatch(`/api/admin/notifications/${item.id}`)
        .then(() => refreshNotificationCaches())
        .catch(() => {
          // ignore background mark-read failure
        })
    }

    if (item.bookingId) {
      setSelectedBookingId(item.bookingId)
      return
    }

    toast.message("No booking linked to this notification.")
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader
        title="Notifications"
        description="Booking alerts, payments, and driver responses for your ops team."
        actions={
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="h-9 flex-1 touch-manipulation sm:flex-none"
              disabled={pending || unreadCount === 0}
              onClick={() => void markAllRead()}
            >
              {pending ? (
                <Loader2Icon
                  className="size-4 animate-spin"
                  data-icon="inline-start"
                />
              ) : (
                <CheckCheckIcon data-icon="inline-start" />
              )}
              Mark all read
            </Button>
            {isAdmin ? (
              <Button
                variant="outline"
                size="sm"
                className="h-9 flex-1 touch-manipulation text-destructive hover:bg-destructive/10 hover:text-destructive sm:flex-none"
                disabled={clearing || (totalCount === 0 && unreadCount === 0)}
                onClick={() => setClearOpen(true)}
              >
                <Trash2Icon data-icon="inline-start" />
                Clear all
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="flex w-full flex-1 flex-col gap-4 p-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-4 md:p-6">
        {/* Filter & search toolbar */}
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:p-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={readFilter === "all" ? "default" : "outline"}
                onClick={() => setReadFilter("all")}
                className="h-8"
              >
                All
                {totalCount > 0 ? (
                  <span
                    className={cn(
                      "ml-1.5 rounded-full px-1.5 text-xs tabular-nums",
                      readFilter === "all"
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {totalCount}
                  </span>
                ) : null}
              </Button>
              <Button
                size="sm"
                variant={readFilter === "unread" ? "default" : "outline"}
                onClick={() => setReadFilter("unread")}
                className="h-8"
              >
                Unread
                {unreadCount > 0 ? (
                  <span
                    className={cn(
                      "ml-1.5 rounded-full px-1.5 text-xs tabular-nums",
                      readFilter === "unread"
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-primary/15 text-primary",
                    )}
                  >
                    {unreadCount}
                  </span>
                ) : null}
              </Button>
            </div>

            <div className="relative w-full sm:w-64">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search alerts…"
                aria-label="Search notifications"
                className="h-8 pl-8 pr-8 text-sm"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORY_FILTERS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  aria-pressed={categoryFilter === cat.id}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    categoryFilter === cat.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setReadFilter("all")
                  setCategoryFilter("all")
                  setSearch("")
                }}
                className="text-xs font-medium text-primary hover:underline"
              >
                Reset filters
              </button>
            ) : null}
          </div>
        </div>

        {/* Feed states */}
        {error ? (
          <Card className="flex flex-col items-center gap-3 p-8 text-center">
            <AlertCircleIcon className="size-8 text-destructive" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Couldn’t load notifications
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
        ) : isLoading ? (
          <Card className="divide-y overflow-hidden p-0">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-start gap-3 p-4">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </Card>
        ) : groupedItems.length === 0 ? (
          <Empty className="border border-dashed bg-card py-16">
            <InboxIcon className="size-8 text-muted-foreground" aria-hidden />
            <EmptyTitle>
              {hasActiveFilters
                ? "No matching notifications"
                : "You’re all caught up"}
            </EmptyTitle>
            <EmptyDescription>
              {hasActiveFilters
                ? "Try clearing your filters or search query to see all alerts."
                : "New bookings, payments, and driver updates will show up here."}
            </EmptyDescription>
          </Empty>
        ) : (
          <div className="flex flex-col gap-5">
            {groupedItems.map((group) => (
              <section key={group.label} aria-label={group.label}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {group.label}
                  </h2>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {group.items.length}
                  </span>
                </div>

                <Card className="gap-0 overflow-hidden py-0">
                  <ul className="divide-y">
                    {group.items.map((item) => {
                      const meta = typeMeta(item.type)
                      const isMarking = markingId === item.id
                      return (
                        <li
                          key={item.id}
                          className={cn(
                            "group relative flex items-stretch transition-colors hover:bg-muted/40",
                            !item.read && "bg-primary/[0.04]",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => openNotification(item)}
                            className="flex min-w-0 flex-1 items-start gap-3.5 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg",
                                meta.toneClass,
                              )}
                            >
                              <TypeIcon type={item.type} />
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <p
                                  className={cn(
                                    "text-sm leading-snug text-foreground",
                                    item.read ? "font-medium" : "font-semibold",
                                  )}
                                >
                                  {item.title}
                                </p>
                                <Badge
                                  variant="secondary"
                                  className="h-5 px-1.5 text-[11px] font-medium"
                                >
                                  {meta.label}
                                </Badge>
                                {!item.read ? (
                                  <span
                                    aria-label="Unread"
                                    className="size-2 shrink-0 rounded-full bg-primary"
                                  />
                                ) : null}
                              </div>

                              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                                {item.body}
                              </p>

                              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                <time
                                  dateTime={item.createdAt}
                                  title={formatDateTime(item.createdAt)}
                                  className="tabular-nums"
                                >
                                  {formatRelativeTime(item.createdAt)}
                                </time>
                                {item.bookingId ? (
                                  <span className="inline-flex items-center gap-0.5 font-medium text-primary">
                                    View booking
                                    <ChevronRightIcon
                                      className="size-3.5 transition-transform group-hover:translate-x-0.5"
                                      aria-hidden
                                    />
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </button>

                          {!item.read ? (
                            <div className="flex shrink-0 items-start py-3 pr-3">
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                disabled={isMarking}
                                onClick={(e) => void markOneRead(item, e)}
                                aria-label={`Mark "${item.title}" as read`}
                                title="Mark as read"
                                className="text-muted-foreground hover:text-foreground"
                              >
                                {isMarking ? (
                                  <Loader2Icon className="size-4 animate-spin" />
                                ) : (
                                  <CheckIcon className="size-4" />
                                )}
                              </Button>
                            </div>
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                </Card>
              </section>
            ))}
          </div>
        )}
      </div>

      <BookingDetail
        bookingId={selectedBookingId}
        open={!!selectedBookingId}
        onOpenChange={(open) => {
          if (!open) setSelectedBookingId(null)
        }}
        onMutated={() => {
          void refreshNotificationCaches()
        }}
      />

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all notifications?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes every admin inbox notification. Driver
              notifications are not affected. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clearing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={clearing}
              onClick={(e) => {
                e.preventDefault()
                void clearAllNotifications()
              }}
            >
              {clearing ? (
                <>
                  <Loader2Icon
                    className="size-4 animate-spin"
                    data-icon="inline-start"
                  />
                  Clearing…
                </>
              ) : (
                "Clear all"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
