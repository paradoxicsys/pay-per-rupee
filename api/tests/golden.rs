//! Runs the SAME golden cases as the website's tests/golden.test.ts.
//! If the Rust and TypeScript implementations ever disagree, this fails.

mod common;

use common::compare_json;
use pay_per_rupee_api::app::valuation;
use pay_per_rupee_api::valuation::ValuationInput;
use serde::Deserialize;
use serde_json::Value;

const GOLDEN: &str = include_str!("../../fixtures/valuation-cases.json");

#[derive(Deserialize)]
struct File {
    cases: Vec<Case>,
}

#[derive(Deserialize)]
struct Case {
    name: String,
    input: ValuationInput,
    expected: Value,
}

#[test]
fn rust_matches_every_golden_case() {
    let file: File = serde_json::from_str(GOLDEN).expect("valid golden file");
    assert_eq!(file.cases.len(), 30, "update this count when adding cases");

    let mut failures = Vec::new();
    for case in &file.cases {
        let actual = serde_json::to_value(valuation(&case.input)).unwrap();
        let mut problems = Vec::new();
        compare_json(&actual, &case.expected, "analysis", &mut problems);
        if !problems.is_empty() {
            failures.push(format!("{}:\n    {}", case.name, problems.join("\n    ")));
        }
    }
    assert!(
        failures.is_empty(),
        "{} case(s) differ:\n  {}",
        failures.len(),
        failures.join("\n  ")
    );
}
