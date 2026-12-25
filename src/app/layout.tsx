import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import { Suspense } from "react";
import { siteIsPublic } from "@/lib/public-pages";
import { CountVisit } from "@/components/count-visit";
import { BRAND, TAGLINE } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  // Makes the preview picture (opengraph-image.png) an absolute address, which WhatsApp and LinkedIn need.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://cosignal-dev.netlify.app"),
  title: { default: `${BRAND}: connecting property expertise with private capital`, template: `%s · ${BRAND}` },
  description: `${BRAND} is a property network where private investors discover experienced operators, explore track records marked by how each figure is known and keep every step confirmed by both sides. ${TAGLINE} We never hold or move money.`,
  // Off until the site is public. Pages that must never be listed say so themselves.
  ...(siteIsPublic() ? { alternates: { canonical: "./" } } : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = { themeColor: "#ffffff" };

// Self-hosted at build time by next/font, so no request goes to Google from visitors' browsers.
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${manrope.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper text-ink-900">
        <a href="#main" className="absolute left-2 top-2 z-[60] -translate-y-24 rounded bg-white px-3 py-2 font-semibold text-ink-900 focus:translate-y-0">
          Skip to content
        </a>
        {children}
        {siteIsPublic() && (
          <Suspense fallback={null}>
            <CountVisit />
          </Suspense>
        )}
      </body>
    </html>
  );
}
