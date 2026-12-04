const takaFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ৳১,২৫০ নয়, ৳1,250: সংখ্যা ইংরেজিতে রাখা হয়েছে যাতে টেবিলে পড়তে সহজ হয় */
export function formatTaka(amount: number): string {
  return `৳${takaFormatter.format(amount)}`;
}

export function formatNumber(n: number): string {
  return takaFormatter.format(n);
}

export function formatPercent(ratio: number | null): string {
  if (ratio === null || Number.isNaN(ratio)) return "—";
  return `${Math.round(ratio * 100)}%`;
}

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "2-digit",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export function formatDateTime(date: Date | string): string {
  return dateTimeFormatter.format(new Date(date));
}

export function formatDate(date: Date | string): string {
  return dateFormatter.format(new Date(date));
}

export function formatOrderNumber(n: number): string {
  return `#${n}`;
}
