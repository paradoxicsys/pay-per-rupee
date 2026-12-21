use axum::extract::rejection::JsonRejection;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::Serialize;
use serde_json::{Value, json};

use crate::error::ApiError;
use crate::valuation::{Analysis, ValuationInput, analyse};
use crate::verdict::{PeBand, pe_band};

/// Build the whole HTTP application.
pub fn app() -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/v1/valuation", post(valuation_handler))
        .fallback(not_found)
        .method_not_allowed_fallback(wrong_method)
}

/// Liveness check: answers as long as the server is running.
async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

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

async fn wrong_method() -> ApiError {
    ApiError::WrongMethod
}

async fn not_found() -> ApiError {
    ApiError::NotFound("No such endpoint.".into())
}
