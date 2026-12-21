/**
 * URL slugs for stock pages: "MRF" → "mrf", "M&M" → "m-and-m".
 * Lower-case and URL-safe, so /stocks/mrf works as a static file path.
 */
export function tickerToSlug(ticker: string): string {
  return ticker.toLowerCase().replace(/&/g, "-and-");
}

export function stockPath(ticker: string): string {
  return `/stocks/${tickerToSlug(ticker)}`;
}
