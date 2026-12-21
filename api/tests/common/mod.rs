//! Helpers shared by the integration tests.
#![allow(dead_code)] // not every test file uses every helper

use std::sync::Arc;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use pay_per_rupee_api::app::{Config, app};
use pay_per_rupee_api::catalog::Catalog;
use pay_per_rupee_api::date::IsoDate;
use serde_json::Value;
use tower::ServiceExt; // for `oneshot`

/// A fixed date, so tests give the same answer on any day.
pub const TEST_TODAY: &str = "2026-12-22";

pub fn test_app() -> axum::Router {
    let catalog =
        Catalog::bundled(IsoDate::parse(TEST_TODAY).unwrap()).expect("bundled data is valid");
    app(Arc::new(catalog), &Config::default())
}

/// Send a request straight into the router (no network port).
pub async fn send(req: Request<Body>) -> (StatusCode, Value) {
    let res = test_app().oneshot(req).await.expect("router never fails");
    let status = res.status();
    let bytes = res.into_body().collect().await.expect("body").to_bytes();
    let json = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).expect("JSON body")
    };
    (status, json)
}

pub async fn get(path: &str) -> (StatusCode, Value) {
    send(Request::get(path).body(Body::empty()).unwrap()).await
}

pub async fn post_json(path: &str, body: &str) -> (StatusCode, Value) {
    send(
        Request::post(path)
            .header("content-type", "application/json")
            .body(Body::from(body.to_owned()))
            .unwrap(),
    )
    .await
}

/// Compare JSON trees; numbers must match within a relative 1e-12 (same as Vitest).
/// Pushes one line per difference into `problems`.
pub fn compare_json(actual: &Value, want: &Value, path: &str, problems: &mut Vec<String>) {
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
                compare_json(&a[k], wv, &format!("{path}.{k}"), problems);
            }
        }
        (Value::Array(a), Value::Array(w)) if a.len() == w.len() => {
            for (i, (av, wv)) in a.iter().zip(w).enumerate() {
                compare_json(av, wv, &format!("{path}[{i}]"), problems);
            }
        }
        _ if actual == want => {}
        _ => problems.push(format!("{path}: got {actual}, want {want}")),
    }
}
