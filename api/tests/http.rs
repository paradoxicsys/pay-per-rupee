mod common;

use axum::http::StatusCode;
use common::get;
use serde_json::json;

#[tokio::test]
async fn health_says_ok() {
    let (status, body) = get("/health").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["status"], json!("ok"));
    assert_eq!(body["companies"], json!(3));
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

// --- GET /v1/companies ------------------------------------------------------

fn tickers(body: &serde_json::Value) -> Vec<&str> {
    body["results"]
        .as_array()
        .unwrap()
        .iter()
        .map(|c| c["ticker"].as_str().unwrap())
        .collect()
}

#[tokio::test]
async fn list_all_companies_by_name() {
    let (status, body) = get("/v1/companies").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(tickers(&body), ["ETERNAL", "MRF", "PRISMOYO"]);
    assert_eq!(
        body["results"][1],
        json!({ "ticker": "MRF", "name": "MRF", "exchange": "NSE" })
    );
}

#[tokio::test]
async fn search_by_alias_and_limit() {
    let (_, body) = get("/v1/companies?q=zomato").await;
    assert_eq!(tickers(&body), ["ETERNAL"]);
    let (_, body) = get("/v1/companies?q=Oravel%20Stays").await;
    assert_eq!(tickers(&body), ["PRISMOYO"]);
    let (_, body) = get("/v1/companies?q=r&limit=1").await;
    assert_eq!(tickers(&body).len(), 1);
    let (_, body) = get("/v1/companies?q=").await;
    assert!(tickers(&body).is_empty());
}

#[tokio::test]
async fn bad_search_params_are_400() {
    for path in [
        "/v1/companies?limit=0",
        "/v1/companies?limit=51",
        "/v1/companies?limit=abc",
        "/v1/companies?query=mrf",
    ] {
        let (status, body) = get(path).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{path}");
        assert_eq!(body["error"]["code"], json!("invalid_query"), "{path}");
    }
}

// --- GET /v1/companies/{ticker} ---------------------------------------------

#[tokio::test]
async fn company_detail_has_everything_the_stock_page_shows() {
    let (status, body) = get("/v1/companies/MRF?today=2026-12-28").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["today"], json!("2026-12-28"));
    assert_eq!(body["company"]["ticker"], json!("MRF"));
    assert_eq!(body["company"]["lastVerified"], json!(null));
    assert_eq!(body["ttm"]["from"], json!("totals"));
    assert_eq!(body["valuation"]["band"], json!("fair"));
    // Fri 18 Dec → Mon 28 Dec is 6 trading days: stale after 5
    assert_eq!(body["freshness"]["price"]["level"], json!("stale"));
    assert_eq!(body["freshness"]["price"]["tradingDaysOld"], json!(6));
    assert_eq!(body["freshness"]["shares"]["level"], json!("unknown"));
}

#[tokio::test]
async fn company_found_by_lower_case_ticker_or_slug() {
    let (status, body) = get("/v1/companies/prismoyo").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        body["company"]["name"].as_str().map(|n| !n.is_empty()),
        Some(true)
    );
    let pe = body["valuation"]["pe"]["value"].as_f64().unwrap();
    assert!((pe - 82.04).abs() < 0.01, "OYO P/E on core profit was {pe}");
}

#[tokio::test]
async fn unknown_company_is_404_with_a_clear_message() {
    let (status, body) = get("/v1/companies/NOPE").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert!(body["error"]["message"].as_str().unwrap().contains("NOPE"));
}

#[tokio::test]
async fn bad_today_is_400() {
    for path in [
        "/v1/companies/MRF?today=2026-02-30",
        "/v1/companies/MRF?today=tomorrow",
        "/v1/companies/MRF?date=2026-12-28",
    ] {
        let (status, body) = get(path).await;
        assert_eq!(status, StatusCode::BAD_REQUEST, "{path}");
        assert_eq!(body["error"]["code"], json!("invalid_query"), "{path}");
    }
}

// --- Hardening ----------------------------------------------------------------

use axum::body::Body;
use axum::http::Request;

#[tokio::test]
async fn oversized_body_is_413_in_our_format() {
    let big = format!(r#"{{"price":1{}}}"#, " ".repeat(20 * 1024));
    let (status, body) = post_json("/v1/valuation", &big).await;
    assert_eq!(status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(body["error"]["code"], json!("too_large"));
}

async fn raw(req: Request<Body>) -> axum::response::Response {
    use tower::ServiceExt;
    common::test_app().oneshot(req).await.unwrap()
}

#[tokio::test]
async fn cors_allows_the_website_only() {
    let res = raw(Request::get("/health")
        .header("origin", "https://paradoxicsys.github.io")
        .body(Body::empty())
        .unwrap())
    .await;
    assert_eq!(
        res.headers()["access-control-allow-origin"],
        "https://paradoxicsys.github.io"
    );

    let res = raw(Request::get("/health")
        .header("origin", "https://evil.example")
        .body(Body::empty())
        .unwrap())
    .await;
    assert!(res.headers().get("access-control-allow-origin").is_none());
}

#[tokio::test]
async fn cors_preflight_for_post() {
    let req = Request::options("/v1/valuation")
        .header("origin", "https://paradoxicsys.github.io")
        .header("access-control-request-method", "POST")
        .header("access-control-request-headers", "content-type")
        .body(Body::empty())
        .unwrap();
    let res = raw(req).await;
    assert!(res.status().is_success(), "preflight was {}", res.status());
    let methods = res.headers()["access-control-allow-methods"]
        .to_str()
        .unwrap()
        .to_owned();
    assert!(methods.contains("POST"), "{methods}");
}

#[tokio::test]
async fn security_headers_on_every_response() {
    let res = raw(Request::get("/nope").body(Body::empty()).unwrap()).await;
    assert_eq!(res.headers()["x-content-type-options"], "nosniff");
    assert_eq!(res.headers()["referrer-policy"], "no-referrer");
}

#[test]
fn allowed_origins_config() {
    use pay_per_rupee_api::app::Config;
    let (c, bad) = Config::new(Some("https://a.example, https://b.example/ ,nonsense,"));
    assert_eq!(c.allowed_origins.len(), 2);
    assert_eq!(c.allowed_origins[1], "https://b.example"); // trailing slash removed
    assert_eq!(bad, ["nonsense"]);
    assert_eq!(Config::default().allowed_origins.len(), 3);
}
