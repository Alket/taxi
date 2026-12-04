-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "acquisitionChannel" TEXT,
ADD COLUMN     "landingPath" TEXT,
ADD COLUMN     "referrerHost" TEXT,
ADD COLUMN     "utmCampaign" TEXT,
ADD COLUMN     "utmMedium" TEXT,
ADD COLUMN     "utmSource" TEXT;

-- CreateTable
CREATE TABLE "ConversionEvent" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'direct',
    "referrerHost" TEXT,
    "path" TEXT,
    "location" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConversionEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Booking_acquisitionChannel_idx" ON "Booking"("acquisitionChannel");

-- CreateIndex
CREATE INDEX "Booking_createdAt_idx" ON "Booking"("createdAt");

-- CreateIndex
CREATE INDEX "ConversionEvent_eventType_createdAt_idx" ON "ConversionEvent"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "ConversionEvent_channel_createdAt_idx" ON "ConversionEvent"("channel", "createdAt");

-- CreateIndex
CREATE INDEX "ConversionEvent_createdAt_idx" ON "ConversionEvent"("createdAt");
