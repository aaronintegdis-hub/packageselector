-- Prisma initial migration for Integrity Package Management domain
-- This SQL assumes PostgreSQL

-- Enums
DO $$ BEGIN
    CREATE TYPE "HardwareFinish" AS ENUM ('satin_nickel','aged_bronze','matte_black','satin_brass','polished_chrome');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "ComponentUnit" AS ENUM ('EACH','LF','PER_DOOR_SET');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "ComponentType" AS ENUM ('interiorDoor','exteriorDoor','hardware');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "ComponentCategory" AS ENUM ('baseboard','casing','crown','generalTrim');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "WooEntityType" AS ENUM ('PRODUCT','ORDER','QUOTE','COMPONENT','PACKAGE');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "WooSyncStatus" AS ENUM ('PENDING','SYNCED','ERROR');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "QuoteUserRole" AS ENUM ('builder','contractor','homeowner','other');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    CREATE TYPE "SystemRoleName" AS ENUM ('ADMIN','SALES','ESTIMATOR','VIEWER');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Tables
CREATE TABLE IF NOT EXISTS "PackageStyle" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL UNIQUE,
  "description" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Tier" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL UNIQUE,
  "sortOrder" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "StyleTier" (
  "id" TEXT PRIMARY KEY,
  "styleId" TEXT NOT NULL REFERENCES "PackageStyle"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "tierId" TEXT NOT NULL REFERENCES "Tier"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "installIntDoor" NUMERIC(10,2),
  "installExtDoor" NUMERIC(10,2),
  "installTrimLF" NUMERIC(10,2),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT style_tier_unique UNIQUE ("styleId", "tierId")
);

CREATE TABLE IF NOT EXISTS "Component" (
  "id" TEXT PRIMARY KEY,
  "code" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "unit" "ComponentUnit" NOT NULL,
  "type" "ComponentType",
  "category" "ComponentCategory",
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "StyleTierComponentPrice" (
  "id" TEXT PRIMARY KEY,
  "styleTierId" TEXT NOT NULL REFERENCES "StyleTier"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "componentId" TEXT NOT NULL REFERENCES "Component"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "price" NUMERIC(10,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT style_tier_component_unique UNIQUE ("styleTierId", "componentId")
);

CREATE TABLE IF NOT EXISTS "StyleTierHardwareOption" (
  "id" TEXT PRIMARY KEY,
  "styleTierId" TEXT NOT NULL REFERENCES "StyleTier"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "finish" "HardwareFinish" NOT NULL,
  CONSTRAINT style_tier_finish_unique UNIQUE ("styleTierId", "finish")
);

CREATE TABLE IF NOT EXISTS "Quote" (
  "id" TEXT PRIMARY KEY,
  "styleTierId" TEXT NOT NULL REFERENCES "StyleTier"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "hardwareFinish" "HardwareFinish",
  "interiorDoors" INTEGER NOT NULL,
  "exteriorDoors" INTEGER NOT NULL,
  "sqFt" INTEGER NOT NULL,
  "windows" INTEGER NOT NULL DEFAULT 0,
  "mainLivingSqFt" INTEGER NOT NULL DEFAULT 0,
  "includeInstallation" BOOLEAN NOT NULL DEFAULT FALSE,
  "taxRate" NUMERIC(5,4) NOT NULL,
  "materialSubtotal" NUMERIC(12,2) NOT NULL,
  "installSubtotal" NUMERIC(12,2) NOT NULL DEFAULT 0,
  "taxAmount" NUMERIC(12,2) NOT NULL,
  "total" NUMERIC(12,2) NOT NULL,
  "contactName" TEXT NOT NULL,
  "contactEmail" TEXT NOT NULL,
  "contactPhone" TEXT,
  "projectZip" TEXT NOT NULL,
  "userRole" "QuoteUserRole" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "User" (
  "id" TEXT PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "name" TEXT,
  "phone" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Role" (
  "id" TEXT PRIMARY KEY,
  "name" "SystemRoleName" NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS "UserRole" (
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "roleId" TEXT NOT NULL REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  PRIMARY KEY ("userId", "roleId")
);

CREATE TABLE IF NOT EXISTS "CompetitorPriceSnapshot" (
  "id" TEXT PRIMARY KEY,
  "competitor" TEXT NOT NULL,
  "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT
);

CREATE TABLE IF NOT EXISTS "CompetitorPriceItem" (
  "id" TEXT PRIMARY KEY,
  "snapshotId" TEXT NOT NULL REFERENCES "CompetitorPriceSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "componentName" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "price" NUMERIC(10,2) NOT NULL
);

CREATE TABLE IF NOT EXISTS "BlueprintAnalysis" (
  "id" TEXT PRIMARY KEY,
  "quoteId" TEXT REFERENCES "Quote"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "blueprintUrl" TEXT,
  "sqFt" INTEGER,
  "interiorDoors" INTEGER,
  "exteriorDoors" INTEGER,
  "windows" INTEGER,
  "mainLivingSqFt" INTEGER,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "WooSyncState" (
  "id" TEXT PRIMARY KEY,
  "entityType" "WooEntityType" NOT NULL,
  "localId" TEXT NOT NULL,
  "externalId" TEXT,
  "status" "WooSyncStatus" NOT NULL DEFAULT 'PENDING',
  "lastSyncedAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "payload" JSONB,
  CONSTRAINT woo_entity_local_unique UNIQUE ("entityType", "localId")
);

-- Triggers to update updatedAt columns
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  CREATE TRIGGER package_style_updated_at
  BEFORE UPDATE ON "PackageStyle"
  FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TRIGGER style_tier_updated_at
  BEFORE UPDATE ON "StyleTier"
  FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TRIGGER component_updated_at
  BEFORE UPDATE ON "Component"
  FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TRIGGER price_updated_at
  BEFORE UPDATE ON "StyleTierComponentPrice"
  FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TRIGGER user_updated_at
  BEFORE UPDATE ON "User"
  FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
EXCEPTION WHEN duplicate_object THEN null; END $$;
