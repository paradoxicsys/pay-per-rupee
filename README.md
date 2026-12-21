# Pay Per Rupee

> **Don't ask the share price. Ask what you pay for ₹1 of profit.**

**[Try it live →](https://paradoxicsys.github.io/pay-per-rupee/)**

A stock valuation calculator for beginner Indian investors. Enter a few numbers, or pick a company, and see what you really pay for its profit. Every step of the maths is explained in plain English.

## The idea

A ₹14 share isn't cheap and a ₹1,31,825 share isn't expensive. What matters is how much you pay for each ₹1 of profit the company earns:

| Company | Share price | You pay per ₹1 of profit |
|---|---:|---:|
| **MRF** | ₹1,31,825 | **₹24.56** |
| **OYO** | ₹14.68 | **₹82.04** |
| **Eternal** | ₹410.25 | **₹803** |

_Figures as of Fri 18 Dec 2026 close; not yet verified against exchange filings._

The most "expensive" share is the cheapest by profit.

## Features

- **Explore companies** and open a page for each one, with Overview, Valuation, Financials and Data sources tabs.
- **Pay per ₹1 of profit (P/E)**, plus market cap, EPS, profit margin and price-to-sales. Every result shows its formula with your numbers plugged in.
- **A plain-English verdict**, from "cheap-ish" to "expectations-heavy", with a copy button.
- **Growth already priced in:** how much profit must grow to justify today's price.
- **Scenario simulator:** change profit growth and future P/E to see the implied share price.
- **Watchlist:** star companies to keep them in one place (saved in your browser, no account needed).
- **Company search** with each figure's source and date, warnings when data may be stale, and your own edits clearly marked.
- **Built for India:** ₹, lakh and crore everywhere. Mobile-friendly, with dark mode.

## Run locally

```bash
npm install
npm run dev   # http://localhost:3000
```

Requires Node.js 22.12 or newer. Built with Next.js, TypeScript and Tailwind CSS.

## API (Rust)

The same calculations are also available as a small JSON API, written in Rust with [Axum](https://github.com/tokio-rs/axum). It's in [`api/`](api/).

```bash
cd api
cargo run          # http://localhost:8080
cargo test
```

| Endpoint | What it returns |
|---|---|
| `GET /health` | `{"status":"ok"}` while the server is up |
| `POST /v1/valuation` | The full analysis for calculator inputs, e.g. `{"price":131825,"shares":4240000,"profitCr":2276}` |
| `GET /v1/companies?q=zomato` | Matching companies (no `q`: all of them) |
| `GET /v1/companies/MRF` | One company's figures, analysis and data freshness |

The website and the API are checked against the same test cases (`fixtures/`), so they always give the same answers. To run it in Docker, build from the repository root: `docker build -f api/Dockerfile -t pay-per-rupee-api .`

## Disclaimer

For learning only, not investment advice.

## License

[MIT](LICENSE)
