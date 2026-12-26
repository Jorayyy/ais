import assert from "node:assert/strict";
import { test } from "node:test";
import { detectImageType } from "./media";
import {
  defaultSiteContent,
  parseSiteContent,
  renderTokens,
  siteContentSchema,
} from "./site-content";

test("default site content passes validation", () => {
  const parsed = siteContentSchema.safeParse(defaultSiteContent);
  assert.equal(parsed.success, true);
});

test("site content rejects wrong list lengths and non-photo sources", () => {
  const shortFaq = {
    ...defaultSiteContent,
    faq: { ...defaultSiteContent.faq, items: defaultSiteContent.faq.items.slice(0, 2) },
  };
  assert.equal(siteContentSchema.safeParse(shortFaq).success, false);

  const remotePhoto = {
    ...defaultSiteContent,
    hero: {
      ...defaultSiteContent.hero,
      photo: { ...defaultSiteContent.hero.photo, src: "https://example.com/room.jpg" },
    },
  };
  assert.equal(siteContentSchema.safeParse(remotePhoto).success, false);
  assert.equal(parseSiteContent({ broken: true }), null);
});

test("renderTokens fills known tokens and leaves unknown ones alone", () => {
  const vars = { overnightFrom: "₱899", checkOut: "12:00 noon", empty: "" };
  assert.equal(
    renderTokens("Overnight from {overnightFrom} · out by {checkOut}{empty}.", vars),
    "Overnight from ₱899 · out by 12:00 noon.",
  );
  assert.equal(renderTokens("Keep {unknown} literal", vars), "Keep {unknown} literal");
  assert.equal(renderTokens("{toString}", vars), "{toString}");
});

test("default copy renders with live values", () => {
  const vars = {
    overnightFrom: "₱899",
    hourlyFrom: "₱349",
    hourlyBlocks: "3 hours, 6 hours and 12 hours",
    checkOut: "12:00 noon",
    roomCount: "12",
    roomTypes: "Standard, Deluxe and Family",
    roomTypeSleeps: "Standard sleeps 2, Deluxe sleeps 2, Family sleeps 3",
    extraBed: "₱300",
    extraPerson: "₱250",
    extras: "Extra bed from ₱300, extra person from ₱250. ",
    address: "Provincial Road, Candahug, Palo, Leyte",
    phone: "+63 917 712 3867",
    email: "aishoteltacloban@gmail.com",
  };
  const sheet = renderTokens(defaultSiteContent.sheets.items[0].body, vars);
  assert.equal(
    sheet,
    "Check in any time and check out at 12:00 noon. Standard, Deluxe and Family rooms, all air-conditioned with cable TV. Overnight from ₱899.",
  );
  const faq = renderTokens(defaultSiteContent.faq.items[1].answer, vars);
  assert.equal(
    faq,
    "12 air-conditioned rooms: Standard sleeps 2, Deluxe sleeps 2, Family sleeps 3. Each has cable TV and a telephone.",
  );
  const note = renderTokens(defaultSiteContent.rates.note, vars);
  assert.equal(
    note,
    "Extra bed from ₱300, extra person from ₱250. All rooms are air-conditioned with cable TV and a telephone.",
  );
});

test("detectImageType recognizes JPEG, PNG and WebP signatures only", () => {
  assert.equal(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(
    detectImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    "image/png",
  );
  assert.equal(
    detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])),
    "image/webp",
  );
  assert.equal(detectImageType(new TextEncoder().encode("<svg></svg>")), null);
  assert.equal(detectImageType(new Uint8Array([])), null);
});
