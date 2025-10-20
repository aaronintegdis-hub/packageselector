Analytics instrumentation plan

Overview
- A lightweight analytics client is embedded in packages2.html
- Disabled by default. Enable via:
  - URL query: ?analytics=on
  - Or localStorage: set irp_analytics_enabled = "true"
- Provider selection (auto):
  - If window.posthog is present, uses PostHog and capture(event, props)
  - Else if window.analytics is present, uses Segment and analytics.track(event, props)
  - Else, logs to console: [analytics] <event> props

Event catalog
- app_loaded
  - Fired after both tools initialize; includes URL and user agent
- irp_step_view
  - stepIndex, stepId
- irp_style_selected
  - style
- irp_tier_selected
  - tier
- irp_option_selected
  - key, value
- irp_test_preset_applied
  - preset
- irp_install_toggle
  - enabled (true/false)
- irp_estimate_calculated
  - style, tier, includeInstallation, subtotal, tax, total (rounded)
- irp_estimate_submitted
  - role, includeInstallation, counts (doors, windows), sqFt
- config_style_change
  - style
- config_tier_change
  - tier
- config_component_price_change
  - compId, newPrice
- config_install_toggle
  - enabled

Privacy and PII
- Do not send names, emails, phone numbers, or ZIP codes.
- Only aggregate or non-identifying fields are included.

Enable provider scripts (optional)
- PostHog: include their snippet in the page or via a tag manager and set the project key in the snippet. The embedded client will auto-detect window.posthog.
- Segment: include analytics.js with your write key. The embedded client will auto-detect window.analytics.

Testing
- With analytics disabled, events log to console only.
- Enable ?analytics=on and verify events are captured by the provider or appear in console.
