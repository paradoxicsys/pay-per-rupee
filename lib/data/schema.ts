import * as z from "zod/mini";
import {
  compareQuarters,
  nextQuarter,
  parseQuarterLabel,
  quarterEnd,
  sameQuarter,
  type ISODate,
} from "./fiscal";

/**
 * The schema for a company record in data/companies/*.json.
 *
 * Uses zod/mini: the same validation as full zod with a functional API
 * (z.optional(x) instead of x.optional()). Measured at about 9 KB gzipped
 * in the browser instead of about 26 KB for full zod.
 * The TypeScript types below are generated from it (z.infer), so the
 * runtime check and the compile-time type can never drift apart.
 */

const isoDate = z.iso.date({
  error: "must be a real date written as YYYY-MM-DD",
});
const nonEmpty = z
  .string()
  .check(z.trim(), z.minLength(1, "must not be empty"));
const crore = z.number(); // zod 4 rejects Infinity and NaN already
const nonNegativeCrore = z
  .number()
  .check(z.nonnegative("revenue can't be negative"));

export const SourceSchema = z.strictObject({
  label: nonEmpty,
  url: z.optional(z.url()),
  verified: z.boolean(),
  note: z.optional(z.string()),
});

export const QuarterSchema = z
  .strictObject({
    period: nonEmpty,
    periodEnd: isoDate,
    revenueCr: nonNegativeCrore,
    netProfitCr: crore,
    source: SourceSchema,
  })
  .check(
    z.superRefine((q, ctx) => {
      const parsed = parseQuarterLabel(q.period);
      if (!parsed) {
        ctx.addIssue({
          code: "custom",
          path: ["period"],
          message: `"${q.period}" should look like "Q2 FY27"`,
        });
      } else if (quarterEnd(parsed) !== q.periodEnd) {
        ctx.addIssue({
          code: "custom",
          path: ["periodEnd"],
          message: `${q.period} ends on ${quarterEnd(parsed)}, not ${q.periodEnd}`,
        });
      }
    }),
  );

const QuarterlyFundamentals = z
  .strictObject({
    kind: z.literal("quarterly"),
    quarters: z
      .array(QuarterSchema)
      .check(z.length(4, "need exactly the last 4 quarters")),
  })
  .check(
    z.superRefine((f, ctx) => {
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
    }),
  );

const TtmTotalsUnverified = z.strictObject({
  kind: z.literal("ttmTotalsUnverified"),
  revenueCr: nonNegativeCrore,
  netProfitCr: crore,
  /** null = we don't know which quarter the TTM figures run to. */
  periodEnd: z.nullable(isoDate),
  source: z.extend(SourceSchema, {
    verified: z.literal(false, {
      error: "TTM totals without a quarterly split can't be marked verified",
    }),
  }),
});

export const FundamentalsSchema = z.discriminatedUnion("kind", [
  QuarterlyFundamentals,
  TtmTotalsUnverified,
]);

export const CompanyRecordSchema = z.strictObject({
  ticker: z
    .string()
    .check(
      z.regex(
        /^[A-Z0-9&-]+$/,
        "ticker must be upper-case letters, digits, & or -",
      ),
    ),
  name: nonEmpty,
  exchange: z.enum(["NSE", "BSE"]),
  aliases: z.optional(z.array(nonEmpty)),
  basis: z.enum(["consolidated", "standalone", "unverified"]),
  price: z.strictObject({
    value: z.number().check(z.positive("price must be greater than 0")),
    closeDate: isoDate,
    source: SourceSchema,
  }),
  sharesOutstanding: z.strictObject({
    value: z
      .int("shares must be a whole number")
      .check(z.positive("shares must be greater than 0")),
    /** null = the date of the share count isn't known. */
    asOf: z.nullable(isoDate),
    source: SourceSchema,
  }),
  fundamentals: FundamentalsSchema,
  adjustment: z.optional(
    z.strictObject({
      amountCr: crore,
      reason: z
        .string()
        .check(
          z.trim(),
          z.minLength(10, "explain the adjustment in a full sentence"),
        ),
      source: SourceSchema,
    }),
  ),
  lastVerified: z.nullable(isoDate),
  /** Open questions about the record, e.g. "verify ticker". Shown to users. */
  notes: z.optional(z.array(nonEmpty)),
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
  const dates: [string, ISODate][] = [["price.closeDate", r.price.closeDate]];
  if (r.sharesOutstanding.asOf)
    dates.push(["sharesOutstanding.asOf", r.sharesOutstanding.asOf]);
  if (r.fundamentals.kind === "quarterly") {
    r.fundamentals.quarters.forEach((q, i) =>
      dates.push([`fundamentals.quarters.${i}.periodEnd`, q.periodEnd]),
    );
  } else if (r.fundamentals.periodEnd) {
    dates.push(["fundamentals.periodEnd", r.fundamentals.periodEnd]);
  }
  if (r.lastVerified) dates.push(["lastVerified", r.lastVerified]);
  return dates;
}

/**
 * zod/mini ships without English messages, so write readable ones for the
 * generic cases; our own checks already carry their messages.
 */
function describeIssue(issue: z.core.$ZodIssue): string {
  const path = issue.path.join(".") || "(record)";
  if (issue.code === "unrecognized_keys")
    return `${path}: unknown field ${issue.keys.map((k) => `"${k}"`).join(", ")}`;
  if (issue.message && issue.message !== "Invalid input")
    return `${path}: ${issue.message}`;
  switch (issue.code) {
    case "invalid_type":
      return `${path}: expected ${issue.expected}`;
    case "invalid_value":
      return `${path}: must be one of ${issue.values.map((v) => JSON.stringify(v)).join(", ")}`;
    case "invalid_union":
      return `${path}: doesn't match any allowed shape (check "kind")`;
    default:
      return `${path}: invalid value`;
  }
}

/**
 * Validate unknown JSON as a company record. Throws InvalidCompanyRecordError
 * listing every problem, so a bad file fails loudly instead of half-filling the form.
 */
export function parseCompanyRecord(
  raw: unknown,
  where: string,
  today: ISODate,
): CompanyRecord {
  const result = CompanyRecordSchema.safeParse(raw);
  if (!result.success) {
    throw new InvalidCompanyRecordError(
      where,
      result.error.issues.map(describeIssue),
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
