Bug triage process (Phase 1)

Severity levels
- S1 – Blocking: prevents estimates, crashes, or corrupts data
- S2 – Major: critical path issues with workarounds
- S3 – Minor: UI quirks, copy, low-risk defects
- S4 – Trivial: cosmetics, polish, non-blocking

Intake
- Use a shared tracker with the following template:
  - Title, Severity, Environment (URL, browser), Steps to reproduce, Expected vs actual, Screenshots/Video, Console output
  - Attach relevant fixture(s) from /fixtures and performance metrics if applicable

Triage cadence
- Daily standup review of new issues
- S1/S2: assign immediately; hotfix if required
- S3/S4: prioritize for the next sprint

Verification
- QA re-test on the same environment and across another browser
- Verify no regression on critical flows (smoke test)

Metrics
- Time-to-acknowledge, time-to-fix, reopen rate
- Track via analytics and manual runbooks
