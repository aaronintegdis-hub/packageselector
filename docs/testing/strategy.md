Testing strategy and QA automation plan

Overview
- This project is a single static HTML file with embedded CSS/JS and no build tooling. Testing and automation must be introduced with minimal friction and without breaking current workflows.

Test matrix
- Unit tests (Jest)
  - Scope: pure calculation logic for estimating totals, helpers (when extracted), input validation utilities.
  - Approach: colocate tests in tests/unit; run with jsdom environment.
- Integration tests (Supertest)
  - Scope: N/A (no server). If a basic Node/Express shim is introduced in the future for form handling, wire Supertest for request/response validation.
  - Current approach: Documented only; no runtime dependency added.
- Contract tests (Pact)
  - Scope: hypothetical integrations with WooCommerce, competitor pricing APIs, and a blueprint parsing service.
  - Approach: Define provider/consumer contracts under tests/contracts using the fixtures provided in /fixtures. Do not run in CI until Node toolchain is introduced.
- End-to-end tests (Playwright)
  - Scope: critical user flows across the estimator wizard and the backend configurator.
  - Approach: Define scenarios in docs now; once Node toolchain is introduced, add Playwright with headless Chromium to automate flows.

Critical flows to cover E2E
- Estimator wizard
  - Select style -> Select tier -> Choose hardware -> Enter project specs -> Toggle installation -> Enter contact info -> View estimate -> Simulated submit.
- Backend configurator
  - Switch style and tier -> Adjust granular component price -> Toggle installation -> Verify recalculated totals.

Fixtures and synthetic data
- Located in /fixtures; mirror production-like payloads:
  - packages.pricing.json: snapshot of style/tier/component pricing used by the estimator.
  - competitor_apis/mock_pricing_response.json: representative competitor API payload.
  - woocommerce/sandbox_order.json: example order payload for WooCommerce sandbox.
  - blueprint_service/stub_response.json: stubbed metadata extracted from blueprint uploads.
  - users/test_contacts.json: common test contacts for non-PII testing.

Environments
- Local: open packages2.html directly in a browser. Add ?debug=1 to enable a hidden debug panel and synthetic benchmarks.
- Staging/Prod: do not introduce runtime dependencies unless keys are provided; analytics defaults to console-only logging.

Tooling introduction plan (non-breaking)
- Phase A (this PR): docs, fixtures, analytics hooks, in-browser perf benchmark and upload stub, no Node dependencies.
- Phase B: add package.json devDependencies (Jest, Playwright) and minimal scripts; wire Playwright for headless E2E against the static file served via a simple http-server.
- Phase C: add Pact contracts and CI job to verify contracts against mocked providers.

Performance and load testing
- Use the built-in debug panel (enable with ?debug=1) to:
  - Run quoting engine benchmark (pure compute, no DOM writes) and capture ops/sec.
  - Simulate file upload pipeline using FileReader to approximate throughput and latency.
- See docs/performance/quoting-benchmark.md for SLAs and remediation steps.

Analytics and instrumentation
- Lightweight analytics client is embedded and disabled by default. Enable via query param analytics=on or localStorage key irp_analytics_enabled=true.
- Supported providers: PostHog and Segment (if their global objects are present). Otherwise, events are logged to console.
- Event catalog and mapping in docs/analytics/instrumentation.md

Bug triage and release readiness
- See docs/release/checklist-phase1.md and docs/release/bug-triage-process.md
- Training materials in docs/release/training-materials.md
