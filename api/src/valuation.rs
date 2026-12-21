//! The valuation formulas: a line-by-line port of lib/valuation.ts.
//!
//! Units (same as the website): price in ₹, shares as a plain count,
//! profit / revenue / market cap in ₹ crore (1 crore = 10^7).
//! Checks run in the same order as the TypeScript, so when several inputs are
//! wrong at once, both report the same reason.

use serde::{Deserialize, Serialize};

use crate::metric::{Metric, Reason};

pub const CRORE: f64 = 1e7;
/// Normal P/E multiples to compare against.
pub const BENCHMARK_MULTIPLES: [f64; 2] = [25.0, 50.0];

/// Calculator input. Empty fields are `null` (not entered), never 0.
#[derive(Debug, Clone, Default, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ValuationInput {
    pub price: Option<f64>,
    pub shares: Option<f64>,
    pub profit_cr: Option<f64>,
    pub adjustment_cr: Option<f64>,
    pub revenue_cr: Option<f64>,
    pub quantity: Option<f64>,
    pub lower_price: Option<f64>,
    pub higher_price: Option<f64>,
}

// --- Building blocks: one formula each -------------------------------------

/// Market cap (₹ crore) = price × shares ÷ 10^7.
pub fn market_cap_cr(price: Option<f64>, shares: Option<f64>) -> Metric {
    let (Some(price), Some(shares)) = (price, shares) else {
        return Metric::fail(Reason::Missing);
    };
    if price <= 0.0 || shares <= 0.0 {
        return Metric::fail(Reason::Invalid);
    }
    Metric::ok(price * shares / CRORE)
}

/// Core profit = reported profit − one-off gains.
pub fn core_profit_cr(profit_cr: Option<f64>, adjustment_cr: Option<f64>) -> Metric {
    let Some(profit) = profit_cr else {
        return Metric::fail(Reason::Missing);
    };
    Metric::ok(profit - adjustment_cr.unwrap_or(0.0))
}

/// EPS (₹ per share) = profit (₹ crore) × 10^7 ÷ shares.
pub fn eps(profit_cr: Option<f64>, shares: Option<f64>) -> Metric {
    let (Some(profit), Some(shares)) = (profit_cr, shares) else {
        return Metric::fail(Reason::Missing);
    };
    if shares <= 0.0 {
        return Metric::fail(Reason::Invalid);
    }
    Metric::ok(profit * CRORE / shares)
}

/// P/E = price ÷ EPS. Only meaningful when profit is positive.
pub fn pe_ratio(price: Option<f64>, eps: Metric) -> Metric {
    let Some(price) = price else {
        return Metric::fail(Reason::Missing);
    };
    let Metric::Ok(eps) = eps else { return eps };
    if price <= 0.0 {
        return Metric::fail(Reason::Invalid);
    }
    if eps <= 0.0 {
        return Metric::fail(Reason::LossMaking);
    }
    Metric::ok(price / eps)
}

/// Profit margin (fraction) = profit ÷ revenue.
pub fn profit_margin(profit_cr: Metric, revenue_cr: Option<f64>) -> Metric {
    let Some(revenue) = revenue_cr else {
        return Metric::fail(Reason::Missing);
    };
    let Metric::Ok(profit) = profit_cr else {
        return profit_cr;
    };
    if revenue < 0.0 {
        return Metric::fail(Reason::Invalid);
    }
    if revenue == 0.0 {
        return Metric::fail(Reason::ZeroRevenue);
    }
    Metric::ok(profit / revenue)
}

/// Price-to-sales = market cap ÷ revenue.
pub fn price_to_sales(mcap_cr: Metric, revenue_cr: Option<f64>) -> Metric {
    let Some(revenue) = revenue_cr else {
        return Metric::fail(Reason::Missing);
    };
    let Metric::Ok(mcap) = mcap_cr else {
        return mcap_cr;
    };
    if revenue < 0.0 {
        return Metric::fail(Reason::Invalid);
    }
    if revenue == 0.0 {
        return Metric::fail(Reason::ZeroRevenue);
    }
    Metric::ok(mcap / revenue)
}

/// Profit needed to justify today's price at a P/E multiple = market cap ÷ multiple.
pub fn required_profit_cr(mcap_cr: Metric, multiple: f64) -> Metric {
    let Metric::Ok(mcap) = mcap_cr else {
        return mcap_cr;
    };
    if multiple <= 0.0 {
        return Metric::fail(Reason::Invalid);
    }
    Metric::ok(mcap / multiple)
}

/// Growth already priced in = required profit ÷ current profit.
pub fn growth_needed(required: Metric, current_profit_cr: Metric) -> Metric {
    let Metric::Ok(required) = required else {
        return required;
    };
    let Metric::Ok(current) = current_profit_cr else {
        return current_profit_cr;
    };
    if current <= 0.0 {
        return Metric::fail(Reason::LossMaking);
    }
    Metric::ok(required / current)
}

/// Future price = price × profit growth × (future P/E ÷ current P/E).
pub fn scenario_price(
    price: f64,
    profit_growth: f64,
    future_pe: f64,
    current_pe: Metric,
) -> Metric {
    let Metric::Ok(current) = current_pe else {
        return current_pe;
    };
    if price <= 0.0 || profit_growth < 0.0 || future_pe <= 0.0 {
        return Metric::fail(Reason::Invalid);
    }
    Metric::ok(price * profit_growth * (future_pe / current))
}

// --- Buying plan ------------------------------------------------------------

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PriceOutcome {
    pub at_price: f64,
    pub value: f64,
    pub gain: f64,
    pub gain_pct: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Position {
    pub quantity: f64,
    pub cost: f64,
    pub lower: Option<PriceOutcome>,
    pub higher: Option<PriceOutcome>,
}

pub fn position(
    price: Option<f64>,
    quantity: Option<f64>,
    lower_price: Option<f64>,
    higher_price: Option<f64>,
) -> Option<Position> {
    let (Some(price), Some(quantity)) = (price, quantity) else {
        return None;
    };
    if price <= 0.0 || quantity <= 0.0 {
        return None;
    }
    let cost = price * quantity;
    let outcome = |p: Option<f64>| {
        let p = p.filter(|p| *p > 0.0)?;
        let value = p * quantity;
        Some(PriceOutcome {
            at_price: p,
            value,
            gain: value - cost,
            gain_pct: (p - price) / price,
        })
    };
    Some(Position {
        quantity,
        cost,
        lower: outcome(lower_price),
        higher: outcome(higher_price),
    })
}

// --- Full analysis ------------------------------------------------------------

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Benchmark {
    pub multiple: f64,
    pub required_profit_cr: Metric,
    pub growth: Metric,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Analysis {
    pub market_cap_cr: Metric,
    /// True when a non-zero adjustment turns reported profit into core profit.
    pub has_adjustment: bool,
    pub core_profit_cr: Metric,
    pub reported_eps: Metric,
    pub core_eps: Metric,
    /// P/E on core profit (equals reported when there is no adjustment).
    pub pe: Metric,
    pub margin: Metric,
    pub price_to_sales: Metric,
    pub benchmarks: Vec<Benchmark>,
    pub position: Option<Position>,
}

pub fn analyse(input: &ValuationInput) -> Analysis {
    let mcap = market_cap_cr(input.price, input.shares);
    let core = core_profit_cr(input.profit_cr, input.adjustment_cr);
    let core_eps = eps(core.value(), input.shares);

    Analysis {
        market_cap_cr: mcap,
        has_adjustment: matches!(input.adjustment_cr, Some(a) if a != 0.0),
        core_profit_cr: core,
        reported_eps: eps(input.profit_cr, input.shares),
        core_eps,
        pe: pe_ratio(input.price, core_eps),
        margin: profit_margin(core, input.revenue_cr),
        price_to_sales: price_to_sales(mcap, input.revenue_cr),
        benchmarks: BENCHMARK_MULTIPLES
            .iter()
            .map(|&multiple| {
                let required = required_profit_cr(mcap, multiple);
                Benchmark {
                    multiple,
                    required_profit_cr: required,
                    growth: growth_needed(required, core),
                }
            })
            .collect(),
        position: position(
            input.price,
            input.quantity,
            input.lower_price,
            input.higher_price,
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn close(m: Metric, want: f64) {
        let v = m
            .value()
            .unwrap_or_else(|| panic!("expected a value, got {m:?}"));
        assert!(
            (v - want).abs() / want.abs() <= 0.005,
            "{v} not within 0.5% of {want}"
        );
    }

    fn input(price: f64, shares: f64, profit: f64) -> ValuationInput {
        ValuationInput {
            price: Some(price),
            shares: Some(shares),
            profit_cr: Some(profit),
            ..Default::default()
        }
    }

    #[test]
    fn mrf_market_cap_unit_conversion() {
        // ₹1,31,825 × 42.4 lakh shares ÷ 10^7 ≈ ₹55,894 crore
        close(market_cap_cr(Some(131_825.0), Some(4_240_000.0)), 55_894.0);
    }

    #[test]
    fn presets_pay_per_rupee() {
        let oyo = ValuationInput {
            adjustment_cr: Some(678.0),
            revenue_cr: Some(9358.0),
            ..input(14.68, 17.66e9, 994.0)
        };
        close(analyse(&oyo).pe, 82.04);
        close(analyse(&input(410.25, 9.65e9, 493.0)).pe, 803.0);
        close(analyse(&input(131_825.0, 4.24e6, 2276.0)).pe, 24.56);
    }

    #[test]
    fn zero_or_negative_profit_is_loss_making() {
        assert_eq!(
            analyse(&input(100.0, 1e7, 0.0)).pe,
            Metric::Fail(Reason::LossMaking)
        );
        assert_eq!(
            analyse(&input(100.0, 1e7, -5.0)).pe,
            Metric::Fail(Reason::LossMaking)
        );
    }

    #[test]
    fn empty_is_missing_not_zero() {
        let a = analyse(&ValuationInput::default());
        assert_eq!(a.market_cap_cr, Metric::Fail(Reason::Missing));
        assert_eq!(a.pe, Metric::Fail(Reason::Missing));
        assert!(a.position.is_none());
    }

    #[test]
    fn zero_revenue() {
        let a = analyse(&ValuationInput {
            revenue_cr: Some(0.0),
            ..input(100.0, 1e7, 10.0)
        });
        assert_eq!(a.margin, Metric::Fail(Reason::ZeroRevenue));
        assert_eq!(a.price_to_sales, Metric::Fail(Reason::ZeroRevenue));
    }

    #[test]
    fn overflow_is_invalid_never_infinity() {
        assert_eq!(
            analyse(&input(1e300, 1e300, 1.0)).market_cap_cr,
            Metric::Fail(Reason::Invalid)
        );
    }

    #[test]
    fn scenario() {
        close(
            scenario_price(410.25, 1.0, 803.0, Metric::Ok(803.0)),
            410.25,
        );
        assert_eq!(
            scenario_price(100.0, 2.0, 25.0, Metric::Fail(Reason::LossMaking)),
            Metric::Fail(Reason::LossMaking)
        );
    }
}
