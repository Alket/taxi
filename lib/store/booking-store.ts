import { create } from "zustand"
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware"

/** Expire localStorage drafts after 30 minutes to minimize shared-device PII retention. */
const DRAFT_STORAGE_KEY = "booking-draft-v1"
const DRAFT_TTL_MS = 30 * 60 * 1000

/**
 * Dual-layer same-origin storage (`sessionStorage` + `localStorage` with TTL).
 * In-app browsers (ChatGPT, Instagram, WhatsApp) often kill the WebView and
 * wipe `sessionStorage` when the user switches to another app (e.g. airline
 * app to copy a flight number). Falling back to `localStorage` preserves the
 * draft across those reloads while still auto-expiring after 2 hours.
 */
function readEnvelope(raw: string | null): string | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { savedAt?: number; value?: string }
    if (
      typeof parsed?.savedAt === "number" &&
      typeof parsed?.value === "string"
    ) {
      if (Date.now() - parsed.savedAt > DRAFT_TTL_MS) return null
      return parsed.value
    }
  } catch {
    // Legacy plain Zustand string — return as-is so existing sessions upgrade smoothly.
  }
  return raw
}

const bookingDraftStorage: StateStorage = {
  getItem(name) {
    if (typeof window === "undefined") return null
    try {
      const fromSession = readEnvelope(window.sessionStorage.getItem(name))
      if (fromSession) return fromSession
    } catch {
      // sessionStorage blocked or unavailable
    }
    try {
      const rawLocal = window.localStorage.getItem(name)
      const fromLocal = readEnvelope(rawLocal)
      if (fromLocal) return fromLocal
      if (rawLocal) window.localStorage.removeItem(name)
    } catch {
      // localStorage blocked or unavailable
    }
    return null
  },
  setItem(name, value) {
    if (typeof window === "undefined") return
    const wrapped = JSON.stringify({ savedAt: Date.now(), value })
    try {
      window.sessionStorage.setItem(name, wrapped)
    } catch {
      // ignore quota/private-mode errors
    }
    try {
      window.localStorage.setItem(name, wrapped)
    } catch {
      // ignore quota/private-mode errors
    }
  },
  removeItem(name) {
    if (typeof window === "undefined") return
    try {
      window.sessionStorage.removeItem(name)
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem(name)
    } catch {
      // ignore
    }
  },
}

import { isPickupTooSoon } from "@/lib/pickup-lead-time"
import {
  FLIGHT_NUMBER_RE,
  normalizeFlightNumber,
} from "@/lib/booking-details"
import type { Direction, VehicleType } from "@/lib/types"
import type { BookerRelation } from "@/lib/booker-relation"

export type BookingStep = 1 | 2

export const BOOKING_STEPS = [
  { id: 1 as const, key: "transfers", label: "Transfers" },
  { id: 2 as const, key: "payment", label: "Payment" },
] as const

export const VEHICLE_TYPES: VehicleType[] = ["sedan", "minivan"]

export type BookingLocation = {
  address: string
  lat: number | null
  lng: number | null
}

export type BookingCustomerDraft = {
  name: string
  email: string
  phone: string
  whatsappOptIn: boolean
}

export type VehicleQuote = {
  price: number
  returnPrice?: number | null
  distanceKm: number
  durationMin: number
}

export type QuoteStatus =
  | "idle"
  | "loading"
  | "success"
  | "error"
  | "uncovered"

export type BookingState = {
  direction: Direction | null
  selectedAirportIata: string | null
  /** Active pricing zone: non-airport end, or pickup zone for zone_to_zone. */
  selectedZoneId: string | null
  /** Dropoff zone for zone_to_zone; null for airport corridors. */
  selectedToZoneId: string | null
  pickup: BookingLocation
  dropoff: BookingLocation
  pickupDateTime: string | null
  flightNumber: string
  /** True when the customer does not know their flight number yet. */
  flightNumberUnknown: boolean
  passengerCount: number
  luggageCount: number
  vehicleType: VehicleType | null
  isRoundTrip: boolean
  returnDateTime: string | null
  meetAndGreet: boolean
  infantCarrierCount: number
  childSeatCount: number
  boosterCount: number
  /** Optional message for the driver from the customer. */
  driverNotes: string
  quotedPrice: number | null
  quotedDistanceKm: number | null
  vehicleQuotes: Partial<Record<VehicleType, VehicleQuote>>
  quoteStatus: QuoteStatus
  quoteError: string | null
  customer: BookingCustomerDraft
  /** When true, customer is the booker and passenger* holds the traveler. */
  bookedForOther: boolean
  passengerName: string
  passengerEmail: string
  passengerPhone: string
  passengerNoEmail: boolean
  bookerRelation: BookerRelation | null
  currentStep: BookingStep
  /**
   * True when the customer continued from the homepage hero form.
   * Hides route / date / passengers / luggage fields already collected there.
   */
  startedFromHero: boolean
  /**
   * True when the customer already enabled Return on the hero booking form.
   * Hides the duplicate Round trip toggle on /book.
   */
  startedRoundTripFromHero: boolean
  /** Set when Payment step creates the pending booking. */
  createdBookingId: string | null
  createdReferenceCode: string | null
  createdDepositAmount: number | null
  createdCurrency: string | null
  /** Selected checkout method on payment step (drives cash vs deposit copy). */
  checkoutMethod: "card" | "paypal" | "pok" | "cash" | null
}

type BookingActions = {
  setField: <K extends keyof BookingState>(
    key: K,
    value: BookingState[K],
  ) => void
  patch: (partial: Partial<BookingState>) => void
  setStep: (step: BookingStep) => void
  nextStep: () => boolean
  prevStep: () => void
  resetBooking: () => void
  clearQuotes: () => void
  canProceedToStep: (step: BookingStep) => boolean
}

export type BookingStore = BookingState & BookingActions

const emptyLocation = (): BookingLocation => ({
  address: "",
  lat: null,
  lng: null,
})

const initialCustomer = (): BookingCustomerDraft => ({
  name: "",
  email: "",
  phone: "",
  whatsappOptIn: true,
})

export const initialBookingState: BookingState = {
  direction: "airport_to_dest",
  selectedAirportIata: null,
  selectedZoneId: null,
  selectedToZoneId: null,
  pickup: emptyLocation(),
  dropoff: emptyLocation(),
  pickupDateTime: null,
  flightNumber: "",
  flightNumberUnknown: false,
  passengerCount: 1,
  luggageCount: 0,
  vehicleType: null,
  isRoundTrip: false,
  returnDateTime: null,
  meetAndGreet: true,
  infantCarrierCount: 0,
  childSeatCount: 0,
  boosterCount: 0,
  driverNotes: "",
  quotedPrice: null,
  quotedDistanceKm: null,
  vehicleQuotes: {},
  quoteStatus: "idle",
  quoteError: null,
  customer: initialCustomer(),
  bookedForOther: false,
  passengerName: "",
  passengerEmail: "",
  passengerPhone: "",
  passengerNoEmail: false,
  bookerRelation: null,
  currentStep: 1,
  startedFromHero: false,
  startedRoundTripFromHero: false,
  createdBookingId: null,
  createdReferenceCode: null,
  createdDepositAmount: null,
  createdCurrency: null,
  checkoutMethod: null,
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function hasLocation(location: BookingLocation) {
  return (
    location.address.trim().length > 0 &&
    location.lat !== null &&
    location.lng !== null &&
    Number.isFinite(location.lat) &&
    Number.isFinite(location.lng)
  )
}

function hasSuccessfulQuotes(state: BookingState) {
  if (state.quoteStatus !== "success") return false
  // A zone may only have pricing for some vehicles — one valid quote is enough.
  return VEHICLE_TYPES.some((type) => {
    const quote = state.vehicleQuotes[type]
    return quote != null && quote.price >= 0
  })
}

function isRouteComplete(state: BookingState) {
  if (!state.direction) return false
  if (!state.selectedZoneId) return false
  if (!state.pickup.address.trim() || !state.dropoff.address.trim()) return false
  if (
    state.pickup.lat === null ||
    state.pickup.lng === null ||
    state.dropoff.lat === null ||
    state.dropoff.lng === null
  ) {
    return false
  }

  if (state.direction === "zone_to_zone") {
    if (!state.selectedToZoneId) return false
    if (state.selectedToZoneId === state.selectedZoneId) return false
  } else if (!state.selectedAirportIata) {
    return false
  }

  if (!state.pickupDateTime) return false
  if (isPickupTooSoon(state.pickupDateTime)) return false
  if (!hasSuccessfulQuotes(state)) return false
  return true
}

function isVehicleComplete(state: BookingState) {
  if (state.vehicleType === null) return false
  if (state.quotedPrice === null || state.quotedPrice < 0) return false
  if (state.isRoundTrip && !state.returnDateTime) return false
  return true
}

function isDetailsComplete(state: BookingState) {
  if (!state.pickupDateTime) return false
  if (isPickupTooSoon(state.pickupDateTime)) return false

  if (state.isRoundTrip) {
    if (!state.returnDateTime) return false
    const pickupMs = new Date(state.pickupDateTime).getTime()
    const returnMs = new Date(state.returnDateTime).getTime()
    if (Number.isNaN(returnMs) || returnMs <= pickupMs) return false
  }

  const needsFlight =
    state.direction !== "zone_to_zone" && !state.flightNumberUnknown
  const flight = state.flightNumber.trim()
  if (needsFlight && !flight) return false
  if (flight && !FLIGHT_NUMBER_RE.test(normalizeFlightNumber(flight))) {
    return false
  }

  const { name, email, phone } = state.customer
  if (!name.trim() || name.trim().length < 2) return false
  if (!email.trim() || !EMAIL_RE.test(email.trim())) return false
  if (!phone.trim() || phone.replace(/\D/g, "").length < 8) return false

  if (state.bookedForOther) {
    if (!state.passengerName.trim() || state.passengerName.trim().length < 2) {
      return false
    }
    if (!state.passengerNoEmail) {
      if (
        !state.passengerEmail.trim() ||
        !EMAIL_RE.test(state.passengerEmail.trim())
      ) {
        return false
      }
    }
    if (
      !state.passengerPhone.trim() ||
      state.passengerPhone.replace(/\D/g, "").length < 8
    ) {
      return false
    }
    if (!state.bookerRelation) return false
  }

  return true
}

export function canProceedToStep(
  state: BookingState,
  step: BookingStep,
): boolean {
  if (step <= 1) return true
  // Step 2 (Payment) needs route quotes, auto-selected vehicle, and contact details.
  if (!isRouteComplete(state)) return false
  if (!isVehicleComplete(state)) return false
  if (!isDetailsComplete(state)) return false
  return true
}

export const useBookingStore = create<BookingStore>()(
  persist(
    (set, get) => ({
      ...initialBookingState,

      setField(key, value) {
        set({ [key]: value } as Partial<BookingState>)
      },

      patch(partial) {
        set(partial)
      },

      setStep(step) {
        if (!get().canProceedToStep(step) && step > get().currentStep) return
        set({ currentStep: step })
      },

      nextStep() {
        const { currentStep, canProceedToStep: canProceed } = get()
        if (currentStep >= 2) return false
        const next = (currentStep + 1) as BookingStep
        if (!canProceed(next)) return false
        set({ currentStep: next })
        return true
      },

      prevStep() {
        const { currentStep } = get()
        if (currentStep <= 1) return
        set({ currentStep: (currentStep - 1) as BookingStep })
      },

      clearQuotes() {
        set({
          vehicleQuotes: {},
          quoteStatus: "idle",
          quoteError: null,
          quotedPrice: null,
          quotedDistanceKm: null,
          vehicleType: null,
        })
      },

      resetBooking() {
        bookingDraftStorage.removeItem(DRAFT_STORAGE_KEY)
        set({
          ...initialBookingState,
          customer: initialCustomer(),
          pickup: emptyLocation(),
          dropoff: emptyLocation(),
          vehicleQuotes: {},
        })
      },

      canProceedToStep(step) {
        return canProceedToStep(get(), step)
      },
    }),
    {
      name: DRAFT_STORAGE_KEY,
      storage: createJSONStorage(() => bookingDraftStorage),
      skipHydration: true,
      version: 2,
      migrate: (persisted) => {
        const state = { ...(persisted as Record<string, unknown>) }
        const step = state.currentStep
        // Legacy 4-step wizard → 2-step (transfers / payment).
        if (step === 4) state.currentStep = 2
        else if (step === 2 || step === 3 || (typeof step === "number" && step > 2)) {
          state.currentStep = 1
        }
        return state as unknown as BookingState
      },
      partialize: (state) => ({
        direction: state.direction,
        selectedAirportIata: state.selectedAirportIata,
        selectedZoneId: state.selectedZoneId,
        selectedToZoneId: state.selectedToZoneId,
        pickup: state.pickup,
        dropoff: state.dropoff,
        pickupDateTime: state.pickupDateTime,
        flightNumber: state.flightNumber,
        flightNumberUnknown: state.flightNumberUnknown,
        passengerCount: state.passengerCount,
        luggageCount: state.luggageCount,
        vehicleType: state.vehicleType,
        isRoundTrip: state.isRoundTrip,
        returnDateTime: state.returnDateTime,
        meetAndGreet: state.meetAndGreet,
        infantCarrierCount: state.infantCarrierCount,
        childSeatCount: state.childSeatCount,
        boosterCount: state.boosterCount,
        driverNotes: state.driverNotes,
        quotedPrice: state.quotedPrice,
        quotedDistanceKm: state.quotedDistanceKm,
        vehicleQuotes: state.vehicleQuotes,
        quoteStatus: state.quoteStatus,
        quoteError: state.quoteError,
        customer: state.customer,
        bookedForOther: state.bookedForOther,
        passengerName: state.passengerName,
        passengerEmail: state.passengerEmail,
        passengerPhone: state.passengerPhone,
        passengerNoEmail: state.passengerNoEmail,
        bookerRelation: state.bookerRelation,
        currentStep: state.currentStep,
        startedFromHero: state.startedFromHero,
        startedRoundTripFromHero: state.startedRoundTripFromHero,
        createdBookingId: state.createdBookingId,
        createdReferenceCode: state.createdReferenceCode,
        createdDepositAmount: state.createdDepositAmount,
        createdCurrency: state.createdCurrency,
        checkoutMethod: state.checkoutMethod,
      }),
    },
  ),
)
