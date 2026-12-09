-- Rozszerzenie potrzebne do ograniczenia EXCLUDE z równością na yachtId.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OWNER', 'STAFF');

-- CreateEnum
CREATE TYPE "YachtCategory" AS ENUM ('SAIL', 'MOTOR');

-- CreateEnum
CREATE TYPE "SizeClass" AS ENUM ('UP_TO_9M', 'OVER_9M');

-- CreateEnum
CREATE TYPE "BookingKind" AS ENUM ('BOOKING', 'BLOCK');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('OPTION', 'CONFIRMED', 'PAID', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AddonPricing" AS ENUM ('PER_BOOKING', 'PER_NIGHT', 'ON_REQUEST');

-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('ADVANCE', 'BALANCE', 'SECURITY');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');

-- CreateTable
CREATE TABLE "AdminUser" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'OWNER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "YachtType" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "yearLabel" TEXT NOT NULL,
    "berths" TEXT NOT NULL,
    "maxPeople" INTEGER NOT NULL,
    "category" "YachtCategory" NOT NULL DEFAULT 'SAIL',
    "sizeClass" "SizeClass" NOT NULL DEFAULT 'UP_TO_9M',
    "licenseRequired" BOOLEAN NOT NULL DEFAULT true,
    "depositAmount" INTEGER NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "features" TEXT[],
    "bookableOnline" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "YachtType_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Yacht" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "yachtTypeId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Yacht_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricePeriod" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,

    CONSTRAINT "PricePeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TypePrice" (
    "yachtTypeId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "pricePerNight" INTEGER NOT NULL,

    CONSTRAINT "TypePrice_pkey" PRIMARY KEY ("yachtTypeId","periodId")
);

-- CreateTable
CREATE TABLE "SeasonSettings" (
    "year" INTEGER NOT NULL,
    "weeklyStart" DATE NOT NULL,
    "weeklyEnd" DATE NOT NULL,
    "changeoverWeekday" INTEGER NOT NULL DEFAULT 6,
    "minNightsOffSeason" INTEGER NOT NULL DEFAULT 3,
    "optionHoldHours" INTEGER NOT NULL DEFAULT 48,
    "shortStayMaxNights" INTEGER NOT NULL DEFAULT 4,
    "shortStaySurchargePercent" INTEGER NOT NULL DEFAULT 20,
    "advancePercent" INTEGER NOT NULL DEFAULT 30,
    "balanceDueDays" INTEGER NOT NULL DEFAULT 30,
    "maxDiscountPercent" INTEGER NOT NULL DEFAULT 10,
    "bookingOpen" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "SeasonSettings_pkey" PRIMARY KEY ("year")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "licenseNumber" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "marketingConsent" BOOLEAN NOT NULL DEFAULT false,
    "isSchoolStudent" BOOLEAN NOT NULL DEFAULT false,
    "previousSeasons" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "kind" "BookingKind" NOT NULL DEFAULT 'BOOKING',
    "status" "BookingStatus" NOT NULL DEFAULT 'OPTION',
    "yachtId" TEXT NOT NULL,
    "customerId" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "people" INTEGER NOT NULL DEFAULT 0,
    "totalPrice" INTEGER NOT NULL DEFAULT 0,
    "priceBreakdown" JSONB,
    "optionExpiresAt" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'online',
    "notes" TEXT NOT NULL DEFAULT '',
    "crew" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Addon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pricing" "AddonPricing" NOT NULL,
    "price" INTEGER,
    "mandatory" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Addon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingAddon" (
    "bookingId" TEXT NOT NULL,
    "addonId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "total" INTEGER NOT NULL,

    CONSTRAINT "BookingAddon_pkey" PRIMARY KEY ("bookingId","addonId")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "kind" "PaymentKind" NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "provider" TEXT NOT NULL DEFAULT 'manual',
    "externalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingEvent" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actor" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,

    CONSTRAINT "BookingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailLog" (
    "id" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "html" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'logged',
    "error" TEXT,
    "bookingId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SearchLog" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "people" INTEGER,
    "results" INTEGER NOT NULL,

    CONSTRAINT "SearchLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminUser_email_key" ON "AdminUser"("email");

-- CreateIndex
CREATE UNIQUE INDEX "YachtType_slug_key" ON "YachtType"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "PricePeriod_year_code_key" ON "PricePeriod"("year", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_number_key" ON "Booking"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_accessToken_key" ON "Booking"("accessToken");

-- CreateIndex
CREATE INDEX "Booking_yachtId_startDate_idx" ON "Booking"("yachtId", "startDate");

-- CreateIndex
CREATE INDEX "Booking_status_idx" ON "Booking"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Addon_code_key" ON "Addon"("code");

-- AddForeignKey
ALTER TABLE "Yacht" ADD CONSTRAINT "Yacht_yachtTypeId_fkey" FOREIGN KEY ("yachtTypeId") REFERENCES "YachtType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TypePrice" ADD CONSTRAINT "TypePrice_yachtTypeId_fkey" FOREIGN KEY ("yachtTypeId") REFERENCES "YachtType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TypePrice" ADD CONSTRAINT "TypePrice_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "PricePeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_yachtId_fkey" FOREIGN KEY ("yachtId") REFERENCES "Yacht"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingAddon" ADD CONSTRAINT "BookingAddon_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingAddon" ADD CONSTRAINT "BookingAddon_addonId_fkey" FOREIGN KEY ("addonId") REFERENCES "Addon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingEvent" ADD CONSTRAINT "BookingEvent_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailLog" ADD CONSTRAINT "EmailLog_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Ochrona przed podwójną rezerwacją na poziomie bazy:
-- dwa aktywne wpisy (opcja, potwierdzona, opłacona, blokada) na tym samym jachcie
-- nie mogą mieć nakładających się nocy. Zakres [start, end) – dzień zwrotu jest wolny.
ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_no_overlap"
  EXCLUDE USING gist (
    "yachtId" WITH =,
    daterange("startDate", "endDate", '[)') WITH &&
  ) WHERE ("status" IN ('OPTION', 'CONFIRMED', 'PAID'));

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_dates_check" CHECK ("endDate" > "startDate");
