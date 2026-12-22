export const ROOM_STATUS_LABELS = {
  AVAILABLE: "Available",
  OCCUPIED: "Occupied",
  RESERVED: "Reserved",
  CLEANING: "Cleaning",
  MAINTENANCE: "Maintenance",
} as const;

export const ROOM_STATUS_TONES = {
  AVAILABLE: "emerald",
  OCCUPIED: "ocean",
  RESERVED: "amber",
  CLEANING: "sky",
  MAINTENANCE: "terracotta",
} as const;

export type RoomStatusTone = (typeof ROOM_STATUS_TONES)[keyof typeof ROOM_STATUS_TONES];

export function roomStatusLabel(status: string): string {
  return ROOM_STATUS_LABELS[status as keyof typeof ROOM_STATUS_LABELS] ?? status;
}

export function roomStatusTone(status: string): RoomStatusTone {
  return ROOM_STATUS_TONES[status as keyof typeof ROOM_STATUS_TONES] ?? "neutral";
}

export const ROLE_LABELS = {
  ADMIN: "Administrator",
  FRONT_DESK: "Front desk",
  HOUSEKEEPING: "Housekeeping",
} as const;

export const RATE_PLAN_KIND_LABELS = {
  HOURLY: "Hourly",
  OVERNIGHT: "Overnight",
  PROMO: "Promo",
} as const;

export const ID_TYPE_LABELS = {
  NATIONAL_ID: "National ID",
  DRIVERS_LICENSE: "Driver's license",
  PASSPORT: "Passport",
  UMID: "UMID",
  PRC: "PRC ID",
  POSTAL_ID: "Postal ID",
  VOTER_ID: "Voter's ID",
  COMPANY_ID: "Company ID",
  STUDENT_ID: "Student ID",
  OTHER: "Other ID",
} as const;

export const RESERVATION_STATUS_LABELS = {
  RESERVED: "Reserved",
  FULFILLED: "Checked in",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
} as const;

export const FOLIO_KIND_LABELS = {
  ROOM_CHARGE: "Room",
  EXTENSION: "Extension",
  LATE_CHECKOUT: "Late check-out",
  EXTRA_BED: "Extra bed",
  EXTRA_PERSON: "Extra person",
  CONSUMABLE: "Item",
  DISCOUNT: "Discount",
  OTHER: "Other",
} as const;

export const PRODUCT_CATEGORY_LABELS = {
  WATER: "Water",
  SNACKS: "Snacks",
  TOILETRIES: "Toiletries",
  OTHER: "Other",
} as const;

export const PAYMENT_METHOD_LABELS = {
  CASH: "Cash",
  GCASH: "GCash",
  MAYA: "Maya",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card",
} as const;

export const TASK_TYPE_LABELS = {
  HOUSEKEEPING: "Housekeeping",
  MAINTENANCE: "Maintenance",
} as const;

export const TASK_STATUS_LABELS = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  DONE: "Done",
  CANCELLED: "Cancelled",
} as const;

export const TASK_PRIORITY_LABELS = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
} as const;

export const ID_TYPE_OPTIONS = Object.entries(ID_TYPE_LABELS).map(([value, label]) => ({ value, label }));
export const PAYMENT_METHOD_OPTIONS = Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({
  value,
  label,
}));
export const PRODUCT_CATEGORY_OPTIONS = Object.entries(PRODUCT_CATEGORY_LABELS).map(([value, label]) => ({
  value,
  label,
}));
export const TASK_PRIORITY_OPTIONS = Object.entries(TASK_PRIORITY_LABELS).map(([value, label]) => ({
  value,
  label,
}));
