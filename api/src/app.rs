use std::sync::Arc;

use axum::extract::rejection::{JsonRejection, QueryRejection};
use axum::extract::{Path, Query, State};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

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

/// Build the whole HTTP application.
pub fn app(catalog: Arc<Catalog>) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/v1/valuation", post(valuation_handler))
        .route("/v1/companies", get(companies_handler))
        .route("/v1/companies/{ticker}", get(company_handler))
        .fallback(not_found)
        .method_not_allowed_fallback(wrong_method)
        .with_state(catalog)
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
