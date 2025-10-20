Integrity Package Management Tool

Overview
- Single-page estimator and backend configurator for Integrity Pro-Ready packages
- Now includes a light-weight WooCommerce integration layer to:
  - Authenticate against a WooCommerce store via REST API (v3)
  - Map package component IDs to WooCommerce product SKUs
  - Push an estimate (quote) as a draft order with line items (phase 1: internal/draft orders)
  - Periodically synchronize product catalog pricing into the estimator
  - Provide mock mode for offline development/testing without a live WooCommerce store

Files
- packages2.html: Main UI and all logic (no build tooling).
- README.md: This document.

WooCommerce integration quick start
1) Open packages2.html in a browser.
2) Go to the Backend - Pricing Adjuster tab, scroll to the WooCommerce Integration section.
3) Choose one of the following modes:
   - Mock mode (default):
     - Do not enter a store URL or API keys, just enable Use Mock Mode.
     - You can run tests and simulate catalog sync and order creation without a real WooCommerce instance.
   - Live WooCommerce:
     - Store URL: https://yourstore.com (must be HTTPS for browser requests).
     - Consumer Key and Consumer Secret: generated in WooCommerce Admin under:
       - WooCommerce > Settings > Advanced > REST API > Add key
       - Permissions: Read/Write (required to create orders)
     - Ensure your WooCommerce site allows CORS for the REST API if you load the estimator from a different origin. Otherwise the browser will block requests. An alternative is to proxy API calls via your own backend.

What is created in WooCommerce
- A draft (pending) order with:
  - line_items: all material components based on your selected package and calculated quantities.
  - fee_lines: a single Installation (estimated) line if you toggled installation on.
  - meta_data: irp_package, irp_zip, irp_user_role to help your team triage quotes.
- Note: The store’s taxes/shipping/discounts are not calculated by this tool; the order will be priced by the products’ current prices in WooCommerce.

SKU mapping
- Component IDs from the estimator (e.g., int_door_trad_ess) are mapped to default SKUs using the pattern:
  - IRP-<COMP_ID_UPPERCASED_WITH_DASHES>
  - Example: int_door_trad_ess -> IRP-INT-DOOR-TRAD-ESS
- You can keep your WooCommerce SKUs aligned to this scheme, or adapt the code to maintain a custom mapping.
- The catalog sync uses this mapping to locate products and update estimator prices.

Catalog synchronization
- Press Sync Catalog Now in the WooCommerce Integration section to:
  - Fetch products via /wp-json/wc/v3/products
  - Build an SKU -> product index
  - Update estimator component prices when matching SKUs are found
- A background sync runs hourly while the page is open (only in live mode).

Tests and mocks
- Press Run WooCommerce Tests to execute a small in-browser test suite in Mock Mode:
  - Verifies SKU map is generated
  - Runs a mock catalog sync
  - Creates a mock draft order and checks it contains line items
- Mock mode also fabricates products from your estimator’s current component prices so you can test end-to-end without a live store.

Pushing a quote to WooCommerce
- Complete the estimator on the Frontend - Quoting Tool tab.
- On the final estimate step, press "Push to WooCommerce".
- Status will display below the button and a link to open the order will appear on success.

Security and deployment notes
- Direct browser-to-WooCommerce REST calls require CORS and expose API keys to the client. For production, route API calls through a secure backend under your control and store secrets server-side.
- This codebase remains a static single file for ease of demo/testing. For production, extract the WooCommerce integration into a backend service and call it from the UI.

Troubleshooting
- CORS errors: Serve the estimator from the same origin as the store, or set up a proxy/backend.
- 401/403 from WooCommerce: Verify keys, permissions, and that you’re calling the v3 REST endpoints.
- Products not found: Ensure your WooCommerce SKUs follow the IRP-<...> pattern or adapt the mapping in packages2.html.
