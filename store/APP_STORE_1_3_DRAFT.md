# 1.3.0 App Store review draft — not submitted
Existing app ID 6768163301, bundle com.notfahren12.foodtruckpermittracker. Do not create a second app.
The production App Store description, screenshots, pricing, privacy form, and current availability are unchanged.

## What's new — use after on-device verification
- Record estimated application and renewal fees and see the budget for active units.
- Find source links for checklist requirements when available.
- Improve inspection packets with clearer document status, unit-specific records, and multi-page copies where supported.
- Improve signed-out launch, preview switching, and reminder consent.
- Permit Tracker Pro: monthly or annual access for up to two active units. Existing data remains accessible. Include this line only after Apple sandbox and backend entitlement tests pass.

## Subscription drafts — created, not submitted
Group: Permit Tracker Pro
- Monthly: com.notfahren12.foodtruckpermittracker.pro.monthly — draft US price $7.99/mo.
- Annual: com.notfahren12.foodtruckpermittracker.pro.annual — draft US price $59.99/year.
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

## Dec 24 discoverability / ASO baseline and candidate
The current public Apple listing is indexed by web search: https://apps.apple.com/us/app/food-truck-permit-tracker/id6768163301 . Apple Analytics through Dec 23 reports one first-time download (Dec 18); sessions and retention are suppressed for insufficient opt-in data. Do not represent installs or conversion as proof of active use.

Keep exact name **Food Truck Permit Tracker** (already specific and searchable).
Proposed subtitle (30/30 characters): `Scan, renew & prep inspections`.
Proposed keywords (100/100 characters, comma-separated, no duplicates of title/subtitle): `trailer,vendor,license,health,fire,commissary,certificate,expiry,checklist,mobile kitchen,restaurant`.
Keep Business primary and Productivity secondary: accurately describe a back-office permit and document tool. Validate city/legal guidance from official issuing agencies rather than promise universal coverage.

Promotional text candidate (current capabilities only):
Scan your permits, track renewals, prepare for inspections and send event organizers a document packet. Keep your food truck paperwork ready to show.

Description candidate after verifying actual device behavior:
Food Truck Permit Tracker helps owners of mobile food businesses organize permits, licenses, inspections and renewal dates in one place. Build a checklist for the areas where you operate, store your documents, and pull them up for event organizers or inspections.

SCAN AND ORGANIZE — Photograph a permit or select a PDF, review the detected fields and save it to the correct truck or location.
TRACK EXPIRATION DATES — See upcoming renewals and enable reminders before paperwork expires.
PREPARE FOR INSPECTIONS — Review health and fire inspection preparation items and show saved documents when requested.
SEND DOCUMENT PACKETS — Assemble a unit-specific PDF packet and share it using your iPhone.
PLAN YOUR NEXT RENEWALS — Record estimated fees, distinguish unknown costs and see the active-unit budget. [Only after 1.3 device QA.]
PRO — Monthly and annual options for two active units. Existing data stays accessible. [Only after sandbox purchase, refund/restore, privacy, and Apple approval.]

Permit Tracker organizes documents and information. It does not issue permits, certify compliance or provide legal advice. Always confirm requirements directly with the issuing agency.

New actual screenshot order (not mock features): Dashboard/action queue; scan & review; permit library and Show permits; renewal budget/checklist; unit-specific inspection packet; Pro screen only after verified. Use plain readable benefit captions, no unsupported ratings, guarantees or download statistics. Create no fake reviews.

AEO / marketing page: draft at docs/marketing.html, intended (not published) for GitHub Pages once the release is approved. Keep the free current offer separate from any unreleased paid claims. Link to the official App Store, support, and privacy page. Add searchable factual FAQ content and machine-readable SoftwareApplication details, descriptive titles and crawlable HTML. Add source-linked location guides only when each official issuing agency is checked; do not manufacture city pages or claim the home page is a government resource. Use Apple's product-page guidance https://developer.apple.com/app-store/product-page/ and search guidance https://developer.apple.com/app-store/search/ . Track weekly organic impressions, first-time downloads, and verified paid conversion separately. No fake reviews, keyword stuffing, or paid ads until user approves.
