/**
 * One-time / manual sync of all active PricingRule fares into `/admin/pages`
 * Destinations (all locales) and `/admin/transfers` (all locales).
 *
 * Usage:
 *   npm run pricing:sync
 *   docker compose exec app npx tsx scripts/sync-pricing-to-cms.ts
 */
import { prisma } from "@/lib/db"
import { syncZonePricesToCms } from "@/lib/pricing-cms-sync"

async function main() {
  const zones = await prisma.zone.findMany({
    where: { active: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  })

  let totalDestRows = 0
  let totalTransferRows = 0

  for (const zone of zones) {
    // Skip Next.js revalidatePath in standalone CLI context.
    const result = await syncZonePricesToCms(zone.id, { skipRevalidate: true })
    if (!result) continue
    if (result.syncedDestinationRows > 0 || result.syncedTransferRows > 0) {
      console.log(
        `✓ ${result.zoneName} (${result.price?.formatted ?? "—"}): ` +
          `${result.syncedDestinationRows} destination row(s) [${result.syncedDestinationSlugs.join(", ") || "—"}], ` +
          `${result.syncedTransferRows} transfer row(s) [${result.syncedTransferSlugs.join(", ") || "—"}]`,
      )
      totalDestRows += result.syncedDestinationRows
      totalTransferRows += result.syncedTransferRows
    }
  }

  console.log(
    `\nDone. Updated ${totalDestRows} destination locale row(s) and ${totalTransferRows} transfer locale row(s).`,
  )
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
