import Image from "next/image";
import Link from "next/link";
import { FaqCards, type FaqItem } from "@/components/site/faq-cards";
import { Reveal } from "@/components/site/reveal";
import { prisma } from "@/lib/prisma";
import { renderTokens, type SiteContent } from "@/lib/site-content";

const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 0,
});

const hotelPin = { lat: 11.18808, lng: 125.01273 };
const mapEmbedSrc = `https://maps.google.com/maps?q=${hotelPin.lat},${hotelPin.lng}&z=16&hl=en&output=embed`;
const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${hotelPin.lat},${hotelPin.lng}`;
const pinMapsHref = `https://www.google.com/maps/search/?api=1&query=${hotelPin.lat},${hotelPin.lng}`;

const sheetColors = [
  "bg-brass-400 text-navy-950",
  "bg-cream-100 text-navy-950",
  "bg-navy-900 text-cream-50",
];

function timeLabel(value: string): string {
  const [hour, minute] = value.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return value;
  if (hour === 12 && minute === 0) return "12:00 noon";
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export async function LandingPage({ content }: { content: SiteContent }) {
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
  const address = settings?.address?.trim() || "Manlurip Road, Brgy. Candahug, Palo, Leyte";
  const telHref = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const mailtoHref = `mailto:${email}?subject=${encodeURIComponent("Room inquiry - AIS Hotel")}&body=${encodeURIComponent(
    "Hello AIS Hotel,\n\nI would like to ask about room availability.\n\nDates:\nNumber of guests:\nRoom type:\n\nThank you,\n",
  )}`;
  const mapsHref = pinMapsHref;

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
  const minOvernight = overnightBlocks.length
    ? Math.min(...overnightBlocks)
    : allBlocks.length
      ? Math.min(...allBlocks)
      : 0;
  const minHourly = hourlyBlocks.length ? Math.min(...hourlyBlocks) : null;

  const extraBed = roomTypes.length ? Math.min(...roomTypes.map((type) => type.extraBedFeeCentavos)) : 0;
  const extraPerson = roomTypes.length
    ? Math.min(...roomTypes.map((type) => type.extraPersonFeeCentavos))
    : 0;

  const overnightCheckOut = currentPlans.find(
    (plan) => plan.kind === "OVERNIGHT" && plan.checkOutTime,
  )?.checkOutTime;
  const checkOutLabel = overnightCheckOut ? timeLabel(overnightCheckOut) : "12:00 noon";
  const hourlyLabels = Array.from(
    new Set(
      currentPlans
        .filter((plan) => plan.kind === "HOURLY")
        .flatMap((plan) => plan.blocks.map((block) => block.label)),
    ),
  );
  const roomTypeNames = roomGroups.map((group) => group.name);

  const extraLines = [
    extraBed > 0 ? `Extra bed from ${peso.format(extraBed / 100)}` : null,
    extraPerson > 0 ? `extra person from ${peso.format(extraPerson / 100)}` : null,
  ].filter((line): line is string => Boolean(line));

  const vars: Record<string, string> = {
    checkOut: checkOutLabel,
    roomCount: String(activeRooms),
    roomTypes: joinNames(roomTypeNames),
    roomTypeSleeps: roomGroups.map((group) => `${group.name} sleeps ${group.capacity}`).join(", "),
    hourlyBlocks: joinNames(hourlyLabels.length ? hourlyLabels : ["3 hours", "6 hours", "12 hours"]),
    overnightFrom: peso.format(minOvernight / 100),
    hourlyFrom: minHourly !== null ? peso.format(minHourly / 100) : "—",
    extraBed: peso.format(extraBed / 100),
    extraPerson: peso.format(extraPerson / 100),
    extras: extraLines.length ? `${extraLines.join(", ")}. ` : "",
    address,
    phone,
    email,
  };
  const t = (template: string) => renderTokens(template, vars);

  const ticketLines = [t(content.rates.line1), t(content.rates.line2)].filter((line) => line.trim());

  const slips = roomTypes
    .flatMap((type) =>
      currentPlans
        .filter((plan) => plan.roomTypeId === type.id && plan.blocks.length > 0)
        .map((plan) => {
          const lead = plan.blocks.reduce((low, block) =>
            block.priceCentavos < low.priceCentavos ? block : low,
          );
          return {
            id: plan.id,
            title: `${type.name} ${plan.name}`,
            meta: `Sleeps ${type.capacity} · Air-conditioned`,
            leadLabel: lead.label,
            leadPrice: peso.format(lead.priceCentavos / 100),
            rows: plan.blocks
              .filter((block) => block !== lead)
              .map((block) => ({
                label: block.label,
                price: peso.format(block.priceCentavos / 100),
              })),
            checkOut: plan.checkOutTime ? `Out by ${timeLabel(plan.checkOutTime)}` : null,
          };
        }),
    )
    .slice(0, 6);

  const faqItems: FaqItem[] = content.faq.items.map((item) => ({
    topic: t(item.topic),
    question: t(item.question),
    answer: t(item.answer),
  }));

  const callLabel = t(content.callLabel);

  return (
    <div id="top" className="min-h-svh bg-cream-50 font-sans text-navy-950">
      <Reveal />

      <header className="flex h-16 items-center justify-between gap-6 bg-navy-950 px-5 text-cream-50 md:px-[5vw]">
        <a
          href="#top"
          className="font-display text-lg font-semibold tracking-[0.14em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream-50"
        >
          AIS HOTEL
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-8 text-base md:flex">
          {[
            ["The stay", "#stay"],
            ["Rates", "#rates"],
            ["Inside", "#inside"],
            ["FAQ", "#faq"],
            ["Contact", "#contact"],
          ].map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream-50"
            >
              {label}
            </a>
          ))}
        </nav>
        <a
          href={telHref}
          className="inline-flex h-11 shrink-0 items-center whitespace-nowrap bg-brass-400 px-5 text-base font-semibold text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream-50"
        >
          {callLabel}
        </a>
      </header>

      <main>
        <section
          aria-labelledby="hero-title"
          className="relative flex min-h-[calc(100svh-4rem)] items-center justify-center overflow-hidden bg-navy-950 px-4 py-16 md:px-[5vw]"
        >
          <Image
            src={content.hero.photo.src}
            alt={t(content.hero.photo.alt)}
            fill
            priority
            sizes="100vw"
            className="pr-drift object-cover brightness-[0.7]"
          />

          <div className="relative z-10 w-full bg-cream-100 p-8 text-navy-950 md:w-[72%] md:max-w-[760px] lg:w-[54%]">
            <h1 id="hero-title" className="pr-h flex justify-between gap-4">
              <span>AIS</span>
              <span>Hotel</span>
            </h1>
            <div className="mt-8 flex flex-col gap-1.5 font-display text-[clamp(1.05rem,5.2vw,1.35rem)] leading-none md:text-xl lg:text-2xl">
              <p>{t(content.hero.line1)}</p>
              <p>{t(content.hero.line2)}</p>
              <p>{t(content.hero.line3)}</p>
            </div>
            <p className="mt-6 max-w-[30ch] font-display text-[clamp(1.05rem,5.2vw,1.35rem)] leading-[1.2] md:text-xl lg:text-2xl">
              {t(content.hero.intro)}
            </p>
            <div className="mt-10 flex flex-col items-start gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
              <span className="text-sm text-ink-600">{t(content.hero.caption)}</span>
              <a
                href={telHref}
                className="inline-flex h-12 items-center justify-center whitespace-nowrap bg-brass-400 px-6 text-base font-semibold text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
              >
                {callLabel}
              </a>
              <a
                href="https://m.me/aishotelph"
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
              >
                Message on Facebook
              </a>
            </div>
          </div>
        </section>

        <section id="stay" aria-labelledby="stay-heading">
          <div className="px-5 pb-12 pt-24 md:px-[5vw] md:pt-36">
            <h2
              id="stay-heading"
              data-reveal
              className="font-display text-[clamp(2.5rem,5vw,5rem)] leading-[1.05] tracking-[-0.02em]"
            >
              {t(content.sheets.heading)}
            </h2>
          </div>

          <div className="pr-sheets">
            {content.sheets.items.map((sheet, index) => (
              <article key={index} className={`pr-sheet ${sheetColors[index]}`}>
                <div className="pr-sheet-title">
                  <h3 data-reveal>{t(sheet.title)}</h3>
                </div>
                <div className="pr-sheet-photo">
                  <Image
                    src={sheet.photo.src}
                    alt={t(sheet.photo.alt)}
                    fill
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="pr-sheet-text">
                  <p data-reveal className="max-w-[40ch] text-[17px] leading-relaxed md:text-lg">
                    {t(sheet.body)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="rates" aria-labelledby="rates-heading" className="bg-navy-950 px-5 py-24 text-cream-50 md:px-[5vw] md:py-36">
          <div className="flex justify-center">
            <div className="pr-ticket w-full md:w-[64vw] md:max-w-[1040px]">
              <div className="pr-ticket-main">
                <h2
                  id="rates-heading"
                  data-reveal
                  className="font-display text-[9vw] leading-[1.0] tracking-[-0.02em] md:text-[clamp(2rem,4vw,3.75rem)]"
                >
                  {t(content.rates.heading)}
                </h2>
                <ul
                  data-reveal
                  data-reveal-delay="80"
                  className="mt-8 grid grid-cols-2 gap-x-8 gap-y-1 text-[17px] leading-snug md:mt-auto md:pt-10"
                >
                  {ticketLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                  <li className="col-span-2">{t(content.rates.note)}</li>
                </ul>
              </div>

              <div className="pr-perf" aria-hidden="true">
                <span className="pr-notch pr-notch-a" />
                <span className="pr-notch pr-notch-b" />
                <span className="pr-dots">
                  {Array.from({ length: 12 }).map((_, dot) => (
                    <span key={dot} className="pr-dot" />
                  ))}
                </span>
              </div>

              <div className="pr-ticket-stub">
                <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-6 md:py-8">
                  <span className="font-display text-[16vw] leading-none tabular-nums md:text-[clamp(2.5rem,5vw,5rem)]">
                    {peso.format(minOvernight / 100)}
                  </span>
                  <span className="text-sm">{t(content.rates.stubCaption)}</span>
                </div>
                <a
                  href={telHref}
                  className="flex h-14 w-full items-center justify-center bg-brass-400 px-4 text-base font-semibold text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-navy-900 md:h-[56px]"
                >
                  {callLabel}
                </a>
              </div>
            </div>
          </div>

          {roomGroups.length > 0 ? (
            <div className="mt-16 grid grid-cols-1 gap-x-12 gap-y-10 md:mt-20 md:grid-cols-3">
              {roomGroups.map((group) => (
                <div key={group.id} data-reveal>
                  <h3 className="font-display text-2xl font-medium tracking-[-0.01em]">{group.name}</h3>
                  <p className="mt-1 text-base text-cream-200">Sleeps {group.capacity}</p>
                  <ul className="mt-4 flex flex-col gap-2">
                    {group.rows.map((row) => (
                      <li key={row.name}>
                        <div className="flex items-baseline justify-between gap-4 text-[17px]">
                          <span>{row.name}</span>
                          <span className="shrink-0 whitespace-nowrap tabular-nums">
                            {peso.format(row.price / 100)}
                          </span>
                        </div>
                        {row.note ? (
                          <p className="mt-0.5 max-w-[36ch] text-base leading-snug text-cream-200">
                            {row.note}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : null}

          <p data-reveal className="mt-10 max-w-[54ch] text-base leading-relaxed text-cream-200">
            {t(content.rates.footer)}
          </p>
        </section>

        <section
          id="inside"
          aria-labelledby="inside-heading"
          className="relative flex min-h-svh flex-col overflow-hidden bg-navy-950 md:min-h-[96svh]"
        >
          <Image
            src={content.inside.photo.src}
            alt={t(content.inside.photo.alt)}
            fill
            sizes="100vw"
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-navy-950/75 via-navy-950/15 to-transparent"
          />
          <div
            data-reveal
            className="relative m-4 bg-navy-950/80 p-5 text-cream-50 md:ml-[18%] md:mt-12 md:w-[min(34rem,56%)] md:p-7"
          >
            <h2
              id="inside-heading"
              className="font-display text-[22px] leading-[1.15] md:text-[clamp(1.75rem,2.2vw,2rem)]"
            >
              {t(content.inside.heading)}
            </h2>
            <p className="mt-2 text-[20px] leading-[1.3] md:text-[clamp(1.375rem,1.8vw,1.75rem)]">
              {t(content.inside.title)}
            </p>
            <p className="mt-4 text-base leading-relaxed text-cream-200">
              {t(content.inside.body)}
            </p>
          </div>

          {slips.length > 0 ? (
            <div className="relative mt-auto grid grid-cols-2 gap-3 px-4 pb-4 pt-10 sm:grid-cols-3 md:px-[5vw] md:pb-6 xl:grid-cols-6">
              {slips.map((slip, index) => (
                <article
                  key={slip.id}
                  data-reveal
                  data-reveal-delay={String(index * 60)}
                  className="flex flex-col bg-cream-50 p-4 text-navy-950 md:p-5"
                >
                  <h3 className="text-[15px] font-semibold leading-snug">{slip.title}</h3>
                  <p className="mt-0.5 text-[13px] leading-snug text-ink-600">{slip.meta}</p>
                  <div className="mt-4 border-t border-navy-950/15 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-600">
                      {slip.leadLabel}
                    </p>
                    <p className="mt-1 font-display text-[clamp(1.9rem,2.2vw,2.4rem)] leading-none tracking-[-0.02em] tabular-nums">
                      {slip.leadPrice}
                    </p>
                  </div>
                  {slip.rows.length > 0 || slip.checkOut ? (
                    <ul className="mt-4 flex flex-col gap-1.5 text-[14px] leading-snug">
                      {slip.rows.map((row) => (
                        <li key={row.label} className="flex items-baseline justify-between gap-3">
                          <span>{row.label}</span>
                          <span className="shrink-0 tabular-nums">{row.price}</span>
                        </li>
                      ))}
                      {slip.checkOut ? <li className="text-ink-600">{slip.checkOut}</li> : null}
                    </ul>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}
        </section>

        <section
          id="around"
          aria-labelledby="around-heading"
          className="px-5 py-24 md:px-[5vw] md:py-36"
        >
          <div className="grid grid-cols-12 gap-y-12 md:gap-x-8">
            <div className="col-span-12 flex flex-col justify-center md:col-span-5">
              <h2
                id="around-heading"
                data-reveal
                className="font-display text-[clamp(2rem,3.2vw,3.25rem)] leading-[1.05] tracking-[-0.02em]"
              >
                {t(content.around.heading)}
              </h2>
            </div>
            <dl className="col-span-12 flex flex-col gap-5 md:col-span-6 md:col-start-7">
              {content.around.items.map((distance, index) => (
                <div
                  key={index}
                  data-reveal
                  data-reveal-delay={String(index * 70)}
                  className="pr-stat"
                >
                  <dt className="pr-fig">{t(distance.figure)}</dt>
                  <dd className="max-w-[32ch] text-base leading-relaxed md:pb-3">{t(distance.text)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section
          id="find-us"
          aria-labelledby="find-us-heading"
          className="px-5 pb-24 md:px-[5vw] md:pb-36"
        >
          <div className="grid grid-cols-12 gap-y-10 md:gap-x-8">
            <div className="col-span-12 md:col-span-5">
              <h2
                id="find-us-heading"
                data-reveal
                className="font-display text-[clamp(2rem,3.2vw,3.25rem)] leading-[1.05] tracking-[-0.02em]"
              >
                Find us
              </h2>
              <p
                data-reveal
                data-reveal-delay="70"
                className="mt-5 max-w-[36ch] text-[17px] leading-relaxed"
              >
                {address}
              </p>
              <dl className="mt-8 flex flex-col gap-4 border-t border-navy-950/15 pt-6">
                {content.around.items.slice(0, 2).map((landmark, index) => (
                  <div
                    key={index}
                    data-reveal
                    data-reveal-delay={String(140 + index * 70)}
                    className="flex items-baseline gap-5"
                  >
                    <dt className="w-16 shrink-0 font-display text-[22px] leading-none tabular-nums">
                      {t(landmark.figure)}
                    </dt>
                    <dd className="max-w-[32ch] text-base leading-snug">{t(landmark.text)}</dd>
                  </div>
                ))}
              </dl>
              <a
                href={directionsHref}
                target="_blank"
                rel="noreferrer"
                data-reveal
                data-reveal-delay="280"
                className="mt-8 inline-flex h-12 items-center justify-center bg-brass-400 px-6 text-base font-semibold text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-900"
              >
                Get directions
              </a>
            </div>

            <div
              data-reveal
              data-reveal-delay="80"
              className="h-[320px] overflow-hidden border border-navy-950/15 bg-cream-100 md:col-span-6 md:col-start-7 md:h-auto md:min-h-[420px]"
            >
              <iframe
                title={`Map of AIS Hotel at ${address}`}
                src={mapEmbedSrc}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </section>

        <section id="faq" aria-labelledby="faq-heading" className="px-5 py-24 md:px-[5vw] md:py-36">
          <h2
            id="faq-heading"
            data-reveal
            className="mb-12 font-display text-[clamp(1.75rem,4vw,3.5rem)] leading-[1.05] tracking-[-0.02em]"
          >
            {t(content.faq.heading)}
          </h2>
          <FaqCards items={faqItems} />
        </section>

        <section
          id="contact"
          aria-labelledby="contact-heading"
          className="relative bg-cream-50 pb-12 md:pb-0"
        >
          <div className="relative h-[70svh] w-full overflow-hidden bg-navy-950 md:h-svh md:min-h-[640px]">
            <Image
              src={content.contact.photo.src}
              alt={t(content.contact.photo.alt)}
              fill
              sizes="100vw"
              className="object-cover"
            />
          </div>

          <div
            data-reveal
            className="relative z-10 mx-4 -mt-20 overflow-hidden rounded-lg bg-cream-50 text-navy-950 md:absolute md:right-[60px] md:top-[60px] md:mx-0 md:mt-0 md:w-[380px]"
          >
            <div className="px-8 pb-6 pt-8">
              <h2 id="contact-heading" className="font-display text-[28px] font-light leading-[1.1]">
                {t(content.contact.heading)}
              </h2>
              <p className="mt-3 text-base leading-snug">{address}</p>
              <dl className="mt-6 flex flex-col gap-1.5 text-base">
                {content.contact.rows.map((row, index) => (
                  <div key={index} className="flex items-baseline justify-between gap-4">
                    <dt>{t(row.label)}</dt>
                    <dd className="tabular-nums">{t(row.value)}</dd>
                  </div>
                ))}
              </dl>
              <a
                href={telHref}
                className="mt-6 block text-xl font-medium tabular-nums underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-navy-900"
              >
                {phone}
              </a>
            </div>
            <a
              href={telHref}
              className="flex h-14 w-full items-center justify-center bg-brass-400 text-base font-semibold text-navy-950 transition-colors duration-150 hover:bg-brass-300 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-navy-900 md:h-[52px]"
            >
              {callLabel}
            </a>
          </div>
        </section>
      </main>

      <footer aria-label="AIS Hotel details" className="bg-navy-950 px-5 pb-10 pt-16 text-cream-50 md:px-[5vw]">
        <p
          data-reveal
          className="whitespace-nowrap font-display text-[clamp(3.2rem,15vw,14rem)] leading-[0.85] tracking-[-0.04em]"
        >
          AIS HOTEL
        </p>
        <div className="mt-10 grid grid-cols-1 gap-6 text-sm leading-relaxed text-cream-200 md:grid-cols-3">
          <p>
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className="underline-offset-4 hover:text-cream-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream-50"
            >
              {address}
            </a>
          </p>
          <p>
            <a
              href={telHref}
              className="underline-offset-4 hover:text-cream-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream-50"
            >
              {phone}
            </a>
            <br />
            <a
              href={mailtoHref}
              className="underline-offset-4 hover:text-cream-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream-50"
            >
              {email}
            </a>
          </p>
          <div className="flex flex-col gap-3 md:items-end">
            <a
              href="https://www.facebook.com/aishotelph"
              target="_blank"
              rel="noreferrer"
              className="underline-offset-4 hover:text-cream-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream-50"
            >
              Facebook
            </a>
            <div className="flex gap-5">
              <Link
                href="/login"
                className="underline-offset-4 hover:text-cream-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream-50"
              >
                Front desk sign in
              </Link>
              <Link
                href="/admin/login"
                className="underline-offset-4 hover:text-cream-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream-50"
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
