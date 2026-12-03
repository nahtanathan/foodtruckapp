import type { UnitKind } from '../types/models';

export type PrepFocus = 'fire' | 'health' | 'both';

export type PrepItem = {
  id: string;
  text: string;
  detail?: string;
};

export type PrepSection = {
  id: string;
  title: string;
  items: PrepItem[];
};

const mobile = (kind?: UnitKind) => (kind ?? 'truck') !== 'restaurant';

/**
 * A general walk-through to do before an inspector arrives. Based on common fire-marshal checks and the
 * FDA Food Code; it is not any agency's official list, and local inspectors may check more.
 */
export function prepSections(kind: UnitKind | undefined, focus: PrepFocus, frying = true): PrepSection[] {
  const isMobile = mobile(kind);
  const sections: PrepSection[] = [];

  if (focus !== 'health') {
    sections.push({
      id: 'fire',
      title: 'Fire safety',
      items: [
        { id: 'ext-tag', text: 'Fire extinguisher mounted, tagged in the last 12 months, gauge in the green' },
        ...(frying ? [{ id: 'ext-k', text: 'Class K extinguisher within reach of the fryer', detail: 'Needed wherever there is cooking oil or grease.' }] : []),
        { id: 'hood-tag', text: 'Hood suppression system tag current', detail: 'Most places want it serviced every 6 months.' },
        { id: 'hood-clean', text: 'Hood, filters and ductwork free of grease buildup', detail: 'Keep the latest hood-cleaning receipt or sticker handy.' },
        ...(isMobile
          ? [
              { id: 'propane', text: 'Propane tanks secured upright, valves off when not in use, no leaks', detail: 'A soapy-water check on fittings shows leaks as bubbles.' },
              { id: 'gas-shutoff', text: 'Gas shutoff easy to reach and labeled' },
              { id: 'generator', text: 'Generator away from the serving window and any air intakes' },
            ]
          : [
              { id: 'exit-signs', text: 'Exit signs lit, exits and paths clear' },
              { id: 'sprinkler', text: 'Fire alarm and sprinkler inspection tags current' },
            ]),
        { id: 'cords', text: 'No daisy-chained extension cords or damaged wiring' },
      ],
    });
  }

  if (focus !== 'fire') {
    sections.push({
      id: 'health',
      title: 'Food safety',
      items: [
        { id: 'hand-sink', text: 'Hand sink stocked with soap and paper towels, hot water running', detail: 'Used only for hand washing, nothing stored in it.' },
        { id: 'three-sink', text: 'Three-compartment sink set up: wash, rinse, sanitize' },
        { id: 'sanitizer', text: 'Sanitizer mixed to the right strength, test strips on hand' },
        { id: 'thermometer', text: 'Probe thermometer on hand and calibrated' },
        { id: 'cold-hold', text: 'Cold food at 41°F or below, thermometers visible in coolers' },
        { id: 'hot-hold', text: 'Hot food held at 135°F or above' },
        { id: 'storage', text: 'Food off the floor, raw meat stored below ready-to-eat food, everything covered and labeled' },
        { id: 'staff', text: 'Hair restraints, gloves, clean aprons; no eating or drinking at prep areas' },
        { id: 'certs', text: 'Food-safety manager certificate and permits posted where customers can see them' },
        { id: 'pests', text: 'No signs of pests, trash cans lidded' },
        ...(isMobile
          ? [
              { id: 'water', text: 'Fresh water tank full, gray water tank emptied', detail: 'Gray water tank is usually required to be larger than the fresh tank.' },
              { id: 'commissary', text: 'Commissary agreement and service log on board' },
            ]
          : []),
      ],
    });
  }

  return sections;
}

export function allItemIds(sections: PrepSection[]) {
  return sections.flatMap((section) => section.items.map((item) => `${section.id}:${item.id}`));
}
