import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/site/reveal";
import { StayScene, type SceneItem } from "@/components/site/stay-scene";
import { prisma } from "@/lib/prisma";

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

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

const distances = [
  { figure: "4 min", text: "drive to Daniel Z. Romualdez Airport in Tacloban." },
  { figure: "1 km", text: "to the MacArthur Landing Memorial National Park." },
  { figure: "15 min", text: "to San Juanico Bridge." },
  { figure: "10 min", text: "to Tacloban City Hall." },
];

const sceneItems: SceneItem[] = [
  { statement: "The stay, in short", image: "/photos/lounge.jpg", alt: "Lounge sofas and framed art at AIS Hotel" },
  { statement: "Overnight or hourly", image: "/photos/room-premium.jpg", alt: "A double room with a telephone and cable TV" },
  { statement: "Air-conditioned rooms", image: "/photos/room-garage.jpg", alt: "An air-conditioned room with a double bed" },
  { statement: "Four minutes to the airport", image: "/photos/exterior.jpg", alt: "The hotel entrance and driveway" },
  { statement: "Beside MacArthur Shrine", image: "/photos/lobby.jpg", alt: "The hotel lobby with sofas and windows" },
  { statement: "Free Wi-Fi and parking", image: "/photos/room-superdeluxe.jpg", alt: "A guest room with a king-size bed" },
];

const panels = [
  { src: "/photos/lounge.jpg", alt: "Lounge seating at AIS Hotel", span: "col-span-8 row-span-1", grow: "grow-[5]" },
  { src: "/photos/room-premium.jpg", alt: "A double bed with a folded towel", span: "col-span-4", grow: "grow-[2]" },
  { src: "/photos/lobby.jpg", alt: "The hotel lobby lounge", span: "col-span-4", grow: "grow-[3]" },
  { src: "/photos/room-garage.jpg", alt: "A room with a green accent wall and air conditioner", span: "col-span-8", grow: "grow-[2]" },
];

function timeLabel(value: string): string {
  const [hour, minute] = value.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return value;
  if (hour === 12 && minute === 0) return "12:00 noon";
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export default async function PromoPage() {
  const now = new Date();
  const [roomTypes, plans, rooms, settings] = await Promise.all([
    prisma.roomType.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.ratePlan.findMany({
      where: { active: true },
      include: { blocks: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { hours: "asc" }] } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.room.count({ where: { active: true } }),
    prisma.hotelSettings.findUnique({ where: { id: "default" } }),
  ]);

  const currentPlans = plans.filter(
    (plan) =>
      (!plan.validFrom || plan.validFrom <= now) && (!plan.validUntil || plan.validUntil >= now),
  );
  const activeRooms = rooms > 0 ? rooms : 12;
  const phone = settings?.phone?.trim() || "+63 917 712 3867";
  const email = settings?.email?.trim() || "aishoteltacloban@gmail.com";
  const address = settings?.address?.trim() || "Provincial Road, Brgy. Candahug, Palo, Leyte";
  const telHref = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const mailtoHref = `mailto:${email}?subject=${encodeURIComponent("Room inquiry - AIS Hotel")}&body=${encodeURIComponent(
    "Hello AIS Hotel,\n\nI would like to ask about room availability.\n\nDates:\nNumber of guests:\nRoom type:\n\nThank you,\n",
  )}`;
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`AIS Hotel, ${address}`)}`;

  const roomGroups = roomTypes
    .map((type) => {
      const rows = currentPlans
        .filter((plan) => plan.roomTypeId === type.id)
        .flatMap((plan) =>
          plan.blocks.map((block) => ({
            name: plan.kind === "HOURLY" ? `${plan.name} · ${block.label}` : plan.name,
            price: block.priceCentavos,
            note:
              plan.kind === "OVERNIGHT"
                ? plan.checkOutTime
                  ? `Check-in anytime · check-out ${timeLabel(plan.checkOutTime)}`
                  : "Overnight stay"
                : null,
          })),
        );
      return { id: type.id, name: type.name, capacity: type.capacity, rows };
    })
    .filter((group) => group.rows.length > 0);

  const overnightBlocks = currentPlans
    .filter((plan) => plan.kind === "OVERNIGHT")
    .flatMap((plan) => plan.blocks.map((block) => block.priceCentavos));
  const hourlyBlocks = currentPlans
    .filter((plan) => plan.kind === "HOURLY")
    .flatMap((plan) => plan.blocks.map((block) => block.priceCentavos));
  const allBlocks = currentPlans.flatMap((plan) => plan.blocks.map((block) => block.priceCentavos));
  const minOvernight = overnightBlocks.length ? Math.min(...overnightBlocks) : Math.min(...allBlocks);
  const minHourly = hourlyBlocks.length ? Math.min(...hourlyBlocks) : null;

  const extraBed = roomTypes.length ? Math.min(...roomTypes.map((type) => type.extraBedFeeCentavos)) : 0;
  const extraPerson = roomTypes.length
    ? Math.min(...roomTypes.map((type) => type.extraPersonFeeCentavos))
    : 0;
  const extras = [
    extraBed > 0 ? `Extra bed from ${peso.format(extraBed / 100)}` : null,
    extraPerson > 0 ? `extra person from ${peso.format(extraPerson / 100)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const priceLine = minHourly
    ? `overnight from ${peso.format(minOvernight / 100)}, hourly from ${peso.format(minHourly / 100)}`
    : `overnight from ${peso.format(minOvernight / 100)}`;

  return (
    <div id="top" className="min-h-svh bg-cream-50 font-sans text-navy-950">
      <Reveal />

      <header className="flex h-16 items-center justify-between gap-6 px-[5vw]">
        <a
          href="#top"
          className="font-display text-lg font-semibold tracking-[0.14em] text-navy-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
        >
          AIS HOTEL
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-8 text-base text-navy-900 md:flex">
          {[
            ["Rates", "#rates"],
            ["The stay", "#stay"],
            ["Inside", "#inside"],
            ["Around", "#around"],
            ["Contact", "#contact"],
          ].map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
            >
              {label}
            </a>
          ))}
        </nav>
        <a
          href={telHref}
          className="inline-flex h-11 shrink-0 items-center whitespace-nowrap bg-brass-400 px-5 text-base font-semibold text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
        >
          Call to book
        </a>
      </header>

      <main>
        <section aria-labelledby="hero-title" className="relative overflow-hidden pb-16 md:pb-24">
          <div className="promo-hero">
            <figure className="promo-hero-tall">
              <div data-reveal className="promo-shutter aspect-[3/4] w-full overflow-hidden lg:aspect-[4/7]">
                <Image
                  src="/photos/room-superdeluxe.jpg"
                  alt="A guest room with a king-size bed and warm lighting"
                  width={1200}
                  height={1800}
                  priority
                  sizes="(min-width: 1024px) 30vw, 72vw"
                  className="h-full w-full object-cover"
                />
              </div>
              <figcaption className="mt-3 text-sm text-ink-600">A guest room at AIS Hotel</figcaption>
            </figure>

            <figure className="promo-hero-small">
              <div data-reveal className="aspect-square w-full overflow-hidden">
                <Image
                  src="/photos/building.jpg"
                  alt="The AIS Hotel building on Provincial Road, Candahug"
                  width={512}
                  height={512}
                  priority
                  sizes="(min-width: 1024px) 190px, 38vw"
                  className="h-full w-full object-cover"
                />
              </div>
            </figure>

            <div className="promo-hero-copy">
              <h1
                id="hero-title"
                data-reveal
                data-reveal-delay="80"
                className="max-w-[12ch] font-display text-[clamp(2rem,8vw,2.75rem)] leading-[1.05] tracking-[-0.02em] lg:text-[clamp(2rem,2.8vw,2.75rem)]"
              >
                Stay where Leyte began
              </h1>
              <p data-reveal data-reveal-delay="160" className="mt-5 max-w-[36ch] text-base leading-relaxed text-ink-900">
                {activeRooms} air-conditioned rooms in Candahug, Palo — {priceLine}.
              </p>
              <div data-reveal data-reveal-delay="240" className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <a
                  href={telHref}
                  className="inline-flex h-11 items-center whitespace-nowrap bg-brass-400 px-5 text-base font-semibold text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
                >
                  Call {phone}
                </a>
                <a
                  href="https://m.me/aishotelph"
                  target="_blank"
                  rel="noreferrer"
                  className="text-base font-medium text-navy-900 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
                >
                  Message on Facebook
                </a>
              </div>
            </div>

            <figure className="promo-hero-wide">
              <div data-reveal className="aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/photos/exterior.jpg"
                  alt="The AIS Hotel entrance and driveway"
                  width={1920}
                  height={1080}
                  sizes="(min-width: 1024px) 36vw, 100vw"
                  className="h-full w-full object-cover"
                />
              </div>
              <figcaption className="mt-3 text-sm text-ink-600">Provincial Road, Candahug, Palo</figcaption>
            </figure>
          </div>
        </section>

        <section id="rates" aria-labelledby="rates-heading" className="px-[5vw] py-24 md:py-32">
          <div className="grid grid-cols-12 gap-y-12 md:gap-x-8">
            <div className="col-span-12 md:col-span-3">
              <h2
                id="rates-heading"
                data-reveal
                className="font-display text-[clamp(2rem,2.8vw,2.5rem)] leading-[1.05] tracking-[-0.02em]"
              >
                Rooms and rates
              </h2>
              <div data-reveal data-reveal-delay="80" className="mt-10 hidden aspect-[4/5] w-[78%] overflow-hidden md:block">
                <Image
                  src="/photos/room-deluxe.jpg"
                  alt="A room with a double bed and writing desk"
                  width={1600}
                  height={900}
                  sizes="(min-width: 768px) 22vw, 100vw"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="col-span-12 md:col-span-8 md:col-start-5">
              <div className="columns-1 gap-16 md:columns-2">
                {roomGroups.map((group) => (
                  <div key={group.id} data-reveal className="mb-11 break-inside-avoid">
                    <h3 className="font-display text-2xl font-medium leading-none">{group.name}</h3>
                    <p className="mt-2 text-base text-ink-600">Sleeps {group.capacity}</p>
                    <ul className="mt-5 flex flex-col gap-[22px]">
                      {group.rows.map((row) => (
                        <li key={row.name}>
                          <div className="flex items-baseline justify-between gap-6">
                            <span className="text-lg font-medium">{row.name}</span>
                            <span className="shrink-0 text-lg whitespace-nowrap tabular-nums">
                              {peso.format(row.price / 100)}
                            </span>
                          </div>
                          {row.note ? <p className="mt-1 max-w-[36ch] text-base text-ink-600">{row.note}</p> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p data-reveal className="mt-4 max-w-[54ch] text-base leading-relaxed text-ink-900">
                Rates are per room in Philippine pesos.{extras ? ` ${extras}.` : ""} Call or message us to confirm
                availability.
              </p>
            </div>
          </div>
        </section>

        <StayScene
          items={sceneItems}
          background={{ image: "/photos/reception.jpg", alt: "The reception desk at AIS Hotel" }}
        />

        <section id="inside" aria-labelledby="inside-heading" className="pb-24 pt-24 md:pb-32 md:pt-36">
          <h2
            id="inside-heading"
            data-reveal
            className="px-[5vw] font-display text-[clamp(2rem,2.8vw,2.5rem)] leading-[1.05] tracking-[-0.02em] md:pl-[25vw]"
          >
            Inside the hotel
          </h2>

          <div className="mt-14 hidden h-[68svh] w-full overflow-hidden md:flex">
            {panels.map((panel, index) => (
              <figure
                key={panel.src}
                data-reveal
                data-reveal-delay={String(index * 70)}
                className={`relative min-w-0 basis-0 overflow-hidden transition-[flex-grow] duration-500 ${panel.grow} hover:grow-[6]`}
              >
                <Image
                  src={panel.src}
                  alt={panel.alt}
                  fill
                  sizes="(min-width: 768px) 30vw, 100vw"
                  className="object-cover"
                />
                {index === 0 ? (
                  <figcaption className="absolute left-0 top-6 z-10 bg-navy-950/75 pb-4 pl-[5vw] pr-6 pt-5 font-display text-2xl leading-[1.1] text-cream-50">
                    Inside
                    <br />
                    AIS Hotel
                  </figcaption>
                ) : null}
              </figure>
            ))}
          </div>

          <div className="mt-14 grid h-[84svh] w-full grid-cols-12 grid-rows-2 overflow-hidden md:hidden">
            {panels.map((panel, index) => (
              <figure
                key={`mobile-${panel.src}`}
                data-reveal
                data-reveal-delay={String(index * 60)}
                className={`relative overflow-hidden ${panel.span}`}
              >
                <Image
                  src={panel.src}
                  alt={panel.alt}
                  fill
                  sizes="60vw"
                  className="object-cover"
                />
                {index === 0 ? (
                  <figcaption className="absolute left-0 top-4 z-10 bg-navy-950/75 pb-3 pl-[5vw] pr-4 pt-4 font-display text-2xl leading-[1.1] text-cream-50">
                    Inside
                    <br />
                    AIS Hotel
                  </figcaption>
                ) : null}
              </figure>
            ))}
          </div>

          <p data-reveal className="mt-6 px-[5vw] text-base text-ink-600">
            Reception, lounge, and rooms — photographed at AIS Hotel.
          </p>
        </section>

        <section id="around" aria-labelledby="around-heading" className="px-[5vw] py-24 md:py-36">
          <div className="grid grid-cols-12 gap-y-12 md:gap-x-8">
            <div className="col-span-12 md:col-span-7 md:col-start-2">
              <h2 id="around-heading" data-reveal className="font-display text-2xl font-medium">
                Around the hotel
              </h2>
              <dl className="mt-14 flex flex-col gap-7">
                {distances.map((distance, index) => (
                  <div
                    key={distance.figure}
                    data-reveal
                    data-reveal-delay={String(index * 70)}
                    className="grid grid-cols-[88px_1fr] gap-6 md:grid-cols-[132px_1fr]"
                  >
                    <dt className="text-right text-2xl font-medium tabular-nums">
                      {distance.figure}
                    </dt>
                    <dd className="max-w-[40ch] text-base leading-relaxed text-ink-900">
                      {distance.text}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div data-reveal className="col-span-12 md:col-span-3 md:col-start-10 md:mt-20">
              <div className="ml-auto aspect-square w-[56%] overflow-hidden md:w-full">
                <Image
                  src="/photos/room-superdeluxe.jpg"
                  alt="A king-size bed in a guest room"
                  width={1200}
                  height={1800}
                  sizes="(min-width: 768px) 22vw, 56vw"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        <section id="contact" aria-labelledby="contact-heading" className="px-[5vw] pb-24 pt-8 md:pb-32 md:pt-16">
          <h2 id="contact-heading" className="sr-only">
            Contact AIS Hotel
          </h2>

          <div className="hidden xl:grid xl:grid-cols-12 xl:gap-x-8">
            <p
              data-reveal
              className="font-display text-2xl leading-[1.12] tracking-[-0.01em] xl:col-span-5 xl:text-[2.25rem]"
            >
              Booking a room, an hourly stay, or directions? Call or message us.
            </p>
            <div data-reveal data-reveal-delay="80" className="xl:col-span-3 xl:col-start-7">
              <div className="aspect-square w-[160px] overflow-hidden">
                <Image
                  src="/photos/building.jpg"
                  alt="The AIS Hotel building and entrance"
                  width={512}
                  height={512}
                  sizes="160px"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
            <div data-reveal data-reveal-delay="140" className="xl:col-span-3 xl:col-start-10">
              <p className="text-lg font-medium">Ready to book?</p>
              <div className="mt-5 flex flex-col items-start gap-3 text-lg">
                <a
                  href={mailtoHref}
                  className="break-all underline underline-offset-4 hover:text-brass-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
                >
                  {email}
                </a>
                <a
                  href="https://m.me/aishotelph"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:text-brass-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
                >
                  Message on Facebook
                </a>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-ink-600">
                Candahug, Palo, Leyte · Open 24 hours
              </p>
            </div>
          </div>

          <div className="xl:hidden">
            <p data-reveal className="font-display text-2xl leading-[1.15] tracking-[-0.01em]">
              Booking a room, an hourly stay, or directions? Call or message us.
            </p>
            <div className="mt-10 flex items-start gap-5">
              <div data-reveal className="aspect-square w-24 shrink-0 overflow-hidden">
                <Image
                  src="/photos/building.jpg"
                  alt="The AIS Hotel building and entrance"
                  width={512}
                  height={512}
                  sizes="96px"
                  className="h-full w-full object-cover"
                />
              </div>
              <div data-reveal data-reveal-delay="80" className="min-w-0">
                <p className="text-lg font-medium">Ready to book?</p>
                <div className="mt-3 flex flex-col items-start gap-2 text-base">
                  <a
                    href={mailtoHref}
                    className="break-all underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
                  >
                    {email}
                  </a>
                  <a
                    href="https://m.me/aishotelph"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
                  >
                    Message on Facebook
                  </a>
                </div>
              </div>
            </div>
            <p className="mt-6 text-sm text-ink-600">Candahug, Palo, Leyte · Open 24 hours</p>
          </div>
        </section>
      </main>

      <footer aria-label="AIS Hotel details" className="px-[5vw] pb-10 pt-10 md:pt-16">
        <p
          data-reveal
          className="whitespace-nowrap font-display text-[clamp(3.2rem,15vw,14rem)] leading-[0.85] tracking-[-0.04em] text-navy-950"
        >
          AIS HOTEL
        </p>
        <div className="mt-10 grid grid-cols-1 gap-6 text-sm leading-relaxed text-ink-600 md:grid-cols-3">
          <p>
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className="underline-offset-4 hover:text-navy-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
            >
              {address}
            </a>
          </p>
          <p>
            <a
              href={telHref}
              className="underline-offset-4 hover:text-navy-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
            >
              {phone}
            </a>
            <br />
            <a
              href={`mailto:${email}`}
              className="underline-offset-4 hover:text-navy-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
            >
              {email}
            </a>
          </p>
          <div className="flex flex-col gap-3 md:items-end">
            <a
              href="https://www.facebook.com/aishotelph"
              target="_blank"
              rel="noreferrer"
              className="underline-offset-4 hover:text-navy-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
            >
              Facebook
            </a>
            <div className="flex gap-5">
              <Link
                href="/login"
                className="underline-offset-4 hover:text-navy-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
              >
                Front desk sign in
              </Link>
              <Link
                href="/admin/login"
                className="underline-offset-4 hover:text-navy-950 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
              >
                Admin
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
