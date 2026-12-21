use std::sync::Arc;
use std::time::Duration;

use axum::extract::rejection::{JsonRejection, QueryRejection};
use axum::extract::{DefaultBodyLimit, Path, Query, State};
use axum::http::{HeaderName, HeaderValue, Method, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router, middleware};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::set_header::SetResponseHeaderLayer;
use tower_http::timeout::TimeoutLayer;

use crate::catalog::{Catalog, CompanySummary, record_to_input};
use crate::date::{DATE_RULE, IsoDate};
use crate::error::ApiError;
use crate::freshness::{Freshness, assess_freshness};
use crate::record::CompanyRecord;
use crate::ttm::{Ttm, compute_ttm};
use crate::valuation::{Analysis, ValuationInput, analyse};
use crate::verdict::{PeBand, pe_band};

/// Shared, read-only state: the validated companies.
type AppState = Arc<Catalog>;

pub const DEFAULT_SEARCH_LIMIT: usize = 8;
pub const MAX_SEARCH_LIMIT: usize = 50;

/// Request bodies are small JSON objects; anything bigger is a mistake or abuse.
pub const MAX_BODY_BYTES: usize = 16 * 1024;
/// Every answer is computed in microseconds; this only stops stuck connections.
pub const REQUEST_TIMEOUT: Duration = Duration::from_secs(10);
/// Websites allowed to call the API from a browser (CORS), unless
/// ALLOWED_ORIGINS (comma-separated) says otherwise.
pub const DEFAULT_ALLOWED_ORIGINS: &[&str] = &[
    "https://paradoxicsys.github.io",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
];

#[derive(Debug, Clone)]
pub struct Config {
    pub allowed_origins: Vec<HeaderValue>,
}

impl Config {
    /// `allowed_origins`: e.g. Some("https://a.example,https://b.example"); None = defaults.
    /// Invalid entries are skipped and returned, so the caller can warn about them.
    pub fn new(allowed_origins: Option<&str>) -> (Config, Vec<String>) {
        let list: Vec<String> = match allowed_origins {
            Some(s) => s
                .split(',')
                .map(|o| o.trim().trim_end_matches('/').to_owned())
                .filter(|o| !o.is_empty())
                .collect(),
            None => DEFAULT_ALLOWED_ORIGINS
                .iter()
                .map(|o| (*o).to_owned())
                .collect(),
        };
        let mut ok = Vec::new();
        let mut bad = Vec::new();
        for o in list {
            let valid = (o.starts_with("https://") || o.starts_with("http://"))
                && o != "http://"
                && o != "https://";
            match HeaderValue::from_str(&o) {
                Ok(v) if valid => ok.push(v),
                _ => bad.push(o),
            }
        }
        (
            Config {
                allowed_origins: ok,
            },
            bad,
        )
    }
}

impl Default for Config {
    fn default() -> Self {
        Config::new(None).0
    }
}

/// Build the whole HTTP application.
pub fn app(catalog: Arc<Catalog>, config: &Config) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(config.allowed_origins.clone()))
        .allow_methods([Method::GET, Method::POST])
        .allow_headers([header::CONTENT_TYPE])
        .max_age(Duration::from_secs(3600));

    Router::new()
        .route("/health", get(health))
        .route("/v1/valuation", post(valuation_handler))
        .route("/v1/companies", get(companies_handler))
        .route("/v1/companies/{ticker}", get(company_handler))
        .fallback(not_found)
        .method_not_allowed_fallback(wrong_method)
        .with_state(catalog)
        // Layers wrap everything above; the last one added runs first.
        .layer(DefaultBodyLimit::max(MAX_BODY_BYTES))
        .layer(middleware::map_response(json_for_timeouts))
        .layer(TimeoutLayer::with_status_code(
            StatusCode::REQUEST_TIMEOUT,
            REQUEST_TIMEOUT,
        ))
        .layer(SetResponseHeaderLayer::overriding(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("referrer-policy"),
            HeaderValue::from_static("no-referrer"),
        ))
        .layer(cors)
}

/// The timeout layer answers with an empty body; give it our JSON error format.
async fn json_for_timeouts(res: Response) -> Response {
    if res.status() == StatusCode::REQUEST_TIMEOUT
        && !res.headers().contains_key(header::CONTENT_TYPE)
    {
        return ApiError::Timeout.into_response();
    }
    res
}

/// Liveness check: answers as long as the server is running.
async fn health(State(catalog): State<AppState>) -> Json<Value> {
    Json(json!({ "status": "ok", "companies": catalog.len() }))
}

// --- Valuation --------------------------------------------------------------

/// The analysis plus its P/E band: what POST /v1/valuation returns.
#[derive(Debug, Serialize)]
pub struct Valuation {
    #[serde(flatten)]
    pub analysis: Analysis,
    /// `null` when there is no P/E (missing data or loss-making).
    pub band: Option<PeBand>,
}

pub fn valuation(input: &ValuationInput) -> Valuation {
    let analysis = analyse(input);
    let band = analysis.pe.value().map(pe_band);
    Valuation { analysis, band }
}

/// Taking `Result<Json<_>, JsonRejection>` lets us reply in our own error format.
async fn valuation_handler(
    body: Result<Json<ValuationInput>, JsonRejection>,
) -> Result<Json<Valuation>, ApiError> {
    let Json(input) = body?;
    Ok(Json(valuation(&input)))
}

// --- Companies --------------------------------------------------------------

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct SearchParams {
    q: Option<String>,
    limit: Option<usize>,
}

#[derive(Debug, Serialize)]
struct SearchResults {
    results: Vec<CompanySummary>,
}

/// GET /v1/companies → every company, by name.
/// GET /v1/companies?q=zomato&limit=8 → ranked search.
async fn companies_handler(
    State(catalog): State<AppState>,
    params: Result<Query<SearchParams>, QueryRejection>,
) -> Result<Json<SearchResults>, ApiError> {
    let Query(p) = params.map_err(|e| ApiError::BadQuery(e.body_text()))?;
    let limit = p.limit.unwrap_or(DEFAULT_SEARCH_LIMIT);
    if !(1..=MAX_SEARCH_LIMIT).contains(&limit) {
        return Err(ApiError::BadQuery(format!(
            "limit must be between 1 and {MAX_SEARCH_LIMIT}"
        )));
    }
    let results = match p.q {
        Some(q) => catalog.search(&q, limit),
        None => catalog.all(),
    };
    Ok(Json(SearchResults { results }))
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct CompanyParams {
    /// Judge freshness as of this date, so results can be reproduced. Default: today in India.
    today: Option<String>,
}

/// Everything about one company: what the website's stock page shows.
#[derive(Debug, Serialize)]
pub struct CompanyDetail {
    pub today: IsoDate,
    pub company: CompanyRecord,
    pub ttm: Ttm,
    pub valuation: Valuation,
    pub freshness: Freshness,
}

pub fn company_detail(record: &CompanyRecord, today: IsoDate) -> CompanyDetail {
    CompanyDetail {
        today,
        company: record.clone(),
        ttm: compute_ttm(&record.fundamentals),
        valuation: valuation(&record_to_input(record)),
        freshness: assess_freshness(record, today),
    }
}

async fn company_handler(
    State(catalog): State<AppState>,
    Path(ticker): Path<String>,
    params: Result<Query<CompanyParams>, QueryRejection>,
) -> Result<Json<CompanyDetail>, ApiError> {
    let Query(p) = params.map_err(|e| ApiError::BadQuery(e.body_text()))?;
    let today = match p.today {
        None => IsoDate::today_in_india(),
        Some(s) => {
            IsoDate::parse(&s).ok_or_else(|| ApiError::BadQuery(format!("today {DATE_RULE}")))?
        }
    };
    let record = catalog.find(&ticker).ok_or_else(|| {
        ApiError::NotFound(format!(
            "We don't have a company with the ticker \"{ticker}\"."
        ))
    })?;
    Ok(Json(company_detail(record, today)))
}

// --- Fallbacks --------------------------------------------------------------

async fn wrong_method() -> ApiError {
    ApiError::WrongMethod
}

async fn not_found() -> ApiError {
    ApiError::NotFound("No such endpoint.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn bare_timeout_becomes_json() {
        let bare = StatusCode::REQUEST_TIMEOUT.into_response();
        let res = json_for_timeouts(bare).await;
        assert_eq!(res.status(), StatusCode::REQUEST_TIMEOUT);
        assert_eq!(res.headers()[header::CONTENT_TYPE], "application/json");
    }

    #[tokio::test]
    async fn other_responses_pass_through() {
        let res = json_for_timeouts(StatusCode::OK.into_response()).await;
        assert_eq!(res.status(), StatusCode::OK);
        assert!(!res.headers().contains_key(header::CONTENT_TYPE));
    }
}
