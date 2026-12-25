import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Fraunces, Instrument_Sans } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["SOFT", "WONK"],
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

const description = "Room status, bookings, folio, and shift handover for AIS Hotel.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "AIS Hotel",
  title: {
    default: "AIS Hotel Front Desk",
    template: "%s · AIS Hotel Front Desk",
  },
  description,
  openGraph: {
    type: "website",
    siteName: "AIS Hotel",
    locale: "en_PH",
    title: "AIS Hotel Front Desk",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "AIS Hotel Front Desk",
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#071426",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${instrumentSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-navy-950 font-sans text-cream-50">{children}</body>
    </html>
  );
}
