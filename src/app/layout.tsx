import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter_Tight } from "next/font/google";
import { BRAND, TAGLINE } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND}: connecting property expertise with private capital`, template: `%s · ${BRAND}` },
  description: `${BRAND} is a property network where private investors discover experienced operators, explore verified track records and keep every milestone confirmed by both sides. ${TAGLINE} We never hold or move money.`,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0b1220" };

// Self-hosted at build time by next/font, so no request goes to Google from visitors' browsers.
const inter = Inter_Tight({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "swap" });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${inter.variable} ${instrument.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper text-ink-900">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
