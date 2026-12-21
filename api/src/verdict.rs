//! P/E bands: a port of `peBand` in lib/verdict.ts.
//! The plain-English sentences stay in the website; the API returns the band key.

use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum PeBand {
    CheapIsh,
    Fair,
    Expensive,
    ExpectationsHeavy,
}

/// < 20 cheap-ish · 20–35 fair · 35–80 expensive · > 80 expectations-heavy
/// (lower bounds inclusive, and exactly 80 is still "expensive").
pub fn pe_band(pe: f64) -> PeBand {
    if pe < 20.0 {
        PeBand::CheapIsh
    } else if pe < 35.0 {
        PeBand::Fair
    } else if pe <= 80.0 {
        PeBand::Expensive
    } else {
        PeBand::ExpectationsHeavy
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn band_edges_match_the_website() {
        assert_eq!(pe_band(19.99), PeBand::CheapIsh);
        assert_eq!(pe_band(20.0), PeBand::Fair);
        assert_eq!(pe_band(35.0), PeBand::Expensive);
        assert_eq!(pe_band(80.0), PeBand::Expensive);
        assert_eq!(pe_band(80.01), PeBand::ExpectationsHeavy);
        assert_eq!(
            serde_json::to_string(&PeBand::ExpectationsHeavy).unwrap(),
            r#""expectations-heavy""#
        );
    }
}
