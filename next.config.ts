import type { NextConfig } from "next";

/**
 * Static export: the app needs no server, so `next build` writes plain
 * HTML/JS/CSS to out/, which GitHub Pages can host.
 * PAGES_BASE_PATH is set only in the GitHub Pages workflow, because the site
 * lives at /pay-per-rupee there; local dev and builds keep working at /.
 */
const basePath = process.env.PAGES_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  // Write pages as stocks/mrf/index.html so any static host (GitHub Pages
  // included) finds them: mrf.html sat next to an mrf/ data folder, and some
  // hosts resolve the folder first.
  trailingSlash: true,
  basePath,
  // cacheComponents / partialPrefetching (scaffold defaults) are off: Next.js
  // doesn't support them with static export, and this app uses neither.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
