//! A company record (data/companies/*.json) and its validation:
//! a port of the zod schema in lib/data/schema.ts.
//!
//! Two passes, like the website:
//!  1. Shape: serde rejects unknown fields, wrong types, bad dates and bad
//!     enum values. It stops at the first such problem, with its path.
//!  2. Rules: everything else is checked and EVERY problem is listed.

use serde::{Deserialize, Deserializer, Serialize};

use crate::date::IsoDate;
use crate::fiscal::FiscalQuarter;

/// For fields that must be present but may be `null` (like zod's `z.nullable`).
/// Without this, serde would quietly treat a missing field as `null`.
fn required_nullable<'de, D: Deserializer<'de>, T: Deserialize<'de>>(
    d: D,
) -> Result<Option<T>, D::Error> {
    Option::<T>::deserialize(d)
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Source {
    pub label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    pub verified: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
pub enum Exchange {
    #[serde(rename = "NSE")]
    Nse,
    #[serde(rename = "BSE")]
    Bse,
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Basis {
    Consolidated,
    Standalone,
    Unverified,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Quarter {
    pub period: String,
    pub period_end: IsoDate,
    pub revenue_cr: f64,
    pub net_profit_cr: f64,
    pub source: Source,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
#[serde(tag = "kind", deny_unknown_fields)]
pub enum Fundamentals {
    /// The last 4 quarters, oldest first. TTM is summed from these.
    #[serde(rename = "quarterly")]
    Quarterly { quarters: Vec<Quarter> },
    /// TTM totals without a quarterly split: can never be marked verified.
    #[serde(rename = "ttmTotalsUnverified", rename_all = "camelCase")]
    TtmTotalsUnverified {
        revenue_cr: f64,
        net_profit_cr: f64,
        /// null = we don't know which quarter the TTM figures run to.
        #[serde(deserialize_with = "required_nullable")]
        period_end: Option<IsoDate>,
        source: Source,
    },
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Price {
    pub value: f64,
    pub close_date: IsoDate,
    pub source: Source,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SharesOutstanding {
    /// A whole number; f64 so the rule check can give a friendly message.
    pub value: f64,
    /// null = the date of the share count isn't known.
    #[serde(deserialize_with = "required_nullable")]
    pub as_of: Option<IsoDate>,
    pub source: Source,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Adjustment {
    pub amount_cr: f64,
    pub reason: String,
    pub source: Source,
}

#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CompanyRecord {
    pub ticker: String,
    pub name: String,
    pub exchange: Exchange,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub aliases: Option<Vec<String>>,
    pub basis: Basis,
    pub price: Price,
    pub shares_outstanding: SharesOutstanding,
    pub fundamentals: Fundamentals,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub adjustment: Option<Adjustment>,
    #[serde(deserialize_with = "required_nullable")]
    pub last_verified: Option<IsoDate>,
    /// Open questions about the record, shown to users.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notes: Option<Vec<String>>,
}

/// Every problem with one file, so it can be fixed in one go.
#[derive(Debug, Clone, PartialEq, thiserror::Error)]
#[error("Invalid company record ({where_}):\n  - {}", problems.join("\n  - "))]
pub struct InvalidRecord {
    pub where_: String,
    pub problems: Vec<String>,
}

/// JavaScript's Number.MAX_SAFE_INTEGER: zod's `z.int()` rejects larger values.
const MAX_SAFE_INTEGER: f64 = 9_007_199_254_740_991.0;

/// Validate raw JSON text as a company record. `today` is for the
/// "no dates in the future" rule.
pub fn parse_company_record(
    json: &str,
    where_: &str,
    today: IsoDate,
) -> Result<CompanyRecord, InvalidRecord> {
    let fail = |problems: Vec<String>| InvalidRecord {
        where_: where_.to_owned(),
        problems,
    };

    // Pass 1: shape.
    let de = &mut serde_json::Deserializer::from_str(json);
    let mut r: CompanyRecord = serde_path_to_error::deserialize(de).map_err(|e| {
        let path = e.path().to_string();
        let path = if path == "." {
            "(record)".to_owned()
        } else {
            path
        };
        fail(vec![format!("{path}: {}", e.into_inner())])
    })?;

    // zod's z.trim() stores trimmed text; do the same.
    trim_text(&mut r);

    // Pass 2: rules.
    let problems = rule_problems(&r);
    if !problems.is_empty() {
        return Err(fail(problems));
    }
    let future: Vec<String> = dates_in(&r)
        .into_iter()
        .filter(|(_, d)| *d > today)
        .map(|(path, d)| format!("{path}: {d} is in the future"))
        .collect();
    if !future.is_empty() {
        return Err(fail(future));
    }
    Ok(r)
}

fn trim_text(r: &mut CompanyRecord) {
    fn t(s: &mut String) {
        let trimmed = s.trim();
        if trimmed.len() != s.len() {
            *s = trimmed.to_owned();
        }
    }
    t(&mut r.name);
    r.aliases.iter_mut().flatten().for_each(t);
    r.notes.iter_mut().flatten().for_each(t);
    for s in sources_mut(r) {
        t(&mut s.label);
    }
    if let Fundamentals::Quarterly { quarters } = &mut r.fundamentals {
        quarters.iter_mut().for_each(|q| t(&mut q.period));
    }
    if let Some(a) = &mut r.adjustment {
        t(&mut a.reason);
    }
}

fn sources_mut(r: &mut CompanyRecord) -> Vec<&mut Source> {
    let mut v = vec![&mut r.price.source, &mut r.shares_outstanding.source];
    match &mut r.fundamentals {
        Fundamentals::Quarterly { quarters } => {
            v.extend(quarters.iter_mut().map(|q| &mut q.source))
        }
        Fundamentals::TtmTotalsUnverified { source, .. } => v.push(source),
    }
    if let Some(a) = &mut r.adjustment {
        v.push(&mut a.source);
    }
    v
}

fn rule_problems(r: &CompanyRecord) -> Vec<String> {
    let mut p = Vec::new();
    let mut non_empty = |path: String, s: &str| {
        if s.is_empty() {
            p.push(format!("{path}: must not be empty"));
        }
    };

    non_empty("name".into(), &r.name);
    for (i, a) in r.aliases.iter().flatten().enumerate() {
        non_empty(format!("aliases.{i}"), a);
    }
    for (i, n) in r.notes.iter().flatten().enumerate() {
        non_empty(format!("notes.{i}"), n);
    }
    let mut sources: Vec<(String, &Source)> = vec![
        ("price.source".into(), &r.price.source),
        (
            "sharesOutstanding.source".into(),
            &r.shares_outstanding.source,
        ),
    ];
    match &r.fundamentals {
        Fundamentals::Quarterly { quarters } => {
            sources.extend(
                quarters
                    .iter()
                    .enumerate()
                    .map(|(i, q)| (format!("fundamentals.quarters.{i}.source"), &q.source)),
            );
        }
        Fundamentals::TtmTotalsUnverified { source, .. } => {
            sources.push(("fundamentals.source".into(), source))
        }
    }
    if let Some(a) = &r.adjustment {
        sources.push(("adjustment.source".into(), &a.source));
    }
    for (path, s) in &sources {
        non_empty(format!("{path}.label"), &s.label);
    }
    for (path, s) in &sources {
        if let Some(url) = &s.url
            && !looks_like_url(url)
        {
            p.push(format!(
                "{path}.url: must be a full web address starting with https:// or http://"
            ));
        }
    }

    if r.ticker.is_empty()
        || !r
            .ticker
            .bytes()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == b'&' || c == b'-')
    {
        p.push("ticker: ticker must be upper-case letters, digits, & or -".into());
    }
    if r.price.value <= 0.0 {
        p.push("price.value: price must be greater than 0".into());
    }
    let shares = r.shares_outstanding.value;
    if shares.fract() != 0.0 || shares.abs() > MAX_SAFE_INTEGER {
        p.push("sharesOutstanding.value: shares must be a whole number".into());
    } else if shares <= 0.0 {
        p.push("sharesOutstanding.value: shares must be greater than 0".into());
    }

    match &r.fundamentals {
        Fundamentals::Quarterly { quarters } => {
            for (i, q) in quarters.iter().enumerate() {
                let at = format!("fundamentals.quarters.{i}");
                if q.period.is_empty() {
                    p.push(format!("{at}.period: must not be empty"));
                } else {
                    match FiscalQuarter::parse_label(&q.period) {
                        None => p.push(format!(
                            "{at}.period: \"{}\" should look like \"Q2 FY27\"",
                            q.period
                        )),
                        Some(fq) if fq.end() != q.period_end => {
                            p.push(format!(
                                "{at}.periodEnd: {} ends on {}, not {}",
                                q.period,
                                fq.end(),
                                q.period_end
                            ));
                        }
                        Some(_) => {}
                    }
                }
                if q.revenue_cr < 0.0 {
                    p.push(format!("{at}.revenueCr: revenue can't be negative"));
                }
            }
            if quarters.len() != 4 {
                p.push("fundamentals.quarters: need exactly the last 4 quarters".into());
            }
            // Consecutive, oldest → newest (only when every label parses).
            let parsed: Option<Vec<FiscalQuarter>> = quarters
                .iter()
                .map(|q| FiscalQuarter::parse_label(&q.period))
                .collect();
            if let Some(qs) = parsed {
                for i in 1..qs.len() {
                    if qs[i - 1].next() != qs[i] {
                        let msg = if qs[i] <= qs[i - 1] {
                            "quarters must be ordered oldest → newest with no repeats".to_owned()
                        } else {
                            format!(
                                "quarters must be consecutive: expected the quarter after {}",
                                quarters[i - 1].period
                            )
                        };
                        p.push(format!("fundamentals.quarters.{i}.period: {msg}"));
                    }
                }
            }
        }
        Fundamentals::TtmTotalsUnverified {
            revenue_cr, source, ..
        } => {
            if *revenue_cr < 0.0 {
                p.push("fundamentals.revenueCr: revenue can't be negative".into());
            }
            if source.verified {
                p.push("fundamentals.source.verified: TTM totals without a quarterly split can't be marked verified".into());
            }
        }
    }

    if let Some(a) = &r.adjustment
        && a.reason.chars().count() < 10
    {
        p.push("adjustment.reason: explain the adjustment in a full sentence".into());
    }
    p
}

/// A simple check (no URL library): a web address with something after the scheme and no spaces.
fn looks_like_url(s: &str) -> bool {
    let rest = s
        .strip_prefix("https://")
        .or_else(|| s.strip_prefix("http://"));
    matches!(rest, Some(r) if !r.is_empty() && !r.starts_with('/') && !s.chars().any(char::is_whitespace))
}

/// Every date in a record, with a readable path.
fn dates_in(r: &CompanyRecord) -> Vec<(String, IsoDate)> {
    let mut v = vec![("price.closeDate".to_owned(), r.price.close_date)];
    if let Some(d) = r.shares_outstanding.as_of {
        v.push(("sharesOutstanding.asOf".into(), d));
    }
    match &r.fundamentals {
        Fundamentals::Quarterly { quarters } => {
            v.extend(
                quarters
                    .iter()
                    .enumerate()
                    .map(|(i, q)| (format!("fundamentals.quarters.{i}.periodEnd"), q.period_end)),
            );
        }
        Fundamentals::TtmTotalsUnverified {
            period_end: Some(d),
            ..
        } => v.push(("fundamentals.periodEnd".into(), *d)),
        Fundamentals::TtmTotalsUnverified {
            period_end: None, ..
        } => {}
    }
    if let Some(d) = r.last_verified {
        v.push(("lastVerified".into(), d));
    }
    v
}

#[cfg(test)]
mod tests {
    use super::*;

    const TODAY: &str = "2026-12-22";

    fn parse(json: &str) -> Result<CompanyRecord, InvalidRecord> {
        parse_company_record(json, "test", IsoDate::parse(TODAY).unwrap())
    }

    #[test]
    fn bundled_mrf_parses() {
        let r = parse(include_str!("../../data/companies/MRF.json")).unwrap();
        assert_eq!(r.ticker, "MRF");
        assert_eq!(r.shares_outstanding.value, 4_240_000.0);
        assert!(r.last_verified.is_none());
    }

    #[test]
    fn shape_errors_name_the_path() {
        let mut v: serde_json::Value =
            serde_json::from_str(include_str!("../../data/companies/MRF.json")).unwrap();
        v["price"]["source"]["oops"] = serde_json::json!(1);
        let err = parse(&v.to_string()).unwrap_err();
        assert!(err.problems[0].starts_with("price.source"), "{err}");
        assert!(err.problems[0].contains("unknown field `oops`"), "{err}");
    }

    #[test]
    fn missing_nullable_field_is_an_error_not_null() {
        let mut v: serde_json::Value =
            serde_json::from_str(include_str!("../../data/companies/MRF.json")).unwrap();
        v.as_object_mut().unwrap().remove("lastVerified");
        let err = parse(&v.to_string()).unwrap_err();
        assert!(
            err.problems[0].contains("missing field `lastVerified`"),
            "{err}"
        );
    }

    #[test]
    fn lists_every_rule_problem_at_once() {
        let mut v: serde_json::Value =
            serde_json::from_str(include_str!("../../data/companies/MRF.json")).unwrap();
        v["ticker"] = serde_json::json!("mrf");
        v["price"]["value"] = serde_json::json!(0);
        v["sharesOutstanding"]["value"] = serde_json::json!(1.5);
        let err = parse(&v.to_string()).unwrap_err();
        assert_eq!(err.problems.len(), 3, "{err}");
    }

    #[test]
    fn urls() {
        assert!(looks_like_url("https://www.nseindia.com/x"));
        assert!(!looks_like_url("www.nseindia.com"));
        assert!(!looks_like_url("https://"));
        assert!(!looks_like_url("https://a b"));
    }
}
