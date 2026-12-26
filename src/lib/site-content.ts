import { z } from "zod";

export const SITE_PHOTOS = [
  { src: "/photos/exterior.jpg", label: "Exterior & driveway" },
  { src: "/photos/building.jpg", label: "Building" },
  { src: "/photos/reception.jpg", label: "Reception desk" },
  { src: "/photos/lobby.jpg", label: "Lobby" },
  { src: "/photos/lounge.jpg", label: "Lounge" },
  { src: "/photos/room-superdeluxe.jpg", label: "Super Deluxe room" },
  { src: "/photos/room-deluxe.jpg", label: "Deluxe room" },
  { src: "/photos/room-premium.jpg", label: "Premium room" },
  { src: "/photos/room-garage.jpg", label: "Garage room" },
] as const;

export const SITE_TOKENS = [
  { token: "{overnightFrom}", label: "Cheapest overnight rate, e.g. ₱899" },
  { token: "{hourlyFrom}", label: "Cheapest hourly rate" },
  { token: "{hourlyBlocks}", label: "Hourly block labels" },
  { token: "{checkOut}", label: "Overnight check-out time" },
  { token: "{roomCount}", label: "Number of active rooms" },
  { token: "{roomTypes}", label: "Room type names" },
  { token: "{roomTypeSleeps}", label: "Room types with capacity" },
  { token: "{extraBed}", label: "Extra bed fee" },
  { token: "{extraPerson}", label: "Extra person fee" },
  { token: "{extras}", label: "Extra bed/person sentence (may be empty)" },
  { token: "{address}", label: "Hotel address (Hotel details)" },
  { token: "{phone}", label: "Phone (Hotel details)" },
  { token: "{email}", label: "Email (Hotel details)" },
] as const;

const photoSrc = z
  .string()
  .max(300)
  .regex(/^\/(photos\/[\w.-]+|api\/media\/[a-z0-9]+)$/, "Choose an existing or uploaded photo");

const photoSchema = z.object({
  src: photoSrc,
  alt: z.string().max(200),
});

const sheetSchema = z.object({
  title: z.string().max(80),
  body: z.string().max(800),
  photo: photoSchema,
});

const distanceSchema = z.object({
  figure: z.string().max(24),
  text: z.string().max(200),
});

const faqSchema = z.object({
  topic: z.string().max(30),
  question: z.string().max(140),
  answer: z.string().max(900),
});

const contactRowSchema = z.object({
  label: z.string().max(30),
  value: z.string().max(60),
});

export const siteContentSchema = z.object({
  callLabel: z.string().max(40),
  hero: z.object({
    photo: photoSchema,
    line1: z.string().max(100),
    line2: z.string().max(100),
    line3: z.string().max(100),
    intro: z.string().max(500),
    caption: z.string().max(80),
  }),
  sheets: z.object({
    heading: z.string().max(80),
    items: z.array(sheetSchema).length(3),
  }),
  rates: z.object({
    heading: z.string().max(80),
    line1: z.string().max(120),
    line2: z.string().max(120),
    note: z.string().max(500),
    stubCaption: z.string().max(60),
    footer: z.string().max(300),
  }),
  inside: z.object({
    photo: photoSchema,
    heading: z.string().max(80),
    title: z.string().max(600),
    body: z.string().max(600),
  }),
  around: z.object({
    heading: z.string().max(80),
    items: z.array(distanceSchema).length(4),
  }),
  faq: z.object({
    heading: z.string().max(80),
    items: z.array(faqSchema).length(5),
  }),
  contact: z.object({
    photo: photoSchema,
    heading: z.string().max(80),
    rows: z.array(contactRowSchema).length(3),
  }),
});

export type SiteContent = z.infer<typeof siteContentSchema>;

export const defaultSiteContent: SiteContent = {
  callLabel: "Call to book",
  hero: {
    photo: {
      src: "/photos/room-superdeluxe.jpg",
      alt: "A guest room with a king-size bed and warm lighting",
    },
    line1: "Candahug, Palo, Leyte",
    line2: "Four minutes from the airport",
    line3: "Open 24 hours · hourly and overnight",
    intro:
      "Twelve air-conditioned rooms with overnight and hourly rates, beside the MacArthur Landing Memorial.",
    caption: "A guest room, AIS Hotel",
  },
  sheets: {
    heading: "Three ways to stay",
    items: [
      {
        title: "Overnight stays",
        body: "Check in any time and check out at {checkOut}. {roomTypes} rooms, all air-conditioned with cable TV. Overnight from {overnightFrom}.",
        photo: { src: "/photos/room-premium.jpg", alt: "A double bed with a folded towel" },
      },
      {
        title: "Hourly stays",
        body: "Booked by the block — {hourlyBlocks} — from {hourlyFrom}. The same air-conditioned rooms, made for a rest between flights or a few hours in Palo.",
        photo: { src: "/photos/room-garage.jpg", alt: "An air-conditioned room with a double bed" },
      },
      {
        title: "Four minutes out",
        body: "Daniel Z. Romualdez Airport is a four-minute drive, the MacArthur Landing Memorial one kilometre away, and San Juanico Bridge fifteen minutes across the strait. Parking and Wi-Fi are free.",
        photo: { src: "/photos/exterior.jpg", alt: "The hotel entrance and driveway" },
      },
    ],
  },
  rates: {
    heading: "Rooms and rates",
    line1: "Overnight from {overnightFrom}",
    line2: "Hourly from {hourlyFrom}",
    note: "{extras}All rooms are air-conditioned with cable TV and a telephone.",
    stubCaption: "Overnight, per room",
    footer: "Rates are per room in Philippine pesos. Call or message us to confirm availability.",
  },
  inside: {
    photo: { src: "/photos/reception.jpg", alt: "The reception desk at AIS Hotel" },
    heading: "Inside the hotel",
    title:
      "Twelve air-conditioned rooms over four storeys, a lounge, and a reception desk that stays open around the clock on Provincial Road in Candahug.",
    body: "Cable TV and a telephone in every room; free Wi-Fi and parking for guests.",
  },
  around: {
    heading: "Around the hotel",
    items: [
      { figure: "4 min", text: "drive to Daniel Z. Romualdez Airport in Tacloban." },
      { figure: "1 km", text: "to the MacArthur Landing Memorial National Park." },
      { figure: "15 min", text: "to San Juanico Bridge." },
      { figure: "10 min", text: "to Tacloban City Hall." },
    ],
  },
  faq: {
    heading: "Common questions",
    items: [
      {
        topic: "Rates",
        question: "How much is a stay?",
        answer:
          "Overnight stays start at {overnightFrom} and hourly stays at {hourlyFrom}. Rates are per room in Philippine pesos, with an extra bed from {extraBed} and an extra person from {extraPerson}.",
      },
      {
        topic: "Rooms",
        question: "What rooms are there?",
        answer:
          "{roomCount} air-conditioned rooms: {roomTypeSleeps}. Each has cable TV and a telephone.",
      },
      {
        topic: "Hourly",
        question: "Can I book just a few hours?",
        answer:
          "Yes. Hourly stays are booked in blocks of {hourlyBlocks}; each room type has its own hourly rate.",
      },
      {
        topic: "Location",
        question: "How far is the airport and the shrine?",
        answer:
          "Daniel Z. Romualdez Airport is a four-minute drive, the MacArthur Landing Memorial one kilometre away, and San Juanico Bridge about fifteen minutes. The hotel is at {address}.",
      },
      {
        topic: "Booking",
        question: "How do I reserve a room?",
        answer:
          "Call {phone}, email {email}, or message us on Facebook. There is no payment on this page — the front desk confirms availability and books your room.",
      },
    ],
  },
  contact: {
    photo: {
      src: "/photos/exterior.jpg",
      alt: "The AIS Hotel entrance and driveway on Provincial Road",
    },
    heading: "Visit AIS Hotel",
    rows: [
      { label: "Reception", value: "24 hours" },
      { label: "Check-out", value: "{checkOut}" },
      { label: "Airport", value: "4 minutes" },
    ],
  },
};

export function renderTokens(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(vars, key) ? vars[key] : match,
  );
}

export function parseSiteContent(value: unknown): SiteContent | null {
  const parsed = siteContentSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function contentError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Content could not be saved.";
  const path = issue.path.join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}
