//! A calculation result: a finite value, or a reason there is no value.
//! Mirrors `Metric` in lib/valuation.ts, and serialises to the same JSON:
//!   {"ok": true, "value": 82.04}   or   {"ok": false, "reason": "loss-making"}

use serde::ser::{Serialize, SerializeStruct, Serializer};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Reason {
    /// A required input is empty.
    Missing,
    /// Profit is zero or negative, so P/E has no meaning.
    LossMaking,
    /// Can't divide by zero revenue.
    ZeroRevenue,
    /// Inputs out of range, or the result overflowed.
    Invalid,
}

impl Reason {
    pub fn as_str(self) -> &'static str {
        match self {
            Reason::Missing => "missing",
            Reason::LossMaking => "loss-making",
            Reason::ZeroRevenue => "zero-revenue",
            Reason::Invalid => "invalid",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Metric {
    Ok(f64),
    Fail(Reason),
}

impl Metric {
    /// A value, unless it isn't finite (NaN or ±Infinity become `Invalid`).
    pub fn ok(value: f64) -> Metric {
        if value.is_finite() {
            Metric::Ok(value)
        } else {
            Metric::Fail(Reason::Invalid)
        }
    }

    pub fn fail(reason: Reason) -> Metric {
        Metric::Fail(reason)
    }

    pub fn value(self) -> Option<f64> {
        match self {
            Metric::Ok(v) => Some(v),
            Metric::Fail(_) => None,
        }
    }

    pub fn is_ok(self) -> bool {
        matches!(self, Metric::Ok(_))
    }
}

impl Serialize for Metric {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        let mut st = s.serialize_struct("Metric", 2)?;
        match self {
            Metric::Ok(v) => {
                st.serialize_field("ok", &true)?;
                st.serialize_field("value", v)?;
            }
            Metric::Fail(r) => {
                st.serialize_field("ok", &false)?;
                st.serialize_field("reason", r.as_str())?;
            }
        }
        st.end()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn non_finite_values_become_invalid() {
        assert_eq!(Metric::ok(f64::INFINITY), Metric::Fail(Reason::Invalid));
        assert_eq!(Metric::ok(f64::NAN), Metric::Fail(Reason::Invalid));
        assert_eq!(Metric::ok(1.5), Metric::Ok(1.5));
    }

    #[test]
    fn serialises_like_the_typescript_metric() {
        assert_eq!(
            serde_json::to_string(&Metric::Ok(2.5)).unwrap(),
            r#"{"ok":true,"value":2.5}"#
        );
        assert_eq!(
            serde_json::to_string(&Metric::Fail(Reason::LossMaking)).unwrap(),
            r#"{"ok":false,"reason":"loss-making"}"#
        );
    }
}
