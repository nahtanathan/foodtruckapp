# 1.3.0 App Store review draft — not submitted
Existing app ID 6768163301, bundle com.notfahren12.foodtruckpermittracker. Do not create a second app.
The production App Store description, screenshots, pricing, privacy form, and current availability are unchanged.

## What's new — use after on-device verification
- Record estimated application and renewal fees and see the budget for active units.
- Find source links for checklist requirements when available.
- Improve inspection packets with clearer document status, unit-specific records, and multi-page copies where supported.
- Improve signed-out launch, preview switching, and reminder consent.
- Permit Tracker Pro: monthly or annual access for up to two active units. Existing data remains accessible. Include this line only after Apple sandbox and backend entitlement tests pass.

## Subscription drafts — not created
Group: Permit Tracker Pro
- Monthly: com.notfahren12.foodtruckpermittracker.pro.monthly — proposed US price $7.99/mo.
- Annual: com.notfahren12.foodtruckpermittracker.pro.annual — proposed US price $59.99/year.
- App remains free to install; no claims about price localization or Apple approval before verification.

## Review gates
1. Confirm Apple-paid agreement, tax/banking status, previous build status and availability.
2. Create and test both subscriptions in the same group; ensure sandbox purchase, renewal, expiry, refund, restore and account-switch scenarios.
3. Privacy update: accurately disclose actual purchase records, user ID, referral attribution and processors, with current official policy URL; verify third-party SDK disclosures. No unsupported privacy claims.
4. Use a dedicated demo/review account with synthetic two-unit data and sample permits; never use George's or Nathan's real records or credentials.
5. Capture new device screenshots if needed; verify actual native scan, multi-page packet, offline cache, signed-out cold launch. Include valid review notes and sandbox instructions.
6. Upload a signed candidate to TestFlight; the first subscriptions and new app version must go into the same draft review submission. No public release ahead of those gates.

Apple: https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase
Expo: https://docs.expo.dev/submit/ios/
