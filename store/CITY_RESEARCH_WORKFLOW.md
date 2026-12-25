# Auto-expanding geographic coverage

## Backend
Deploy the reviewed `supabase/city-research.sql` in the existing FoodTruckApp project only. A normal workspace save captures selected cities and counties with a stable, case-insensitive key. The private queue contains place names and workflow state, not customer IDs, contact data, addresses, documents or raw workspace JSON. Known test accounts never generate demand. Duplicate requests do not reset reviewed status.

New entries need research even if the city already has some verified rules: a single published rule is not proof of full coverage. County-only selections are included. Generic rules remain clearly marked as general guidance while research is pending. Do not infer a city from a customer's address.

## Reviewer/automation
Read only pending, needs-review or previously unfinished queue rows; no workspace access.
Check each real municipality and county, resolve ambiguity with official jurisdiction records, and search official state/county/city sources: health permits and commissary, tax/business licensing, zoning and location/vendor permits, fire and propane, inspections, applicable vehicle/mobile vs fixed-kitchen rules, fees, renewal periods and contacts.
Record official URLs and checked date, distinguish known facts from unresolved questions. Never guess fees, expiry, applicability, or local legal obligations. A city with no additional permit needs an official supporting source before marking covered. Ambiguous or conflicting requirements remain needs_review; no unsupported claim is published.
Prepare matching Rule rows with versioned stable ID, correct jurisdiction level and conditions. Pending rules stay private. Run engine and sync preservation tests. Publish only verified supported rules under authorized rollout, then mark queue entry published; preserve all user-entered data and existing verified rule versions. If verification is incomplete, record missing facts and retain generic guidance rather than claiming full coverage. Never contact agencies without approval.
Send Nathan a brief notification when a new place enters the queue and when verified coverage is added (combine if both occur in one run); no routine messages for an empty queue. Use the existing signed-in admin connection and no paid services. If disconnected, queue demand persists and can be reviewed on reconnection.

Rule catalog changes sync automatically on opening/reconnecting to the app or returning to the foreground after five minutes; no new Expo build per city. Existing user notes, dates, and document links remain in place.
