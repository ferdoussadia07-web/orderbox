/**
 * বাংলাদেশি মোবাইল নম্বর নরমালাইজ করে 01XXXXXXXXX ফরম্যাটে আনে।
 * "+8801712-345678", "8801712345678", "০১৭১২৩৪৫৬৭৮" সব একই নম্বর হিসেবে ধরা হয়।
 */
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function normalizePhone(input: string): string | null {
  const ascii = input.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
  let digits = ascii.replace(/\D/g, "");

  if (digits.startsWith("880")) digits = digits.slice(2);
  else if (digits.startsWith("88")) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith("1")) digits = "0" + digits;

  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}

export function isValidPhone(input: string): boolean {
  return normalizePhone(input) !== null;
}
