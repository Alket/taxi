"use client"

import { useEffect } from "react"

import { trackGaEvent } from "@/components/marketing/google-tag-manager"

type BookingPurchaseTrackerProps = {
  transactionId: string
  value: number
  currency: string
  paymentMethod: "online" | "cash"
  isRoundTrip: boolean
  vehicleType: string
}

const STORAGE_PREFIX = "la_purchase_tracked_v1:"

/**
 * Pushes a GA4 / Google Ads ecommerce `purchase` event to `window.dataLayer`
 * once per booking referenceCode (guarded via localStorage so reopening or
 * refreshing the confirmation link never double-counts conversions).
 */
export function BookingPurchaseTracker({
  transactionId,
  value,
  currency,
  paymentMethod,
  isRoundTrip,
  vehicleType,
}: BookingPurchaseTrackerProps) {
  useEffect(() => {
    const code = transactionId.trim().toUpperCase()
    if (!code || !Number.isFinite(value) || value <= 0) return

    const storageKey = `${STORAGE_PREFIX}${code}`
    try {
      if (window.localStorage.getItem(storageKey)) return
      window.localStorage.setItem(storageKey, "1")
    } catch {
      // Storage unavailable (e.g. restricted private mode); rely on GA4 transaction_id dedupe.
    }

    const normalizedCurrency = (currency || "EUR").trim().toUpperCase()
    const roundedValue = Number(value.toFixed(2))

    window.dataLayer = window.dataLayer || []
    // Clear previous ecommerce object per Google's GA4 GTM recommendation.
    window.dataLayer.push({ ecommerce: null })
    window.dataLayer.push({
      event: "purchase",
      ecommerce: {
        transaction_id: code,
        value: roundedValue,
        currency: normalizedCurrency,
        payment_type: paymentMethod,
        items: [
          {
            item_id: vehicleType,
            item_name: isRoundTrip
              ? `Airport Transfer (${vehicleType}, Round Trip)`
              : `Airport Transfer (${vehicleType})`,
            item_category: "Airport Transfer",
            price: roundedValue,
            quantity: 1,
          },
        ],
      },
    })

    trackGaEvent("booking_submitted", {
      transaction_id: code,
      value: roundedValue,
      currency: normalizedCurrency,
      payment_type: paymentMethod,
      vehicle_type: vehicleType,
      is_round_trip: isRoundTrip,
    })
  }, [transactionId, value, currency, paymentMethod, isRoundTrip, vehicleType])

  return null
}
