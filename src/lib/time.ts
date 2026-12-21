export const HOTEL_TIME_ZONE = "Asia/Manila";
export const HOTEL_UTC_OFFSET = "+08:00";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MINUTE_MS);
}

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR_MS);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

const phtDateTimeFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: HOTEL_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export interface PhtParts {
  dateKey: string;
  time: string;
  hour: number;
  minute: number;
}

export function phtParts(date: Date): PhtParts {
  const parts = phtDateTimeFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  return {
    dateKey: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    hour,
    minute,
  };
}

export function phtDateKey(date: Date): string {
  return phtParts(date).dateKey;
}

export function phtDateTimeLocalValue(date: Date): string {
  const { dateKey, time } = phtParts(date);
  return `${dateKey}T${time}`;
}

export function phtDateTime(dateKey: string, time: string): Date {
  return new Date(`${dateKey}T${time}:00${HOTEL_UTC_OFFSET}`);
}

export function nextQuarterHourLocalValue(nowMs: number = Date.now()): string {
  const step = 15 * MINUTE_MS;
  return phtDateTimeLocalValue(new Date(Math.ceil(nowMs / step) * step));
}

export function phtDayRange(dateKey: string): { start: Date; end: Date } {
  const start = phtDateTime(dateKey, "00:00");
  return { start, end: addDays(start, 1) };
}

export function nextTimeOfDayAfter(from: Date, time: string): Date {
  const sameDay = phtDateTime(phtDateKey(from), time);
  return sameDay.getTime() > from.getTime() ? sameDay : addDays(sameDay, 1);
}

const phtDateTimeDisplayFormatter = new Intl.DateTimeFormat("en-PH", {
  timeZone: HOTEL_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const phtTimeDisplayFormatter = new Intl.DateTimeFormat("en-PH", {
  timeZone: HOTEL_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

export function formatPhtDateTime(date: Date): string {
  return phtDateTimeDisplayFormatter.format(date);
}

export function formatPhtTime(date: Date): string {
  return phtTimeDisplayFormatter.format(date);
}
