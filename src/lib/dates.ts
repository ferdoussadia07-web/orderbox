/**
 * বাংলাদেশ সময় (UTC+6, কোনো DST নেই) অনুযায়ী দিনের শুরু।
 * Vercel সার্ভার UTC-তে চলে, তাই "আজ" হিসাব করতে এটা দরকার।
 */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDhakaDay(date: Date = new Date()): Date {
  const local = date.getTime() + DHAKA_OFFSET_MS;
  const startLocal = Math.floor(local / DAY_MS) * DAY_MS;
  return new Date(startLocal - DHAKA_OFFSET_MS);
}

export function daysAgoDhaka(days: number, from: Date = new Date()): Date {
  return new Date(startOfDhakaDay(from).getTime() - days * DAY_MS);
}

/** "YYYY-MM-DD" (ঢাকা সময়) */
export function dhakaDayKey(date: Date): string {
  return new Date(date.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** ঢাকা সময়ে চলতি মাসের ১ তারিখ ০০:০০ */
export function startOfDhakaMonth(date: Date = new Date()): Date {
  const local = new Date(date.getTime() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - DHAKA_OFFSET_MS);
}
