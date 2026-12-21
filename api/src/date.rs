//! A calendar date written as "YYYY-MM-DD" (no time, no time zone).

use std::fmt;

use serde::de::{self, Deserializer, Visitor};
use serde::{Deserialize, Serialize, Serializer};
use time::{Date, Duration, Month, OffsetDateTime, UtcOffset, Weekday};

pub const DATE_RULE: &str = "must be a real date written as YYYY-MM-DD";

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct IsoDate(Date);

impl IsoDate {
    /// Strict: exactly YYYY-MM-DD with zero padding, and a date that exists.
    pub fn parse(s: &str) -> Option<IsoDate> {
        let b = s.as_bytes();
        let shape_ok = b.len() == 10
            && b[4] == b'-'
            && b[7] == b'-'
            && b.iter()
                .enumerate()
                .all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit());
        if !shape_ok {
            return None;
        }
        let year: i32 = s[0..4].parse().ok()?;
        let month: u8 = s[5..7].parse().ok()?;
        let day: u8 = s[8..10].parse().ok()?;
        IsoDate::from_ymd(year, month, day)
    }

    pub fn from_ymd(year: i32, month: u8, day: u8) -> Option<IsoDate> {
        let month = Month::try_from(month).ok()?;
        Date::from_calendar_date(year, month, day).ok().map(IsoDate)
    }

    pub fn year(self) -> i32 {
        self.0.year()
    }

    /// 1–12
    pub fn month(self) -> u8 {
        self.0.month().into()
    }

    pub fn day(self) -> u8 {
        self.0.day()
    }

    pub fn add_days(self, days: i64) -> IsoDate {
        IsoDate(self.0 + Duration::days(days))
    }

    pub fn is_weekday(self) -> bool {
        !matches!(self.0.weekday(), Weekday::Saturday | Weekday::Sunday)
    }

    /// Today's date in India (IST, UTC+5:30): the market's calendar, whatever
    /// time zone the server runs in.
    pub fn today_in_india() -> IsoDate {
        let ist = UtcOffset::from_hms(5, 30, 0).expect("valid offset");
        IsoDate(OffsetDateTime::now_utc().to_offset(ist).date())
    }

    /// "18 Dec 2026": the same text the website shows (its en-IN locale writes "Sept").
    pub fn format_long(self) -> String {
        const MONTHS: [&str; 12] = [
            "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec",
        ];
        format!(
            "{} {} {}",
            self.day(),
            MONTHS[usize::from(self.month()) - 1],
            self.year()
        )
    }
}

impl fmt::Display for IsoDate {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "{:04}-{:02}-{:02}",
            self.year(),
            self.month(),
            self.day()
        )
    }
}

impl Serialize for IsoDate {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.collect_str(self)
    }
}

impl<'de> Deserialize<'de> for IsoDate {
    fn deserialize<D: Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        struct V;
        impl Visitor<'_> for V {
            type Value = IsoDate;
            fn expecting(&self, f: &mut fmt::Formatter) -> fmt::Result {
                f.write_str("a date written as YYYY-MM-DD")
            }
            fn visit_str<E: de::Error>(self, s: &str) -> Result<IsoDate, E> {
                IsoDate::parse(s).ok_or_else(|| E::custom(format!("\"{s}\" {DATE_RULE}")))
            }
        }
        d.deserialize_str(V)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_only_real_well_written_dates() {
        assert_eq!(
            IsoDate::parse("2026-12-18").unwrap().to_string(),
            "2026-12-18"
        );
        for bad in [
            "2026-02-30",
            "2026-1-5",
            "26-01-05",
            "2026/01/05",
            "+2026-01-0",
            "",
            "2026-13-01",
        ] {
            assert!(IsoDate::parse(bad).is_none(), "{bad} should be rejected");
        }
        assert!(IsoDate::parse("2028-02-29").is_some(), "leap day");
    }

    #[test]
    fn formats_like_the_website() {
        assert_eq!(
            IsoDate::parse("2026-09-05").unwrap().format_long(),
            "5 Sept 2026"
        );
        assert_eq!(
            IsoDate::parse("2026-12-18").unwrap().format_long(),
            "18 Dec 2026"
        );
    }
}
