//! Pay Per Rupee API: the website's valuation maths, in Rust.
//!
//! The router lives in this library (not in `main.rs`) so tests can call it
//! directly, without opening a network port.

pub mod app;
pub mod catalog;
pub mod date;
pub mod error;
pub mod fiscal;
pub mod freshness;
pub mod metric;
pub mod record;
pub mod ttm;
pub mod valuation;
pub mod verdict;
