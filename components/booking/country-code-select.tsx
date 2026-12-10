"use client"

import * as React from "react"
import { CheckIcon, ChevronDownIcon, SearchIcon, XIcon } from "lucide-react"
import type { CountryCode } from "libphonenumber-js"

import {
  getPhoneCountryOptions,
  resolvePhoneCountryOption,
  type PhoneCountryOption,
} from "@/lib/booking-details"
import { useIsTouchSheetViewport } from "@/hooks/use-mobile"
import { useBodyScrollLock } from "@/hooks/use-body-scroll-lock"
import { useIosSheetScroll } from "@/hooks/use-ios-sheet-scroll"
import { cn } from "@/lib/utils"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  useComboboxAnchor,
} from "@/components/ui/combobox"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

function isAppleTouchDevice() {
  if (typeof navigator === "undefined") return false
  if (/iP(hone|od|ad)/.test(navigator.userAgent)) return true
  return (
    navigator.platform === "MacIntel" &&
    typeof navigator.maxTouchPoints === "number" &&
    navigator.maxTouchPoints > 1
  )
}

type CountryCodeSelectProps = {
  value: string
  onChange: (countryCode: string) => void
  disabled?: boolean
  className?: string
  /** `brand` = public booking form. `admin` = dashboard sheets/dialogs. */
  variant?: "brand" | "admin"
}

export function CountryCodeSelect({
  value,
  onChange,
  disabled,
  className,
  variant = "brand",
}: CountryCodeSelectProps) {
  const options = React.useMemo(() => getPhoneCountryOptions(), [])
  const anchor = useComboboxAnchor()
  const isAdmin = variant === "admin"
  const useSheet = useIsTouchSheetViewport() && !isAdmin
  const isIOS = React.useMemo(() => isAppleTouchDevice(), [])

  const [sheetOpen, setSheetOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [listKey, setListKey] = React.useState(0)
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)

  const sheetActive = Boolean(useSheet && sheetOpen)
  useBodyScrollLock(sheetActive && !isIOS)
  useIosSheetScroll(sheetActive, listRef)

  const [selectedIso, setSelectedIso] = React.useState<CountryCode>(
    () => resolvePhoneCountryOption(value).iso,
  )

  // Keep ISO in sync when the dial code is changed externally.
  React.useEffect(() => {
    const current = options.find((entry) => entry.iso === selectedIso)
    if (current?.code === value) return
    setSelectedIso(resolvePhoneCountryOption(value).iso)
  }, [value, selectedIso, options])

  React.useEffect(() => {
    if (!sheetOpen) {
      setQuery("")
      return
    }
    setListKey((n) => n + 1)
  }, [sheetOpen])

  const selected =
    options.find((entry) => entry.iso === selectedIso) ??
    resolvePhoneCountryOption(value)

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.code.includes(q) ||
        item.iso.toLowerCase().includes(q),
    )
  }, [options, query])

  if (useSheet) {
    return (
      <div className={cn("shrink-0", className)}>
        <button
          type="button"
          disabled={disabled}
          aria-label="Country calling code"
          onClick={() => setSheetOpen(true)}
          className={cn(
            "flex h-12 min-w-[5.75rem] items-center justify-center gap-1 rounded-lg border border-border bg-brand-surface px-2 text-brand touch-manipulation transition-colors sm:min-w-[6.75rem] sm:gap-1.5 sm:px-2.5",
            "hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:pointer-events-none disabled:opacity-50",
          )}
        >
          <span className="text-lg leading-none" aria-hidden>
            {selected.flag}
          </span>
          <span className="text-sm font-bold tabular-nums">{selected.code}</span>
          <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" />
        </button>

        <Sheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          modal={isIOS ? "trap-focus" : true}
        >
          <SheetContent
            side="bottom"
            showCloseButton
            className="flex h-[100dvh] max-h-[100dvh] flex-col gap-0 overflow-hidden rounded-none border-0 bg-brand-surface p-0 text-[color:var(--brand-ink)] data-[side=bottom]:h-[100dvh]"
          >
            <SheetHeader className="shrink-0 border-b border-border py-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(3.5rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))]">
              <div className="mx-auto w-full max-w-xl">
                <SheetTitle className="text-base font-bold text-brand">
                  Country calling code
                </SheetTitle>
              </div>
            </SheetHeader>

            <div className="shrink-0 border-b border-border py-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
              <div className="relative mx-auto w-full max-w-xl">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search country or code"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  className="h-11 rounded-xl border-border bg-muted/40 pr-10 pl-9 text-base font-semibold"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery("")
                      searchInputRef.current?.focus()
                    }}
                    className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground touch-manipulation hover:bg-muted hover:text-brand"
                  >
                    <XIcon className="size-4" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="relative min-h-0 flex-1">
              <div
                key={listKey}
                ref={listRef}
                data-ios-sheet-scroll=""
                onTouchMove={() => {
                  if (!isIOS && document.activeElement === searchInputRef.current) {
                    searchInputRef.current?.blur()
                  }
                }}
                className={cn(
                  "absolute inset-0 overflow-y-auto py-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))]",
                  isIOS
                    ? "overscroll-y-none"
                    : "overscroll-y-contain [-webkit-overflow-scrolling:touch]",
                )}
                style={
                  isIOS
                    ? { touchAction: "none", WebkitOverflowScrolling: "auto" }
                    : { touchAction: "pan-y" }
                }
              >
                <div className="mx-auto w-full max-w-xl">
                  {filtered.length === 0 ? (
                    <div className="flex flex-col items-center gap-1.5 px-4 py-10 text-sm text-muted-foreground">
                      <SearchIcon className="size-5 opacity-50" />
                      No matching countries
                    </div>
                  ) : (
                    <ul className="flex flex-col gap-0.5">
                      {filtered.map((item) => {
                        const isSelected = item.iso === selected.iso
                        return (
                          <li key={item.iso}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedIso(item.iso)
                                onChange(item.code)
                                setSheetOpen(false)
                              }}
                              className={cn(
                                "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                                isSelected
                                  ? "bg-[color-mix(in_srgb,var(--brand-accent)_14%,white)]"
                                  : "hover:bg-muted active:bg-muted",
                                !isIOS && "touch-manipulation",
                              )}
                              style={isIOS ? { touchAction: "none" } : undefined}
                            >
                              <span
                                className="pointer-events-none text-xl leading-none"
                                aria-hidden
                              >
                                {item.flag}
                              </span>
                              <span className="pointer-events-none min-w-0 flex-1 truncate text-base font-semibold text-[color:var(--brand-ink)]">
                                {item.name}
                              </span>
                              <span className="pointer-events-none shrink-0 text-sm font-bold tabular-nums text-muted-foreground">
                                {item.code}
                              </span>
                              {isSelected ? (
                                <CheckIcon className="pointer-events-none size-4 shrink-0 text-brand-accent" />
                              ) : null}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    )
  }

  return (
    <div ref={anchor} className={cn("shrink-0", className)}>
      <Combobox
        items={options}
        value={selected}
        disabled={disabled}
        onValueChange={(item: PhoneCountryOption | null) => {
          if (!item) return
          setSelectedIso(item.iso)
          onChange(item.code)
        }}
        itemToStringLabel={(item: PhoneCountryOption) =>
          `${item.name} ${item.code}`
        }
        isItemEqualToValue={(a: PhoneCountryOption, b: PhoneCountryOption) =>
          a.iso === b.iso
        }
        autoHighlight
      >
        <ComboboxTrigger
          disabled={disabled}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg border touch-manipulation transition-colors",
            "focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
            isAdmin
              ? "h-10 min-w-[6.5rem] border-input bg-transparent px-2.5 text-foreground hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9"
              : "h-12 min-w-[6.75rem] border-border bg-brand-surface px-2.5 text-brand hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-brand-accent",
          )}
          aria-label="Country calling code"
        >
          <span
            className={cn("leading-none", isAdmin ? "text-base" : "text-lg")}
            aria-hidden
          >
            {selected.flag}
          </span>
          <span
            className={cn(
              "tabular-nums",
              isAdmin ? "text-sm font-medium" : "text-sm font-bold",
            )}
          >
            {selected.code}
          </span>
        </ComboboxTrigger>

        <ComboboxContent
          side="bottom"
          align="start"
          sideOffset={6}
          anchor={anchor}
          className={cn(
            "w-[min(20rem,calc(100vw-2rem))] min-w-[16rem] max-w-none rounded-xl p-0 shadow-lg",
            isAdmin
              ? "bg-popover text-popover-foreground ring-1 ring-foreground/10 *:data-[slot=input-group]:m-0 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-9 *:data-[slot=input-group]:rounded-none *:data-[slot=input-group]:border-0 *:data-[slot=input-group]:border-b *:data-[slot=input-group]:border-border *:data-[slot=input-group]:bg-transparent *:data-[slot=input-group]:px-2 *:data-[slot=input-group]:shadow-none"
              : "bg-white text-[color:var(--brand-ink)] shadow-[0_16px_40px_rgba(15,23,42,0.16)] ring-1 ring-black/8 *:data-[slot=input-group]:m-0 *:data-[slot=input-group]:mb-0 *:data-[slot=input-group]:h-9 *:data-[slot=input-group]:rounded-none *:data-[slot=input-group]:border-0 *:data-[slot=input-group]:border-b *:data-[slot=input-group]:border-border/70 *:data-[slot=input-group]:bg-white *:data-[slot=input-group]:px-2 *:data-[slot=input-group]:shadow-none",
          )}
        >
          <ComboboxInput
            placeholder="Search country or code"
            showTrigger={false}
            className="w-full"
          />
          <ComboboxEmpty className="flex-col items-center gap-1.5 px-4 py-6">
            <SearchIcon className="size-5 opacity-50" />
            No matching countries
          </ComboboxEmpty>
          <ComboboxList className="max-h-64 p-1.5">
            {(item: PhoneCountryOption) => (
              <ComboboxItem
                key={item.iso}
                value={item}
                className={cn(
                  "gap-2.5 rounded-lg px-2.5 py-2.5 text-sm touch-manipulation",
                  isAdmin
                    ? "font-medium"
                    : "font-semibold text-[color:var(--brand-ink)] data-highlighted:bg-[color-mix(in_srgb,var(--brand-accent)_14%,white)] data-highlighted:text-[color:var(--brand-ink)] not-data-[variant=destructive]:data-highlighted:**:text-[color:var(--brand-ink)]",
                )}
              >
                <span className="text-base leading-none" aria-hidden>
                  {item.flag}
                </span>
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {item.code}
                </span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  )
}
