# ADR-001: Finalize Architecture, Tech Stack, and Integration Strategy for the Production Package Selector

Status: Proposed
Date: 2025-10-20
Owners: Engineering (Platform, Web, Services)
Reviewers: Product, Sales, Operations

1. Context
- We currently have a single static HTML application (packages2.html) that implements both:
  - A customer-facing estimator wizard (Integrity Pro-Ready) and
  - An internal price configurator
  sharing a single in-memory data model named sharedPackageData (style → tier → {components, installation, options}).
- We need to move to a production-ready, secure, multi-environment architecture that supports:
  - Persistent data and versioned pricing
  - Authn/authz and role-based workflows
  - Integrations (WooCommerce, competitor price feeds)
  - AI/ML blueprint parsing
  - Operational observability and safe deployments

2. Decision
We will build a services-oriented web platform composed of:
- Frontend UI: Next.js 14 (React/TypeScript) with Tailwind CSS and shadcn/ui
- Backend API: NestJS (TypeScript)
- Persistence: PostgreSQL (via Prisma ORM)
- Background jobs/queues: Redis + BullMQ
- Object/file storage: AWS S3
- AI/ML service: Python FastAPI blueprint parsing microservice
- Authentication: NextAuth in the Next.js app, backed by the NestJS API for identity and tokens
- Integrations: WooCommerce REST, competitor price ingestion pipeline
- Hosting: Vercel (web), AWS ECS/Fargate (API + ML service), AWS RDS (Postgres), AWS ElastiCache (Redis)

3. Architecture Overview
- Next.js App (Vercel)
  - Public estimator wizard and internal configurator UI (role-gated)
  - NextAuth for session management
  - Calls NestJS API using user bearer tokens (obtained through NextAuth credentials flow that delegates to the API)
- NestJS API (ECS/Fargate)
  - Domain endpoints for packages, components, pricing policies, estimates, options, integrations
  - Issues and validates tokens for NextAuth, enforces RBAC
  - Orchestrates background jobs via BullMQ/Redis
  - Signs S3 upload/download URLs
- PostgreSQL (RDS)
  - Source of truth for packages, components, installation rates, options, estimates, users, roles, integrations, feature flags
- Redis (ElastiCache)
  - BullMQ queues (ingestion, ML parsing, recalculation)
  - Short-lived caches for read-heavy endpoints
- S3
  - Storage of blueprint files and other artifacts; presigned uploads from Next.js
- FastAPI ML microservice
  - Processes blueprint files (PDF/images), outputs structured project spec JSON (doors/windows/linear feet)
  - Called asynchronously from Nest service workers via S3 path + job ID

4. Tech Stack Details
- Next.js 14 + React + TypeScript
  - App Router, server actions for non-sensitive mutations (when appropriate), RSC for read-heavy screens
  - Tailwind CSS + shadcn/ui for consistent, accessible components
  - NextAuth for auth; Credentials provider that exchanges username/password (or OAuth in future) with the Nest API, storing a JWT in NextAuth session
- NestJS (TypeScript)
  - Modules: auth, users, packages, components, pricing, estimates, options, integrations, webhooks, files
  - Validation with class-validator, pipes; guards for RBAC
  - Swagger/OpenAPI for API docs
- Prisma + PostgreSQL
  - Prisma Migrate for schema evolution, Prisma Client for typesafe data
  - Seed scripts to initialize package styles/tiers/components/options (see Migration Plan)
- Redis + BullMQ
  - Queues: ingestion (competitor), blueprint-parse, recompute-estimate, woocommerce-sync
  - Concurrency controls and retries with backoff
- AWS S3
  - Buckets per environment; presigned POST for uploads from the browser
  - Server-side encryption (SSE-S3), object lifecycle policies
- FastAPI (Python)
  - Endpoints: POST /parse-blueprint (body: S3 key or presigned URL; returns job token immediately)
  - Workers read S3 file, run OCR/vision pipeline, write JSON to S3 and/or return to Nest via callback webhook

5. Data and Domain Model (initial)
Mapping from current sharedPackageData to new normalized schema.
Current model (in packages2.html):
- Styles: Traditional, Modern, Shaker
- Tiers: Essentials, Select, Premium (per style)
- Each style/tier contains:
  - components: keyed by componentId with name, unit, price, type/category
  - installation: intDoor, extDoor, trimLF
  - options: hardwareFinish[]

Target relational model
- Style(id, name)
- Tier(id, name, sortOrder)
- Package(id, styleId FK, tierId FK, status, version, effectiveFrom, effectiveTo)
- Component(id, sku?, name, unit: enum[each, LF, perDoorSet], type: enum[interiorDoor, exteriorDoor, hardware, trim], category?: enum[baseboard, casing, crown, generalTrim])
- PackageComponent(id, packageId FK, componentId FK, unitPrice)
- PackageInstallationRate(id, packageId FK, intDoor, extDoor, trimLF)
- OptionGroup(id, key e.g. hardwareFinish, label)
- OptionValue(id, groupId FK, value e.g. satin_nickel, label, meta)
- PackageOptionValue(packageId FK, optionValueId FK) for availability
- Estimate(id, packageId FK, userId FK?, status, createdAt)
- EstimateLineItem(id, estimateId FK, componentId FK, quantity, unitPriceSnapshot)
- PricingPolicy(id, region, taxRate, wasteFactor, rules JSON)
- IntegrationMapping(id, source: enum[woocommerce, competitor], externalId, internalRef, mapping JSON)
- FeatureFlag(key, enabled, audience JSON)

Key notes
- Unit and type/category enums align with current logic to compute quantities (doors/windows/LF and options)
- PackageComponent holds the tier/style-specific component pricing (like sharedPackageData.*.components[compId].price)
- PackageInstallationRate maps installation defaults per package
- OptionGroup/OptionValue hold allowed options, e.g., hardwareFinish per-package via PackageOptionValue
- PricingPolicy stores region tax (NWA 9.75% initially), waste factor defaults, and can evolve without code changes

6. API Surface (abridged)
- Auth
  - POST /auth/login → {accessToken, refreshToken}
  - GET /auth/me
- Packages
  - GET /packages?style=Traditional&tier=Essentials
  - GET /packages/:id
  - POST /packages (admin)
  - PUT /packages/:id (admin)
  - GET /packages/:id/options
- Components
  - GET /components?packageId=...
  - PUT /packages/:id/components/:componentId (admin)
- Installation rates
  - GET/PUT /packages/:id/installation (admin)
- Estimates
  - POST /estimates (inputs: project specs, includeInstallation, options, packageId)
  - GET /estimates/:id
- Files
  - POST /files/presign-upload → {url, fields}
- Integrations
  - POST /integrations/woocommerce/sync (admin)
  - POST /integrations/competitors/ingest (admin)
  - POST /integrations/blueprints/parse → enqueue ML job

7. Auth Strategy: NextAuth backed by API
- NextAuth Credentials provider in Next.js submits to NestJS /auth/login
- NestJS issues JWT (access + refresh). NextAuth stores access token in its JWT session
- Next.js attaches Authorization: Bearer <accessToken> to API requests; on expiry uses refresh flow via NextAuth jwt callback
- Roles/permissions are embedded in JWT claims; NestJS also checks DB
- Future: move to OAuth/OIDC provider backed by the API (not required for v1)

8. WooCommerce REST Integration
Use WooCommerce REST API v3 with key/secret over HTTPS.
- Data flow (two directions, configurable):
  1) Publish package SKUs/prices to Woo (one product per Package or per Component, decided per channel):
     - Trigger: manual or on publish in admin, via BullMQ job woocommerce-sync
     - Map Package/Component → Woo product (name, SKU, price, attributes for style/tier/options)
     - Maintain IntegrationMapping rows for IDs
  2) Pull product price updates from Woo into our PackageComponent prices (optional, if Woo is the master for retail)
     - Scheduled job pulls deltas by updated_at, reconciles into staging table, requires admin review before apply
- Orders: optionally fetch Woo orders referencing our SKUs to open internal opportunities/estimates
- Rate limits and retries handled by BullMQ
- Secrets stored in environment-specific Secret Manager (e.g., AWS SSM Parameter Store) and Vercel env vars for frontend-only keys when needed

9. Competitor Price Ingestion
- Sources: CSV feeds, REST APIs, or HTML pages (screen-scraping only if allowed by TOS)
- Pipeline:
  - Fetch connector writes raw artifact to S3 and a staging table
  - Normalize into Component-like rows keyed by competitor + component signature
  - Compare against our PackageComponent baseline; compute deltas and trends
  - Expose admin UI for review; only applied after manual approval
- Jobs scheduled via BullMQ; observability via job events and logs

10. AI/ML Blueprint Parsing Workflow
- UX: user uploads blueprint (PDF/images) → presigned S3 upload → returns upload key
- NestJS enqueues blueprint-parse job with S3 key and desired outputs (e.g., interior/exterior door counts, windows, main living sq ft)
- FastAPI service:
  - Downloads object from S3
  - Runs OCR/vision pipeline (pluggable; start with conservative rule-based + OCR; iterate towards advanced models)
  - Writes results JSON back to S3 (or returns data to Nest via webhook)
- NestJS marks job complete → stores structured specs in Estimate inputs; estimator re-runs
- Provide fallback manual review and corrections in UI

11. Migration Plan for sharedPackageData → Domain Model
Source: packages2.html defines sharedPackageData with nested styles/tiers.
- Step 1: Extract and serialize current sharedPackageData to JSON (one-time snapshot)
- Step 2: Define Prisma schema matching “Target relational model”
- Step 3: Seed Script
  - Create Styles (Traditional, Modern, Shaker)
  - Create Tiers (Essentials, Select, Premium)
  - For each style/tier:
    - Create Package
    - Upsert Components for each componentId (keeping component type/category, unit)
    - Create PackageComponent rows with the unitPrice from sharedPackageData
    - Create PackageInstallationRate with intDoor/extDoor/trimLF
    - Create hardwareFinish OptionGroup and OptionValues; link available values per package
- Step 4: Implement pricing calculator in NestJS matching existing logic
  - Quantity derivation mirrors current JS logic (doors, windows, LF, crown conditions, waste factor)
  - Tax and waste factor pulled from PricingPolicy (initially NWA 9.75% and 10%)
- Step 5: Next.js UI uses API to fetch packages/options and compute estimates server-side
- Step 6: Decommission in-page model when parity is verified

12. Hosting and Deployment Targets
- Web (Next.js): Vercel
  - Preview deployments per PR; protected Env vars
- API (NestJS): AWS ECS/Fargate behind ALB; autoscaled on CPU/Memory; Blue/green via task sets
- ML (FastAPI): AWS ECS/Fargate service with GPU not required initially (CPU acceptable); scale-to-zero optional
- Database: AWS RDS (PostgreSQL 14+), multi-AZ for prod
- Cache/Queues: AWS ElastiCache (Redis 7+)
- Storage: AWS S3 with separate buckets per env
- DNS/Edge: CloudFront or Vercel Edge; WAF rules
- Observability: CloudWatch logs, OpenTelemetry traces from Nest, Vercel Analytics for web

13. Environment Strategy
- Environments: development, staging, production
- Separate RDS DBs, Redis clusters, S3 buckets per env
- Secrets via AWS SSM Parameter Store; Vercel env variables for frontend wiring (never expose secrets client-side)
- Migrations: Prisma Migrate in CI pipeline; gated for prod
- Feature flags: FeatureFlag table + SDK hooks in web to gate new capabilities

14. Phased Rollout Plan + Feature Toggles
- Phase 0 (Internal Alpha):
  - Admin configurator for package/component pricing in Next.js (role-gated)
  - Estimate calculation parity with current tool (unit tests + golden files)
  - No public traffic; no WooCommerce sync
  - Flags: estimator_public=false, woo_sync=false, ai_blueprint=false
- Phase 1 (Pilot Builders):
  - Public estimator with email capture; optional install pricing
  - WooCommerce sync (publish-only) behind flag; manual approval of price pushes
  - Flags: estimator_public=true, woo_sync_publish=true
- Phase 2 (Public GA):
  - Bidirectional WooCommerce sync optional, competitor ingestion read-only insights
  - AI blueprint parsing opt-in
  - Flags: woo_sync_bidirectional=true, competitor_ingest=true, ai_blueprint=true

15. Security and Compliance
- Enforce HTTPS everywhere; short-lived presigned URLs for S3
- JWT access tokens with appropriate scopes; refresh rotation; MFA for admin users (future)
- Input validation and output encoding; file type/size checks on upload
- PII minimization and retention policies

16. Risks and Mitigations
- Data drift between WooCommerce and internal pricing → staged sync + approvals, audit logs
- ML extraction accuracy → human-in-the-loop review and corrections
- Token/session handling between NextAuth and API → comprehensive e2e tests, refresh flow in NextAuth callbacks
- Cost creep on AWS → autoscaling policies and lifecycle policies for S3; right-size RDS/Redis

17. Open Questions
- Do we represent each Package as a single Woo product, or do we expose Components individually for better merchandising?
- Should NestJS be the identity provider for OAuth/OIDC, or do we integrate a managed IdP later (Auth0/Cognito)?
- What competitor data sources are contractually permitted for ingestion beyond CSV feeds?
- Regionalization beyond NWA: do we need multi-region pricing policies now?

18. Stakeholder Sign-off
- Product: _____  Date: _____
- Sales:   _____  Date: _____
- Ops:     _____  Date: _____
- Eng:     _____  Date: _____

19. Appendix A: Example Quantity Rules (parity with current tool)
- Interior doors: count from user input
- Exterior doors: count from user input
- Hardware: interior + exterior doors
- Baseboard LF: sqFt * 1.0 * (1 + wasteFactor)
- Casing LF: (intDoors*17 + extDoors*20 + windows*17) * (1 + wasteFactor)
- Crown LF: if (tier=Premium) OR (tier=Select and crownPrice>0): max(0, (4 * sqrt(mainLivingSqFt)) * 1.2) * (1 + wasteFactor)
- Sales tax: pricing subtotal (+ install if included) * taxRate

20. Appendix B: Initial Prisma Schema Sketch (non-binding)
- See Domain Model section; actual schema will be implemented with Prisma Migrate and reviewed in code.
