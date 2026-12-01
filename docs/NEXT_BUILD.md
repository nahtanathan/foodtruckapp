# Notes for the next iPhone build

Builds are limited (15/month), so changes collect here until there's enough for a build.

## Done, waiting for a build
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

## To do (from testing)
- (add notes here)
