use axum::{Json, Router, routing::get};
use serde_json::{Value, json};

/// Build the whole HTTP application.
pub fn app() -> Router {
    Router::new().route("/health", get(health))
}

/// Liveness check: answers as long as the server is running.
async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}
