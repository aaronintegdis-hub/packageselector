Phase 1 internal launch checklist

Readiness gates
- Features in scope
  - Estimator wizard (style, tier, options, specs, installation, contact, estimate summary)
  - Backend configurator (style/tier selection, granular pricing, spec sliders, installation toggle)
- Non-functional
  - Performance benchmark meets SLAs (see docs/performance/quoting-benchmark.md)
  - Analytics disabled by default; can be enabled for pilot via query param or localStorage

QA and testing
- Test matrix executed across latest Chrome and Edge on Windows/macOS
- Happy-path E2E flows pass using manual or scripted steps (Playwright planned)
- Cross-check totals between frontend estimator and backend configurator for sample fixtures

Data and fixtures
- Synthetic fixtures prepared in /fixtures
- No real customer PII used; use users/test_contacts.json

Analytics and observability
- PostHog/Segment keys configured only in staging; events verified via console in dev
- Event catalog reviewed (docs/analytics/instrumentation.md)

Training and support
- Team walkthrough using docs/release/training-materials.md
- Bug triage process understood (docs/release/bug-triage-process.md)

Rollout plan
- Internal pilot: QA and sales team only (1–2 weeks)
- Feedback collection and severity-based triage
- Go/no-go review before external exposure
