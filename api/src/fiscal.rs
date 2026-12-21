//! Indian financial quarters and filing deadlines: a port of lib/data/fiscal.ts.
//!
//! FY27 = 1 Apr 2026 → 31 Mar 2027:  Q1 Apr–Jun · Q2 Jul–Sep · Q3 Oct–Dec · Q4 Jan–Mar

use crate::date::IsoDate;

/// Days after quarter end to file quarterly results (Q1–Q3).
/// SEBI LODR, from memory: CONFIRM against current rules (same note as the website).
pub const RESULTS_DEADLINE_DAYS: i64 = 45;
/// Days after year end to file Q4 / annual results.
pub const Q4_RESULTS_DEADLINE_DAYS: i64 = 60;
/// Days after quarter end to file the shareholding pattern.
pub const SHAREHOLDING_DEADLINE_DAYS: i64 = 21;

/// Field order matters: the derived ordering compares `fy` first, then `q`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct FiscalQuarter {
    /// Financial year as the calendar year it ends in: FY27 → 2027.
    pub fy: i32,
    /// 1–4
    pub q: u8,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FilingKind {
    Results,
    Shareholding,
}

impl FiscalQuarter {
    /// "Q2 FY27" → Q2 of FY2027, or None if malformed.
    pub fn parse_label(label: &str) -> Option<FiscalQuarter> {
        let b = label.as_bytes();
        let ok = b.len() == 7
            && b[0] == b'Q'
            && (b'1'..=b'4').contains(&b[1])
            && &label[2..5] == " FY"
            && b[5].is_ascii_digit()
            && b[6].is_ascii_digit();
        if !ok {
            return None;
        }
        Some(FiscalQuarter {
            q: b[1] - b'0',
            fy: 2000 + label[5..7].parse::<i32>().ok()?,
        })
    }

    pub fn label(self) -> String {
        format!("Q{} FY{:02}", self.q, self.fy.rem_euclid(100))
    }

    /// Last day of the quarter: Q2 FY27 → 2026-09-30.
    pub fn end(self) -> IsoDate {
        let (year, month, day) = match self.q {
            1 => (self.fy - 1, 6, 30),
            2 => (self.fy - 1, 9, 30),
            3 => (self.fy - 1, 12, 31),
            _ => (self.fy, 3, 31),
        };
        IsoDate::from_ymd(year, month, day).expect("quarter ends are real dates")
    }

    /// The quarter a date falls in.
    pub fn of(date: IsoDate) -> FiscalQuarter {
        let (y, m) = (date.year(), date.month());
        match m {
            1..=3 => FiscalQuarter { q: 4, fy: y },
            4..=6 => FiscalQuarter { q: 1, fy: y + 1 },
            7..=9 => FiscalQuarter { q: 2, fy: y + 1 },
            _ => FiscalQuarter { q: 3, fy: y + 1 },
        }
    }

    pub fn next(self) -> FiscalQuarter {
        if self.q == 4 {
            FiscalQuarter {
                q: 1,
                fy: self.fy + 1,
            }
        } else {
            FiscalQuarter {
                q: self.q + 1,
                fy: self.fy,
            }
        }
    }

    pub fn previous(self) -> FiscalQuarter {
        if self.q == 1 {
            FiscalQuarter {
                q: 4,
                fy: self.fy - 1,
            }
        } else {
            FiscalQuarter {
                q: self.q - 1,
                fy: self.fy,
            }
        }
    }

    pub fn filing_deadline(self, kind: FilingKind) -> IsoDate {
        let days = match kind {
            FilingKind::Shareholding => SHAREHOLDING_DEADLINE_DAYS,
            FilingKind::Results if self.q == 4 => Q4_RESULTS_DEADLINE_DAYS,
            FilingKind::Results => RESULTS_DEADLINE_DAYS,
        };
        self.end().add_days(days)
    }

    /// The newest quarter whose filing deadline has passed by `today`.
    /// e.g. on 2026-12-20 for results: Q2 FY27 (ended 30 Sep, due 14 Nov).
    pub fn latest_due(today: IsoDate, kind: FilingKind) -> FiscalQuarter {
        let mut q = FiscalQuarter::of(today).previous();
        while q.filing_deadline(kind) >= today {
            q = q.previous();
        }
        q
    }
}

/// Trading days (Mon–Fri) after `from`, up to and including `to`.
/// Exchange holidays count as trading days, so staleness warnings come
/// slightly early, never late: the safe side.
pub fn trading_days_between(from: IsoDate, to: IsoDate) -> u32 {
    let mut count = 0;
    let mut d = from.add_days(1);
    while d <= to {
        if d.is_weekday() {
            count += 1;
        }
        d = d.add_days(1);
    }
    count
}

#[cfg(test)]
mod tests {
    use super::*;

    fn d(s: &str) -> IsoDate {
        IsoDate::parse(s).unwrap()
    }

    #[test]
    fn labels_and_ends() {
        let q = FiscalQuarter::parse_label("Q2 FY27").unwrap();
        assert_eq!(q, FiscalQuarter { q: 2, fy: 2027 });
        assert_eq!(q.label(), "Q2 FY27");
        assert_eq!(q.end(), d("2026-09-30"));
        assert_eq!(
            FiscalQuarter::parse_label("Q4 FY26").unwrap().end(),
            d("2026-03-31")
        );
        for bad in ["Q5 FY27", "Q2 FY2027", "q2 FY27", "Q2FY27", "Q2 FY2x"] {
            assert!(FiscalQuarter::parse_label(bad).is_none(), "{bad}");
        }
    }

    #[test]
    fn quarter_of_a_date() {
        assert_eq!(FiscalQuarter::of(d("2026-12-20")).label(), "Q3 FY27");
        assert_eq!(FiscalQuarter::of(d("2027-01-01")).label(), "Q4 FY27");
        assert_eq!(FiscalQuarter::of(d("2026-04-01")).label(), "Q1 FY27");
    }

    #[test]
    fn latest_results_due() {
        assert_eq!(
            FiscalQuarter::latest_due(d("2026-12-20"), FilingKind::Results).label(),
            "Q2 FY27"
        );
        // Q2 results are due 14 Nov: on the deadline day itself, not yet "due"
        assert_eq!(
            FiscalQuarter::latest_due(d("2026-11-14"), FilingKind::Results).label(),
            "Q1 FY27"
        );
        assert_eq!(
            FiscalQuarter::latest_due(d("2026-11-15"), FilingKind::Results).label(),
            "Q2 FY27"
        );
    }

    #[test]
    fn trading_days_skip_weekends() {
        // Fri 18 Dec → Mon 28 Dec: 21,22,23,24,25 + 28 = 6 weekdays
        assert_eq!(trading_days_between(d("2026-12-18"), d("2026-12-28")), 6);
        assert_eq!(trading_days_between(d("2026-12-18"), d("2026-12-20")), 0);
        assert_eq!(trading_days_between(d("2026-12-18"), d("2026-12-01")), 0);
    }
}
