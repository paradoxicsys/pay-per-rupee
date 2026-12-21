//! Helpers for HTTP tests: send a request straight into the router.

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use pay_per_rupee_api::app::app;
use serde_json::Value;
use tower::ServiceExt; // for `oneshot`

pub async fn send(req: Request<Body>) -> (StatusCode, Value) {
    let res = app().oneshot(req).await.expect("router never fails");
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

#[allow(dead_code)] // not every test file posts
pub async fn post_json(path: &str, body: &str) -> (StatusCode, Value) {
    send(
        Request::post(path)
            .header("content-type", "application/json")
            .body(Body::from(body.to_owned()))
            .unwrap(),
    )
    .await
}
