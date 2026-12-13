"use client"

import * as React from "react"
import useSWR from "swr"
import { toast } from "sonner"
import {
  ArrowLeftRightIcon,
  CheckIcon,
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
import type { InterZoneFare, PricingRule, VehicleType, Zone } from "@/lib/types"
import { useAdminSession } from "@/hooks/use-admin-session"
import { PageHeader } from "@/components/admin/page-header"
import { AdminFilterSelectField } from "@/components/admin/filter-select-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Empty, EmptyDescription, EmptyTitle } from "@/components/ui/empty"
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
import { cn } from "@/lib/utils"
import { SeasonalPricingPanel } from "@/components/pricing/seasonal-pricing-panel"

const VEHICLE_TYPES = Object.keys(VEHICLE_LABELS) as VehicleType[]
const VEHICLE_ITEMS = Object.fromEntries(
  VEHICLE_TYPES.map((v) => [v, VEHICLE_LABELS[v]]),
)

/** Compact euro-prefixed numeric input for inline & dialog fare editing. */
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
        min="0"
        step="0.01"
        className={cn("pl-6 tabular-nums", className)}
        {...props}
      />
    </div>
  )
}

export function PricingView() {
  const { canDelete, isAdmin } = useAdminSession()
  const {
    data: zoneData,
    isLoading: zonesLoading,
    mutate: mutateZones,
  } = useSWR<{ zones: Zone[] }>("/api/admin/zones", fetcher)
  const zones = zoneData?.zones ?? []

  const [zoneFilter, setZoneFilter] = React.useState("all")
  const [vehicleFilter, setVehicleFilter] = React.useState<
    "all" | VehicleType
  >("all")
  const [ruleSearch, setRuleSearch] = React.useState("")

  const {
    data: allRulesData,
    isLoading: rulesLoading,
    mutate: mutateRules,
  } = useSWR<{ rules: PricingRule[] }>("/api/admin/pricing-rules", fetcher)
  const allRules = allRulesData?.rules ?? []

  // Per-zone rule counts so operators can see coverage at a glance.
  const ruleCountByZone = React.useMemo(() => {
    const counts = new Map<string, number>()
    for (const rule of allRules) {
      counts.set(rule.zoneId, (counts.get(rule.zoneId) ?? 0) + 1)
    }
    return counts
  }, [allRules])

  const filteredRules = React.useMemo(() => {
    const q = ruleSearch.trim().toLowerCase()
    return allRules.filter((rule) => {
      if (zoneFilter !== "all" && rule.zoneId !== zoneFilter) return false
      if (vehicleFilter !== "all" && rule.vehicleType !== vehicleFilter)
        return false
      if (q) {
        const hay = `${rule.zoneName} ${VEHICLE_LABELS[rule.vehicleType]}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allRules, zoneFilter, vehicleFilter, ruleSearch])

  const zoneFilterOptions = React.useMemo(
    () => [
      { value: "all", label: "All zones" },
      ...zones.map((z) => ({ value: z.id, label: z.name })),
    ],
    [zones],
  )

  const selectedZone = React.useMemo(
    () => zones.find((z) => z.id === zoneFilter) ?? null,
    [zones, zoneFilter],
  )

  const hasActiveRuleFilters =
    zoneFilter !== "all" ||
    vehicleFilter !== "all" ||
    ruleSearch.trim().length > 0

  return (
    <>
      <PageHeader
        title="Pricing"
        description={
          isAdmin
            ? "Manage service zones, Tirana Airport (TIA) corridor fares, and city-to-city rates"
            : "View service zones, Tirana Airport (TIA) corridor fares, and city-to-city rates"
        }
      />

      <div className="flex flex-col gap-5 p-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-4 md:p-6">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
          <ZonesPanel
            zones={zones}
            loading={zonesLoading}
            ruleCountByZone={ruleCountByZone}
            totalRulesCount={allRules.length}
            selectedZoneId={zoneFilter}
            onSelectZone={setZoneFilter}
            canManage={isAdmin}
            canDelete={canDelete}
            onChanged={() => {
              void mutateZones()
              void mutateRules()
            }}
          />

          <Card className="min-w-0 gap-0 py-0">
            <CardHeader className="flex-col items-stretch gap-3 border-b py-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base font-semibold">
                      Airport ↔ city fares
                    </CardTitle>
                    {selectedZone ? (
                      <Badge variant="secondary" className="font-medium">
                        {selectedZone.name}
                      </Badge>
                    ) : null}
                  </div>
                  <CardDescription className="mt-0.5 text-xs">
                    Base fare, per-km rate, and minimum fare per zone (TIA
                    corridor). Press Enter to save inline edits.
                  </CardDescription>
                </div>

                {isAdmin ? (
                  <AddRuleDialog
                    zones={zones}
                    existingRules={allRules}
                    defaultZoneId={zoneFilter !== "all" ? zoneFilter : ""}
                    onCreated={() => void mutateRules()}
                  />
                ) : null}
              </div>

              {/* Filter toolbar */}
              <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVehicleFilter("all")}
                    aria-pressed={vehicleFilter === "all"}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      vehicleFilter === "all"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    All vehicles
                  </button>
                  {VEHICLE_TYPES.map((vt) => (
                    <button
                      key={vt}
                      type="button"
                      onClick={() => setVehicleFilter(vt)}
                      aria-pressed={vehicleFilter === vt}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                        vehicleFilter === vt
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {VEHICLE_LABELS[vt]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative w-full sm:w-48">
                    <SearchIcon
                      aria-hidden
                      className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={ruleSearch}
                      onChange={(e) => setRuleSearch(e.target.value)}
                      placeholder="Filter fares…"
                      aria-label="Filter airport fares"
                      className="h-9 pl-8 pr-8 text-sm"
                    />
                    {ruleSearch ? (
                      <button
                        type="button"
                        onClick={() => setRuleSearch("")}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                      >
                        <XIcon className="size-3.5" />
                      </button>
                    ) : null}
                  </div>

                  {/* Mobile zone dropdown (sidebar is above, dropdown gives quick access) */}
                  <div className="lg:hidden">
                    <AdminFilterSelectField
                      label="Zone"
                      value={zoneFilter}
                      onChange={setZoneFilter}
                      options={zoneFilterOptions}
                      icon={MapPinIcon}
                      className="w-full sm:w-48"
                    />
                  </div>
                </div>
              </div>

              {hasActiveRuleFilters ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
                  <span>
                    Showing{" "}
                    <strong className="font-semibold text-foreground tabular-nums">
                      {filteredRules.length}
                    </strong>{" "}
                    of{" "}
                    <span className="tabular-nums">{allRules.length}</span>{" "}
                    rules
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setZoneFilter("all")
                      setVehicleFilter("all")
                      setRuleSearch("")
                    }}
                    className="font-medium text-primary hover:underline"
                  >
                    Clear filters
                  </button>
                </div>
              ) : null}
            </CardHeader>

            <CardContent className="p-0">
              {/* Mobile cards */}
              <div className="divide-y md:hidden">
                {rulesLoading ? (
                  <div className="flex flex-col gap-3 p-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-24 w-full rounded-lg" />
                    ))}
                  </div>
                ) : filteredRules.length > 0 ? (
                  filteredRules.map((rule) => (
                    <RuleMobileCard
                      key={rule.id}
                      rule={rule}
                      canManage={isAdmin}
                      canDelete={canDelete}
                      onSaved={() => void mutateRules()}
                    />
                  ))
                ) : (
                  <Empty className="py-10">
                    <EmptyTitle>
                      {hasActiveRuleFilters
                        ? "No matching fare rules"
                        : "No pricing rules"}
                    </EmptyTitle>
                    <EmptyDescription>
                      {hasActiveRuleFilters
                        ? "Try clearing your zone, vehicle, or search filter."
                        : isAdmin
                          ? "Add a rule to define fares for this zone."
                          : "No fare rules are configured yet."}
                    </EmptyDescription>
                  </Empty>
                )}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="pl-4">Zone</TableHead>
                      <TableHead>Vehicle</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      {isAdmin ? (
                        <TableHead className="w-28 pr-4 text-right">
                          Actions
                        </TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rulesLoading ? (
                      Array.from({ length: 4 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell colSpan={isAdmin ? 4 : 3} className="pl-4">
                            <Skeleton className="h-8 w-full" />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : filteredRules.length > 0 ? (
                      filteredRules.map((rule) => (
                        <RuleRow
                          key={rule.id}
                          rule={rule}
                          canManage={isAdmin}
                          canDelete={canDelete}
                          onSaved={() => void mutateRules()}
                        />
                      ))
                    ) : (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={isAdmin ? 4 : 3}>
                          <Empty className="py-10">
                            <EmptyTitle>
                              {hasActiveRuleFilters
                                ? "No matching fare rules"
                                : "No pricing rules"}
                            </EmptyTitle>
                            <EmptyDescription>
                              {hasActiveRuleFilters
                                ? "Try clearing your zone, vehicle, or search filter."
                                : isAdmin
                                  ? "Add a rule to define fares for this zone."
                                  : "No fare rules are configured yet."}
                            </EmptyDescription>
                          </Empty>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>

        <SeasonalPricingPanel
          zones={zones}
          baseRules={allRules}
          selectedZoneId={zoneFilter}
          canManage={isAdmin}
          canDelete={canDelete}
        />

        <CityCorridorsPanel
          zones={zones}
          canManage={isAdmin}
          canDelete={canDelete}
        />
      </div>
    </>
  )
}

function ZonesPanel({
  zones,
  loading,
  ruleCountByZone,
  totalRulesCount,
  selectedZoneId,
  onSelectZone,
  canManage,
  canDelete,
  onChanged,
}: {
  zones: Zone[]
  loading: boolean
  ruleCountByZone: Map<string, number>
  totalRulesCount: number
  selectedZoneId: string
  onSelectZone: (zoneId: string) => void
  canManage: boolean
  canDelete: boolean
  onChanged: () => void
}) {
  const [search, setSearch] = React.useState("")
  const [name, setName] = React.useState("")
  const [pending, setPending] = React.useState(false)
  const [editing, setEditing] = React.useState<Zone | null>(null)
  const [editName, setEditName] = React.useState("")
  const [editPending, setEditPending] = React.useState(false)
  const [deleteZone, setDeleteZone] = React.useState<Zone | null>(null)
  const [deletePending, setDeletePending] = React.useState(false)

  const filteredZones = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return zones
    return zones.filter((z) => z.name.toLowerCase().includes(q))
  }, [zones, search])

  async function addZone(e?: React.FormEvent) {
    e?.preventDefault()
    if (!name.trim()) {
      toast.error("Zone name is required.")
      return
    }
    setPending(true)
    try {
      await apiPost("/api/admin/zones", {
        name: name.trim(),
      })
      toast.success(
        `Zone "${name.trim()}" added with default vehicle fares. Adjust them on the right.`,
      )
      setName("")
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  function startEdit(zone: Zone, event: React.MouseEvent) {
    event.stopPropagation()
    setEditing(zone)
    setEditName(zone.name)
  }

  async function saveEdit(e?: React.FormEvent) {
    e?.preventDefault()
    if (!editing) return
    if (!editName.trim()) {
      toast.error("Zone name is required.")
      return
    }
    setEditPending(true)
    try {
      await apiPatch(`/api/admin/zones/${editing.id}`, {
        name: editName.trim(),
      })
      toast.success("Zone renamed.")
      setEditing(null)
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setEditPending(false)
    }
  }

  async function confirmDelete() {
    if (!deleteZone) return
    setDeletePending(true)
    try {
      await apiDelete(`/api/admin/zones/${deleteZone.id}`)
      toast.success(`Zone "${deleteZone.name}" deleted.`)
      if (selectedZoneId === deleteZone.id) onSelectZone("all")
      setDeleteZone(null)
      onChanged()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <Card className="h-fit gap-0 py-0 lg:sticky lg:top-6">
      <CardHeader className="gap-3 border-b py-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold">
              Service zones
            </CardTitle>
            <CardDescription className="text-xs">
              {loading
                ? "Loading zones…"
                : `${zones.length} ${zones.length === 1 ? "zone" : "zones"} defined`}
            </CardDescription>
          </div>
          {!loading ? (
            <Badge variant="outline" className="tabular-nums">
              {zones.length}
            </Badge>
          ) : null}
        </div>

        {zones.length > 5 ? (
          <div className="relative">
            <SearchIcon
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search zones…"
              aria-label="Search service zones"
              className="h-9 pl-8 pr-8 text-sm"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear zone search"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              >
                <XIcon className="size-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="p-0">
        {loading ? (
          <div className="flex flex-col gap-2 p-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-lg" />
            ))}
          </div>
        ) : (
          <ul className="max-h-[26rem] divide-y overflow-y-auto">
            <li>
              <button
                type="button"
                aria-current={selectedZoneId === "all" ? "true" : undefined}
                onClick={() => onSelectZone("all")}
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  selectedZoneId === "all" && "bg-primary/[0.07]",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-lg",
                    selectedZoneId === "all"
                      ? "bg-primary text-primary-foreground"
                      : "bg-accent text-accent-foreground",
                  )}
                >
                  <MapPinIcon className="size-4" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span
                    className={cn(
                      "truncate text-sm",
                      selectedZoneId === "all"
                        ? "font-semibold text-foreground"
                        : "font-medium",
                    )}
                  >
                    All zones
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Show every airport fare rule
                  </span>
                </div>
                <Badge
                  variant={selectedZoneId === "all" ? "default" : "secondary"}
                  className="shrink-0 tabular-nums"
                >
                  {totalRulesCount}
                </Badge>
              </button>
            </li>

            {filteredZones.map((z) => {
              const isSelected = selectedZoneId === z.id
              const count = ruleCountByZone.get(z.id) ?? 0
              return (
                <li
                  key={z.id}
                  className={cn(
                    "group flex items-center gap-1 pr-2 transition-colors hover:bg-muted/50",
                    isSelected && "bg-primary/[0.07]",
                  )}
                >
                  <button
                    type="button"
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => onSelectZone(z.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "bg-accent text-accent-foreground",
                      )}
                    >
                      <MapPinIcon className="size-4" aria-hidden />
                    </span>
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-sm",
                        isSelected
                          ? "font-semibold text-foreground"
                          : "font-medium",
                      )}
                    >
                      {z.name}
                    </span>
                    <span
                      className="text-xs text-muted-foreground tabular-nums"
                      title={`${count} pricing ${count === 1 ? "rule" : "rules"}`}
                    >
                      {count}
                    </span>
                  </button>

                  {canManage || canDelete ? (
                    <div className="flex shrink-0 items-center gap-0.5">
                      {canManage ? (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={(e) => startEdit(z, e)}
                          aria-label={`Rename ${z.name}`}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <PencilIcon className="size-3.5" />
                        </Button>
                      ) : null}
                      {canDelete ? (
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation()
                            setDeleteZone(z)
                          }}
                          aria-label={`Delete ${z.name}`}
                        >
                          <Trash2Icon className="size-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              )
            })}

            {filteredZones.length === 0 ? (
              <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                {search ? `No zones match "${search}".` : "No zones yet."}
              </li>
            ) : null}
          </ul>
        )}
      </CardContent>

      {canManage ? (
        <form
          onSubmit={(e) => void addZone(e)}
          className="flex flex-col gap-2.5 border-t bg-muted/30 p-4"
        >
          <Label
            htmlFor="new-zone-name"
            className="text-xs font-medium text-muted-foreground"
          >
            Add new zone
          </Label>
          <div className="flex gap-2">
            <Input
              id="new-zone-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Himarë"
              disabled={pending}
              className="h-9 flex-1 bg-background"
            />
            <Button
              type="submit"
              disabled={pending || !name.trim()}
              size="sm"
              className="h-9 shrink-0"
            >
              {pending ? (
                <Loader2Icon
                  className="size-4 animate-spin"
                  data-icon="inline-start"
                />
              ) : (
                <PlusIcon data-icon="inline-start" />
              )}
              Add
            </Button>
          </div>
        </form>
      ) : null}

      <Dialog open={editing != null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={(e) => void saveEdit(e)}>
            <DialogHeader>
              <DialogTitle>Rename zone</DialogTitle>
              <DialogDescription>
                Update the display name for this service zone.
              </DialogDescription>
            </DialogHeader>
            <div className="my-4 flex flex-col gap-1.5">
              <Label
                htmlFor="edit-zone-name"
                className="text-xs text-muted-foreground"
              >
                Zone name
              </Label>
              <Input
                id="edit-zone-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                autoFocus
                disabled={editPending}
              />
            </div>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>
                Cancel
              </DialogClose>
              <Button
                type="submit"
                disabled={editPending || !editName.trim()}
              >
                {editPending ? (
                  <>
                    <Loader2Icon
                      className="size-4 animate-spin"
                      data-icon="inline-start"
                    />
                    Saving…
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleteZone != null}
        onOpenChange={(o) => !o && setDeleteZone(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete zone?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes{" "}
              <span className="font-medium text-foreground">
                {deleteZone?.name}
              </span>{" "}
              and all of its pricing rules. Existing bookings stay, but lose
              this zone link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep zone</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePending}
              onClick={() => void confirmDelete()}
            >
              {deletePending ? "Deleting…" : "Delete zone"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function RuleMobileCard({
  rule,
  canManage,
  canDelete,
  onSaved,
}: {
  rule: PricingRule
  canManage: boolean
  canDelete: boolean
  onSaved: () => void
}) {
  const [editing, setEditing] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deletePending, setDeletePending] = React.useState(false)
  const effectivePrice = Math.max(rule.baseFare, rule.minFare)
  const [priceInput, setPriceInput] = React.useState(String(effectivePrice))

  function startEdit() {
    setPriceInput(String(effectivePrice))
    setEditing(true)
  }

  async function save(e?: React.FormEvent) {
    e?.preventDefault()
    const price = Number(priceInput)

    if (!(price > 0)) {
      toast.error("Price must be a positive number.")
      return
    }

    setPending(true)
    try {
      const res = await apiPatch<RuleSyncResponse>("/api/admin/pricing-rules", {
        id: rule.id,
        baseFare: price,
        minFare: price,
      })
      toast.success(formatRuleSavedToast("Pricing rule updated.", res))
      setEditing(false)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  async function remove() {
    setDeletePending(true)
    try {
      await apiDelete("/api/admin/pricing-rules", { id: rule.id })
      toast.success("Pricing rule deleted.")
      setDeleteOpen(false)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 p-4 transition-colors",
        editing && "bg-primary/[0.04]",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-semibold">{rule.zoneName}</p>
        <Badge variant="secondary" className="shrink-0 font-normal">
          {VEHICLE_LABELS[rule.vehicleType]}
        </Badge>
      </div>

      {editing ? (
        <form onSubmit={(e) => void save(e)} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Label className="text-[11px] text-muted-foreground">Price</Label>
            <MoneyInput
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              disabled={pending}
              className="h-10"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 flex-1 touch-manipulation"
              onClick={() => setEditing(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 flex-1 touch-manipulation"
              disabled={pending}
            >
              {pending ? (
                <>
                  <Loader2Icon
                    className="size-4 animate-spin"
                    data-icon="inline-start"
                  />
                  Saving…
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <span className="text-xs text-muted-foreground">Price</span>
            <span className="font-semibold tabular-nums">
              {formatMoney(effectivePrice, rule.currency)}
            </span>
          </div>

          {canManage || canDelete ? (
            <div className="flex gap-2">
              {canManage ? (
                <Button
                  variant="outline"
                  className="h-10 flex-1 touch-manipulation"
                  onClick={startEdit}
                >
                  <PencilIcon data-icon="inline-start" />
                  Edit price
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  variant="outline"
                  className="h-10 touch-manipulation text-destructive hover:text-destructive"
                  onClick={() => setDeleteOpen(true)}
                  aria-label={`Delete ${rule.zoneName} ${VEHICLE_LABELS[rule.vehicleType]} rule`}
                >
                  <Trash2Icon />
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete pricing rule?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove the {VEHICLE_LABELS[rule.vehicleType]} rule for{" "}
              {rule.zoneName}?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep rule</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePending}
              onClick={(e) => {
                e.preventDefault()
                void remove()
              }}
            >
              {deletePending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

type RuleSyncResponse = {
  sync?: {
    syncedDestinationSlugs?: string[]
    syncedDestinationRows?: number
    syncedTransferSlugs?: string[]
    syncedTransferRows?: number
  } | null
}

function formatRuleSavedToast(baseMessage: string, res?: RuleSyncResponse) {
  const sync = res?.sync
  if (!sync) return baseMessage
  const parts: string[] = []
  const destCount = sync.syncedDestinationSlugs?.length ?? 0
  const destRows = sync.syncedDestinationRows ?? 0
  const transferCount = sync.syncedTransferSlugs?.length ?? 0
  const transferRows = sync.syncedTransferRows ?? 0
  if (destCount > 0) {
    parts.push(
      `${destCount} destination${destCount === 1 ? "" : "s"} (${destRows} locale${destRows === 1 ? "" : "s"})`,
    )
  }
  if (transferCount > 0) {
    parts.push(
      `${transferCount} transfer${transferCount === 1 ? "" : "s"} (${transferRows} locale${transferRows === 1 ? "" : "s"})`,
    )
  }
  return parts.length > 0
    ? `${baseMessage} Synced to ${parts.join(" & ")}.`
    : baseMessage
}

function RuleRow({
  rule,
  canManage,
  canDelete,
  onSaved,
}: {
  rule: PricingRule
  canManage: boolean
  canDelete: boolean
  onSaved: () => void
}) {
  const [editing, setEditing] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deletePending, setDeletePending] = React.useState(false)
  const effectivePrice = Math.max(rule.baseFare, rule.minFare)
  const [priceInput, setPriceInput] = React.useState(String(effectivePrice))

  function startEdit() {
    setPriceInput(String(effectivePrice))
    setEditing(true)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault()
      void save()
    } else if (e.key === "Escape") {
      e.preventDefault()
      setEditing(false)
    }
  }

  async function save() {
    const price = Number(priceInput)

    if (!(price > 0)) {
      toast.error("Price must be a positive number.")
      return
    }

    setPending(true)
    try {
      const res = await apiPatch<RuleSyncResponse>("/api/admin/pricing-rules", {
        id: rule.id,
        baseFare: price,
        minFare: price,
      })
      toast.success(formatRuleSavedToast("Pricing rule updated.", res))
      setEditing(false)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  async function remove() {
    setDeletePending(true)
    try {
      await apiDelete("/api/admin/pricing-rules", { id: rule.id })
      toast.success("Pricing rule deleted.")
      setDeleteOpen(false)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setDeletePending(false)
    }
  }

  if (editing) {
    return (
      <TableRow className="bg-primary/[0.04] hover:bg-primary/[0.04]">
        <TableCell className="pl-4 font-medium">{rule.zoneName}</TableCell>
        <TableCell>
          <Badge variant="secondary" className="font-normal">
            {VEHICLE_LABELS[rule.vehicleType]}
          </Badge>
        </TableCell>
        <TableCell className="text-right">
          <MoneyInput
            value={priceInput}
            onChange={(e) => setPriceInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={pending}
            autoFocus
            aria-label="Price"
            className="ml-auto h-8 w-28 text-right"
          />
        </TableCell>
        <TableCell className="pr-4">
          <div className="flex items-center justify-end gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              onClick={() => setEditing(false)}
              disabled={pending}
              aria-label="Cancel edit"
            >
              <XIcon />
            </Button>
            <Button
              size="icon-sm"
              onClick={() => void save()}
              disabled={pending}
              aria-label="Save changes"
            >
              {pending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <CheckIcon />
              )}
            </Button>
          </div>
        </TableCell>
      </TableRow>
    )
  }

  return (
    <>
      <TableRow>
        <TableCell className="pl-4 font-medium">{rule.zoneName}</TableCell>
        <TableCell>
          <Badge variant="secondary" className="font-normal">
            {VEHICLE_LABELS[rule.vehicleType]}
          </Badge>
        </TableCell>
        <TableCell className="text-right font-medium tabular-nums">
          {formatMoney(effectivePrice, rule.currency)}
        </TableCell>
        {canManage || canDelete ? (
          <TableCell className="pr-4 text-right">
            <div className="flex items-center justify-end gap-0.5">
              {canManage ? (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={startEdit}
                  aria-label={`Edit ${rule.zoneName} ${VEHICLE_LABELS[rule.vehicleType]} rule`}
                >
                  <PencilIcon />
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => setDeleteOpen(true)}
                  aria-label={`Delete ${rule.zoneName} ${VEHICLE_LABELS[rule.vehicleType]} rule`}
                >
                  <Trash2Icon />
                </Button>
              ) : null}
            </div>
          </TableCell>
        ) : null}
      </TableRow>
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete pricing rule?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove the {VEHICLE_LABELS[rule.vehicleType]} fare for{" "}
              {rule.zoneName}. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep rule</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePending}
              onClick={() => void remove()}
            >
              {deletePending ? "Deleting…" : "Delete rule"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function AddRuleDialog({
  zones,
  existingRules,
  defaultZoneId,
  onCreated,
}: {
  zones: Zone[]
  existingRules: PricingRule[]
  defaultZoneId: string
  onCreated: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [zoneId, setZoneId] = React.useState(defaultZoneId)
  const [sedanPrice, setSedanPrice] = React.useState("")
  const [minivanPrice, setMinivanPrice] = React.useState("")
  const [pending, setPending] = React.useState(false)

  const zoneOptions = React.useMemo(
    () => zones.map((z) => ({ value: z.id, label: z.name })),
    [zones],
  )

  const existingByVehicle = React.useMemo(() => {
    const map: Partial<Record<VehicleType, PricingRule>> = {}
    if (!zoneId) return map
    for (const r of existingRules) {
      if (r.zoneId === zoneId) map[r.vehicleType] = r
    }
    return map
  }, [existingRules, zoneId])

  function reset() {
    setZoneId(defaultZoneId)
    setSedanPrice("")
    setMinivanPrice("")
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (!zoneId) {
      toast.error("Please select a zone.")
      return
    }

    const toCreate: { vehicleType: VehicleType; price: number }[] = []
    if (!existingByVehicle.sedan && sedanPrice.trim() !== "") {
      const price = Number(sedanPrice)
      if (!(price > 0)) {
        toast.error("Sedan price must be a positive number.")
        return
      }
      toCreate.push({ vehicleType: "sedan", price })
    }
    if (!existingByVehicle.minivan && minivanPrice.trim() !== "") {
      const price = Number(minivanPrice)
      if (!(price > 0)) {
        toast.error("Minivan price must be a positive number.")
        return
      }
      toCreate.push({ vehicleType: "minivan", price })
    }

    if (toCreate.length === 0) {
      toast.error("Enter a price for Sedan, Minivan, or both.")
      return
    }

    setPending(true)
    try {
      let lastRes: RuleSyncResponse | undefined
      const created: VehicleType[] = []
      const errors: string[] = []

      for (const item of toCreate) {
        try {
          lastRes = await apiPost<RuleSyncResponse>("/api/admin/pricing-rules", {
            zoneId,
            vehicleType: item.vehicleType,
            baseFare: item.price,
            minFare: item.price,
          })
          created.push(item.vehicleType)
        } catch (err) {
          errors.push(
            `${VEHICLE_LABELS[item.vehicleType]}: ${(err as Error).message}`,
          )
        }
      }

      if (created.length > 0) {
        const label = created.map((v) => VEHICLE_LABELS[v]).join(" & ")
        toast.success(
          formatRuleSavedToast(`Added ${label} pricing rule.`, lastRes),
        )
        onCreated()
      }
      if (errors.length > 0) {
        toast.error(errors.join(" · "))
      } else {
        setOpen(false)
        reset()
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
        if (o) setZoneId(defaultZoneId)
        else reset()
      }}
    >
      <Button
        size="sm"
        className="h-9 w-full shrink-0 touch-manipulation sm:w-auto"
        onClick={() => {
          setZoneId(defaultZoneId)
          setOpen(true)
        }}
      >
        <PlusIcon data-icon="inline-start" />
        Add rule
      </Button>
      <DialogContent className="overflow-visible sm:max-w-md">
        <form onSubmit={(e) => void submit(e)}>
          <DialogHeader>
            <DialogTitle>Add pricing rule</DialogTitle>
            <DialogDescription>
              Define Tirana Airport (TIA) fares for Sedan, Minivan, or both at
              once.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4 flex flex-col gap-4">
            <AdminFilterSelectField
              label="Zone"
              icon={MapPinIcon}
              value={zoneId}
              onChange={(value) => setZoneId(value)}
              options={zoneOptions}
              allowClear={false}
              searchable
              searchPlaceholder="Search zone…"
              placeholder="Select zone"
              emptyMessage="No zones available."
              disabled={pending}
            />
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="add-rule-sedan-price"
                  className="text-xs text-muted-foreground"
                >
                  Sedan price
                </Label>
                <MoneyInput
                  id="add-rule-sedan-price"
                  value={sedanPrice}
                  onChange={(e) => setSedanPrice(e.target.value)}
                  placeholder={
                    existingByVehicle.sedan
                      ? `Set (${formatMoney(Math.max(existingByVehicle.sedan.baseFare, existingByVehicle.sedan.minFare), existingByVehicle.sedan.currency)})`
                      : "e.g. 40"
                  }
                  disabled={pending || Boolean(existingByVehicle.sedan)}
                />
                {existingByVehicle.sedan ? (
                  <p className="text-[11px] text-muted-foreground">
                    Already set (
                    {formatMoney(
                      Math.max(
                        existingByVehicle.sedan.baseFare,
                        existingByVehicle.sedan.minFare,
                      ),
                      existingByVehicle.sedan.currency,
                    )}
                    )
                  </p>
                ) : null}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="add-rule-minivan-price"
                  className="text-xs text-muted-foreground"
                >
                  Minivan price
                </Label>
                <MoneyInput
                  id="add-rule-minivan-price"
                  value={minivanPrice}
                  onChange={(e) => setMinivanPrice(e.target.value)}
                  placeholder={
                    existingByVehicle.minivan
                      ? `Set (${formatMoney(Math.max(existingByVehicle.minivan.baseFare, existingByVehicle.minivan.minFare), existingByVehicle.minivan.currency)})`
                      : "e.g. 60"
                  }
                  disabled={pending || Boolean(existingByVehicle.minivan)}
                />
                {existingByVehicle.minivan ? (
                  <p className="text-[11px] text-muted-foreground">
                    Already set (
                    {formatMoney(
                      Math.max(
                        existingByVehicle.minivan.baseFare,
                        existingByVehicle.minivan.minFare,
                      ),
                      existingByVehicle.minivan.currency,
                    )}
                    )
                  </p>
                ) : null}
              </div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={
                pending ||
                (Boolean(existingByVehicle.sedan) &&
                  Boolean(existingByVehicle.minivan))
              }
            >
              {pending ? (
                <>
                  <Loader2Icon
                    className="size-4 animate-spin"
                    data-icon="inline-start"
                  />
                  Adding…
                </>
              ) : (
                "Add rule"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CityCorridorsPanel({
  zones,
  canManage,
  canDelete,
}: {
  zones: Zone[]
  canManage: boolean
  canDelete: boolean
}) {
  const { data, isLoading, mutate } = useSWR<{ fares: InterZoneFare[] }>(
    "/api/admin/inter-zone-fares",
    fetcher,
  )
  const fares = data?.fares ?? []
  const [search, setSearch] = React.useState("")
  const [vehicleFilter, setVehicleFilter] = React.useState<"all" | VehicleType>(
    "all",
  )

  const activeCount = React.useMemo(
    () => fares.filter((f) => f.active).length,
    [fares],
  )

  const filteredFares = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return fares.filter((f) => {
      if (vehicleFilter !== "all" && f.vehicleType !== vehicleFilter) {
        return false
      }
      if (!q) return true
      return `${f.zoneAName} ${f.zoneBName} ${VEHICLE_LABELS[f.vehicleType]}`
        .toLowerCase()
        .includes(q)
    })
  }, [fares, search, vehicleFilter])

  const hasActiveFilters = search.trim().length > 0 || vehicleFilter !== "all"

  return (
    <Card className="min-w-0 gap-0 py-0">
      <CardHeader className="flex-col items-stretch gap-3 border-b py-4">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base font-semibold">
                City corridors
              </CardTitle>
              {!isLoading && fares.length > 0 ? (
                <Badge variant="outline" className="tabular-nums">
                  {activeCount}/{fares.length} active
                </Badge>
              ) : null}
            </div>
            <CardDescription className="mt-0.5 text-xs">
              Symmetric city ↔ city fares (e.g. Sarandë ↔ Tirana City). Separate
              from airport pricing.
            </CardDescription>
          </div>

          {canManage ? (
            <AddCorridorDialog
              zones={zones}
              existingFares={fares}
              onCreated={() => void mutate()}
            />
          ) : null}
        </div>

        {fares.length > 0 ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVehicleFilter("all")}
                aria-pressed={vehicleFilter === "all"}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  vehicleFilter === "all"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                All vehicles
              </button>
              {VEHICLE_TYPES.map((vt) => (
                <button
                  key={vt}
                  type="button"
                  onClick={() => setVehicleFilter(vt)}
                  aria-pressed={vehicleFilter === vt}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    vehicleFilter === vt
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {VEHICLE_LABELS[vt]}
                </button>
              ))}
            </div>

            {fares.length > 4 ? (
              <div className="relative w-full sm:w-52">
                <SearchIcon
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter corridors…"
                  aria-label="Filter city corridors"
                  className="h-9 pl-8 pr-8 text-sm"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear corridor search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-3.5" />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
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
          ) : filteredFares.length > 0 ? (
            filteredFares.map((fare) => (
              <CorridorMobileCard
                key={fare.id}
                fare={fare}
                canManage={canManage}
                canDelete={canDelete}
                onSaved={() => void mutate()}
              />
            ))
          ) : (
            <Empty className="py-10">
              <EmptyTitle>
                {hasActiveFilters ? "No matching corridors" : "No city corridors"}
              </EmptyTitle>
              <EmptyDescription>
                {hasActiveFilters
                  ? "Try clearing your vehicle or search filter."
                  : canManage
                    ? "Add a corridor to sell city-to-city transfers."
                    : "No city corridor fares yet."}
              </EmptyDescription>
            </Empty>
          )}
        </div>

        {/* Desktop table */}
        <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">Route</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Status</TableHead>
                {canManage ? (
                  <TableHead className="w-36 pr-4 text-right">
                    Actions
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={canManage ? 5 : 4} className="pl-4">
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredFares.length > 0 ? (
                filteredFares.map((fare) => (
                  <CorridorRow
                    key={fare.id}
                    fare={fare}
                    canManage={canManage}
                    canDelete={canDelete}
                    onSaved={() => void mutate()}
                  />
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={canManage ? 5 : 4}>
                    <Empty className="py-10">
                      <EmptyTitle>
                        {hasActiveFilters
                          ? "No matching corridors"
                          : "No city corridors"}
                      </EmptyTitle>
                      <EmptyDescription>
                        {hasActiveFilters
                          ? "Try clearing your vehicle or search filter."
                          : canManage
                            ? "Add Sarandë ↔ Tirana City (or other pairs) to enable booking."
                            : "No city corridor fares yet."}
                      </EmptyDescription>
                    </Empty>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

function CorridorRow({
  fare,
  canManage,
  canDelete,
  onSaved,
}: {
  fare: InterZoneFare
  canManage: boolean
  canDelete: boolean
  onSaved: () => void
}) {
  const effectivePrice = Math.max(fare.baseFare, fare.minFare)
  const [editing, setEditing] = React.useState(false)
  const [priceInput, setPriceInput] = React.useState(String(effectivePrice))
  const [pending, setPending] = React.useState(false)
  const [toggling, setToggling] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deletePending, setDeletePending] = React.useState(false)

  React.useEffect(() => {
    setPriceInput(String(effectivePrice))
  }, [effectivePrice])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault()
      void save()
    } else if (e.key === "Escape") {
      e.preventDefault()
      setPriceInput(String(effectivePrice))
      setEditing(false)
    }
  }

  async function save() {
    const price = Number(priceInput)
    if (!(price > 0)) {
      toast.error("Price must be a positive number.")
      return
    }
    setPending(true)
    try {
      await apiPatch("/api/admin/inter-zone-fares", {
        id: fare.id,
        baseFare: price,
        minFare: price,
      })
      toast.success("Corridor fare updated.")
      setEditing(false)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  async function toggleActive() {
    setToggling(true)
    try {
      await apiPatch("/api/admin/inter-zone-fares", {
        id: fare.id,
        active: !fare.active,
      })
      toast.success(
        fare.active ? "Corridor deactivated." : "Corridor activated.",
      )
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setToggling(false)
    }
  }

  async function remove() {
    setDeletePending(true)
    try {
      await apiDelete("/api/admin/inter-zone-fares", { id: fare.id })
      toast.success("Corridor deleted.")
      setDeleteOpen(false)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setDeletePending(false)
    }
  }

  const routeLabel = `${fare.zoneAName} ↔ ${fare.zoneBName}`

  return (
    <>
      <TableRow
        className={cn(
          editing && "bg-primary/[0.04] hover:bg-primary/[0.04]",
          !fare.active && !editing && "opacity-70",
        )}
      >
        <TableCell className="pl-4 font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span>{fare.zoneAName}</span>
            <ArrowLeftRightIcon
              aria-hidden
              className="size-3.5 text-muted-foreground"
            />
            <span>{fare.zoneBName}</span>
          </span>
        </TableCell>
        <TableCell>
          <Badge variant="secondary" className="font-normal">
            {VEHICLE_LABELS[fare.vehicleType]}
          </Badge>
        </TableCell>
        <TableCell className="text-right font-medium tabular-nums">
          {editing ? (
            <MoneyInput
              className="ml-auto h-8 w-28 text-right"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={pending}
              autoFocus
              aria-label="Corridor price"
            />
          ) : (
            formatMoney(effectivePrice, fare.currency)
          )}
        </TableCell>
        <TableCell>
          <Badge variant={fare.active ? "default" : "secondary"}>
            {fare.active ? "Active" : "Paused"}
          </Badge>
        </TableCell>
        {canManage ? (
          <TableCell className="pr-4 text-right">
            <div className="flex items-center justify-end gap-1">
              {editing ? (
                <>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => {
                      setPriceInput(String(effectivePrice))
                      setEditing(false)
                    }}
                    disabled={pending}
                    aria-label="Cancel edit"
                  >
                    <XIcon className="size-4" />
                  </Button>
                  <Button
                    size="icon-sm"
                    onClick={() => void save()}
                    disabled={pending}
                    aria-label="Save corridor fare"
                  >
                    {pending ? (
                      <Loader2Icon className="size-4 animate-spin" />
                    ) : (
                      <CheckIcon className="size-4" />
                    )}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => setEditing(true)}
                    aria-label={`Edit ${routeLabel} ${VEHICLE_LABELS[fare.vehicleType]} fare`}
                  >
                    <PencilIcon className="size-4" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    disabled={toggling}
                    onClick={() => void toggleActive()}
                    aria-label={
                      fare.active
                        ? `Pause ${routeLabel}`
                        : `Activate ${routeLabel}`
                    }
                    title={fare.active ? "Pause corridor" : "Activate corridor"}
                    className={
                      fare.active
                        ? "text-muted-foreground hover:text-foreground"
                        : "text-primary hover:text-primary"
                    }
                  >
                    {toggling ? (
                      <Loader2Icon className="size-4 animate-spin" />
                    ) : (
                      <PowerIcon className="size-4" />
                    )}
                  </Button>
                  {canDelete ? (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setDeleteOpen(true)}
                      aria-label={`Delete ${routeLabel} ${VEHICLE_LABELS[fare.vehicleType]}`}
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          </TableCell>
        ) : null}
      </TableRow>
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete corridor?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove {routeLabel} ({VEHICLE_LABELS[fare.vehicleType]}). This
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep corridor</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePending}
              onClick={() => void remove()}
            >
              {deletePending ? "Deleting…" : "Delete corridor"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function CorridorMobileCard({
  fare,
  canManage,
  canDelete,
  onSaved,
}: {
  fare: InterZoneFare
  canManage: boolean
  canDelete: boolean
  onSaved: () => void
}) {
  const effectivePrice = Math.max(fare.baseFare, fare.minFare)
  const [editing, setEditing] = React.useState(false)
  const [priceInput, setPriceInput] = React.useState(String(effectivePrice))
  const [pending, setPending] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deletePending, setDeletePending] = React.useState(false)

  function startEdit() {
    setPriceInput(String(effectivePrice))
    setEditing(true)
  }

  async function save(e?: React.FormEvent) {
    e?.preventDefault()
    const price = Number(priceInput)
    if (!(price > 0)) {
      toast.error("Price must be a positive number.")
      return
    }
    setPending(true)
    try {
      await apiPatch("/api/admin/inter-zone-fares", {
        id: fare.id,
        baseFare: price,
        minFare: price,
      })
      toast.success("Corridor fare updated.")
      setEditing(false)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  async function toggleActive() {
    setPending(true)
    try {
      await apiPatch("/api/admin/inter-zone-fares", {
        id: fare.id,
        active: !fare.active,
      })
      toast.success(
        fare.active ? "Corridor deactivated." : "Corridor activated.",
      )
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  async function remove() {
    setDeletePending(true)
    try {
      await apiDelete("/api/admin/inter-zone-fares", { id: fare.id })
      toast.success("Corridor deleted.")
      setDeleteOpen(false)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setDeletePending(false)
    }
  }

  const routeLabel = `${fare.zoneAName} ↔ ${fare.zoneBName}`

  return (
    <div
      className={cn(
        "flex flex-col gap-3 p-4 transition-colors",
        editing && "bg-primary/[0.04]",
        !fare.active && !editing && "opacity-75",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{routeLabel}</p>
          <Badge variant="secondary" className="mt-1 font-normal">
            {VEHICLE_LABELS[fare.vehicleType]}
          </Badge>
        </div>
        <Badge variant={fare.active ? "default" : "secondary"}>
          {fare.active ? "Active" : "Paused"}
        </Badge>
      </div>

      {editing ? (
        <form onSubmit={(e) => void save(e)} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Label className="text-[11px] text-muted-foreground">Price</Label>
            <MoneyInput
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              disabled={pending}
              className="h-10"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 flex-1 touch-manipulation"
              onClick={() => setEditing(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 flex-1 touch-manipulation"
              disabled={pending}
            >
              {pending ? (
                <>
                  <Loader2Icon
                    className="size-4 animate-spin"
                    data-icon="inline-start"
                  />
                  Saving…
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <span className="text-xs text-muted-foreground">Price</span>
            <span className="font-semibold tabular-nums">
              {formatMoney(effectivePrice, fare.currency)}
            </span>
          </div>

          {canManage ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="h-10 flex-1 touch-manipulation"
                disabled={pending}
                onClick={startEdit}
              >
                <PencilIcon data-icon="inline-start" />
                Edit
              </Button>
              <Button
                variant="outline"
                className="h-10 flex-1 touch-manipulation"
                disabled={pending}
                onClick={() => void toggleActive()}
              >
                {fare.active ? "Pause" : "Activate"}
              </Button>
              {canDelete ? (
                <Button
                  variant="outline"
                  className="h-10 touch-manipulation text-destructive hover:text-destructive"
                  disabled={pending}
                  onClick={() => setDeleteOpen(true)}
                  aria-label={`Delete ${routeLabel}`}
                >
                  <Trash2Icon />
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete corridor?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove {routeLabel} ({VEHICLE_LABELS[fare.vehicleType]}). This
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep corridor</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePending}
              onClick={(e) => {
                e.preventDefault()
                void remove()
              }}
            >
              {deletePending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function AddCorridorDialog({
  zones,
  existingFares,
  onCreated,
}: {
  zones: Zone[]
  existingFares: InterZoneFare[]
  onCreated: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [zoneAId, setZoneAId] = React.useState("")
  const [zoneBId, setZoneBId] = React.useState("")
  const [sedanPrice, setSedanPrice] = React.useState("")
  const [minivanPrice, setMinivanPrice] = React.useState("")
  const [pending, setPending] = React.useState(false)

  const cityAOptions = React.useMemo(
    () =>
      zones
        .filter((z) => z.id !== zoneBId)
        .map((z) => ({ value: z.id, label: z.name })),
    [zones, zoneBId],
  )

  const cityBOptions = React.useMemo(
    () =>
      zones
        .filter((z) => z.id !== zoneAId)
        .map((z) => ({ value: z.id, label: z.name })),
    [zones, zoneAId],
  )

  const existingByVehicle = React.useMemo(() => {
    const map: Partial<Record<VehicleType, InterZoneFare>> = {}
    if (!zoneAId || !zoneBId || zoneAId === zoneBId) return map
    for (const f of existingFares) {
      const samePair =
        (f.zoneAId === zoneAId && f.zoneBId === zoneBId) ||
        (f.zoneAId === zoneBId && f.zoneBId === zoneAId)
      if (samePair) map[f.vehicleType] = f
    }
    return map
  }, [existingFares, zoneAId, zoneBId])

  function reset() {
    setZoneAId("")
    setZoneBId("")
    setSedanPrice("")
    setMinivanPrice("")
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault()
    if (!zoneAId || !zoneBId) {
      toast.error("Select both cities.")
      return
    }
    if (zoneAId === zoneBId) {
      toast.error("Pick two different cities.")
      return
    }

    const toCreate: { vehicleType: VehicleType; price: number }[] = []
    if (!existingByVehicle.sedan && sedanPrice.trim() !== "") {
      const price = Number(sedanPrice)
      if (!(price > 0)) {
        toast.error("Sedan price must be a positive number.")
        return
      }
      toCreate.push({ vehicleType: "sedan", price })
    }
    if (!existingByVehicle.minivan && minivanPrice.trim() !== "") {
      const price = Number(minivanPrice)
      if (!(price > 0)) {
        toast.error("Minivan price must be a positive number.")
        return
      }
      toCreate.push({ vehicleType: "minivan", price })
    }

    if (toCreate.length === 0) {
      toast.error("Enter a price for Sedan, Minivan, or both.")
      return
    }

    setPending(true)
    try {
      const created: VehicleType[] = []
      const errors: string[] = []

      for (const item of toCreate) {
        try {
          await apiPost("/api/admin/inter-zone-fares", {
            zoneAId,
            zoneBId,
            vehicleType: item.vehicleType,
            baseFare: item.price,
            minFare: item.price,
          })
          created.push(item.vehicleType)
        } catch (err) {
          errors.push(
            `${VEHICLE_LABELS[item.vehicleType]}: ${(err as Error).message}`,
          )
        }
      }

      if (created.length > 0) {
        const label = created.map((v) => VEHICLE_LABELS[v]).join(" & ")
        toast.success(`Added ${label} corridor fare.`)
        onCreated()
      }
      if (errors.length > 0) {
        toast.error(errors.join(" · "))
      } else {
        setOpen(false)
        reset()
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
        if (!o) reset()
      }}
    >
      <Button
        size="sm"
        className="h-9 w-full shrink-0 touch-manipulation sm:w-auto"
        onClick={() => setOpen(true)}
      >
        <PlusIcon data-icon="inline-start" />
        Add corridor
      </Button>
      <DialogContent className="overflow-visible sm:max-w-md">
        <form onSubmit={(e) => void submit(e)}>
          <DialogHeader>
            <DialogTitle>Add city corridor</DialogTitle>
            <DialogDescription>
              Same fare both directions. Enter Sedan, Minivan, or both at once.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4 flex flex-col gap-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <AdminFilterSelectField
                label="City A"
                icon={MapPinIcon}
                value={zoneAId}
                onChange={(v) => setZoneAId(v)}
                options={cityAOptions}
                allowClear={false}
                searchable
                searchPlaceholder="Search city…"
                placeholder="Select city"
                emptyMessage="No cities available."
                disabled={pending}
              />
              <AdminFilterSelectField
                label="City B"
                icon={MapPinIcon}
                value={zoneBId}
                onChange={(v) => setZoneBId(v)}
                options={cityBOptions}
                allowClear={false}
                searchable
                searchPlaceholder="Search city…"
                placeholder="Select city"
                emptyMessage="No cities available."
                disabled={pending}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="add-corridor-sedan-price"
                  className="text-xs text-muted-foreground"
                >
                  Sedan price
                </Label>
                <MoneyInput
                  id="add-corridor-sedan-price"
                  value={sedanPrice}
                  onChange={(e) => setSedanPrice(e.target.value)}
                  placeholder={
                    existingByVehicle.sedan
                      ? `Set (${formatMoney(Math.max(existingByVehicle.sedan.baseFare, existingByVehicle.sedan.minFare), existingByVehicle.sedan.currency)})`
                      : "e.g. 120"
                  }
                  disabled={pending || Boolean(existingByVehicle.sedan)}
                />
                {existingByVehicle.sedan ? (
                  <p className="text-[11px] text-muted-foreground">
                    Already set (
                    {formatMoney(
                      Math.max(
                        existingByVehicle.sedan.baseFare,
                        existingByVehicle.sedan.minFare,
                      ),
                      existingByVehicle.sedan.currency,
                    )}
                    )
                  </p>
                ) : null}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="add-corridor-minivan-price"
                  className="text-xs text-muted-foreground"
                >
                  Minivan price
                </Label>
                <MoneyInput
                  id="add-corridor-minivan-price"
                  value={minivanPrice}
                  onChange={(e) => setMinivanPrice(e.target.value)}
                  placeholder={
                    existingByVehicle.minivan
                      ? `Set (${formatMoney(Math.max(existingByVehicle.minivan.baseFare, existingByVehicle.minivan.minFare), existingByVehicle.minivan.currency)})`
                      : "e.g. 160"
                  }
                  disabled={pending || Boolean(existingByVehicle.minivan)}
                />
                {existingByVehicle.minivan ? (
                  <p className="text-[11px] text-muted-foreground">
                    Already set (
                    {formatMoney(
                      Math.max(
                        existingByVehicle.minivan.baseFare,
                        existingByVehicle.minivan.minFare,
                      ),
                      existingByVehicle.minivan.currency,
                    )}
                    )
                  </p>
                ) : null}
              </div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={
                pending ||
                (Boolean(existingByVehicle.sedan) &&
                  Boolean(existingByVehicle.minivan))
              }
            >
              {pending ? (
                <>
                  <Loader2Icon
                    className="size-4 animate-spin"
                    data-icon="inline-start"
                  />
                  Adding…
                </>
              ) : (
                "Add corridor"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
