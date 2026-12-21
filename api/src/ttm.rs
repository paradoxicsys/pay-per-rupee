//! Trailing-twelve-months figures: a port of lib/data/ttm.ts.
//! Always computed from the record, never stored.

use serde::Serialize;

use crate::date::IsoDate;
use crate::fiscal::FiscalQuarter;
use crate::record::{Fundamentals, Source};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum TtmFrom {
    /// Summed from 4 quarters.
    Quarterly,
    /// Stored unverified totals.
    Totals,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Ttm {
    pub revenue_cr: f64,
    pub net_profit_cr: f64,
    /// "TTM to Q2 FY27", or null when the period isn't known.
    pub period_label: Option<String>,
    pub period_end: Option<IsoDate>,
    /// True only when every quarter's source is verified.
    pub verified: bool,
    pub from: TtmFrom,
    pub sources: Vec<Source>,
}

/// Same as JavaScript's Math.round (halves round up, towards +∞), which
/// differs from Rust's f64::round (halves round away from zero) for negatives.
fn js_round(x: f64) -> f64 {
    let floor = x.floor();
    if x - floor >= 0.5 { floor + 1.0 } else { floor }
}

/// ₹ crore figures have at most 2 decimals; rounding removes float noise like 993.9999999.
fn round2(n: f64) -> f64 {
    js_round(n * 100.0) / 100.0
}

pub fn compute_ttm(f: &Fundamentals) -> Ttm {
    match f {
        Fundamentals::Quarterly { quarters } => {
            let last = quarters.last().expect("validated: exactly 4 quarters");
            Ttm {
                // fold from 0, left to right: the same order as the website's reduce()
                revenue_cr: round2(quarters.iter().fold(0.0, |sum, q| sum + q.revenue_cr)),
                net_profit_cr: round2(quarters.iter().fold(0.0, |sum, q| sum + q.net_profit_cr)),
                period_label: FiscalQuarter::parse_label(&last.period)
                    .map(|q| format!("TTM to {}", q.label())),
                period_end: Some(last.period_end),
                verified: quarters.iter().all(|q| q.source.verified),
                from: TtmFrom::Quarterly,
                sources: quarters.iter().map(|q| q.source.clone()).collect(),
            }
        }
        Fundamentals::TtmTotalsUnverified {
            revenue_cr,
            net_profit_cr,
            period_end,
            source,
        } => Ttm {
            revenue_cr: *revenue_cr,
            net_profit_cr: *net_profit_cr,
            period_label: period_end.map(|d| format!("TTM to {}", FiscalQuarter::of(d).label())),
            period_end: *period_end,
            verified: false,
            from: TtmFrom::Totals,
            sources: vec![source.clone()],
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn js_style_rounding() {
        assert_eq!(js_round(2.5), 3.0);
        assert_eq!(js_round(-2.5), -2.0); // Rust's round() would give -3
        assert_eq!(round2(993.999_999_9), 994.0);
    }
}
