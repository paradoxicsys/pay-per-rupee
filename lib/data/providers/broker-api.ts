/**
 * ⚠️ NOT IMPLEMENTED: notes for a future BrokerApiPriceProvider.
 *
 * Nothing in this file runs. It's here so the next step is clear and nobody
 * mistakes a placeholder for working code.
 *
 * GOAL
 *   Get end-of-day closing prices from a broker API, while fundamentals keep
 *   coming from the curated dataset (brokers provide prices, not curated
 *   quarterly results). It implements PriceProvider from ../provider.ts:
 *
 *     getLatestClose(ticker, exchange) → { value, closeDate, source } | null
 *
 * WHY IT CAN'T SIMPLY BE ADDED TO THIS APP TODAY
 *   1. Broker APIs need an API key/secret and usually a per-user login token.
 *      Those must never be shipped to the browser. This app is currently a
 *      fully static page, so this needs a server first: e.g. a Next.js route
 *      handler (app/api/price/[ticker]/route.ts) that holds the secret in an
 *      environment variable and returns only the close price.
 *   2. Tokens for Indian broker APIs are typically tied to a user login and
 *      may expire daily, so a server would need a refresh strategy.
 *   3. Terms of use: some broker data may be licensed for the account holder's
 *      personal use only, not for showing to the public. This must be checked
 *      before showing broker prices to other visitors.
 *
 * CANDIDATES (UNVERIFIED: read each official developer site before choosing)
 *   - Upstox API
 *   - Dhan API
 *   - Zerodha Kite Connect
 *   Current pricing, rate limits, historical-data access and redistribution
 *   terms were NOT checked while writing this. Don't rely on memory or blog
 *   posts for these; they change.
 *
 * SKETCH (once a server exists)
 *
 *   // server-only file
 *   class BrokerApiPriceProvider implements PriceProvider {
 *     constructor(private readonly client: BrokerClient) {}
 *     async getLatestClose(ticker, exchange) {
 *       const candle = await this.client.dailyCandle(exchange, ticker); // last completed day
 *       if (!candle) return null;
 *       return {
 *         value: candle.close,
 *         closeDate: candle.date,                  // the trading day, not "today"
 *         source: { label: `<Broker> daily close, ${candle.date}`, verified: false },
 *       };
 *     }
 *   }
 *
 *   Then combine: price from the broker, everything else from the curated
 *   record, and re-run the freshness check on the new closeDate. Keep the
 *   source label honest about which broker the price came from.
 *
 * TESTS TO WRITE WHEN BUILDING IT
 *   - mapping a broker candle to { value, closeDate, source }
 *   - holiday/weekend: closeDate is the last trading day, never today's date
 *   - broker error or unknown ticker → null, and the UI falls back to the
 *     curated price with its own date (never silently mixed)
 */
export {};
