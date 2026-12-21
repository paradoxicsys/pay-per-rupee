//! Runs the SAME golden cases as the website's tests/golden.test.ts.
//! If the Rust and TypeScript implementations ever disagree, this fails.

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

/// Compare JSON trees; numbers must match within a relative 1e-12 (same as Vitest).
fn compare(actual: &Value, want: &Value, path: &str, problems: &mut Vec<String>) {
    match (actual, want) {
        (Value::Number(a), Value::Number(w)) => {
            let (a, w) = (a.as_f64().unwrap(), w.as_f64().unwrap());
            if (a - w).abs() / w.abs().max(1.0) > 1e-12 {
                problems.push(format!("{path}: got {a}, want {w}"));
            }
        }
        (Value::Object(a), Value::Object(w)) => {
            let mut ak: Vec<_> = a.keys().collect();
            let mut wk: Vec<_> = w.keys().collect();
            ak.sort();
            wk.sort();
            if ak != wk {
                problems.push(format!("{path}: keys {ak:?} != {wk:?}"));
                return;
            }
            for (k, wv) in w {
                compare(&a[k], wv, &format!("{path}.{k}"), problems);
            }
        }
        (Value::Array(a), Value::Array(w)) if a.len() == w.len() => {
            for (i, (av, wv)) in a.iter().zip(w).enumerate() {
                compare(av, wv, &format!("{path}[{i}]"), problems);
            }
        }
        _ if actual == want => {}
        _ => problems.push(format!("{path}: got {actual}, want {want}")),
    }
}

#[test]
fn rust_matches_every_golden_case() {
    let file: File = serde_json::from_str(GOLDEN).expect("valid golden file");
    assert_eq!(file.cases.len(), 30, "update this count when adding cases");

    let mut failures = Vec::new();
    for case in &file.cases {
        let actual = serde_json::to_value(valuation(&case.input)).unwrap();
        let mut problems = Vec::new();
        compare(&actual, &case.expected, "analysis", &mut problems);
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
