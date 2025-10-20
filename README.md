Integrity Package Management - Prisma Schema, Migrations, and Seed

Overview
- Adds a Prisma data model capturing packages, components, tiers, hardware options, quotes, users/roles, competitor price snapshots, blueprint analyses, and WooCommerce sync tracking.
- Includes an initial SQL migration and a seed script that normalizes the existing sharedPackageData into relational tables.
- Provides shared TypeScript types that can be consumed by both Next.js and NestJS layers.

Directory Structure
- prisma/schema.prisma: Prisma schema
- prisma/migrations/0001_init/migration.sql: Initial SQL migration (PostgreSQL)
- scripts/seed.js: Seed script that loads data/sharedPackageData.json and writes normalized rows via Prisma Client
- data/sharedPackageData.json: JSON copy of the current packages data from packages2.html
- shared/types.ts: Shared TypeScript domain types

Getting Started
Prerequisites
- Node.js >= 18
- PostgreSQL instance with a database you can connect to

Environment
- Create a .env file in the repository root with:
  DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DB?schema=public"

Install and Generate
1) Install dependencies
   npm install

2) Generate Prisma Client
   npx prisma generate

Apply Migrations
Option A: Use the provided SQL file
- psql "$DATABASE_URL" -f prisma/migrations/0001_init/migration.sql

Option B: Use Prisma Migrate
- npx prisma migrate dev --name init
  (This will generate and apply migrations based on prisma/schema.prisma)

Seeding the Database
- The seed script converts data/sharedPackageData.json (copied from packages2.html sharedPackageData) into:
  - PackageStyle (Traditional, Modern, Shaker)
  - Tier (Essentials, Select, Premium)
  - StyleTier (style+tier) with per-tier installation rates
  - Component (unique per code)
  - StyleTierComponentPrice (price per component per style+tier)
  - StyleTierHardwareOption (allowed finishes per style+tier)
  - Role (ADMIN, SALES, ESTIMATOR, VIEWER)

Run the seed script
  node scripts/seed.js

Notes
- If you update the sharedPackageData in packages2.html, mirror those changes into data/sharedPackageData.json before re-running the seed.
- The schema defines enums for hardware finishes, component units/types/categories, user roles, and Woo sync statuses to keep data consistent.
- Quotes are persisted with summary totals so reporting does not require recomputation.

Shared Types for Next.js and NestJS
- Import shared/types.ts from your server or web app to align compile-time types across layers.

Example Imports
- Server (NestJS)
  import { StyleName, TierName, HardwareFinish } from '../shared/types';

- Web (Next.js)
  import type { SharedPackageData } from '../shared/types';

Scripts in package.json
- prisma:generate: npx prisma generate
- prisma:migrate:dev: npx prisma migrate dev --name init
- prisma:migrate:deploy: npx prisma migrate deploy
- prisma:studio: npx prisma studio
- seed: node scripts/seed.js

Troubleshooting
- If you encounter enum value errors during seeding, verify the hardware finishes match the enum values declared in prisma/schema.prisma.
- Ensure DATABASE_URL is set and reachable.
