# App Store submission kit

Everything to paste into App Store Connect (appstoreconnect.apple.com → Apps → Permit Tracker).
Version **1.2.0**. Screenshots are in `store/screenshots/` (1320 × 2868, the 6.9" iPhone size; Apple
scales them down for smaller iPhones).

## App information

| Field | Value |
|---|---|
| Name (30 max) | Permit Tracker for Food Trucks |
| Subtitle (30 max) | Permits, inspections, renewals |
| Primary category | Business |
| Secondary category | Productivity |
| Age rating | Answer "None" / "No" to every question → 4+ |
| Price | Free (for now) |
| Privacy policy URL | https://nahtanathan.github.io/foodtruckapp/privacy.html |
| Support URL | https://nahtanathan.github.io/foodtruckapp/ |
| Copyright | 2026 (your name or business name) |

## Promotional text (170 max, can change any time)

Scan a permit and the app reads the dates for you. Show permits with no signal, prep for inspections, and send organizers a complete packet.

## Description

Permit Tracker keeps a food truck, trailer or restaurant legal without the paperwork headache.

Tell it where you sell and it builds your checklist: health permits, fire inspections, business licenses, sales tax, commissary agreements and event paperwork, with the most important items first.

SCAN INSTEAD OF TYPING
Take a photo or pick a PDF. The app reads the permit right on your iPhone, fills in the type, dates and truck, and you check it before saving.

SHOW PERMITS IN ONE TAP
When an inspector or event organizer asks, open Show permits. Every current permit for that truck or location, big and clear, and it works with no signal.

WALK INTO INSPECTIONS READY
A fire and food-safety prep list to run before the inspector arrives: extinguisher tags, hood system, propane, hand sink, holding temperatures and more. Check things off as you go.

SEND A COMPLETE PACKET
Event organizers want proof before you roll in. Send a PDF packet with a summary page and a copy of every document on file, by text or email.

NEVER MISS A RENEWAL
Reminders 30, 14, 7 and 1 day before anything expires, a red banner when something already has, and a calendar for inspections and events.

BUILT FOR MORE THAN ONE UNIT
Trucks, trailers and brick-and-mortar locations in one business. Switch between them from the bar at the top, or see everything at once.

Light and dark mode. No ads, no tracking.

Permit Tracker is an organizing tool, not legal advice. Always confirm requirements with the agency that issues them.

## Keywords (100 max)

food truck,permit,inspection,health,fire,license,trailer,restaurant,compliance,renewal,vendor,COI

## App Privacy ("nutrition label")

Tracking: **No**. Then mark these as collected, each **linked to the user**, used only for **App Functionality**, **not** used for tracking:

| Data type | What it is |
|---|---|
| Contact Info → Name | Account name |
| Contact Info → Email Address | Sign-in email |
| Contact Info → Phone Number | Optional, shown on the packet |
| User Content → Photos or Videos | Photos of permits |
| User Content → Other User Content | PDFs, notes, business details, feedback notes |
| Identifiers → User ID | Account ID |

Everything else: not collected. (No analytics, ads, location, purchases, or diagnostics.)

## App Review information

- **Sign-in required:** Yes. Create a review account in the app (or on the web build) with sample
  data loaded, and enter its email and password here. Apple rejects apps they can't sign in to.
- **Notes for the reviewer** (paste):

  > Permit Tracker helps food truck and restaurant owners track permits and inspections. Sign in with the
  > account above; it has a sample business with two trucks. To try scanning, tap Scan a document and
  > photograph any printed document. Text is read on the device with Apple Vision; nothing is sent to a
  > server unless the user saves it. Account deletion: Settings › Delete account.

## Export compliance

Already answered in the build (`ITSAppUsesNonExemptEncryption = false`), so App Store Connect won't ask.

## Steps, in order

1. Pages are live (support + privacy URLs above open in a browser).
2. iPhone build 1.2.0 finishes on EAS and appears in TestFlight.
3. Test it on your phone, especially Show permits, Send packet and scanning.
4. In App Store Connect → the app → "+ Version" 1.2.0 → paste everything above, upload the 6 screenshots,
   pick the build, fill App Privacy and App Review info.
5. Submit for Review. First reviews usually take 1–3 days.
