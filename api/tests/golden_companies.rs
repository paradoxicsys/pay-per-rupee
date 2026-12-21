//! Runs the SAME company cases as the website's tests/golden-companies.test.ts:
//! record validation, TTM, freshness, valuation and search ranking.

mod common;

use common::compare_json;
use pay_per_rupee_api::app::valuation;
use pay_per_rupee_api::catalog::{BUNDLED_FILES, Catalog, record_to_input};
use pay_per_rupee_api::date::IsoDate;
use pay_per_rupee_api::freshness::assess_freshness;
use pay_per_rupee_api::record::parse_company_record;
use pay_per_rupee_api::ttm::compute_ttm;
use serde::Deserialize;
use serde_json::{Value, json};

const GOLDEN: &str = include_str!("../../fixtures/company-cases.json");

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct File {
    validation_today: String,
    records: Vec<RecordRef>,
    cases: Vec<Case>,
    search: Vec<Search>,
    invalid: Vec<Invalid>,
}

#[derive(Deserialize)]
struct RecordRef {
    label: String,
    bundled: Option<String>,
    data: Option<Value>,
}

#[derive(Deserialize)]
struct Case {
    record: usize,
    today: String,
    expected: Value,
}

#[derive(Deserialize)]
struct Search {
    query: String,
    limit: usize,
    tickers: Vec<String>,
}

#[derive(Deserialize)]
struct Invalid {
    label: String,
    data: Value,
}

fn load() -> File {
    serde_json::from_str(GOLDEN).expect("valid golden file")
}

fn json_of(r: &RecordRef) -> String {
    match (&r.bundled, &r.data) {
        (Some(ticker), None) => {
            let file = format!("{ticker}.json");
            let (_, json) = BUNDLED_FILES
                .iter()
                .find(|(f, _)| *f == file)
                .unwrap_or_else(|| panic!("{file} not bundled"));
            (*json).to_owned()
        }
        (None, Some(data)) => data.to_string(),
        _ => panic!("{}: needs exactly one of bundled/data", r.label),
    }
}

#[test]
fn ttm_freshness_and_valuation_match() {
    let file = load();
    assert!(!file.cases.is_empty());
    let mut failures = Vec::new();
    for case in &file.cases {
        let r = &file.records[case.record];
        let today = IsoDate::parse(&case.today).unwrap();
        let record = match parse_company_record(&json_of(r), &r.label, today) {
            Ok(rec) => rec,
            Err(e) => {
                failures.push(format!(
                    "{}: rejected but the website accepts it:\n{e}",
                    r.label
                ));
                continue;
            }
        };
        let actual = json!({
            "ttm": compute_ttm(&record.fundamentals),
            "freshness": assess_freshness(&record, today),
            "valuation": valuation(&record_to_input(&record)),
        });
        let mut problems = Vec::new();
        compare_json(&actual, &case.expected, "company", &mut problems);
        if !problems.is_empty() {
            failures.push(format!(
                "{} on {}:\n    {}",
                r.label,
                case.today,
                problems.join("\n    ")
            ));
        }
    }
    assert!(
        failures.is_empty(),
        "{} case(s) differ:\n  {}",
        failures.len(),
        failures.join("\n  ")
    );
}

#[test]
fn search_ranks_the_same_way() {
    let file = load();
    let catalog = Catalog::bundled(IsoDate::parse(&file.validation_today).unwrap()).unwrap();
    for s in &file.search {
        let got: Vec<String> = catalog
            .search(&s.query, s.limit)
            .into_iter()
            .map(|c| c.ticker)
            .collect();
        assert_eq!(got, s.tickers, "search {:?} (limit {})", s.query, s.limit);
    }
}

#[test]
fn rejects_everything_the_website_rejects() {
    let file = load();
    let today = IsoDate::parse(&file.validation_today).unwrap();
    let accepted: Vec<&str> = file
        .invalid
        .iter()
        .filter(|c| parse_company_record(&c.data.to_string(), &c.label, today).is_ok())
        .map(|c| c.label.as_str())
        .collect();
    assert!(
        accepted.is_empty(),
        "Rust accepted records the website rejects: {accepted:?}"
    );
}

#[test]
fn unknown_field_inside_fundamentals_is_rejected() {
    // Not in the shared file, but worth pinning: deny_unknown_fields on a tagged enum.
    let mut v: Value = serde_json::from_str(BUNDLED_FILES[2].1).unwrap();
    v["fundamentals"]["extra"] = json!(1);
    let today = IsoDate::parse("2026-12-22").unwrap();
    let err = parse_company_record(&v.to_string(), "test", today).unwrap_err();
    assert!(err.problems[0].contains("extra"), "{err}");
}
