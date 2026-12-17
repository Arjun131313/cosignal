import type { Metadata, Viewport } from "next";
import { BRAND, TAGLINE } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND}: a shared record of private property loans`, template: `%s · ${BRAND}` },
  description: `${BRAND} records private property loans agreed elsewhere. ${TAGLINE} We never hold or move money.`,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f6f4ef" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-paper text-ink-900">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
