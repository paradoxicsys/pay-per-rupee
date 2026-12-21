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

## Screenshots

<p>
  <img src="docs/screenshots/desktop-light.png" alt="Pay Per Rupee on desktop, showing OYO at ₹82.04 per ₹1 of profit" width="64%">
  <img src="docs/screenshots/mobile-dark.png" alt="Pay Per Rupee on a phone in dark mode" width="30%">
</p>

## Features

- **Pay per ₹1 of profit (P/E)**, plus market cap, EPS, profit margin and price-to-sales. Every result shows its formula with your numbers plugged in.
- **A plain-English verdict**, from "cheap-ish" to "expectations-heavy", with a copy button.
- **Growth already priced in:** how much profit must grow to justify today's price.
- **Scenario simulator:** change profit growth and future P/E to see the implied share price.
- **Company search** with each figure's source and date, warnings when data may be stale, and your own edits clearly marked.
- **Built for India:** ₹, lakh and crore everywhere. Mobile-friendly, with dark mode.

## Run locally

```bash
npm install
npm run dev   # http://localhost:3000
```

Requires Node.js 22.12 or newer. Built with Next.js, TypeScript and Tailwind CSS.

## Disclaimer

For learning only, not investment advice.

## License

[MIT](LICENSE)
