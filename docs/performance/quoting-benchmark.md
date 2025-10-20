Quoting engine performance and load testing

Goals
- Validate that the estimate calculation remains responsive under typical internal usage and scripted load.
- Establish baseline SLAs and remediation playbook.

How to run (no tooling required)
- Open packages2.html in a Chromium-based browser.
- Append ?debug=1 to the URL to reveal the Debug panel.
- Click "Run Quoting Benchmark" to execute a compute-only benchmark over N iterations.
- Optionally adjust iterations in the input field and re-run.
- Use the "Simulate File Upload" input to measure client-side file read latency and throughput (MB/s). No data is uploaded.

Default SLA targets (Phase 1)
- Estimator compute: p95 < 3ms per calculation on a typical laptop (Chrome 120+), N=10,000 iterations.
- UI step transitions: p95 < 50ms to show step after click.
- Synthetic file read throughput: > 100 MB/s on SSD-backed systems; single read latency < 100ms for <10MB files.

Remediation steps if SLAs fail
- Profile hotspots via Chrome Performance panel; ensure calculation is pure and avoids layout thrash.
- Reduce DOM writes: calculate totals in a pure function and batch UI updates (already implemented).
- Defer heavy work off the main thread (Web Worker) if needed.
- For file handling, stream via ReadableStream or chunked reads; avoid base64 conversions.

Reporting
- Capture console output from the Debug panel (ops/sec, avg ms/iter, file read metrics) and attach to QA notes.
- Re-test across modern browsers (Chrome, Edge, Firefox) and representative hardware.
