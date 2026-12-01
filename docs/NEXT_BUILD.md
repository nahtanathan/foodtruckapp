# Notes for the next iPhone build

Builds are limited (15/month), so changes collect here until there's enough for a build.

## Already merged, waiting for a build
- Scanner fixes from the simulation packet (PR #13): "Expiration Date" no longer read as issue date,
  label-above-value works with stray rows, vendor permits / fire inspection certificates typed correctly,
  truck matched by name.

## To do (from testing)
- [ ] Setup flow: don't ask for a truck name on the first screen. Setup = business info, where you
      operate, setup questions. Then "Add your first truck" as its own step, collecting the truck info
      needed (name, VIN, plate, unit) in one place, so there's no second "add/edit truck" trip later.
      (Owner feedback, Dec 1)
