//! The bundled companies: validated at startup, then searched and looked up.

use crate::date::IsoDate;
use crate::record::{CompanyRecord, Exchange, InvalidRecord, parse_company_record};
use crate::ttm::compute_ttm;
use crate::valuation::ValuationInput;

/// The JSON files, built into the binary. A test checks this list matches
/// the data/companies folder, so a new file can't be forgotten.
pub const BUNDLED_FILES: &[(&str, &str)] = &[
    (
        "PRISMOYO.json",
        include_str!("../../data/companies/PRISMOYO.json"),
    ),
    (
        "ETERNAL.json",
        include_str!("../../data/companies/ETERNAL.json"),
    ),
    ("MRF.json", include_str!("../../data/companies/MRF.json")),
];

#[derive(Debug, Clone, serde::Serialize, PartialEq)]
pub struct CompanySummary {
    pub ticker: String,
    pub name: String,
    pub exchange: Exchange,
}

#[derive(Debug, Clone)]
pub struct Catalog {
    records: Vec<CompanyRecord>,
}

impl Catalog {
    /// Validate every file. Returns every broken file's problems, so the
    /// server can refuse to start with a clear report (never half-working).
    pub fn load(files: &[(&str, &str)], today: IsoDate) -> Result<Catalog, Vec<InvalidRecord>> {
        let mut records = Vec::new();
        let mut errors = Vec::new();
        for (file, json) in files {
            match parse_company_record(json, &format!("data/companies/{file}"), today) {
                Ok(r) if format!("{}.json", r.ticker) != *file => errors.push(InvalidRecord {
                    where_: format!("data/companies/{file}"),
                    problems: vec![format!(
                        "file must be named after its ticker: {}.json",
                        r.ticker
                    )],
                }),
                Ok(r) => records.push(r),
                Err(e) => errors.push(e),
            }
        }
        if errors.is_empty() {
            Ok(Catalog { records })
        } else {
            Err(errors)
        }
    }

    pub fn bundled(today: IsoDate) -> Result<Catalog, Vec<InvalidRecord>> {
        Catalog::load(BUNDLED_FILES, today)
    }

    pub fn len(&self) -> usize {
        self.records.len()
    }

    pub fn is_empty(&self) -> bool {
        self.records.is_empty()
    }

    /// All companies, by name.
    pub fn all(&self) -> Vec<CompanySummary> {
        let mut v: Vec<&CompanyRecord> = self.records.iter().collect();
        v.sort_by(|a, b| name_order(&a.name, &b.name));
        v.into_iter().map(summary).collect()
    }

    /// By ticker ("MRF", any case) or by the website's URL slug ("mrf", "m-and-m").
    pub fn find(&self, key: &str) -> Option<&CompanyRecord> {
        let key = key.trim();
        self.records.iter().find(|r| {
            r.ticker.eq_ignore_ascii_case(key) || ticker_to_slug(&r.ticker) == key.to_lowercase()
        })
    }

    /// Ranked like the website: exact ticker, ticker prefix, name/alias prefix, name/alias contains.
    pub fn search(&self, query: &str, limit: usize) -> Vec<CompanySummary> {
        let q = normalise(query);
        if q.is_empty() {
            return Vec::new();
        }
        let mut matches: Vec<(u8, &CompanyRecord)> = self
            .records
            .iter()
            .filter_map(|r| match_score(r, &q).map(|s| (s, r)))
            .collect();
        matches.sort_by(|(sa, a), (sb, b)| sa.cmp(sb).then_with(|| name_order(&a.name, &b.name)));
        matches
            .into_iter()
            .take(limit)
            .map(|(_, r)| summary(r))
            .collect()
    }
}

fn summary(r: &CompanyRecord) -> CompanySummary {
    CompanySummary {
        ticker: r.ticker.clone(),
        name: r.name.clone(),
        exchange: r.exchange,
    }
}

/// Close to JavaScript's localeCompare for our names: ignore case first.
fn name_order(a: &str, b: &str) -> std::cmp::Ordering {
    a.to_lowercase()
        .cmp(&b.to_lowercase())
        .then_with(|| a.cmp(b))
}

/// Lower-case and keep only a–z, 0–9 and &: "Oravel Stays" → "oravelstays".
fn normalise(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .filter(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || *c == '&')
        .collect()
}

fn match_score(r: &CompanyRecord, q: &str) -> Option<u8> {
    let ticker = normalise(&r.ticker);
    if ticker == q {
        return Some(0);
    }
    if ticker.starts_with(q) {
        return Some(1);
    }
    let names: Vec<String> = std::iter::once(&r.name)
        .chain(r.aliases.iter().flatten())
        .map(|n| normalise(n))
        .collect();
    if names.iter().any(|n| n.starts_with(q)) {
        return Some(2);
    }
    if names.iter().any(|n| n.contains(q)) {
        return Some(3);
    }
    None
}

/// Same as lib/data/slug.ts: lower-case, "&" → "-and-".
pub fn ticker_to_slug(ticker: &str) -> String {
    ticker.to_lowercase().replace('&', "-and-")
}

/// A record's sourced figures as calculator input (TTM computed, never stored).
pub fn record_to_input(r: &CompanyRecord) -> ValuationInput {
    let ttm = compute_ttm(&r.fundamentals);
    ValuationInput {
        price: Some(r.price.value),
        shares: Some(r.shares_outstanding.value),
        profit_cr: Some(ttm.net_profit_cr),
        adjustment_cr: r.adjustment.as_ref().map(|a| a.amount_cr),
        revenue_cr: Some(ttm.revenue_cr),
        quantity: None,
        lower_price: None,
        higher_price: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn today() -> IsoDate {
        IsoDate::parse("2026-12-22").unwrap()
    }

    #[test]
    fn bundled_list_matches_the_data_folder() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../data/companies");
        let mut on_disk: Vec<String> = std::fs::read_dir(dir)
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
            .filter(|n| n.ends_with(".json"))
            .collect();
        on_disk.sort();
        let mut listed: Vec<String> = BUNDLED_FILES.iter().map(|(f, _)| (*f).to_owned()).collect();
        listed.sort();
        assert_eq!(
            listed, on_disk,
            "add new data/companies/*.json files to BUNDLED_FILES in catalog.rs"
        );
    }

    #[test]
    fn bundled_data_loads() {
        assert_eq!(Catalog::bundled(today()).unwrap().len(), 3);
    }

    #[test]
    fn find_by_ticker_or_slug() {
        let c = Catalog::bundled(today()).unwrap();
        assert_eq!(c.find("mrf").unwrap().ticker, "MRF");
        assert_eq!(c.find(" ETERNAL ").unwrap().ticker, "ETERNAL");
        assert!(c.find("NOPE").is_none());
        assert_eq!(ticker_to_slug("M&M"), "m-and-m");
    }

    #[test]
    fn file_must_be_named_after_its_ticker() {
        let files = [("WRONG.json", include_str!("../../data/companies/MRF.json"))];
        let errs = Catalog::load(&files, today()).unwrap_err();
        assert!(errs[0].problems[0].contains("named after its ticker"));
    }
}
