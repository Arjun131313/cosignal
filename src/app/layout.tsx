import type { Metadata, Viewport } from "next";
import { Public_Sans, Source_Serif_4 } from "next/font/google";
import { BRAND, TAGLINE } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND}: connecting property expertise with private capital`, template: `%s · ${BRAND}` },
  description: `${BRAND} is a property network where private investors discover experienced operators, explore track records marked by how each figure is known and keep every milestone confirmed by both sides. ${TAGLINE} We never hold or move money.`,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#13203a" };

// Self-hosted at build time by next/font, so no request goes to Google from visitors' browsers.
const publicSans = Public_Sans({ subsets: ["latin"], variable: "--font-public", display: "swap" });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-source-serif", display: "swap" });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${publicSans.variable} ${sourceSerif.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper text-ink-900">
        <a href="#main" className="absolute left-2 top-2 z-50 -translate-y-24 rounded bg-white px-3 py-2 font-semibold text-ink-900 focus:translate-y-0">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
