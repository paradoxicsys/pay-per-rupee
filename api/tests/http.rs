mod common;

use axum::http::StatusCode;
use common::get;
use serde_json::json;

#[tokio::test]
async fn health_says_ok() {
    let (status, body) = get("/health").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["status"], json!("ok"));
}

#[tokio::test]
async fn unknown_route_is_404() {
    let (status, _) = get("/nope").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

// --- POST /v1/valuation ---------------------------------------------------

use common::post_json;

#[tokio::test]
async fn valuation_returns_metrics_and_band() {
    let (status, body) = post_json(
        "/v1/valuation",
        r#"{"price":131825,"shares":4240000,"profitCr":2276}"#,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["pe"]["ok"], json!(true));
    let pe = body["pe"]["value"].as_f64().unwrap();
    assert!((pe - 24.56).abs() < 0.01, "MRF P/E was {pe}");
    assert_eq!(body["band"], json!("fair"));
    // Missing revenue → a reason, not an error
    assert_eq!(body["margin"], json!({ "ok": false, "reason": "missing" }));
}

#[tokio::test]
async fn omitted_fields_mean_not_entered() {
    let (status, body) = post_json("/v1/valuation", "{}").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["pe"], json!({ "ok": false, "reason": "missing" }));
    assert_eq!(body["band"], json!(null));
    assert_eq!(body["position"], json!(null));
}

#[tokio::test]
async fn loss_making_has_no_band() {
    let (_, body) = post_json(
        "/v1/valuation",
        r#"{"price":50,"shares":1e8,"profitCr":-20}"#,
    )
    .await;
    assert_eq!(body["pe"], json!({ "ok": false, "reason": "loss-making" }));
    assert_eq!(body["band"], json!(null));
}

#[tokio::test]
async fn typo_in_field_name_is_rejected_clearly() {
    let (status, body) = post_json("/v1/valuation", r#"{"pric":100}"#).await;
    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(body["error"]["code"], json!("invalid_input"));
    let msg = body["error"]["message"].as_str().unwrap();
    assert!(msg.contains("unknown field `pric`"), "message was: {msg}");
}

#[tokio::test]
async fn wrong_types_and_bad_json_are_rejected() {
    for bad in [
        r#"{"price":"100"}"#,
        r#"{"price":100"#,
        "[]",
        r#"{"price":1e400}"#,
    ] {
        let (status, body) = post_json("/v1/valuation", bad).await;
        assert_eq!(status.as_u16() / 100, 4, "{bad} gave {status}");
        assert!(body["error"]["message"].is_string(), "{bad} gave {body}");
    }
}

#[tokio::test]
async fn missing_content_type_is_415_in_our_format() {
    use axum::body::Body;
    use axum::http::Request;
    let req = Request::post("/v1/valuation")
        .body(Body::from("{}"))
        .unwrap();
    let (status, body) = common::send(req).await;
    assert_eq!(status, StatusCode::UNSUPPORTED_MEDIA_TYPE);
    assert_eq!(body["error"]["code"], json!("not_json"));
}

#[tokio::test]
async fn unknown_route_uses_the_json_error_format() {
    let (_, body) = get("/v2/anything").await;
    assert_eq!(body["error"]["code"], json!("not_found"));
}

#[tokio::test]
async fn wrong_method_is_405_in_our_format() {
    let (status, body) = get("/v1/valuation").await;
    assert_eq!(status, StatusCode::METHOD_NOT_ALLOWED);
    assert_eq!(body["error"]["code"], json!("method_not_allowed"));
}
