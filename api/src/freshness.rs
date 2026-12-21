//! How up to date a record's figures are: a port of lib/data/freshness.ts.
//! Pure: `today` is passed in, so results are repeatable and testable.

use serde::Serialize;

use crate::date::IsoDate;
use crate::fiscal::{FilingKind, FiscalQuarter, trading_days_between};
use crate::record::CompanyRecord;
use crate::ttm::compute_ttm;

/// Price is stale after this many trading days.
pub const PRICE_STALE_AFTER_TRADING_DAYS: u32 = 5;

/// fresh = checked and up to date · stale = out of date: warn ·
/// unknown = the date isn't recorded, so we can't tell (never assume fresh)
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Level {
    Fresh,
    Stale,
    Unknown,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct FigureFreshness {
    pub level: Level,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PriceFreshness {
    pub level: Level,
    pub trading_days_old: u32,
    pub message: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum BadgeKind {
    Stale,
    Unknown,
    Unverified,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Badge {
    pub kind: BadgeKind,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Freshness {
    pub price: PriceFreshness,
    pub fundamentals: FigureFreshness,
    pub shares: FigureFreshness,
    /// Figures not yet checked against filings, e.g. ["price", "profit & revenue"].
    pub unverified: Vec<String>,
    /// Most serious first.
    pub badges: Vec<Badge>,
}

fn fig(level: Level, message: String) -> FigureFreshness {
    FigureFreshness { level, message }
}

pub fn assess_freshness(r: &CompanyRecord, today: IsoDate) -> Freshness {
    // --- Price ---
    let days = trading_days_between(r.price.close_date, today);
    let close_text = format!("close of {}", r.price.close_date.format_long());
    let price = if days > PRICE_STALE_AFTER_TRADING_DAYS {
        PriceFreshness {
            level: Level::Stale,
            trading_days_old: days,
            message: format!("Price may be stale: {close_text} ({days} trading days ago)"),
        }
    } else {
        PriceFreshness {
            level: Level::Fresh,
            trading_days_old: days,
            message: format!("Price is the {close_text}"),
        }
    };

    // --- Profit & revenue ---
    let ttm = compute_ttm(&r.fundamentals);
    let expected_results = FiscalQuarter::latest_due(today, FilingKind::Results);
    let fundamentals = match ttm.period_end {
        None => fig(
            Level::Unknown,
            "TTM period not stated, so we can't tell how recent the results are".into(),
        ),
        Some(end) => {
            let latest = FiscalQuarter::of(end);
            if latest < expected_results {
                fig(
                    Level::Stale,
                    format!(
                        "Results may be stale: latest is {}; {} should be out",
                        latest.label(),
                        expected_results.label()
                    ),
                )
            } else {
                fig(
                    Level::Fresh,
                    format!("Results up to {}, the latest due", latest.label()),
                )
            }
        }
    };

    // --- Shares outstanding ---
    let expected_holding = FiscalQuarter::latest_due(today, FilingKind::Shareholding);
    let shares = match r.shares_outstanding.as_of {
        None => fig(
            Level::Unknown,
            "Date of the share count not recorded".into(),
        ),
        Some(as_of) => {
            let q = FiscalQuarter::of(as_of);
            if q < expected_holding {
                fig(
                    Level::Stale,
                    format!(
                        "Share count may be out of date: from {}; {} pattern should be out",
                        q.label(),
                        expected_holding.label()
                    ),
                )
            } else {
                fig(
                    Level::Fresh,
                    format!("Share count as of {}", as_of.format_long()),
                )
            }
        }
    };

    // --- Verification ---
    let mut unverified = Vec::new();
    if !r.price.source.verified {
        unverified.push("price".to_owned());
    }
    if !r.shares_outstanding.source.verified {
        unverified.push("shares".to_owned());
    }
    if !ttm.verified {
        unverified.push("profit & revenue".to_owned());
    }
    if r.adjustment.as_ref().is_some_and(|a| !a.source.verified) {
        unverified.push("adjustment".to_owned());
    }

    // --- Badges: most serious first ---
    let mut badges = Vec::new();
    let mut badge = |kind, text: &str| {
        badges.push(Badge {
            kind,
            text: text.to_owned(),
        })
    };
    if price.level == Level::Stale {
        badge(BadgeKind::Stale, "Price may be stale");
    }
    if fundamentals.level == Level::Stale {
        badge(BadgeKind::Stale, "Results may be stale");
    }
    if shares.level == Level::Stale {
        badge(BadgeKind::Stale, "Share count may be stale");
    }
    if !unverified.is_empty() || r.last_verified.is_none() {
        badge(
            BadgeKind::Unverified,
            "Unverified: not yet checked against exchange filings",
        );
    }
    if fundamentals.level == Level::Unknown {
        badge(BadgeKind::Unknown, "TTM period not stated");
    }
    if shares.level == Level::Unknown {
        badge(BadgeKind::Unknown, "Share count date unknown");
    }

    Freshness {
        price,
        fundamentals,
        shares,
        unverified,
        badges,
    }
}
