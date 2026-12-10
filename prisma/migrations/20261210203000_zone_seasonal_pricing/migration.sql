-- CreateTable
CREATE TABLE IF NOT EXISTS "ZoneSeasonalPrice" (
    "id" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "vehicleType" "VehicleType" NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ZoneSeasonalPrice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ZoneSeasonalPrice_zoneId_vehicleType_active_idx" ON "ZoneSeasonalPrice"("zoneId", "vehicleType", "active");

CREATE INDEX IF NOT EXISTS "ZoneSeasonalPrice_startDate_endDate_idx" ON "ZoneSeasonalPrice"("startDate", "endDate");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "ZoneSeasonalPrice" ADD CONSTRAINT "ZoneSeasonalPrice_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "Zone"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
