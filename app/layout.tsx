import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { BottomNav } from "@/components/layout/BottomNav";
import { TopBar } from "@/components/layout/TopBar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Pay Per Rupee: what do you pay for ₹1 of profit?",
    template: "%s · Pay Per Rupee",
  },
  description:
    "A beginner-friendly stock valuation calculator for Indian investors. See market cap, EPS and P/E explained in plain English.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col pb-20 md:pb-0">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <TopBar />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-6xl border-t border-line px-4 py-6 text-sm text-muted sm:px-6">
          <p>
            <strong className="text-foreground">For learning only, not investment advice.</strong> Numbers are only as
            good as the inputs. Always check the company&rsquo;s latest filings.
          </p>
        </footer>
        <BottomNav />
      </body>
    </html>
  );
}
