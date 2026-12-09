import { NextResponse } from "next/server"

import { verifyIndexNowKeyMatch } from "@/lib/indexnow"

export const dynamic = "force-dynamic"

type RouteContext = {
  params: Promise<{ key: string }>
}

/**
 * Serves the IndexNow ownership verification text file at `/<key>.txt`
 * (rewritten here from root via next.config.mjs `afterFiles`).
 * Returns HTTP 200 with exact UTF-8 key text only when `key` matches the
 * configured IndexNow key; otherwise returns 404.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { key } = await context.params
  const matched = await verifyIndexNowKeyMatch(key)

  if (!matched) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    })
  }

  return new NextResponse(matched, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  })
}
