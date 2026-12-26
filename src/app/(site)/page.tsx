import type { Metadata } from "next";
import { LandingPage } from "@/components/site/landing-page";
import { getPublishedWebsiteContent } from "@/lib/website";

export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: "AIS Hotel · Candahug, Palo, Leyte" },
  description:
    "AIS Hotel is a 12-room hotel on Provincial Road, Candahug, Palo, Leyte — four minutes from Tacloban airport, beside the MacArthur Shrine. Overnight and hourly rooms.",
  openGraph: {
    type: "website",
    siteName: "AIS Hotel",
    locale: "en_PH",
    title: "AIS Hotel · Candahug, Palo, Leyte",
    description:
      "Twelve air-conditioned rooms four minutes from Tacloban airport, beside the MacArthur Shrine. Overnight and hourly stays.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AIS Hotel · Candahug, Palo, Leyte",
    description:
      "Twelve air-conditioned rooms four minutes from Tacloban airport, beside the MacArthur Shrine. Overnight and hourly stays.",
  },
};

export default async function HomePage() {
  const content = await getPublishedWebsiteContent();
  return <LandingPage content={content} />;
}
