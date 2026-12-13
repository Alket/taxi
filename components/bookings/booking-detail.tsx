"use client"

import * as React from "react"
import useSWR from "swr"
import { toast } from "sonner"
import {
  AlertCircleIcon,
  BanknoteIcon,
  CalendarClockIcon,
  CarIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  PlaneIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  StickyNoteIcon,
  Trash2Icon,
  TriangleAlertIcon,
  UsersIcon,
} from "lucide-react"

import { apiDelete, apiPatch, apiPost, fetcher } from "@/lib/api"
import type { AirportWithCoords } from "@/lib/airports"
import { toLocalInputValue } from "@/lib/booking-details"
import { BOOKER_RELATION_LABELS } from "@/lib/booker-relation"
import {
  parseBookingNotes,
  type BookingNoteTone,
} from "@/lib/booking-notes"
import {
  DIRECTION_LABELS,
  BOOKING_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  VEHICLE_LABELS,
  formatDateTime,
  formatMoney,
} from "@/lib/format"
import { getNextFlowStatus, isBookingLockedForCancel, isBookingLockedForEdit } from "@/lib/booking-status"
import { cashToCollect, isDriverCashPayment } from "@/lib/driver-cash"
import type {
  Booking,
  BookingDetail,
  BookingStatus,
  Direction,
  VehicleType,
} from "@/lib/types"
import { getEnabledVehicleTypes } from "@/lib/vehicles"
import { cn } from "@/lib/utils"
import { useAdminSession } from "@/hooks/use-admin-session"
import { DirectionIndicator } from "@/components/admin/direction-indicator"
import { AdminDateTimeField } from "@/components/admin/date-field"
import { AdminFilterSelectField } from "@/components/admin/filter-select-field"
import type { ServiceZonePlace } from "@/components/booking/zone-place-select"
import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "@/components/admin/status-badges"
import { DriverAssign } from "@/components/bookings/driver-assign"
import { StatusTimeline } from "@/components/bookings/status-timeline"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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

import { Skeleton } from "@/components/ui/skeleton"

export function BookingDetail({
  bookingId,
  open,
  onOpenChange,
  onMutated,
}: {
  bookingId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onMutated: () => void
}) {
  const { canDelete, isAdmin } = useAdminSession()
  const { data, error, isLoading, isValidating, mutate } = useSWR<{
    booking: BookingDetail
  }>(
    bookingId && open ? `/api/admin/bookings/${bookingId}` : null,
    fetcher,
  )
  const [copiedRef, setCopiedRef] = React.useState(false)

  const booking = data?.booking ?? null

  function handleMutated() {
    void mutate()
    onMutated()
  }

  async function copyRef(code: string) {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedRef(true)
      toast.success(`Copied ${code}`)
      window.setTimeout(() => setCopiedRef(false), 1800)
    } catch {
      toast.error("Failed to copy reference code.")
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex h-dvh max-w-none flex-col gap-0 rounded-none border-0 p-0 sm:max-w-xl sm:border-l sm:data-[side=right]:max-w-xl"
      >
        {isLoading ? (
          <div className="flex flex-col gap-4 p-5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ) : error ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <AlertCircleIcon className="size-8 text-destructive" aria-hidden />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Couldn’t load booking details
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
          </div>
        ) : booking ? (
          <>
            <SheetHeader className="shrink-0 space-y-2 border-b bg-muted/20 px-4 py-3.5 pr-12 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyRef(booking.referenceCode)}
                  title="Copy reference code"
                  className="group inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 -ml-1.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <SheetTitle className="font-mono text-sm font-semibold tracking-tight">
                    {booking.referenceCode}
                  </SheetTitle>
                  {copiedRef ? (
                    <CheckIcon className="size-3.5 text-success" aria-hidden />
                  ) : (
                    <CopyIcon
                      className="size-3.5 text-muted-foreground opacity-70 transition-opacity group-hover:opacity-100"
                      aria-hidden
                    />
                  )}
                </button>
                <BookingStatusBadge status={booking.status} />
                <PaymentStatusBadge status={booking.paymentStatus} />
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <SheetDescription className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {booking.customer.name}
                  </span>
                  {" · "}
                  {DIRECTION_LABELS[booking.direction]}
                </SheetDescription>
                <span className="text-sm font-semibold text-foreground tabular-nums">
                  {formatMoney(booking.totalPrice, booking.currency)}
                </span>
              </div>
            </SheetHeader>

            <ScrollArea className="min-h-0 flex-1">
              <div className="flex flex-col gap-5 p-4 sm:p-5">
                <div className="flex flex-col gap-3.5 rounded-xl border bg-muted/20 p-3.5">
                  <RouteBlock booking={booking} />
                  <Separator />
                  <TripFacts booking={booking} />
                </div>

                {/* Primary dispatch actions near top for fast triage */}
                <DriverAssign booking={booking} onAssigned={handleMutated} />
                <StatusAdvanceButtons
                  booking={booking}
                  onAdvanced={handleMutated}
                />

                <Separator />
                <CustomerBlock booking={booking} />

                <Separator />
                <PaymentSection booking={booking} onMutated={handleMutated} />

                <Separator />
                <DriverCostSection
                  booking={booking}
                  onMutated={handleMutated}
                />
                <ProfitCollectedSection
                  booking={booking}
                  onMutated={handleMutated}
                />

                <Separator />
                <InternalNotesSection
                  booking={booking}
                  onMutated={handleMutated}
                />

                <Separator />
                <section className="flex flex-col gap-3">
                  <SectionLabel icon={CalendarClockIcon}>
                    Status timeline
                  </SectionLabel>
                  <StatusTimeline booking={booking} />
                </section>
              </div>
            </ScrollArea>

            <div className="flex shrink-0 flex-col gap-2 border-t bg-background/95 px-4 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin ? (
                  <EditBookingSection
                    booking={booking}
                    onMutated={handleMutated}
                  />
                ) : null}
                <ResendEmailSection booking={booking} />
                {isAdmin ? (
                  <>
                    <CancelSection
                      booking={booking}
                      onMutated={handleMutated}
                    />
                    {canDelete ? (
                      <DeleteBookingSection
                        booking={booking}
                        onDeleted={() => {
                          onOpenChange(false)
                          onMutated()
                        }}
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

function SectionLabel({
  icon: Icon,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
}) {
  return (
    <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
      <Icon className="size-3.5" />
      {children}
    </span>
  )
}

function RouteBlock({ booking }: { booking: Booking }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <DirectionIndicator direction={booking.direction} />
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground tabular-nums">
          <CalendarClockIcon className="size-3.5 text-muted-foreground" aria-hidden />
          {formatDateTime(booking.pickupDateTime)}
        </span>
      </div>
      <ol className="flex flex-col gap-2.5">
        <li className="flex gap-3">
          <div className="flex flex-col items-center pt-1.5">
            <span className="size-2.5 rounded-full border-2 border-primary bg-background" />
            <span className="my-1 w-0.5 flex-1 bg-border" />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="text-[11px] font-medium text-muted-foreground">
              Pickup
            </span>
            <span className="text-sm font-medium leading-snug">
              {booking.pickupAddress}
            </span>
          </div>
        </li>
        <li className="flex gap-3">
          <div className="flex flex-col items-center pt-1">
            <MapPinIcon className="size-3.5 text-success" aria-hidden />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="text-[11px] font-medium text-muted-foreground">
              Drop-off
            </span>
            <span className="text-sm font-medium leading-snug">
              {booking.dropoffAddress}
            </span>
          </div>
        </li>
      </ol>
    </section>
  )
}

function TripFacts({ booking }: { booking: Booking }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2">
          <CarIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="text-[11px] text-muted-foreground">Vehicle</p>
            <p className="truncate text-xs font-semibold">
              {VEHICLE_LABELS[booking.vehicleType]}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2">
          <UsersIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="text-[11px] text-muted-foreground">Party</p>
            <p className="truncate text-xs font-semibold tabular-nums">
              {booking.passengerCount} pax · {booking.luggageCount} bags
            </p>
          </div>
        </div>
        {booking.flightNumber?.trim() ? (
          <div className="col-span-2 flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 sm:col-span-1">
            <PlaneIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground">Flight</p>
              <p className="truncate font-mono text-xs font-semibold">
                {booking.flightNumber}
              </p>
            </div>
          </div>
        ) : null}
      </div>
      {booking.notes ? (
        <BookingNotesBlock
          notes={booking.notes}
          paymentStatus={booking.paymentStatus}
        />
      ) : null}
    </section>
  )
}

function BookingNotesBlock({
  notes,
  paymentStatus,
}: {
  notes: string
  paymentStatus?: string
}) {
  const items = parseBookingNotes(notes, { paymentStatus })
  if (items.length === 0) return null

  const toneClass: Record<BookingNoteTone, string> = {
    accent: "border-primary/25 bg-primary/5 text-foreground",
    warning: "border-warning/30 bg-warning/10 text-foreground",
    muted: "border-border bg-muted/40 text-foreground",
    default: "border-border bg-background text-foreground",
  }

  return (
    <div className="col-span-2 flex flex-col gap-2">
      <span className="text-xs font-medium text-muted-foreground">
        Booking flags
      </span>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li
            key={item.id}
            className={cn(
              "flex items-start justify-between gap-3 rounded-lg border px-3 py-2",
              toneClass[item.tone],
            )}
          >
            <span className="text-sm font-medium">{item.label}</span>
            {item.detail ? (
              <span className="text-right text-xs text-muted-foreground">
                {item.detail}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

function CustomerBlock({ booking }: { booking: Booking }) {
  const { customer } = booking
  const forOther = booking.bookedForOther
  return (
    <section className="flex flex-col gap-4">
      {forOther ? (
        <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
          <SectionLabel icon={UsersIcon}>Passenger</SectionLabel>
          <p className="text-sm font-medium">
            {booking.passengerName || "—"}
          </p>
          <div className="flex flex-col gap-1.5">
            {booking.passengerNoEmail ? (
              <span className="text-sm text-muted-foreground">
                No email provided
              </span>
            ) : booking.passengerEmail ? (
              <a
                href={`mailto:${booking.passengerEmail}`}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              >
                <MailIcon className="size-3.5" />
                {booking.passengerEmail}
              </a>
            ) : null}
            {booking.passengerPhone ? (
              <a
                href={`tel:${booking.passengerPhone}`}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
              >
                <PhoneIcon className="size-3.5" />
                {booking.passengerPhone}
              </a>
            ) : null}
            {booking.bookerRelation ? (
              <p className="text-xs text-muted-foreground">
                Relation:{" "}
                {
                  BOOKER_RELATION_LABELS[
                    booking.bookerRelation as keyof typeof BOOKER_RELATION_LABELS
                  ]
                }
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <SectionLabel icon={UsersIcon}>
          {forOther ? "Booked by" : "Customer"}
        </SectionLabel>
        <p className="text-sm font-medium">{customer.name}</p>
        <div className="flex flex-col gap-1.5">
          <a
            href={`mailto:${customer.email}`}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <MailIcon className="size-3.5" />
            {customer.email}
          </a>
          <a
            href={`tel:${customer.phone}`}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <PhoneIcon className="size-3.5" />
            {customer.phone}
          </a>
        </div>
      </div>
    </section>
  )
}

function InternalNotesSection({
  booking,
  onMutated,
}: {
  booking: BookingDetail
  onMutated: () => void
}) {
  const { isAdmin } = useAdminSession()
  const saved = booking.internalNotes ?? ""
  const [draft, setDraft] = React.useState(saved)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [historyOpen, setHistoryOpen] = React.useState(false)

  React.useEffect(() => {
    setDraft(booking.internalNotes ?? "")
  }, [booking.id, booking.internalNotes])

  const trimmed = draft.trim()
  const savedTrimmed = saved.trim()
  const dirty = trimmed !== savedTrimmed
  const canSave =
    dirty && (trimmed.length > 0 || (isAdmin && savedTrimmed.length > 0))
  const history = booking.internalNoteHistory ?? []

  async function save() {
    if (!canSave || saving) return
    if (!trimmed && !isAdmin) {
      toast.error("Operators cannot delete internal notes.")
      return
    }
    setSaving(true)
    try {
      await apiPatch(`/api/admin/bookings/${booking.id}/internal-notes`, {
        internalNotes: trimmed,
      })
      toast.success(trimmed ? "Internal note saved" : "Internal note cleared")
      onMutated()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save internal note",
      )
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!isAdmin || deleting) return
    setDeleting(true)
    try {
      await apiDelete(`/api/admin/bookings/${booking.id}/internal-notes`)
      toast.success("Internal note deleted")
      setConfirmDelete(false)
      onMutated()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not delete internal note",
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <SectionLabel icon={StickyNoteIcon}>Internal note</SectionLabel>
        <p className="text-xs text-muted-foreground">
          Staff only — never shown to the customer, drivers, or confirmation
          emails.
        </p>
        {booking.internalNotesUpdatedAt ? (
          <p className="text-[11px] text-muted-foreground">
            Last edited
            {booking.internalNotesUpdatedBy?.name
              ? ` by ${booking.internalNotesUpdatedBy.name}`
              : ""}{" "}
            · {formatDateTime(booking.internalNotesUpdatedAt)}
          </p>
        ) : null}
      </div>
      <Textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Add a private note for the team…"
        maxLength={4000}
        rows={4}
        className="min-h-24 resize-y"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="touch-manipulation"
          disabled={!canSave || saving}
          onClick={() => void save()}
        >
          {saving ? "Saving…" : savedTrimmed ? "Save changes" : "Add note"}
        </Button>
        {isAdmin && savedTrimmed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="touch-manipulation text-destructive hover:text-destructive"
            disabled={deleting}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2Icon data-icon="inline-start" />
            Delete
          </Button>
        ) : null}
        {!isAdmin && savedTrimmed ? (
          <span className="text-[11px] text-muted-foreground">
            Only admins can delete this note
          </span>
        ) : null}
      </div>

      {history.length > 0 ? (
        <div className="rounded-lg border bg-muted/20">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium touch-manipulation"
            onClick={() => setHistoryOpen((open) => !open)}
            aria-expanded={historyOpen}
          >
            <span>History ({history.length})</span>
            <ChevronDownIcon
              className={cn(
                "size-3.5 text-muted-foreground transition-transform",
                historyOpen && "rotate-180",
              )}
            />
          </button>
          {historyOpen ? (
            <ul className="flex flex-col gap-2 border-t px-3 py-2">
              {history.map((event) => (
                <li
                  key={event.id}
                  className="rounded-md border bg-background px-2.5 py-2"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-xs font-medium capitalize">
                      {event.action}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        by {event.actorName}
                      </span>
                    </span>
                    <span className="text-[10px] text-muted-foreground tabular-nums">
                      {formatDateTime(event.createdAt)}
                    </span>
                  </div>
                  {event.action === "deleted" ? (
                    <p className="mt-1 whitespace-pre-wrap text-[11px] text-muted-foreground">
                      Cleared note
                      {event.previousText
                        ? `: “${event.previousText.slice(0, 280)}${
                            event.previousText.length > 280 ? "…" : ""
                          }”`
                        : ""}
                    </p>
                  ) : (
                    <p className="mt-1 whitespace-pre-wrap text-[11px] text-foreground/90">
                      {(event.nextText ?? "").slice(0, 400)}
                      {(event.nextText?.length ?? 0) > 400 ? "…" : ""}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete internal note?</AlertDialogTitle>
            <AlertDialogDescription>
              This clears the current staff-only note on{" "}
              <span className="font-mono">{booking.referenceCode}</span>. The
              change is recorded in history. The customer never sees this field.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault()
                void remove()
              }}
            >
              {deleting ? "Deleting…" : "Delete note"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function DriverCostSection({
  booking,
  onMutated,
}: {
  booking: BookingDetail
  onMutated: () => void
}) {
  const { isAdmin } = useAdminSession()
  const saved =
    booking.driverCost == null || Number.isNaN(Number(booking.driverCost))
      ? ""
      : String(booking.driverCost)
  const [draft, setDraft] = React.useState(saved)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [historyOpen, setHistoryOpen] = React.useState(false)

  React.useEffect(() => {
    setDraft(
      booking.driverCost == null || Number.isNaN(Number(booking.driverCost))
        ? ""
        : String(booking.driverCost),
    )
  }, [booking.id, booking.driverCost])

  const parsedDraft = draft.trim() === "" ? null : Number(draft)
  const draftInvalid =
    draft.trim() !== "" &&
    (!Number.isFinite(parsedDraft) || (parsedDraft as number) < 0)
  const savedNum =
    booking.driverCost == null ? null : Number(booking.driverCost)
  const nextNum =
    parsedDraft == null || draftInvalid ? null : Math.round(parsedDraft * 100) / 100
  const dirty =
    (savedNum == null && nextNum != null) ||
    (savedNum != null && nextNum == null && draft.trim() === "") ||
    (savedNum != null && nextNum != null && savedNum !== nextNum)
  const clearing = dirty && nextNum == null && draft.trim() === ""
  const canSave =
    dirty &&
    !draftInvalid &&
    (nextNum != null || (isAdmin && clearing && savedNum != null))
  const history = isAdmin ? (booking.driverCostHistory ?? []) : []

  async function save() {
    if (!canSave || saving) return
    if (nextNum == null && !isAdmin) {
      toast.error("Operators cannot clear driver cost.")
      return
    }
    setSaving(true)
    try {
      await apiPatch(`/api/admin/bookings/${booking.id}/driver-cost`, {
        driverCost: nextNum,
      })
      toast.success(
        nextNum == null ? "Driver cost cleared" : "Driver cost saved",
      )
      onMutated()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save driver cost",
      )
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!isAdmin || deleting) return
    setDeleting(true)
    try {
      await apiDelete(`/api/admin/bookings/${booking.id}/driver-cost`)
      toast.success("Driver cost cleared")
      setConfirmDelete(false)
      onMutated()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not clear driver cost",
      )
    } finally {
      setDeleting(false)
    }
  }

  function formatAmount(value: number | null) {
    if (value == null) return "—"
    return formatMoney(value, booking.currency)
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <SectionLabel icon={BanknoteIcon}>Driver cost</SectionLabel>
        {isAdmin ? (
          <p className="text-xs text-muted-foreground">
            Amount paid to the driver or subcontractor. Staff only — never shown
            to customers or drivers. Profit = client price − driver cost.
          </p>
        ) : null}
        {booking.driverCostUpdatedAt ? (
          <p className="text-[11px] text-muted-foreground">
            Last edited
            {booking.driverCostUpdatedBy?.name
              ? ` by ${booking.driverCostUpdatedBy.name}`
              : ""}{" "}
            · {formatDateTime(booking.driverCostUpdatedAt)}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-[8rem] flex-1 flex-col gap-1">
          <label
            htmlFor={`driver-cost-${booking.id}`}
            className="text-[11px] font-medium text-muted-foreground"
          >
            Amount ({booking.currency})
          </label>
          <Input
            id={`driver-cost-${booking.id}`}
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canSave && !saving) {
                e.preventDefault()
                void save()
              }
            }}
            placeholder="0.00"
            className="tabular-nums"
          />
        </div>
        <Button
          type="button"
          size="sm"
          className="h-9 touch-manipulation"
          disabled={!canSave || saving}
          onClick={() => void save()}
        >
          {saving
            ? "Saving…"
            : savedNum != null
              ? "Save changes"
              : "Add cost"}
        </Button>
        {isAdmin && savedNum != null ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-9 touch-manipulation text-destructive hover:text-destructive"
            disabled={deleting}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2Icon data-icon="inline-start" />
            Clear
          </Button>
        ) : null}
      </div>
      {draftInvalid ? (
        <p className="text-xs text-destructive">Enter a valid amount ≥ 0.</p>
      ) : null}
      {(nextNum ?? savedNum) != null ? (
        <p className="text-xs text-muted-foreground tabular-nums">
          Client price {formatMoney(booking.totalPrice, booking.currency)}
          {" · "}
          Est. profit{" "}
          <span className="font-medium text-foreground">
            {formatMoney(
              booking.totalPrice - ((nextNum ?? savedNum) as number),
              booking.currency,
            )}
          </span>
        </p>
      ) : null}

      {isAdmin && history.length > 0 ? (
        <div className="rounded-lg border bg-muted/20">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium touch-manipulation"
            onClick={() => setHistoryOpen((open) => !open)}
            aria-expanded={historyOpen}
          >
            <span>History ({history.length})</span>
            <ChevronDownIcon
              className={cn(
                "size-3.5 text-muted-foreground transition-transform",
                historyOpen && "rotate-180",
              )}
            />
          </button>
          {historyOpen ? (
            <ul className="flex flex-col gap-2 border-t px-3 py-2">
              {history.map((event) => (
                <li
                  key={event.id}
                  className="rounded-md border bg-background px-2.5 py-2"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span className="text-xs font-medium capitalize">
                      {event.action === "created"
                        ? "Added"
                        : event.action === "deleted"
                          ? "Deleted"
                          : "Edited"}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        by {event.actorName}
                      </span>
                    </span>
                    <span className="text-[10px] text-muted-foreground tabular-nums">
                      {formatDateTime(event.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-foreground/90 tabular-nums">
                    {formatAmount(event.previousAmount)} →{" "}
                    {formatAmount(event.nextAmount)}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear driver cost?</AlertDialogTitle>
            <AlertDialogDescription>
              Removes the current amount from this booking. History is kept for
              audit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault()
                void remove()
              }}
            >
              {deleting ? "Clearing…" : "Clear cost"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function ProfitCollectedSection({
  booking,
  onMutated,
}: {
  booking: BookingDetail
  onMutated: () => void
}) {
  const { isAdmin } = useAdminSession()
  const [pending, setPending] = React.useState(false)
  const [confirmCollect, setConfirmCollect] = React.useState(false)
  const [confirmUndo, setConfirmUndo] = React.useState(false)
  const hasProfit = booking.profit != null && booking.driverCost != null
  const isCompleted = booking.status === "completed"
  const canMarkCollected = hasProfit && isCompleted
  const collected = Boolean(booking.profitCollected)
  /** Prefer frozen amount once collected; otherwise live profit. */
  const displayProfit =
    collected && booking.profitCollectedAmount != null
      ? booking.profitCollectedAmount
      : booking.profit
  const profitLabel =
    displayProfit != null
      ? formatMoney(displayProfit, booking.currency)
      : null
  const confirmLabel = hasProfit
    ? formatMoney(booking.profit as number, booking.currency)
    : null

  async function setCollected(next: boolean) {
    if (pending) return
    if (next && !hasProfit) {
      toast.error("Set a driver cost before marking profit collected.")
      return
    }
    if (next && !isCompleted) {
      toast.error("Complete the trip before marking profit collected.")
      return
    }
    if (!next && !isAdmin) {
      toast.error("Only admins can undo Profit Collected.")
      return
    }
    setPending(true)
    try {
      await apiPatch(`/api/admin/bookings/${booking.id}/profit-collected`, {
        collected: next,
      })
      toast.success(
        next ? "Marked as Profit Collected" : "Profit collection undone",
      )
      setConfirmCollect(false)
      setConfirmUndo(false)
      onMutated()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not update profit collected",
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <SectionLabel icon={BanknoteIcon}>Profit collected</SectionLabel>
        {isAdmin ? (
          <p className="text-xs text-muted-foreground">
            Mark when the driver has handed office the company profit in cash
            (client price − driver cost). Staff only. Amount is frozen at mark
            time.
          </p>
        ) : null}
      </div>

      <div
        className={
          collected
            ? "flex flex-col gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5"
            : "flex flex-col gap-2 rounded-lg border bg-muted/30 px-3 py-2.5"
        }
      >
        <dl className="grid gap-1.5 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <dt className="text-xs text-muted-foreground">Profit</dt>
            <dd className="font-semibold tabular-nums">
              {profitLabel ?? "—"}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <dt className="text-xs text-muted-foreground">Status</dt>
            <dd>
              {collected ? (
                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                  ✓ Collected
                </span>
              ) : hasProfit ? (
                <span className="font-medium text-amber-700 dark:text-amber-300">
                  Not Collected
                </span>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </dd>
          </div>
          {collected ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <dt className="text-xs text-muted-foreground">Collected by</dt>
                <dd className="font-medium">
                  {booking.profitCollectedBy?.name ?? "—"}
                </dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <dt className="text-xs text-muted-foreground">Collected at</dt>
                <dd className="tabular-nums text-muted-foreground">
                  {booking.profitCollectedAt
                    ? formatDateTime(booking.profitCollectedAt)
                    : "—"}
                </dd>
              </div>
            </>
          ) : null}
        </dl>

        <div className="flex flex-wrap gap-2 pt-0.5">
          {!collected ? (
            <Button
              type="button"
              size="sm"
              className="touch-manipulation"
              disabled={!canMarkCollected || pending}
              onClick={() => setConfirmCollect(true)}
            >
              Mark as Collected
            </Button>
          ) : isAdmin ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="touch-manipulation"
              disabled={pending}
              onClick={() => setConfirmUndo(true)}
            >
              Undo Collection
            </Button>
          ) : null}
        </div>
        {!collected && hasProfit && !isCompleted ? (
          <p className="text-[11px] text-muted-foreground">
            Available after the trip is completed.
          </p>
        ) : null}
      </div>

      <AlertDialog open={confirmCollect} onOpenChange={setConfirmCollect}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Profit Collection</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmLabel
                ? `Are you sure you have collected ${confirmLabel} in cash from the driver?`
                : "Are you sure you have collected this profit in cash from the driver?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault()
                void setCollected(true)
              }}
            >
              {pending ? "Saving…" : "Yes, Mark as Collected"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmUndo} onOpenChange={setConfirmUndo}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Undo Profit Collection?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to mark this profit as not collected?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                e.preventDefault()
                void setCollected(false)
              }}
            >
              {pending ? "Saving…" : "Yes, Undo Collection"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function formatBalanceChargedBy(
  chargedBy: string | null,
  driver: BookingDetail["driver"],
): string | null {
  if (!chargedBy) return null
  if (chargedBy === "admin" || chargedBy.startsWith("admin:")) return "Admin"
  if (chargedBy === "customer") return "Customer"
  if (chargedBy.startsWith("driver:")) {
    if (driver?.name) return driver.name
    return "Driver"
  }
  return chargedBy
}

function isCashOnArrivalBooking(notes: string | null | undefined): boolean {
  return (notes?.toLowerCase() ?? "").includes("cash on arrival")
}

function PaymentSection({
  booking,
  onMutated,
}: {
  booking: BookingDetail
  onMutated: () => void
}) {
  const canCharge = booking.status === "completed" && !booking.isBalanceCharged
  const chargedByLabel = formatBalanceChargedBy(
    booking.balanceChargedBy,
    booking.driver,
  )
  const cashOnArrival = isCashOnArrivalBooking(booking.notes)
  const paidInFull =
    booking.paymentStatus === "fully_paid" || booking.paymentStatus === "paid"

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <SectionLabel icon={BanknoteIcon}>Payment</SectionLabel>
        <PaymentStatusBadge status={booking.paymentStatus} />
      </div>
      <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3">
        <PaymentRow
          label="Total price"
          value={formatMoney(booking.totalPrice, booking.currency)}
        />
        {cashOnArrival ? (
          paidInFull ? (
            <PaymentRow
              label="Paid in full (cash)"
              value={formatMoney(
                booking.depositPaid || booking.totalPrice,
                booking.currency,
              )}
              tone="success"
            />
          ) : (
            <>
              <PaymentRow label="Payment method" value="Cash on arrival" />
              <PaymentRow
                label="Due at pickup"
                value={formatMoney(
                  booking.balanceDue || booking.totalPrice,
                  booking.currency,
                )}
                emphasize
                tone={
                  (booking.balanceDue || booking.totalPrice) > 0
                    ? "warning"
                    : "muted"
                }
              />
            </>
          )
        ) : paidInFull ? (
          <PaymentRow
            label="Paid in full"
            value={formatMoney(
              booking.depositPaid || booking.totalPrice,
              booking.currency,
            )}
            tone="success"
          />
        ) : (
          <>
            <PaymentRow
              label="Deposit due"
              value={formatMoney(booking.depositAmount, booking.currency)}
            />
            <PaymentRow
              label="Deposit paid"
              value={formatMoney(booking.depositPaid, booking.currency)}
              tone="success"
            />
            <Separator />
            <PaymentRow
              label="Balance due"
              value={formatMoney(booking.balanceDue, booking.currency)}
              emphasize
              tone={booking.balanceDue > 0 ? "warning" : "muted"}
            />
          </>
        )}
      </div>
      {booking.payments.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Payment history
          </span>
          <ul className="flex flex-col gap-2">
            {booking.payments.map((payment) => (
              <li
                key={payment.id}
                className="flex items-center justify-between rounded-lg border bg-background px-3 py-2"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium capitalize">
                    {payment.type} · {payment.provider}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {PAYMENT_STATUS_LABELS[payment.status]} ·{" "}
                    {formatDateTime(payment.paidAt ?? payment.createdAt)}
                  </span>
                </div>
                <span className="text-sm font-medium tabular-nums">
                  {formatMoney(payment.amount, payment.currency)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ChargeBalanceDialog
        booking={booking}
        disabled={!canCharge}
        onMutated={onMutated}
      />
      {!canCharge && !booking.isBalanceCharged && (
        <p className="text-xs text-muted-foreground">
          Balance can only be charged once the trip is completed.
        </p>
      )}
      {booking.isBalanceCharged && booking.balanceChargedAt && (
        <p className="text-xs text-muted-foreground">
          Balance charged on {formatDateTime(booking.balanceChargedAt)}
          {chargedByLabel ? ` by ${chargedByLabel}` : ""}.
        </p>
      )}
      {booking.isBalanceCharged && (
        <p className="flex items-center gap-1.5 text-xs text-success">
          <ShieldCheckIcon className="size-3.5" />
          Balance has been charged in full.
        </p>
      )}
    </section>
  )
}

function StatusAdvanceButtons({
  booking,
  onAdvanced,
}: {
  booking: Booking
  onAdvanced: () => void
}) {
  const next = getNextFlowStatus(booking.status as BookingStatus)
  const [pending, setPending] = React.useState(false)
  const [confirmUnpaidOpen, setConfirmUnpaidOpen] = React.useState(false)

  if (next !== "arrived" && next !== "completed") return null

  const cashDue =
    next === "completed"
      ? cashToCollect({
          totalPrice: booking.totalPrice,
          balanceDue: booking.balanceDue,
          depositPaid: booking.depositPaid,
          paymentStatus: booking.paymentStatus,
        })
      : 0

  async function advance(opts?: { confirmUnpaidComplete?: boolean }) {
    if (!next) return
    setPending(true)
    try {
      await apiPatch(`/api/admin/bookings/${booking.id}/status`, {
        status: next,
        ...(opts?.confirmUnpaidComplete
          ? { confirmUnpaidComplete: true }
          : {}),
      })
      toast.success(`Status updated to ${BOOKING_STATUS_LABELS[next]}.`)
      setConfirmUnpaidOpen(false)
      onAdvanced()
    } catch (err) {
      const error = err as Error & { code?: string }
      if (error.code === "CASH_DUE" && next === "completed") {
        setConfirmUnpaidOpen(true)
      } else {
        toast.error(error.message)
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-muted/20 p-3">
      <p className="text-xs text-muted-foreground">
        {next === "arrived"
          ? "Mark Arrived when the passenger is in the taxi."
          : cashDue > 0
            ? `Mark Completed after drop-off. Cash still due: ${formatMoney(cashDue, booking.currency)}.`
            : "Mark Completed after drop-off at the destination."}
      </p>
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={() => {
          if (next === "completed" && cashDue > 0) {
            setConfirmUnpaidOpen(true)
            return
          }
          void advance()
        }}
      >
        {pending
          ? "Updating…"
          : next === "arrived"
            ? "Mark Arrived"
            : "Mark Completed"}
      </Button>

      <AlertDialog open={confirmUnpaidOpen} onOpenChange={setConfirmUnpaidOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Complete with unpaid cash?</AlertDialogTitle>
            <AlertDialogDescription>
              This booking still has{" "}
              {formatMoney(cashDue, booking.currency)} cash due and Payment is{" "}
              {PAYMENT_STATUS_LABELS[booking.paymentStatus] ??
                booking.paymentStatus}
              . Completing now leaves Payment as Unpaid unless Cash Paid is
              recorded.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault()
                void advance({ confirmUnpaidComplete: true })
              }}
            >
              {pending ? "Updating…" : "Complete unpaid"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function PaymentLinkSection({
  booking,
  onMutated,
}: {
  booking: Booking
  onMutated: () => void
}) {
  const [pending, setPending] = React.useState(false)
  const [paymentUrl, setPaymentUrl] = React.useState<string | null>(null)
  const amount = booking.balanceDue

  async function generate() {
    setPending(true)
    try {
      const res = await apiPost<{ url: string }>(
        `/api/admin/bookings/${booking.id}/create-payment-link`,
        { paymentType: "balance" },
      )
      setPaymentUrl(res.url)
      toast.success("Payment link generated.")
      onMutated()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  async function copy() {
    if (!paymentUrl) return
    try {
      await navigator.clipboard.writeText(paymentUrl)
      toast.success("Payment link copied.")
    } catch {
      toast.error("Failed to copy payment link.")
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Collect balance by link</span>
        <span className="text-xs text-muted-foreground">
          Generate a Stripe checkout link for{" "}
          {formatMoney(amount, booking.currency)}.
        </span>
      </div>
      <Button
        className="h-10 w-full touch-manipulation sm:h-8"
        onClick={generate}
        disabled={pending}
        variant="outline"
      >
        {pending ? "Generating..." : "Send new payment link for remaining balance"}
      </Button>
      {paymentUrl && (
        <div className="flex flex-col gap-2 rounded-md border bg-background p-2.5">
          <span className="break-all text-xs text-muted-foreground">
            {paymentUrl}
          </span>
          <div>
            <Button
              variant="outline"
              size="sm"
              className="h-10 w-full touch-manipulation sm:h-8 sm:w-auto"
              onClick={copy}
            >
              Copy Link
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function PaymentRow({
  label,
  value,
  emphasize,
  tone = "muted",
}: {
  label: string
  value: string
  emphasize?: boolean
  tone?: "muted" | "success" | "warning"
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={cn(
          "text-sm text-muted-foreground",
          emphasize && "font-medium text-foreground",
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "text-sm tabular-nums",
          emphasize && "text-base font-semibold",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
        )}
      >
        {value}
      </span>
    </div>
  )
}

function ChargeBalanceDialog({
  booking,
  disabled,
  onMutated,
}: {
  booking: Booking
  disabled: boolean
  onMutated: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [confirmValue, setConfirmValue] = React.useState("")
  const [pending, setPending] = React.useState(false)
  const [showPaymentLinkFallback, setShowPaymentLinkFallback] =
    React.useState(false)

  const requiredAmount = booking.balanceDue.toFixed(2)
  const matches = confirmValue.trim() === requiredAmount

  async function charge() {
    if (!matches) return
    setPending(true)
    setShowPaymentLinkFallback(false)
    try {
      await apiPost(`/api/admin/bookings/${booking.id}/charge-balance`)
      toast.success(
        `Charged ${formatMoney(booking.balanceDue, booking.currency)} to the card on file.`,
      )
      setOpen(false)
      setConfirmValue("")
      onMutated()
    } catch (err) {
      const error = err as Error & { code?: string }
      toast.error(error.message)
      if (
        error.code === "authentication_required" ||
        error.code === "card_declined"
      ) {
        setShowPaymentLinkFallback(true)
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) {
          setConfirmValue("")
          setShowPaymentLinkFallback(false)
        }
      }}
    >
      <Button
        variant="destructive"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <BanknoteIcon data-icon="inline-start" />
        Charge balance ({formatMoney(booking.balanceDue, booking.currency)})
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Charge remaining balance</DialogTitle>
          <DialogDescription>
            This charges the customer&apos;s card on file for the outstanding
            balance. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Amount to charge</span>
            <span className="text-base font-semibold tabular-nums text-destructive">
              {formatMoney(booking.balanceDue, booking.currency)}
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirm-amount" className="text-xs">
              Type{" "}
              <span className="font-mono font-semibold text-foreground">
                {requiredAmount}
              </span>{" "}
              to confirm
            </Label>
            <Input
              id="confirm-amount"
              inputMode="decimal"
              value={confirmValue}
              onChange={(e) => setConfirmValue(e.target.value)}
              placeholder={requiredAmount}
              autoComplete="off"
            />
          </div>
        </div>
        {showPaymentLinkFallback && (
          <PaymentLinkSection booking={booking} onMutated={onMutated} />
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button
            variant="destructive"
            disabled={!matches || pending}
            onClick={charge}
          >
            {pending ? "Charging..." : "Charge card now"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const VEHICLE_TYPES = Object.keys(VEHICLE_LABELS) as VehicleType[]

function EditBookingSection({
  booking,
  onMutated,
}: {
  booking: BookingDetail
  onMutated: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [sendCustomerEmail, setSendCustomerEmail] = React.useState(false)
  const [pricingDirty, setPricingDirty] = React.useState(false)
  const [autoAppliedQuote, setAutoAppliedQuote] = React.useState<{
    totalPrice: number
    seasonName: string | null
  } | null>(null)
  const lastAppliedQuoteUrlRef = React.useRef<string | null>(null)
  const { data: config, isLoading: configLoading } = useSWR<{
    airports?: AirportWithCoords[]
    zones?: ServiceZonePlace[]
    enabledVehicleTypes?: VehicleType[]
    sedanEnabled?: boolean
    minivanEnabled?: boolean
  }>(open ? "/api/booking/config" : null, fetcher)
  const locationOptions = React.useMemo(() => {
    const seen = new Set<string>()
    const options: {
      value: string
      label: string
      description: string
      kind: "airport" | "zone"
      zoneId?: string
      airportName?: string
      iataCode?: string
    }[] = []
    for (const airport of config?.airports ?? []) {
      const address = `${airport.name} (${airport.iataCode})`
      const key = address.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      options.push({
        value: address,
        label: address,
        description: "Airport",
        kind: "airport",
        airportName: airport.name.trim().toLowerCase(),
        iataCode: airport.iataCode.trim().toLowerCase(),
      })
    }
    for (const zone of config?.zones ?? []) {
      const key = zone.name.trim().toLowerCase()
      if (!key || seen.has(key)) continue
      seen.add(key)
      options.push({
        value: zone.name,
        label: zone.name,
        description: "Service zone",
        kind: "zone",
        zoneId: zone.id,
      })
    }
    return options
  }, [config?.airports, config?.zones])
  const findLocationOption = React.useCallback(
    (address: string) => {
      const normalized = address.trim().toLowerCase()
      if (!normalized) return null
      const exact = locationOptions.find(
        (opt) => opt.value.trim().toLowerCase() === normalized,
      )
      if (exact) return exact
      return (
        locationOptions.find(
          (opt) =>
            opt.kind === "airport" &&
            (opt.airportName === normalized ||
              (opt.iataCode && normalized.includes(`(${opt.iataCode})`))),
        ) ?? null
      )
    },
    [locationOptions],
  )
  const vehicleTypeOptions = React.useMemo(() => {
    const enabled = config?.enabledVehicleTypes?.length
      ? config.enabledVehicleTypes
      : getEnabledVehicleTypes({
          sedanEnabled: config?.sedanEnabled,
          minivanEnabled: config?.minivanEnabled,
        })
    const options = new Set<VehicleType>(enabled)
    options.add(booking.vehicleType)
    return VEHICLE_TYPES.filter((type) => options.has(type))
  }, [
    booking.vehicleType,
    config?.enabledVehicleTypes,
    config?.sedanEnabled,
    config?.minivanEnabled,
  ])
  const isCashBooking = React.useMemo(() => {
    if (booking.depositPaid > 0) return false
    if (booking.payments.some((p) => isDriverCashPayment(p))) return true
    if (
      booking.payments.some(
        (p) =>
          p.type === "deposit" &&
          p.provider === "manual" &&
          p.amount === 0 &&
          p.status === "unpaid",
      )
    ) {
      return true
    }
    return Boolean(booking.notes?.toLowerCase().includes("cash on arrival"))
  }, [booking.depositPaid, booking.payments, booking.notes])
  const [form, setForm] = React.useState({
    pickupAddress: booking.pickupAddress,
    dropoffAddress: booking.dropoffAddress,
    pickupDateTime: toLocalInputValue(booking.pickupDateTime),
    flightNumber: booking.flightNumber || "",
    passengerCount: String(booking.passengerCount),
    luggageCount: String(booking.luggageCount),
    vehicleType: booking.vehicleType,
    totalPrice: String(booking.totalPrice),
    depositAmount: isCashBooking ? "0" : String(booking.depositAmount),
    notes: booking.notes || "",
  })

  React.useEffect(() => {
    if (!open) return
    setForm({
      pickupAddress: booking.pickupAddress,
      dropoffAddress: booking.dropoffAddress,
      pickupDateTime: toLocalInputValue(booking.pickupDateTime),
      flightNumber: booking.flightNumber || "",
      passengerCount: String(booking.passengerCount),
      luggageCount: String(booking.luggageCount),
      vehicleType: booking.vehicleType,
      totalPrice: String(booking.totalPrice),
      depositAmount: isCashBooking ? "0" : String(booking.depositAmount),
      notes: booking.notes || "",
    })
    setPricingDirty(false)
    setSendCustomerEmail(false)
    setAutoAppliedQuote(null)
    lastAppliedQuoteUrlRef.current = null
  }, [open, booking, isCashBooking])

  const pickupMatch = findLocationOption(form.pickupAddress)
  const dropoffMatch = findLocationOption(form.dropoffAddress)

  const pickupIsAirport =
    pickupMatch?.kind === "airport" ||
    /\bairport\b|\btia\b/i.test(form.pickupAddress)
  const dropoffIsAirport =
    dropoffMatch?.kind === "airport" ||
    /\bairport\b|\btia\b/i.test(form.dropoffAddress)

  const inferredRoute = React.useMemo<{
    direction: Direction
    zoneId: string
    toZoneId?: string
  } | null>(() => {
    if (pickupMatch?.kind === "airport" && dropoffMatch?.kind === "zone" && dropoffMatch.zoneId) {
      return { direction: "airport_to_dest", zoneId: dropoffMatch.zoneId }
    }
    if (pickupMatch?.kind === "zone" && pickupMatch.zoneId && dropoffMatch?.kind === "airport") {
      return { direction: "dest_to_airport", zoneId: pickupMatch.zoneId }
    }
    if (
      pickupMatch?.kind === "zone" &&
      pickupMatch.zoneId &&
      dropoffMatch?.kind === "zone" &&
      dropoffMatch.zoneId &&
      pickupMatch.zoneId !== dropoffMatch.zoneId
    ) {
      return {
        direction: "zone_to_zone",
        zoneId: pickupMatch.zoneId,
        toZoneId: dropoffMatch.zoneId,
      }
    }
    return null
  }, [pickupMatch, dropoffMatch])

  const effectiveDirection: Direction = inferredRoute
    ? inferredRoute.direction
    : pickupIsAirport && !dropoffIsAirport
      ? "airport_to_dest"
      : !pickupIsAirport && dropoffIsAirport
        ? "dest_to_airport"
        : !pickupIsAirport && !dropoffIsAirport
          ? "zone_to_zone"
          : booking.direction

  const quoteUrl = React.useMemo(() => {
    if (!open || !pricingDirty || !inferredRoute) return null
    const params = new URLSearchParams({
      vehicleType: form.vehicleType,
      zoneId: inferredRoute.zoneId,
      direction: inferredRoute.direction,
    })
    if (inferredRoute.toZoneId) {
      params.set("toZoneId", inferredRoute.toZoneId)
    } else if (form.pickupDateTime) {
      const dt = new Date(form.pickupDateTime)
      if (!Number.isNaN(dt.getTime())) {
        params.set("pickupDateTime", dt.toISOString())
      }
    }
    return `/api/admin/bookings/quote?${params.toString()}`
  }, [open, pricingDirty, inferredRoute, form.vehicleType, form.pickupDateTime])

  const {
    data: quoteData,
    error: quoteError,
    isLoading: quoteLoading,
  } = useSWR<{
    totalPrice: number
    depositAmount: number
    balanceDue: number
    seasonName?: string | null
  }>(quoteUrl, fetcher, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })

  React.useEffect(() => {
    if (!pricingDirty || !quoteUrl || !quoteData) return
    if (lastAppliedQuoteUrlRef.current === quoteUrl) return
    lastAppliedQuoteUrlRef.current = quoteUrl
    setForm((f) => ({
      ...f,
      totalPrice: String(quoteData.totalPrice),
      depositAmount: isCashBooking
        ? "0"
        : booking.depositPaid > 0
          ? f.depositAmount
          : String(quoteData.depositAmount),
    }))
    setAutoAppliedQuote({
      totalPrice: quoteData.totalPrice,
      seasonName: quoteData.seasonName ?? null,
    })
  }, [pricingDirty, quoteUrl, quoteData, booking.depositPaid, isCashBooking])

  const parsedTotalPrice = Number(form.totalPrice)
  const previewBalanceDue =
    Number.isFinite(parsedTotalPrice) && parsedTotalPrice >= 0
      ? Math.max(0, Number((parsedTotalPrice - booking.depositPaid).toFixed(2)))
      : null

  if (isBookingLockedForEdit(booking.status)) {
    if (booking.status === "pending" || booking.status === "abandoned") {
      return (
        <p className="w-full rounded-lg border bg-muted/30 px-3 py-2 text-center text-xs text-muted-foreground">
          {booking.status === "abandoned"
            ? "Abandoned checkout — customer must finish payment or start a new booking."
            : "Confirm the booking before editing trip details."}
        </p>
      )
    }
    return null
  }

  async function save() {
    setPending(true)
    try {
      const res = await apiPatch<{ booking: BookingDetail; emailSent?: boolean }>(
        `/api/admin/bookings/${booking.id}`,
        {
          pickupAddress: form.pickupAddress,
          dropoffAddress: form.dropoffAddress,
          direction: effectiveDirection,
          pickupDateTime: new Date(form.pickupDateTime).toISOString(),
          flightNumber:
            effectiveDirection === "zone_to_zone" ? "" : form.flightNumber,
          passengerCount: Number(form.passengerCount),
          luggageCount: Number(form.luggageCount),
          vehicleType: form.vehicleType,
          totalPrice: Number(form.totalPrice),
          depositAmount: Number(form.depositAmount),
          notes: form.notes.trim() || null,
          sendCustomerEmail,
        },
      )
      if (sendCustomerEmail) {
        if (res.emailSent) {
          toast.success(
            `Booking updated and email sent to ${booking.customer.email}.`,
          )
        } else {
          toast.warning(
            "Booking updated, but the email could not be sent. Check SMTP settings.",
          )
        }
      } else {
        toast.success("Booking updated.")
      }
      setOpen(false)
      onMutated()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-9 flex-1 touch-manipulation"
        onClick={() => setOpen(true)}
      >
        <PencilIcon data-icon="inline-start" />
        Edit booking
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="flex h-dvh max-w-none flex-col gap-0 rounded-none border-0 p-0 sm:max-w-lg sm:border-l sm:data-[side=right]:max-w-lg"
        >
          <SheetHeader className="shrink-0 border-b p-4 pr-12 text-left">
            <SheetTitle>Edit booking</SheetTitle>
            <SheetDescription>
              Update trip details and pricing for {booking.referenceCode}.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <AdminFilterSelectField
                  label="Pickup · Service zone"
                  icon={MapPinIcon}
                  value={pickupMatch?.value ?? ""}
                  onChange={(value) => {
                    if (value) {
                      setPricingDirty(true)
                      setForm((f) => ({ ...f, pickupAddress: value }))
                    }
                  }}
                  options={locationOptions}
                  allowClear={false}
                  searchable
                  searchPlaceholder="Search zone or airport…"
                  disabled={configLoading || locationOptions.length === 0}
                  placeholder={
                    configLoading
                      ? "Loading service zones…"
                      : "Select service zone or airport"
                  }
                  emptyMessage="No service zones available."
                />
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Pickup address
                  </Label>
                  <Input
                    className="h-11 text-base md:h-9 md:text-sm"
                    value={form.pickupAddress}
                    onChange={(e) => {
                      setPricingDirty(true)
                      setForm((f) => ({ ...f, pickupAddress: e.target.value }))
                    }}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <AdminFilterSelectField
                  label="Drop-off · Service zone"
                  icon={MapPinIcon}
                  value={dropoffMatch?.value ?? ""}
                  onChange={(value) => {
                    if (value) {
                      setPricingDirty(true)
                      setForm((f) => ({ ...f, dropoffAddress: value }))
                    }
                  }}
                  options={locationOptions}
                  allowClear={false}
                  searchable
                  searchPlaceholder="Search zone or airport…"
                  disabled={configLoading || locationOptions.length === 0}
                  placeholder={
                    configLoading
                      ? "Loading service zones…"
                      : "Select service zone or airport"
                  }
                  emptyMessage="No service zones available."
                />
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Drop-off address
                  </Label>
                  <Input
                    className="h-11 text-base md:h-9 md:text-sm"
                    value={form.dropoffAddress}
                    onChange={(e) => {
                      setPricingDirty(true)
                      setForm((f) => ({ ...f, dropoffAddress: e.target.value }))
                    }}
                  />
                </div>
              </div>
              <AdminDateTimeField
                label="Pickup time"
                value={form.pickupDateTime}
                onChange={(pickupDateTime) => {
                  setPricingDirty(true)
                  setForm((f) => ({ ...f, pickupDateTime }))
                }}
              />
              {effectiveDirection !== "zone_to_zone" ? (
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">Flight</Label>
                  <Input
                    className="h-11 text-base md:h-9 md:text-sm"
                    value={form.flightNumber}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, flightNumber: e.target.value }))
                    }
                  />
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Passengers
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    className="h-11 text-base md:h-9 md:text-sm"
                    value={form.passengerCount}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, passengerCount: e.target.value }))
                    }
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">Luggage</Label>
                  <Input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    className="h-11 text-base md:h-9 md:text-sm"
                    value={form.luggageCount}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, luggageCount: e.target.value }))
                    }
                  />
                </div>
                <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
                  <Label className="text-xs text-muted-foreground">Vehicle</Label>
                  <select
                    className="h-11 rounded-lg border border-input bg-background px-2.5 text-base text-foreground md:h-9 md:text-sm"
                    value={form.vehicleType}
                    onChange={(e) => {
                      setPricingDirty(true)
                      setForm((f) => ({
                        ...f,
                        vehicleType: e.target.value as VehicleType,
                      }))
                    }}
                  >
                    {vehicleTypeOptions.map((type) => (
                      <option key={type} value={type}>
                        {VEHICLE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {pricingDirty && quoteLoading ? (
                <p className="text-xs text-muted-foreground">
                  Recalculating fare for updated route…
                </p>
              ) : pricingDirty && quoteError ? (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                  No standard fare found for this route — set the price manually.
                </p>
              ) : autoAppliedQuote &&
                autoAppliedQuote.totalPrice !== booking.totalPrice ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs">
                  <span className="text-foreground">
                    Fare updated from{" "}
                    <span className="font-medium tabular-nums">
                      {formatMoney(booking.totalPrice, booking.currency)}
                    </span>{" "}
                    to{" "}
                    <span className="font-semibold tabular-nums">
                      {formatMoney(autoAppliedQuote.totalPrice, booking.currency)}
                    </span>
                    {autoAppliedQuote.seasonName
                      ? ` (${autoAppliedQuote.seasonName})`
                      : ""}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => {
                      setForm((f) => ({
                        ...f,
                        totalPrice: String(booking.totalPrice),
                        depositAmount: isCashBooking
                          ? "0"
                          : String(booking.depositAmount),
                      }))
                      setAutoAppliedQuote(null)
                    }}
                  >
                    Keep {formatMoney(booking.totalPrice, booking.currency)}
                  </Button>
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Total price
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    className="h-11 text-base md:h-9 md:text-sm"
                    value={form.totalPrice}
                    onChange={(e) => {
                      setAutoAppliedQuote(null)
                      setForm((f) => ({ ...f, totalPrice: e.target.value }))
                    }}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs text-muted-foreground">Deposit</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    className="h-11 text-base md:h-9 md:text-sm"
                    value={form.depositAmount}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, depositAmount: e.target.value }))
                    }
                  />
                  {isCashBooking ? (
                    <p className="text-[11px] text-muted-foreground">
                      Cash payment — no deposit
                    </p>
                  ) : null}
                </div>
              </div>
              {booking.depositPaid > 0 &&
              previewBalanceDue !== null &&
              parsedTotalPrice !== booking.totalPrice ? (
                <p className="text-xs text-muted-foreground">
                  Deposit already paid:{" "}
                  <span className="font-medium tabular-nums text-foreground">
                    {formatMoney(booking.depositPaid, booking.currency)}
                  </span>{" "}
                  · New balance due:{" "}
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatMoney(previewBalanceDue, booking.currency)}
                  </span>
                </p>
              ) : null}
              <div className="flex flex-col gap-1.5">
                <Label className="text-xs text-muted-foreground">Notes</Label>
                <Input
                  className="h-11 text-base md:h-9 md:text-sm"
                  value={form.notes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, notes: e.target.value }))
                  }
                />
              </div>
              {booking.customer.email ? (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-muted/30 px-3 py-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 rounded border-input accent-primary"
                    checked={sendCustomerEmail}
                    onChange={(e) => setSendCustomerEmail(e.target.checked)}
                    disabled={pending}
                  />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-medium leading-tight">
                      Send updated booking email to customer
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {booking.customer.email}
                    </span>
                  </span>
                </label>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-2 border-t bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              className="h-11 w-full touch-manipulation sm:h-9 sm:w-auto"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="h-11 w-full touch-manipulation sm:h-9 sm:w-auto"
              onClick={() => void save()}
              disabled={pending}
            >
              {pending
                ? sendCustomerEmail
                  ? "Saving & emailing…"
                  : "Saving…"
                : sendCustomerEmail
                  ? "Save & send email"
                  : "Save changes"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

function ResendEmailSection({ booking }: { booking: BookingDetail }) {
  const [open, setOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)

  if (
    !booking.customer.email ||
    booking.status === "pending" ||
    booking.status === "abandoned" ||
    booking.status === "cancelled"
  ) {
    return null
  }

  async function resend() {
    setPending(true)
    try {
      const res = await apiPost<{ sent: boolean; to: string }>(
        `/api/admin/bookings/${booking.id}/resend-email`,
        { variant: "updated" },
      )
      toast.success(`Updated booking email sent to ${res.to}.`)
      setOpen(false)
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9 flex-1 touch-manipulation"
        disabled={pending}
        onClick={() => setOpen(true)}
      >
        <MailIcon data-icon="inline-start" />
        Resend email
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send updated booking email?</AlertDialogTitle>
            <AlertDialogDescription>
              This will email the latest booking details for{" "}
              <span className="font-mono font-medium text-foreground">
                {booking.referenceCode}
              </span>{" "}
              to{" "}
              <span className="font-medium text-foreground">
                {booking.customer.email}
              </span>
              .
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(e) => {
                e.preventDefault()
                void resend()
              }}
            >
              {pending ? "Sending…" : "Send email"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function DeleteBookingSection({
  booking,
  onDeleted,
}: {
  booking: Booking
  onDeleted: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)

  async function remove() {
    setPending(true)
    try {
      await apiDelete(`/api/admin/bookings/${booking.id}`)
      toast.success(`Booking ${booking.referenceCode} deleted.`)
      setOpen(false)
      onDeleted()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <Button
        variant="outline"
        size="icon-sm"
        className="h-9 w-9 shrink-0 touch-manipulation border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setOpen(true)}
        aria-label="Delete booking permanently"
        title="Delete booking permanently"
      >
        <Trash2Icon className="size-4" />
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this booking?</AlertDialogTitle>
          <AlertDialogDescription>
            Permanently delete{" "}
            <span className="font-mono font-medium text-foreground">
              {booking.referenceCode}
            </span>
            . Payments and status history for this booking will also be removed.
            Prefer cancel if you only need to stop the trip.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep booking</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={() => void remove()}
          >
            {pending ? "Deleting…" : "Delete permanently"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function CancelSection({
  booking,
  onMutated,
}: {
  booking: Booking
  onMutated: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)

  const terminal = isBookingLockedForCancel(booking.status)

  async function cancel() {
    if (terminal) return
    setPending(true)
    try {
      await apiPatch<{
        depositForfeited: boolean
      }>(`/api/admin/bookings/${booking.id}/cancel`)
      toast.success(
        "Booking cancelled. Deposit forfeited — no refund issued.",
      )
      setOpen(false)
      onMutated()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  if (booking.status === "cancelled") {
    return (
      <p className="flex flex-1 items-center justify-center gap-1.5 text-xs font-medium text-destructive">
        <TriangleAlertIcon className="size-3.5 shrink-0" />
        Booking cancelled
      </p>
    )
  }

  if (terminal) {
    return (
      <p className="flex-1 text-center text-xs text-muted-foreground">
        Cancellation locked after arrival
      </p>
    )
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <Button
        variant="destructive"
        size="sm"
        className="h-9 flex-1 touch-manipulation"
        onClick={() => setOpen(true)}
      >
        Cancel booking
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
          <AlertDialogDescription>
            Cancelling forfeits the deposit and cannot be undone. The remaining
            balance will not be charged.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep booking</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={cancel}
          >
            {pending ? "Cancelling..." : "Cancel booking"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
