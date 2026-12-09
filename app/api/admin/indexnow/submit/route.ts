import { NextResponse } from "next/server"
import { z } from "zod"

import sitemap from "@/app/sitemap"
import { isAdmin, requireStaffSession } from "@/lib/auth"
import { submitIndexNowUrls } from "@/lib/indexnow"
import { takeRateLimit } from "@/lib/rate-limit"

const SUBMIT_LIMIT = 10
const SUBMIT_WINDOW_MS = 10 * 60 * 1000

const submitSchema = z.object({
  mode: z.enum(["sitemap", "urls"]).default("sitemap"),
  urls: z.array(z.string().trim().min(1).max(2000)).max(1000).optional(),
})

/**
 * Manual IndexNow submission endpoint for Admin → Settings → Tracking.
 * Supports submitting all current sitemap URLs or a custom list of paths/URLs.
 */
export async function POST(request: Request) {
  const session = await requireStaffSession(request)
  if ("error" in session) return session.error
  if (!isAdmin(session.user)) {
    return NextResponse.json(
      { error: "Your account cannot access settings. Ask an admin." },
      { status: 403 },
    )
  }

  const limited = takeRateLimit(
    `indexnow-submit:${session.user.id}`,
    SUBMIT_LIMIT,
    SUBMIT_WINDOW_MS,
  )
  if (!limited.ok) {
    return NextResponse.json(
      {
        error: `Too many IndexNow submissions. Try again in ${limited.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    )
  }

  const body = await request.json().catch(() => ({}))
  const parsed = submitSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid submission payload." },
      { status: 400 },
    )
  }

  try {
    let targets: string[]
    if (parsed.data.mode === "urls") {
      targets = parsed.data.urls ?? []
      if (targets.length === 0) {
        return NextResponse.json(
          { error: "Enter at least one path or URL to submit." },
          { status: 400 },
        )
      }
    } else {
      const entries = await sitemap()
      targets = entries.map((entry) => entry.url)
      if (targets.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            skipped: true,
            submittedCount: 0,
            error:
              "Sitemap is empty — enable 'Allow search engines to index this site' in Settings → General first.",
          },
          { status: 409 },
        )
      }
    }

    const result = await submitIndexNowUrls(targets)
    if (!result.ok) {
      return NextResponse.json(
        {
          ...result,
          error: result.message,
        },
        { status: result.skipped ? 409 : 502 },
      )
    }

    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json(
      {
        error:
          (error as Error).message ||
          "Failed to reach IndexNow API. Please try again.",
      },
      { status: 502 },
    )
  }
}
