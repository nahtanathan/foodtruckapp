import type { DocumentType } from '../../types/models';

export type ScanTruck = { id: string; name: string; vin?: string; licensePlate?: string; unitNumber?: string };

export type ScanResult = {
  issueDate?: string; // YYYY-MM-DD
  expirationDate?: string; // YYYY-MM-DD
  documentType?: DocumentType;
  agency?: string;
  number?: string; // "Permit # 12345"
  truckId?: string;
  title?: string;
  isApplicationForm?: boolean; // Heading looks like a request form, not issued proof.
};

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};
const MONTH_NAME = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

type FoundDate = { iso: string; index: number; end: number };

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function makeIso(year: number, month: number, day: number) {
  if (year < 100) year += 2000;
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null; // Feb 31 and friends
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Fixes common OCR slips inside numbers: O→0, l/I→1, S→5 when surrounded by digits or separators. */
function cleanDigits(line: string) {
  return line.replace(/[\dOoIl|]+(?:[/.\-][\dOoIl|]+){1,2}/g, (token) =>
    (token.match(/\d/g) ?? []).length >= 2 ? token.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1') : token,
  );
}

export function findDates(rawLine: string): FoundDate[] {
  const line = cleanDigits(rawLine);
  const found: FoundDate[] = [];
  const taken: Array<[number, number]> = [];
  const add = (iso: string | null, index: number, length: number) => {
    if (!iso) return;
    const end = index + length;
    if (taken.some(([start, stop]) => index < stop && end > start)) return;
    taken.push([index, end]);
    found.push({ iso, index, end });
  };
  let match: RegExpExecArray | null;

  const isoPattern = /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g;
  while ((match = isoPattern.exec(line))) add(makeIso(Number(match[1] ?? 0), Number(match[2] ?? 0), Number(match[3] ?? 0)), match.index, match[0].length);

  const numeric = /\b(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(\d{4}|\d{2})\b/g;
  while ((match = numeric.exec(line))) {
    const a = Number(match[1] ?? 0);
    const b = Number(match[2] ?? 0);
    const year = Number(match[3] ?? 0);
    // US order (month/day) unless the first number can't be a month.
    add(a > 12 ? makeIso(year, b, a) : makeIso(year, a, b), match.index, match[0].length);
  }

  const monthFirst = new RegExp(`\\b${MONTH_NAME}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi');
  while ((match = monthFirst.exec(line))) {
    add(makeIso(Number(match[3] ?? 0), (MONTHS[(match[1] ?? "").slice(0, 3).toLowerCase()] ?? 0), Number(match[2] ?? 0)), match.index, match[0].length);
  }

  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+${MONTH_NAME}\\.?,?[\\s-]+(\\d{4}|\\d{2})\\b`, 'gi');
  while ((match = dayFirst.exec(line))) {
    add(makeIso(Number(match[3] ?? 0), (MONTHS[(match[2] ?? "").slice(0, 3).toLowerCase()] ?? 0), Number(match[1] ?? 0)), match.index, match[0].length);
  }

  // "June 2027" with no day: treat as the last day of that month (common on tags and some permits).
  const monthYear = new RegExp(`\\b${MONTH_NAME}\\.?,?\\s+(\\d{4})\\b`, 'gi');
  while ((match = monthYear.exec(line))) {
    const month = (MONTHS[(match[1] ?? "").slice(0, 3).toLowerCase()] ?? 0);
    const year = Number(match[2] ?? 0);
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    add(makeIso(year, month, lastDay), match.index, match[0].length);
  }

  // "06/2027" (month/year only)
  const numericMonthYear = /(?<![\d/.\-])(\d{1,2})\s?\/\s?(\d{4})\b/g;
  while ((match = numericMonthYear.exec(line))) {
    const month = Number(match[1] ?? 0);
    const year = Number(match[2] ?? 0);
    if (month < 1 || month > 12) continue;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    add(makeIso(year, month, lastDay), match.index, match[0].length);
  }

  return found.sort((x, y) => x.index - y.index);
}

const EXPIRES = /(expir|\bexp\b|\bexp\.|\bexps?\s*date|valid\s*(thru|through|until|till|to)\b|good\s*(thru|through|until)|renew(al)?\s*(by|date|due|on)|\bdue\s*date|next\s*(inspection|service|due|test)|\bends?\b|\bthru\b|\buntil\b|end\s*date|to\s*date)/i;
const ISSUED = /(issue|issued|effective|\beff\b|\beff\.|inspect(ed|ion)?\s*date|date\s*(of\s*)?(inspection|service)|serviced|service\s*date|start\s*date|from\s*date|approved\s*(on|date)?|date\s*approved|registration\s*date|inspected)/i;
// A bare "Date:" counts as the issue date only when nothing more specific is on the line.
const PLAIN_DATE = /\bdate\b/i;
const IGNORE = /(birth|\bdob\b|printed|print date|page\s+\d)/i;

type Labeled = { iso: string; kind: 'issue' | 'expire' | 'unknown'; pair?: number };

function labelFor(text: string): Labeled['kind'] {
  if (!text.trim()) return 'unknown';
  if (IGNORE.test(text)) return 'unknown';
  const exp = text.search(EXPIRES);
  const iss = text.search(ISSUED);
  if (exp === -1 && iss === -1) return PLAIN_DATE.test(text) ? 'issue' : 'unknown';
  if (exp === -1) return 'issue';
  if (iss === -1) return 'expire';
  // Both words before the date: the one closest to the date wins.
  return exp > iss ? 'expire' : 'issue';
}

function collectDates(lines: string[]): Labeled[] {
  const result: Labeled[] = [];
  lines.forEach((line, row) => {
    const dates = findDates(line);
    if (!dates.length) return;
    if (IGNORE.test(line) && !EXPIRES.test(line) && !ISSUED.test(line)) return;

    // Two dates joined by "to"/"through"/"-": a range.
    const [first, second] = dates;
    if (dates.length === 2 && first && second) {
      const between = line.slice(first.end, second.index);
      const before = line.slice(0, first.index);
      if (/^\s*(-|–|—|to|thru|through|until)\s*$/i.test(between) || (/^\s*$/.test(between.replace(/[|,;]/g, '')) && !EXPIRES.test(before) && !ISSUED.test(before))) {
        result.push({ iso: first.iso, kind: 'issue', pair: row }, { iso: second.iso, kind: 'expire', pair: row });
        return;
      }
    }

    dates.forEach((date, position) => {
      const start = position === 0 ? 0 : (dates[position - 1]?.end ?? 0);
      let kind = labelFor(line.slice(start, date.index));
      if (kind === 'unknown' && position === 0) {
        // Label on the row above ("Expiration Date" / "06/30/2027"), as long as that row has no date of its own.
        // Skip stray rows (a letter from a stamp or watermark) between the label and the date.
        for (let back = 1; back <= 3 && kind === 'unknown'; back += 1) {
          const previous = (lines[row - back] ?? '').trim();
          if (previous.length < 3) continue;
          if (!findDates(previous).length && previous.length < 60) kind = labelFor(previous);
          break;
        }
      }
      result.push({ iso: date.iso, kind });
    });
  });
  return result;
}

export function pickDates(lines: string[], today = new Date()) {
  const todayIso = today.toISOString().slice(0, 10);
  const all = collectDates(lines);
  const issues = all.filter((item) => item.kind === 'issue').map((item) => item.iso);
  const expires = all.filter((item) => item.kind === 'expire').map((item) => item.iso);
  const unknown = all.filter((item) => item.kind === 'unknown').map((item) => item.iso);

  let issueDate: string | undefined;
  let expirationDate: string | undefined;

  if (expires.length) {
    const issueGuess = issues.length ? [...issues].sort()[0] : undefined;
    const valid = [...expires].sort().filter((iso) => !issueGuess || iso > issueGuess);
    // With several (insurance certificates list one per policy), the first one to run out is the one that matters.
    const upcoming = valid.filter((iso) => iso >= todayIso);
    expirationDate = upcoming[0] ?? valid[valid.length - 1] ?? [...expires].sort().pop();
  }
  const paired = all.find((item) => item.kind === 'expire' && item.iso === expirationDate && item.pair !== undefined);
  const partner = paired && all.find((item) => item.kind === 'issue' && item.pair === paired.pair);
  if (partner) {
    issueDate = partner.iso;
  } else if (issues.length) {
    const before = [...issues].sort().filter((iso) => !expirationDate || iso < expirationDate);
    issueDate = before[before.length - 1] ?? [...issues].sort()[0];
  }

  // No labels at all: the latest past date is probably the issue date, the latest future date the expiration.
  if (!expirationDate && !issueDate && unknown.length) {
    const sorted = [...new Set(unknown)].sort();
    const past = sorted.filter((iso) => iso <= todayIso);
    const future = sorted.filter((iso) => iso > todayIso);
    issueDate = past[past.length - 1];
    expirationDate = future[future.length - 1];
  } else if (!expirationDate && issueDate) {
    const later = unknown.filter((iso) => iso > issueDate!).sort();
    expirationDate = later[later.length - 1];
  } else if (expirationDate && !issueDate) {
    const earlier = unknown.filter((iso) => iso < expirationDate!).sort();
    issueDate = earlier[earlier.length - 1];
  }

  return { issueDate, expirationDate };
}

const GENERIC_CERTIFICATE: [DocumentType, RegExp] = ['Certificate', /certificate|certif(y|ied|ication)/i];
const GENERIC_PERMIT: [DocumentType, RegExp] = ['Permit', /\bpermit\b/i];
const GENERIC = new Set([GENERIC_CERTIFICATE[1], GENERIC_PERMIT[1]]);

const TYPE_RULES: Array<[DocumentType, RegExp]> = [
  ['Permit', /vendor permit|food truck permit|mobile food truck permit|event (food )?permit/i],
  ['Certificate', /fire inspection|certificate of inspection|inspection certificate/i],
  ['Insurance COI', /certificate of (liability )?insurance|\bacord\b|additional insured|insurer [a-f]\b|policy (number|eff|exp)|general liability/i],
  ['Commissary Agreement', /commissary/i],
  ['Fire Tag', /extinguisher|suppression system|\bansul\b|hydrostatic|nfpa\s*1[07]\b|kitchen hood (system|service)/i],
  ['Inspection Report', /inspection report|report of inspection|inspection results?|violations? (observed|found|cited)|corrective action|food establishment inspection|inspection score/i],
  ['Health Permit', /(health (department|dept|permit)|department of health|public health|environmental (health|services)|food (and|&) lodging|food service (permit|establishment)|mobile food (unit|establishment|service)|food establishment permit|permit to operate a food)/i],
  ['Business License', /business license|privilege license|license to (do|conduct) business|city license|occupational license|business tax/i],
  GENERIC_CERTIFICATE,
  GENERIC_PERMIT,
];

/** Scores each type: words in the heading (first few rows) count far more than the fine print. Ties go to the earlier rule. */
export function detectType(textOrLines: string | string[]): DocumentType | undefined {
  const lines = Array.isArray(textOrLines) ? textOrLines : textOrLines.split('\n');
  let best: DocumentType | undefined;
  let bestScore = 0;
  for (const [type, pattern] of TYPE_RULES) {
    // "Certificate" and "Permit" are catch-alls, so they only win when nothing more specific shows up.
    const weight = GENERIC.has(pattern) ? 0.5 : 1;
    const score = weight * lines.reduce((sum, line, index) => (pattern.test(line) ? sum + (index < 6 ? 5 : 1) : sum), 0);
    if (score > bestScore) {
      best = type;
      bestScore = score;
    }
  }
  return best;
}

const AGENCY = /(department of [a-z &]+|[a-z.]+ county [a-z ]*(health|department|commission|revenue)[a-z ]*|city of [a-z .]+|[a-z]+ fire (department|marshal|rescue)[a-z &]*|state of [a-z]+[a-z ]*|county health department|health department|fire marshal'?s? office)/i;

export function detectAgency(lines: string[]) {
  for (const line of lines.slice(0, 15)) {
    const match = line.match(AGENCY);
    if (match) {
      const value = match[0].replace(/\s{2,}/g, ' ').trim();
      return value.toLowerCase().replace(/\b([a-z])/g, (char) => char.toUpperCase()).replace(/\b(Of|And|The)\b/g, (w) => w.toLowerCase()).slice(0, 60);
    }
  }
  return undefined;
}

const NUMBER = /\b(permit|license|licence|certificate|cert|policy|registration|account|establishment|facility)\s*(?:no\.?|number|num|nbr|#|id)\s*[:#.]?\s*([a-z0-9][a-z0-9\-]{2,24})/i;

export function detectNumber(text: string) {
  const match = text.match(NUMBER);
  const word = match?.[1] ?? '';
  const value = match?.[2] ?? '';
  if (!/\d/.test(value)) return undefined;
  const kind = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  return `${kind === 'Cert' ? 'Certificate' : kind} # ${value.toUpperCase()}`;
}

const squash = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function detectTruck(text: string, trucks: ScanTruck[]) {
  const haystack = squash(text);
  const hits = trucks.filter((truck) => {
    const vin = squash(truck.vin ?? '');
    const plate = squash((truck.licensePlate ?? '').replace(/^[A-Z]{2}\s+/i, ''));
    const unit = squash(truck.unitNumber ?? '');
    const name = squash(truck.name);
    return (
      (vin.length >= 11 && haystack.includes(vin)) ||
      (plate.length >= 5 && haystack.includes(plate)) ||
      (unit.length >= 4 && haystack.includes(unit)) ||
      (name.length >= 8 && haystack.includes(name))
    );
  });
  return hits.length === 1 ? hits[0]?.id : undefined;
}

function shortenAgency(agency: string) {
  const county = agency.match(/^([A-Za-z.]+ County)\b/);
  if (county?.[1]) return county[1];
  const city = agency.match(/^City of ([A-Za-z .]+?)(\s+(Fire|Revenue|Business|Department)\b.*)?$/);
  if (city?.[1]) return city[1].trim();
  return agency.length <= 30 ? agency : undefined;
}

/** Be conservative with application headings; dates on forms are not issued permit dates. */
export function detectApplicationForm(lines: string[]): boolean {
  return lines.slice(0, 6).some(line =>
    /^(?:application(?:\s+form)?\s*(?:for|to)\b|application(?:\s+form)?\s*$)/i.test(line) ||
    /\b(?:permit|licen[cs]e|certificate|inspection|registration)\s+application(?:\s+form)?\s*[:.]?\s*$/i.test(line)
  );
}

export function parseScan(lines: string[], trucks: ScanTruck[] = [], today = new Date()): ScanResult {
  const cleaned = lines.map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const text = cleaned.join('\n');
  const { issueDate, expirationDate } = pickDates(cleaned, today);
  const documentType = detectType(cleaned);
  const agency = detectAgency(cleaned);
  if (detectApplicationForm(cleaned)) return { documentType: "Other", isApplicationForm: true, title: [agency ? shortenAgency(agency) : undefined, "Application form"].filter(Boolean).join(" "), agency };
  const result: ScanResult = {
    issueDate,
    expirationDate,
    documentType,
    agency,
    number: detectNumber(text),
    truckId: detectTruck(text, trucks),
  };
  if (documentType) {
    const year = expirationDate?.slice(0, 4);
    const shortAgency = agency ? shortenAgency(agency) : undefined;
    result.title = [shortAgency, documentType === 'Insurance COI' ? 'Insurance COI' : documentType, year && documentType !== 'Inspection Report' ? `(exp. ${year})` : '']
      .filter(Boolean)
      .join(' ');
  }
  return result;
}
