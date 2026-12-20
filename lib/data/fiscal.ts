/**
 * Dates and Indian financial quarters.
 *
 * Dates are ISO strings ("2026-12-18") and all maths is done in UTC, so a
 * user's time zone can never shift a date by one day.
 *
 * Indian financial year FY27 = 1 Apr 2026 → 31 Mar 2027:
 *   Q1 Apr–Jun · Q2 Jul–Sep · Q3 Oct–Dec · Q4 Jan–Mar
 */

export type ISODate = string;

const DAY_MS = 86_400_000;

export function toUTC(date: ISODate): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromUTC(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUTC(toUTC(date) + days * DAY_MS);
}

/** The user's local calendar date (what "today" means to them). */
export function localToday(now: Date = new Date()): ISODate {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "18 Dec 2026" */
export function formatDate(date: ISODate): string {
  return new Date(toUTC(date)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Trading days (Mon–Fri) after `from`, up to and including `to`.
 * Exchange holidays are counted as trading days: this makes staleness
 * warnings appear slightly earlier, never later, which is the safe side.
 */
export function tradingDaysBetween(from: ISODate, to: ISODate): number {
  let count = 0;
  for (let t = toUTC(from) + DAY_MS; t <= toUTC(to); t += DAY_MS) {
    const day = new Date(t).getUTCDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

// ---------------------------------------------------------------------------
// Quarters
// ---------------------------------------------------------------------------

export interface FiscalQuarter {
  q: 1 | 2 | 3 | 4;
  /** Financial year as the calendar year it ends in: FY27 → 2027. */
  fy: number;
}

const LABEL_RE = /^Q([1-4]) FY(\d{2})$/;

/** "Q2 FY27" → { q: 2, fy: 2027 }, or null if the label is malformed. */
export function parseQuarterLabel(label: string): FiscalQuarter | null {
  const m = LABEL_RE.exec(label);
  if (!m) return null;
  return { q: Number(m[1]) as FiscalQuarter["q"], fy: 2000 + Number(m[2]) };
}

export function quarterLabel({ q, fy }: FiscalQuarter): string {
  return `Q${q} FY${String(fy % 100).padStart(2, "0")}`;
}

/** Last day of the quarter: Q2 FY27 → 2026-09-30. */
export function quarterEnd({ q, fy }: FiscalQuarter): ISODate {
  switch (q) {
    case 1:
      return `${fy - 1}-06-30`;
    case 2:
      return `${fy - 1}-09-30`;
    case 3:
      return `${fy - 1}-12-31`;
    case 4:
      return `${fy}-03-31`;
  }
}

/** The quarter a date falls in. */
export function quarterOf(date: ISODate): FiscalQuarter {
  const [y, m] = date.split("-").map(Number);
  if (m <= 3) return { q: 4, fy: y };
  if (m <= 6) return { q: 1, fy: y + 1 };
  if (m <= 9) return { q: 2, fy: y + 1 };
  return { q: 3, fy: y + 1 };
}

export function nextQuarter({ q, fy }: FiscalQuarter): FiscalQuarter {
  return q === 4 ? { q: 1, fy: fy + 1 } : { q: (q + 1) as FiscalQuarter["q"], fy };
}

export function previousQuarter({ q, fy }: FiscalQuarter): FiscalQuarter {
  return q === 1 ? { q: 4, fy: fy - 1 } : { q: (q - 1) as FiscalQuarter["q"], fy };
}

export function sameQuarter(a: FiscalQuarter, b: FiscalQuarter): boolean {
  return a.q === b.q && a.fy === b.fy;
}

export function compareQuarters(a: FiscalQuarter, b: FiscalQuarter): number {
  return a.fy - b.fy || a.q - b.q;
}

// ---------------------------------------------------------------------------
// Filing deadlines (SEBI LODR, from memory: CONFIRM against current rules)
// ---------------------------------------------------------------------------

/** Days after quarter end to file quarterly results (Q1–Q3). */
export const RESULTS_DEADLINE_DAYS = 45;
/** Days after year end to file Q4 / annual results. */
export const Q4_RESULTS_DEADLINE_DAYS = 60;
/** Days after quarter end to file the shareholding pattern. */
export const SHAREHOLDING_DEADLINE_DAYS = 21;

export type FilingKind = "results" | "shareholding";

export function filingDeadline(quarter: FiscalQuarter, kind: FilingKind): ISODate {
  const days =
    kind === "shareholding"
      ? SHAREHOLDING_DEADLINE_DAYS
      : quarter.q === 4
        ? Q4_RESULTS_DEADLINE_DAYS
        : RESULTS_DEADLINE_DAYS;
  return addDays(quarterEnd(quarter), days);
}

/**
 * The newest quarter whose filing deadline has passed by `today`.
 * e.g. on 2026-12-20 for results: Q2 FY27 (ended 30 Sep, due 14 Nov).
 */
export function latestQuarterDue(today: ISODate, kind: FilingKind): FiscalQuarter {
  let q = previousQuarter(quarterOf(today)); // most recent quarter that has ended
  while (toUTC(filingDeadline(q, kind)) >= toUTC(today)) q = previousQuarter(q);
  return q;
}
