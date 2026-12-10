"use client"

import * as React from "react"
import useSWR from "swr"
import { toast } from "sonner"
import {
  CalendarRangeIcon,
  Loader2Icon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import { apiDelete, apiPatch, apiPost, fetcher } from "@/lib/api"
import { VEHICLE_LABELS, formatMoney } from "@/lib/format"
import { toBusinessDateString } from "@/lib/timezone"
import type {
  PricingRule,
  VehicleType,
  Zone,
  ZoneSeasonalPrice,
} from "@/lib/types"
import { AdminFilterSelectField } from "@/components/admin/filter-select-field"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { Empty, EmptyDescription, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

const VEHICLE_TYPES = Object.keys(VEHICLE_LABELS) as VehicleType[]

function formatDateRangeLabel(startDate: string, endDate: string): string {
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number)
    if (!y || !m || !d) return iso
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
  }
  return startDate === endDate
    ? fmt(startDate)
    : `${fmt(startDate)} – ${fmt(endDate)}`
}

function getSeasonStatus(
  rule: ZoneSeasonalPrice,
  today: string,
): { label: string; className: string } {
  if (!rule.active) {
    return {
      label: "Paused",
      className: "border-border bg-muted text-muted-foreground",
    }
  }
  if (rule.startDate <= today && rule.endDate >= today) {
    return {
      label: "Live now",
      className:
        "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    }
  }
  if (rule.startDate > today) {
    return {
      label: "Upcoming",
      className:
        "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
    }
  }
  return {
    label: "Ended",
    className: "border-border bg-muted/60 text-muted-foreground",
  }
}

function formatPriceDelta(
  seasonalPrice: number,
  baseFare: number | null,
): string | null {
  if (baseFare == null || baseFare <= 0) return null
  const diff = seasonalPrice - baseFare
  if (Math.abs(diff) < 0.005) return "same as base"
  const pct = Math.round((diff / baseFare) * 100)
  return `${pct > 0 ? "+" : ""}${pct}%`
}

function MoneyInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-medium text-muted-foreground"
      >
        €
      </span>
      <Input
        type="number"
        inputMode="decimal"
        min="0.01"
        step="0.01"
        className={cn("pl-6 tabular-nums", className)}
        {...props}
      />
    </div>
  )
}

export function SeasonalPricingPanel({
  zones,
  baseRules,
  selectedZoneId,
  canManage,
  canDelete,
}: {
  zones: Zone[]
  baseRules: PricingRule[]
  selectedZoneId: string
  canManage: boolean
  canDelete: boolean
}) {
  const { data, isLoading, mutate } = useSWR<{
    seasonalPrices: ZoneSeasonalPrice[]
  }>("/api/admin/seasonal-prices", fetcher)
  const rules = data?.seasonalPrices ?? []

  const [zoneFilter, setZoneFilter] = React.useState("all")
  const [search, setSearch] = React.useState("")
  const [editingRule, setEditingRule] =
    React.useState<ZoneSeasonalPrice | null>(null)
  const [deletingRule, setDeletingRule] =
    React.useState<ZoneSeasonalPrice | null>(null)
  const [togglingId, setTogglingId] = React.useState<string | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  // Keep local zone filter synced when user clicks a zone in the left panel.
  React.useEffect(() => {
    setZoneFilter(selectedZoneId || "all")
  }, [selectedZoneId])

  const today = React.useMemo(
    () => toBusinessDateString(new Date()) ?? "",
    [],
  )

  const baseFareMap = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const r of baseRules) {
      map.set(`${r.zoneId}:${r.vehicleType}`, Math.max(r.baseFare, r.minFare))
    }
    return map
  }, [baseRules])

  const liveCount = React.useMemo(
    () =>
      rules.filter(
        (r) => r.active && r.startDate <= today && r.endDate >= today,
      ).length,
    [rules, today],
  )

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return rules.filter((r) => {
      if (zoneFilter !== "all" && r.zoneId !== zoneFilter) return false
      if (q) {
        const hay =
          `${r.name} ${r.zoneName} ${VEHICLE_LABELS[r.vehicleType]} ${r.startDate} ${r.endDate}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [rules, zoneFilter, search])

  const zoneFilterOptions = React.useMemo(
    () => [
      { value: "all", label: "All zones" },
      ...zones.map((z) => ({ value: z.id, label: z.name })),
    ],
    [zones],
  )

  async function toggleActive(rule: ZoneSeasonalPrice) {
    setTogglingId(rule.id)
    try {
      await apiPatch("/api/admin/seasonal-prices", {
        id: rule.id,
        active: !rule.active,
      })
      toast.success(
        rule.active ? "Seasonal price paused." : "Seasonal price activated.",
      )
      void mutate()
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update seasonal price.",
      )
    } finally {
      setTogglingId(null)
    }
  }

  async function confirmDelete() {
    if (!deletingRule) return
    setDeleting(true)
    try {
      await apiDelete("/api/admin/seasonal-prices", { id: deletingRule.id })
      toast.success("Seasonal price deleted.")
      setDeletingRule(null)
      void mutate()
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not delete seasonal price.",
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Card className="min-w-0 gap-0 py-0">
      <CardHeader className="flex-col items-stretch gap-3 border-b py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CalendarRangeIcon
              aria-hidden
              className="size-4 text-muted-foreground"
            />
            <CardTitle className="text-base font-semibold">
              Seasonal pricing
            </CardTitle>
            {!isLoading && rules.length > 0 ? (
              <Badge variant="outline" className="tabular-nums">
                {liveCount > 0
                  ? `${liveCount} live · ${rules.length} total`
                  : `${rules.length} ${rules.length === 1 ? "rule" : "rules"}`}
              </Badge>
            ) : null}
          </div>
          <CardDescription className="mt-0.5 text-xs">
            Override Airport ↔ Zone fares for specific date ranges (e.g. Summer
            Peak, Christmas). Base fares remain the fallback outside these
            dates and on website/blog starting prices.
          </CardDescription>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {zones.length > 1 ? (
            <AdminFilterSelectField
              label="Zone"
              value={zoneFilter}
              onChange={setZoneFilter}
              options={zoneFilterOptions}
              icon={MapPinIcon}
              className="w-full sm:w-44"
            />
          ) : null}

          {rules.length > 3 ? (
            <div className="relative w-full sm:w-48">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search season or zone…"
                aria-label="Search seasonal pricing"
                className="h-9 pl-8 pr-8 text-sm"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear seasonal search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3.5" />
                </button>
              ) : null}
            </div>
          ) : null}

          {canManage ? (
            <AddSeasonalPriceDialog
              zones={zones}
              baseFareMap={baseFareMap}
              defaultZoneId={zoneFilter !== "all" ? zoneFilter : undefined}
              onCreated={() => void mutate()}
            />
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Mobile cards */}
        <div className="divide-y md:hidden">
          {isLoading ? (
            <div className="flex flex-col gap-3 p-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-lg" />
              ))}
            </div>
          ) : filtered.length > 0 ? (
            filtered.map((rule) => {
              const baseFare =
                baseFareMap.get(`${rule.zoneId}:${rule.vehicleType}`) ?? null
              const delta = formatPriceDelta(rule.price, baseFare)
              const status = getSeasonStatus(rule, today)
              return (
                <div key={rule.id} className="flex flex-col gap-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold">{rule.zoneName}</span>
                        <Badge variant="secondary" className="text-[11px]">
                          {VEHICLE_LABELS[rule.vehicleType]}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn("text-[11px]", status.className)}
                        >
                          {status.label}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs font-medium text-foreground">
                        {rule.name}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatDateRangeLabel(rule.startDate, rule.endDate)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-base font-bold tabular-nums">
                        {formatMoney(rule.price, rule.currency)}
                      </p>
                      {baseFare != null ? (
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          Base {formatMoney(baseFare, rule.currency)}
                          {delta ? ` (${delta})` : ""}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {canManage || canDelete ? (
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      {canManage ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingRule(rule)}
                          >
                            <PencilIcon className="mr-1.5 size-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={togglingId === rule.id}
                            onClick={() => void toggleActive(rule)}
                          >
                            {togglingId === rule.id ? (
                              <Loader2Icon className="mr-1.5 size-3.5 animate-spin" />
                            ) : (
                              <PowerIcon className="mr-1.5 size-3.5" />
                            )}
                            {rule.active ? "Pause" : "Activate"}
                          </Button>
                        </>
                      ) : null}
                      {canDelete ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${rule.name}`}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeletingRule(rule)}
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })
          ) : (
            <div className="p-6">
              <Empty className="border-0 py-4">
                <EmptyTitle>No seasonal pricing rules</EmptyTitle>
                <EmptyDescription>
                  {zoneFilter !== "all" || search
                    ? "No seasonal rules match your current filter."
                    : "Add a seasonal date range to charge peak or off-peak fares per zone."}
                </EmptyDescription>
              </Empty>
            </div>
          )}
        </div>

        {/* Desktop table */}
        <div className="hidden overflow-x-auto md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Zone</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Season</TableHead>
                <TableHead>Date range</TableHead>
                <TableHead className="text-right">Seasonal fare</TableHead>
                <TableHead>Status</TableHead>
                {canManage || canDelete ? (
                  <TableHead className="w-32 text-right">Actions</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 2 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={canManage || canDelete ? 7 : 6}>
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filtered.length > 0 ? (
                filtered.map((rule) => {
                  const baseFare =
                    baseFareMap.get(`${rule.zoneId}:${rule.vehicleType}`) ??
                    null
                  const delta = formatPriceDelta(rule.price, baseFare)
                  const status = getSeasonStatus(rule, today)
                  return (
                    <TableRow key={rule.id}>
                      <TableCell className="font-medium">
                        {rule.zoneName}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">
                          {VEHICLE_LABELS[rule.vehicleType]}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{rule.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground tabular-nums">
                        {formatDateRangeLabel(rule.startDate, rule.endDate)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <div className="font-semibold">
                          {formatMoney(rule.price, rule.currency)}
                        </div>
                        {baseFare != null ? (
                          <div className="text-[11px] text-muted-foreground">
                            Base {formatMoney(baseFare, rule.currency)}
                            {delta ? ` · ${delta}` : ""}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn("text-xs", status.className)}
                        >
                          {status.label}
                        </Badge>
                      </TableCell>
                      {canManage || canDelete ? (
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {canManage ? (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  title="Edit seasonal price"
                                  aria-label={`Edit ${rule.name}`}
                                  onClick={() => setEditingRule(rule)}
                                >
                                  <PencilIcon className="size-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  title={rule.active ? "Pause" : "Activate"}
                                  aria-label={
                                    rule.active
                                      ? `Pause ${rule.name}`
                                      : `Activate ${rule.name}`
                                  }
                                  disabled={togglingId === rule.id}
                                  onClick={() => void toggleActive(rule)}
                                >
                                  {togglingId === rule.id ? (
                                    <Loader2Icon className="size-3.5 animate-spin" />
                                  ) : (
                                    <PowerIcon
                                      className={cn(
                                        "size-3.5",
                                        rule.active
                                          ? "text-emerald-600"
                                          : "text-muted-foreground",
                                      )}
                                    />
                                  )}
                                </Button>
                              </>
                            ) : null}
                            {canDelete ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Delete seasonal price"
                                aria-label={`Delete ${rule.name}`}
                                className="text-destructive hover:text-destructive"
                                onClick={() => setDeletingRule(rule)}
                              >
                                <Trash2Icon className="size-3.5" />
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={canManage || canDelete ? 7 : 6}>
                    <Empty className="border-0 py-8">
                      <EmptyTitle>No seasonal pricing rules</EmptyTitle>
                      <EmptyDescription>
                        {zoneFilter !== "all" || search
                          ? "Try clearing your zone or search filter."
                          : canManage
                            ? "Click Add seasonal price to set custom date-range fares for any zone."
                            : "No seasonal pricing rules are configured yet."}
                      </EmptyDescription>
                    </Empty>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {editingRule ? (
        <EditSeasonalPriceDialog
          rule={editingRule}
          baseFare={
            baseFareMap.get(
              `${editingRule.zoneId}:${editingRule.vehicleType}`,
            ) ?? null
          }
          onClose={() => setEditingRule(null)}
          onSaved={() => {
            setEditingRule(null)
            void mutate()
          }}
        />
      ) : null}

      <AlertDialog
        open={Boolean(deletingRule)}
        onOpenChange={(open) => {
          if (!open) setDeletingRule(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete seasonal price?</AlertDialogTitle>
            <AlertDialogDescription>
              {deletingRule
                ? `Remove "${deletingRule.name}" (${formatDateRangeLabel(
                    deletingRule.startDate,
                    deletingRule.endDate,
                  )}) for ${deletingRule.zoneName} (${
                    VEHICLE_LABELS[deletingRule.vehicleType]
                  }). Future quotes for those dates will fall back to the base zone fare.`
                : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              {deleting ? (
                <Loader2Icon className="mr-1.5 size-4 animate-spin" />
              ) : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function AddSeasonalPriceDialog({
  zones,
  baseFareMap,
  defaultZoneId,
  onCreated,
}: {
  zones: Zone[]
  baseFareMap: Map<string, number>
  defaultZoneId?: string
  onCreated: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [zoneId, setZoneId] = React.useState(defaultZoneId ?? "")
  const [name, setName] = React.useState("")
  const [startDate, setStartDate] = React.useState("")
  const [endDate, setEndDate] = React.useState("")
  const [prices, setPrices] = React.useState<Record<VehicleType, string>>({
    sedan: "",
    minivan: "",
  })
  const [submitting, setSubmitting] = React.useState(false)

  const zoneItems = React.useMemo(
    () => Object.fromEntries(zones.map((z) => [z.id, z.name])),
    [zones],
  )

  React.useEffect(() => {
    if (!open) return
    setZoneId(defaultZoneId ?? zones[0]?.id ?? "")
    setName("")
    setStartDate("")
    setEndDate("")
    setPrices({ sedan: "", minivan: "" })
  }, [open, defaultZoneId, zones])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!zoneId) {
      toast.error("Select a zone.")
      return
    }
    if (!name.trim()) {
      toast.error("Enter a season name (e.g. Summer Peak).")
      return
    }
    if (!startDate || !endDate) {
      toast.error("Select both start and end dates.")
      return
    }
    if (startDate > endDate) {
      toast.error("End date must be on or after start date.")
      return
    }

    const entries: { vehicleType: VehicleType; price: number }[] = []
    for (const vt of VEHICLE_TYPES) {
      const raw = prices[vt]?.trim()
      if (!raw) continue
      const parsed = Number(raw)
      if (!Number.isFinite(parsed) || parsed <= 0) {
        toast.error(`Enter a valid positive price for ${VEHICLE_LABELS[vt]}.`)
        return
      }
      entries.push({ vehicleType: vt, price: parsed })
    }

    if (entries.length === 0) {
      toast.error("Enter a seasonal price for at least one vehicle.")
      return
    }

    setSubmitting(true)
    try {
      await apiPost("/api/admin/seasonal-prices", {
        zoneId,
        name: name.trim(),
        startDate,
        endDate,
        active: true,
        entries,
      })
      toast.success(
        entries.length > 1
          ? `Added ${entries.length} seasonal prices for "${name.trim()}".`
          : `Added seasonal price "${name.trim()}".`,
      )
      setOpen(false)
      onCreated()
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not create seasonal price.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        className="h-9 shrink-0"
        disabled={zones.length === 0}
        onClick={() => setOpen(true)}
      >
        <PlusIcon className="mr-1.5 size-4" />
        Add seasonal price
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add seasonal price</DialogTitle>
            <DialogDescription>
              Set exact Airport ↔ Zone fares for a date range (Europe/Tirane
              pickup dates, inclusive). Leave a vehicle blank to keep its base
              fare.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="seasonal-zone">Zone</Label>
              <Select
                value={zoneId}
                onValueChange={(value) => {
                  if (value) setZoneId(value)
                }}
                items={zoneItems}
              >
                <SelectTrigger id="seasonal-zone" className="w-full">
                  <SelectValue placeholder="Select a zone" />
                </SelectTrigger>
                <SelectContent>
                  {zones.map((z) => (
                    <SelectItem key={z.id} value={z.id}>
                      {z.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="seasonal-name">Season name</Label>
              <Input
                id="seasonal-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Summer Peak, Christmas & New Year"
                maxLength={80}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="seasonal-start">Start date</Label>
                <Input
                  id="seasonal-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    if (!endDate || e.target.value > endDate) {
                      setEndDate(e.target.value)
                    }
                  }}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="seasonal-end">End date</Label>
                <Input
                  id="seasonal-end"
                  type="date"
                  min={startDate || undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {VEHICLE_TYPES.map((vt) => {
                const base = zoneId
                  ? (baseFareMap.get(`${zoneId}:${vt}`) ?? null)
                  : null
                return (
                  <div key={vt} className="flex flex-col gap-1.5">
                    <Label htmlFor={`seasonal-price-${vt}`}>
                      {VEHICLE_LABELS[vt]}
                    </Label>
                    <MoneyInput
                      id={`seasonal-price-${vt}`}
                      value={prices[vt]}
                      placeholder={base != null ? `Base ${base}` : "e.g. 210"}
                      onChange={(e) =>
                        setPrices((prev) => ({
                          ...prev,
                          [vt]: e.target.value,
                        }))
                      }
                    />
                    {base != null ? (
                      <p className="text-[11px] text-muted-foreground">
                        Current base: {formatMoney(base)}
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>

            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>
                Cancel
              </DialogClose>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2Icon className="mr-1.5 size-4 animate-spin" />
                ) : null}
                Save seasonal price
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}

function EditSeasonalPriceDialog({
  rule,
  baseFare,
  onClose,
  onSaved,
}: {
  rule: ZoneSeasonalPrice
  baseFare: number | null
  onClose: () => void
  onSaved: () => void
}) {
  const [name, setName] = React.useState(rule.name)
  const [startDate, setStartDate] = React.useState(rule.startDate)
  const [endDate, setEndDate] = React.useState(rule.endDate)
  const [price, setPrice] = React.useState(String(rule.price))
  const [saving, setSaving] = React.useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      toast.error("Season name is required.")
      return
    }
    if (!startDate || !endDate || startDate > endDate) {
      toast.error("End date must be on or after start date.")
      return
    }
    const parsed = Number(price)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      toast.error("Enter a valid positive seasonal price.")
      return
    }

    setSaving(true)
    try {
      await apiPatch("/api/admin/seasonal-prices", {
        id: rule.id,
        name: name.trim(),
        startDate,
        endDate,
        price: parsed,
      })
      toast.success("Seasonal price updated.")
      onSaved()
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update seasonal price.",
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit seasonal price</DialogTitle>
          <DialogDescription>
            {rule.zoneName} · {VEHICLE_LABELS[rule.vehicleType]}
            {baseFare != null ? ` (Base fare: ${formatMoney(baseFare)})` : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-seasonal-name">Season name</Label>
            <Input
              id="edit-seasonal-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-seasonal-start">Start date</Label>
              <Input
                id="edit-seasonal-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-seasonal-end">End date</Label>
              <Input
                id="edit-seasonal-end"
                type="date"
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-seasonal-price">Seasonal fare</Label>
            <MoneyInput
              id="edit-seasonal-price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2Icon className="mr-1.5 size-4 animate-spin" />
              ) : null}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
