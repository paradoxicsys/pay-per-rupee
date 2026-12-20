import { z } from "zod";
import { compareQuarters, nextQuarter, parseQuarterLabel, quarterEnd, sameQuarter, type ISODate } from "./fiscal";

/**
 * The schema for a company record in data/companies/*.json.
 * The TypeScript types below are generated from it (z.infer), so the
 * runtime check and the compile-time type can never drift apart.
 */

const isoDate = z.iso.date({ error: "must be a real date written as YYYY-MM-DD" });
const nonEmpty = z.string().trim().min(1, "must not be empty");
const crore = z.number().finite();

export const SourceSchema = z.strictObject({
  label: nonEmpty,
  url: z.url().optional(),
  verified: z.boolean(),
  note: z.string().optional(),
});

export const QuarterSchema = z
  .strictObject({
    period: nonEmpty,
    periodEnd: isoDate,
    revenueCr: crore.nonnegative("revenue can't be negative"),
    netProfitCr: crore,
    source: SourceSchema,
  })
  .superRefine((q, ctx) => {
    const parsed = parseQuarterLabel(q.period);
    if (!parsed) {
      ctx.addIssue({ code: "custom", path: ["period"], message: `"${q.period}" should look like "Q2 FY27"` });
    } else if (quarterEnd(parsed) !== q.periodEnd) {
      ctx.addIssue({
        code: "custom",
        path: ["periodEnd"],
        message: `${q.period} ends on ${quarterEnd(parsed)}, not ${q.periodEnd}`,
      });
    }
  });

const QuarterlyFundamentals = z
  .strictObject({
    kind: z.literal("quarterly"),
    quarters: z.array(QuarterSchema).length(4, "need exactly the last 4 quarters"),
  })
  .superRefine((f, ctx) => {
    const qs = f.quarters.map((q) => parseQuarterLabel(q.period));
    if (qs.some((q) => q === null)) return; // already reported per quarter
    for (let i = 1; i < qs.length; i++) {
      const prev = qs[i - 1]!;
      const cur = qs[i]!;
      if (!sameQuarter(nextQuarter(prev), cur)) {
        ctx.addIssue({
          code: "custom",
          path: ["quarters", i, "period"],
          message:
            compareQuarters(cur, prev) <= 0
              ? "quarters must be ordered oldest → newest with no repeats"
              : `quarters must be consecutive: expected the quarter after ${f.quarters[i - 1].period}`,
        });
      }
    }
  });

const TtmTotalsUnverified = z.strictObject({
  kind: z.literal("ttmTotalsUnverified"),
  revenueCr: crore.nonnegative("revenue can't be negative"),
  netProfitCr: crore,
  /** null = we don't know which quarter the TTM figures run to. */
  periodEnd: isoDate.nullable(),
  source: SourceSchema.extend({
    verified: z.literal(false, { error: "TTM totals without a quarterly split can't be marked verified" }),
  }),
});

export const FundamentalsSchema = z.discriminatedUnion("kind", [QuarterlyFundamentals, TtmTotalsUnverified]);

export const CompanyRecordSchema = z.strictObject({
  ticker: z.string().regex(/^[A-Z0-9&-]+$/, "ticker must be upper-case letters, digits, & or -"),
  name: nonEmpty,
  exchange: z.enum(["NSE", "BSE"]),
  aliases: z.array(nonEmpty).optional(),
  basis: z.enum(["consolidated", "standalone", "unverified"]),
  price: z.strictObject({
    value: z.number().finite().positive("price must be greater than 0"),
    closeDate: isoDate,
    source: SourceSchema,
  }),
  sharesOutstanding: z.strictObject({
    value: z.number().int("shares must be a whole number").positive("shares must be greater than 0"),
    /** null = the date of the share count isn't known. */
    asOf: isoDate.nullable(),
    source: SourceSchema,
  }),
  fundamentals: FundamentalsSchema,
  adjustment: z
    .strictObject({
      amountCr: crore,
      reason: z.string().trim().min(10, "explain the adjustment in a full sentence"),
      source: SourceSchema,
    })
    .optional(),
  lastVerified: isoDate.nullable(),
  /** Open questions about the record, e.g. "verify ticker". Shown to users. */
  notes: z.array(nonEmpty).optional(),
});

export type Source = z.infer<typeof SourceSchema>;
export type Quarter = z.infer<typeof QuarterSchema>;
export type Fundamentals = z.infer<typeof FundamentalsSchema>;
export type CompanyRecord = z.infer<typeof CompanyRecordSchema>;

export class InvalidCompanyRecordError extends Error {
  constructor(
    public readonly where: string,
    public readonly problems: string[],
  ) {
    super(`Invalid company record (${where}):\n  - ${problems.join("\n  - ")}`);
    this.name = "InvalidCompanyRecordError";
  }
}

/** Every date in a record, with a readable path, for the "not in the future" check. */
function datesIn(r: CompanyRecord): [string, ISODate][] {
  const dates: [string, ISODate][] = [
    ["price.closeDate", r.price.closeDate],
  ];
  if (r.sharesOutstanding.asOf) dates.push(["sharesOutstanding.asOf", r.sharesOutstanding.asOf]);
  if (r.fundamentals.kind === "quarterly") {
    r.fundamentals.quarters.forEach((q, i) => dates.push([`fundamentals.quarters.${i}.periodEnd`, q.periodEnd]));
  } else if (r.fundamentals.periodEnd) {
    dates.push(["fundamentals.periodEnd", r.fundamentals.periodEnd]);
  }
  if (r.lastVerified) dates.push(["lastVerified", r.lastVerified]);
  return dates;
}

/**
 * Validate unknown JSON as a company record. Throws InvalidCompanyRecordError
 * listing every problem, so a bad file fails loudly instead of half-filling the form.
 */
export function parseCompanyRecord(raw: unknown, where: string, today: ISODate): CompanyRecord {
  const result = CompanyRecordSchema.safeParse(raw);
  if (!result.success) {
    throw new InvalidCompanyRecordError(
      where,
      result.error.issues.map((i) => `${i.path.join(".") || "(record)"}: ${i.message}`),
    );
  }
  const future = datesIn(result.data).filter(([, d]) => d > today); // ISO strings sort by date
  if (future.length > 0) {
    throw new InvalidCompanyRecordError(
      where,
      future.map(([path, d]) => `${path}: ${d} is in the future`),
    );
  }
  return result.data;
}
