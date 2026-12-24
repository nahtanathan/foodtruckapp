# Notes for the next iPhone build

Builds are limited (15/month), so changes collect here until there's enough for a build.

## Waiting for the next build
- FIX (critical): app crashed whenever the sign-in screen showed (sign out, delete account, or
  launching while signed out). Screen used useIsFocused outside navigation. New signed-out e2e test.
- Expo doctor fixes: react-native-worklets added, Expo patch updates.
- Expired-document banner (red outline, dismissible) at the top of every tab; tap to replace.
- Polish pass: no all-caps labels, status pills under titles, chevrons, clearer action names.
- Daylight Glass look: soft color-wash background, frosted cards, floating frosted tab bar.
- Dark mode in the same style ("Night Glass"). Settings > Appearance: System / Light / Dark.
  System follows the phone's setting automatically.
- Show permits: one tap, big and clear, per truck/location; keeps the screen on; saved copies work with
  no signal (PDFs shown as a picture of page 1 via a new native function, renderPdfPage).
- Send packet: PDF with summary page + a copy of each document, shared by text/email.
- Inspection prep: fire / health / both walk-through, saved per unit; linked from inspection
  appointments and inspection checklist items.
- Version 1.2.0, privacy manifest added. App Store kit in store/ (listing, privacy answers, screenshots).
  NEW NATIVE CODE (expo-keep-awake, renderPdfPage): needs the build to test on a phone.

## In the Dec 2 build
(Rule updates approved Dec 2 also live: Pelham + Alabaster fire inspections, Alabama sales tax.)
- Scanner fixes from the simulation packet (PR #13): "Expiration Date" no longer read as issue date,
  label-above-value works with stray rows, vendor permits / fire inspection certificates typed correctly,
  truck matched by name.
- Setup flow: no truck name on the first screen. Setup = business, where you operate, setup questions;
  then "Add your truck or trailer" (name, unit, VIN, plate) as its own step; then the quick start.
- Stay on one truck while scanning: "Scan next" keeps to the same truck (+ business-wide items), then
  offers "Start on <next truck>"; respects the truck picked at the top; upload screen shows the truck.
- Remove a truck added by mistake (Settings > Manage Trucks > Remove, when nothing is attached).
- Same-kind flow fixes:
  - Archived trucks drop out of lists, score and "Do this next" immediately (not on next launch).
  - Rule sync leaves archived trucks alone, so restoring brings everything back as it was.
  - Adding a truck later opens "What does <truck> already have?" for that truck.
  - "Do this next" says which truck when there are several.
  - Dashboard nudges "Add your truck" if setup skipped it.
  - New appointments/events default to the truck you're viewing.

- Locations (owner note, Dec 2): a business can have trucks, trailers AND restaurants/kitchens.
  - Bar across the top of every tab (when there's more than one): Everything / each unit / +, with a
    status dot; picking one puts the whole app "in" that location. Replaces the old dropdown.
  - Add form asks what it is (food truck / trailer / restaurant or kitchen). Restaurants take an
    address + the county and city they're in; their permits come from there, not the truck service area.
  - Restaurant rules: food establishment permit (Jefferson County verified: plan review first),
    city business license for that location, fire inspection, certificate of occupancy; shares
    extinguisher + hood suppression rules; skips truck-only items. Live in the database.

## To do (from testing)
- (add notes here)

## 1.3.0 candidate — December 24
- Apply Pro branch changes on top of #24 (sign-in crash fix).
- Consent regression: email preferences are off unless explicitly true. Server sends only with PERMIT_EMAIL_REMINDERS_LIVE=true, a valid cron secret and opted-in user; archived/missing trucks are excluded. Existing opted-in users can revoke consent even when the app rollout is off. No real email has been sent in testing.
- Keep EXPO_PUBLIC_EMAIL_REMINDERS_LIVE and EXPO_PUBLIC_PERMIT_BILLING_LIVE off until sandbox/staging QA, user data/privacy review, and App Store product setup are complete.
- Native release requires Xcode 26/iOS 26 SDK or newer today; April 2027 iOS 27 SDK requirement is a separate upgrade task. Do not claim an iOS build from a Metro export.
- Application-form scan protection: a clear application heading is treated as Other, with no inferred permit number or expiration and no proof/replacement link. Upload is blocked while OCR is reading; if an application is chosen from a proof slot, return to general Documents to save it separately. Tested using synthetic Hoover-like text and issued-permit negative controls; physical OCR on iPhone still required.
