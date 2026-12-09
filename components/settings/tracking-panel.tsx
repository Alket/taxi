"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CopyIcon,
  ExternalLinkIcon,
  Loader2Icon,
  RefreshCwIcon,
  SendIcon,
} from "lucide-react"

import { apiPatch, apiPost } from "@/lib/api"
import type { Settings } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, PanelCard, SaveButton } from "@/components/settings/shared"

function normalizeGtmId(value: string) {
  return value.trim().toUpperCase()
}

function isValidGtmId(value: string) {
  if (!value) return true
  return /^GTM-[A-Z0-9]+$/.test(value)
}

function normalizeClarityId(value: string) {
  return value.trim().toLowerCase()
}

function isValidClarityId(value: string) {
  if (!value) return true
  return /^[a-z0-9]{6,32}$/.test(value)
}

function isValidIndexNowKey(value: string) {
  if (!value) return true
  return /^[a-zA-Z0-9-]{8,128}$/.test(value)
}

function generateClientHexKey() {
  const bytes = new Uint8Array(16)
  window.crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

type IndexNowSubmitResponse = {
  ok: boolean
  skipped?: boolean
  status?: number
  submittedCount: number
  host?: string
  keyLocation?: string
  message: string
}

export function TrackingPanel({
  settings,
  onSaved,
}: {
  settings: Settings
  onSaved: () => void
}) {
  const [gtmContainerId, setGtmContainerId] = React.useState(
    () => settings.gtmContainerId ?? "",
  )
  const [clarityProjectId, setClarityProjectId] = React.useState(
    () => settings.clarityProjectId ?? "",
  )
  const [gtmPending, setGtmPending] = React.useState(false)

  const [indexNowKey, setIndexNowKey] = React.useState(
    () => settings.indexNowKey ?? "",
  )
  const [indexNowPending, setIndexNowPending] = React.useState(false)
  const [submittingSitemap, setSubmittingSitemap] = React.useState(false)
  const [customUrl, setCustomUrl] = React.useState("")
  const [submittingCustom, setSubmittingCustom] = React.useState(false)
  const [lastResult, setLastResult] = React.useState<{
    ok: boolean
    message: string
  } | null>(null)

  React.useEffect(() => {
    setGtmContainerId(settings.gtmContainerId ?? "")
  }, [settings.gtmContainerId])

  React.useEffect(() => {
    setClarityProjectId(settings.clarityProjectId ?? "")
  }, [settings.clarityProjectId])

  React.useEffect(() => {
    setIndexNowKey(settings.indexNowKey ?? "")
  }, [settings.indexNowKey])

  const gtmDirty =
    normalizeGtmId(gtmContainerId) !==
      normalizeGtmId(settings.gtmContainerId ?? "") ||
    normalizeClarityId(clarityProjectId) !==
      normalizeClarityId(settings.clarityProjectId ?? "")
  const gtmActive = Boolean(normalizeGtmId(settings.gtmContainerId ?? ""))
  const clarityActive = Boolean(
    normalizeClarityId(settings.clarityProjectId ?? ""),
  )

  const trimmedKey = indexNowKey.trim()
  const savedKey = (settings.indexNowKey ?? "").trim()
  const indexNowDirty = trimmedKey !== savedKey
  const indexNowActive = Boolean(savedKey)

  async function saveGtm() {
    const nextGtm = normalizeGtmId(gtmContainerId)
    const nextClarity = normalizeClarityId(clarityProjectId)
    if (!isValidGtmId(nextGtm)) {
      toast.error("Use a container ID like GTM-NJCSBVHL.")
      return
    }
    if (!isValidClarityId(nextClarity)) {
      toast.error(
        "Microsoft Clarity project ID must be 6–32 lowercase letters and numbers (e.g. zqie0pnkss).",
      )
      return
    }
    setGtmPending(true)
    try {
      await apiPatch("/api/admin/settings", {
        gtmContainerId: nextGtm,
        clarityProjectId: nextClarity,
      })
      toast.success("Tracking settings saved.")
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setGtmPending(false)
    }
  }

  async function saveIndexNow() {
    if (!isValidIndexNowKey(trimmedKey)) {
      toast.error(
        "IndexNow key must be 8–128 characters using letters, numbers, and hyphens only.",
      )
      return
    }
    setIndexNowPending(true)
    try {
      await apiPatch("/api/admin/settings", { indexNowKey: trimmedKey })
      toast.success(
        trimmedKey ? "IndexNow key saved." : "IndexNow disabled.",
      )
      setLastResult(null)
      onSaved()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setIndexNowPending(false)
    }
  }

  async function copyKey() {
    if (!savedKey) return
    try {
      await navigator.clipboard.writeText(savedKey)
      toast.success("IndexNow key copied.")
    } catch {
      toast.error("Could not copy key.")
    }
  }

  async function submitSitemap() {
    setSubmittingSitemap(true)
    setLastResult(null)
    try {
      const res = await apiPost<IndexNowSubmitResponse>(
        "/api/admin/indexnow/submit",
        { mode: "sitemap" },
      )
      setLastResult({ ok: true, message: res.message })
      toast.success(res.message)
    } catch (err) {
      const message = (err as Error).message
      setLastResult({ ok: false, message })
      toast.error(message)
    } finally {
      setSubmittingSitemap(false)
    }
  }

  async function submitCustomUrl() {
    const raw = customUrl.trim()
    if (!raw) {
      toast.error("Enter a path (e.g. /destinations/sarande) or full URL.")
      return
    }
    setSubmittingCustom(true)
    setLastResult(null)
    try {
      const res = await apiPost<IndexNowSubmitResponse>(
        "/api/admin/indexnow/submit",
        { mode: "urls", urls: [raw] },
      )
      setLastResult({ ok: true, message: res.message })
      toast.success(res.message)
      setCustomUrl("")
    } catch (err) {
      const message = (err as Error).message
      setLastResult({ ok: false, message })
      toast.error(message)
    } finally {
      setSubmittingCustom(false)
    }
  }

  return (
    <div className="space-y-6">
      <PanelCard
        title="Tracking"
        description="Install analytics and marketing tags on the public website"
        footer={
          <SaveButton
            pending={gtmPending}
            dirty={gtmDirty}
            onClick={saveGtm}
          />
        }
      >
        <Field
          label="Google Tag Manager container ID"
          htmlFor="gtmContainerId"
          hint="Paste only the ID from Google (e.g. GTM-NJCSBVHL). Leave empty to disable. The GTM script loads on public pages with Google Consent Mode (storage denied until Analytics or Marketing cookies are accepted). Never on /admin or /driver."
        >
          <Input
            id="gtmContainerId"
            value={gtmContainerId}
            onChange={(e) => setGtmContainerId(e.target.value)}
            placeholder="GTM-XXXXXXX"
            autoComplete="off"
            spellCheck={false}
            className="max-w-xs font-mono uppercase"
          />
        </Field>

        {gtmActive ? (
          <p className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2.5 text-xs text-muted-foreground">
            <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
            <span>
              GTM is active with{" "}
              <span className="font-mono font-semibold text-foreground">
                {settings.gtmContainerId}
              </span>
              . Public pages load the tag with Consent Mode; Analytics/Marketing
              storage stays denied until the visitor accepts those cookies.
              Blocked on /admin and /driver.
            </span>
          </p>
        ) : (
          <p className="rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
            No container configured — Google Tag Manager is not installed.
          </p>
        )}

        <Field
          label="Microsoft Clarity project ID"
          htmlFor="clarityProjectId"
          hint="Paste only the Clarity project ID (e.g. zqie0pnkss). Leave empty to disable. Loads on public pages with Clarity Consent API v2 (denied until Analytics/Marketing cookies are accepted). Blocked on /admin and /driver."
        >
          <Input
            id="clarityProjectId"
            value={clarityProjectId}
            onChange={(e) => setClarityProjectId(e.target.value)}
            placeholder="zqie0pnkss"
            autoComplete="off"
            spellCheck={false}
            className="max-w-xs font-mono lowercase"
          />
        </Field>

        {clarityActive ? (
          <p className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2.5 text-xs text-muted-foreground">
            <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
            <span>
              Microsoft Clarity is active with{" "}
              <span className="font-mono font-semibold text-foreground">
                {settings.clarityProjectId}
              </span>
              . Respects cookie consent (Consent API v2) and never runs on
              /admin or /driver.
            </span>
          </p>
        ) : (
          <p className="rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
            No Clarity project ID configured — Microsoft Clarity is not
            installed.
          </p>
        )}
      </PanelCard>

      <PanelCard
        title="IndexNow (Bing & Search Engines)"
        description="Instantly notify Bing, Yandex, and participating search engines whenever pages, destinations, transfers, or blog posts change"
        footer={
          <SaveButton
            pending={indexNowPending}
            dirty={indexNowDirty}
            onClick={saveIndexNow}
          />
        }
      >
        <Field
          label="IndexNow API key"
          htmlFor="indexNowKey"
          hint="8–128 characters (letters, numbers, hyphens). Once saved, the verification file is served automatically at /<key>.txt. Leave empty to disable."
        >
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="indexNowKey"
              value={indexNowKey}
              onChange={(e) => setIndexNowKey(e.target.value)}
              placeholder="e.g. 3f2fa233444b4e87a5c40277499c4be4"
              autoComplete="off"
              spellCheck={false}
              className="max-w-md font-mono text-xs"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIndexNowKey(generateClientHexKey())}
            >
              <RefreshCwIcon className="size-3.5" />
              Generate key
            </Button>
            {savedKey ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={copyKey}
              >
                <CopyIcon className="size-3.5" />
                Copy
              </Button>
            ) : null}
          </div>
        </Field>

        {indexNowActive ? (
          <div className="space-y-3">
            <p className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2.5 text-xs text-muted-foreground">
              <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
              <span>
                Key verification file is live at{" "}
                <a
                  href={`/${savedKey}.txt`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono font-semibold text-foreground underline underline-offset-4"
                >
                  /{savedKey}.txt
                  <ExternalLinkIcon className="size-3" />
                </a>
                . Creating, editing, or deleting pages, destinations, transfers,
                or blog posts automatically notifies{" "}
                <span className="font-mono text-foreground">
                  api.indexnow.org
                </span>
                .
              </span>
            </p>

            {!settings.searchIndexingEnabled ? (
              <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-muted-foreground">
                <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                <span>
                  Search engine indexing is currently disabled in{" "}
                  <strong className="text-foreground">
                    Settings → General
                  </strong>
                  . Automatic and manual IndexNow submissions are paused until
                  indexing is enabled.
                </span>
              </p>
            ) : null}

            <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold">Manual submission</p>
                  <p className="text-xs text-muted-foreground">
                    Push all current sitemap URLs or a specific page path right
                    now.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    submittingSitemap ||
                    submittingCustom ||
                    indexNowDirty ||
                    !settings.searchIndexingEnabled
                  }
                  onClick={submitSitemap}
                >
                  {submittingSitemap ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <SendIcon className="size-3.5" />
                  )}
                  {submittingSitemap
                    ? "Submitting…"
                    : "Submit all sitemap URLs"}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="/destinations/sarande or https://landedalbania.com/blog/..."
                  className="max-w-md text-xs"
                  disabled={
                    submittingCustom ||
                    submittingSitemap ||
                    indexNowDirty ||
                    !settings.searchIndexingEnabled
                  }
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={
                    submittingCustom ||
                    submittingSitemap ||
                    indexNowDirty ||
                    !settings.searchIndexingEnabled ||
                    !customUrl.trim()
                  }
                  onClick={submitCustomUrl}
                >
                  {submittingCustom ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <SendIcon className="size-3.5" />
                  )}
                  Submit URL
                </Button>
              </div>

              {lastResult ? (
                <p
                  className={
                    lastResult.ok
                      ? "rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400"
                      : "rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                  }
                >
                  {lastResult.message}
                </p>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
            IndexNow is not configured. Click{" "}
            <strong className="text-foreground">Generate key</strong> and save
            to enable automatic instant indexing for Bing and partner search
            engines.
          </p>
        )}
      </PanelCard>
    </div>
  )
}
