/**
 * ফেক অর্ডার / রিটার্ন রিস্ক হিসাব।
 * শুধু শেষ হওয়া অর্ডার (Delivered + Returned) দিয়ে সাকসেস রেট বের করা হয়।
 */
export type CustomerHistory = {
  total: number;
  delivered: number;
  returned: number;
  cancelled: number;
  isBlocked?: boolean;
};

export type RiskLevel = "BLOCKED" | "NEW" | "SAFE" | "MEDIUM" | "HIGH";

export type RiskResult = {
  level: RiskLevel;
  successRate: number | null;
  label: string;
  description: string;
};

export function assessRisk(h: CustomerHistory): RiskResult {
  if (h.isBlocked) {
    return {
      level: "BLOCKED",
      successRate: null,
      label: "ব্লকড",
      description: "এই কাস্টমারকে আপনি ব্লক করেছেন।",
    };
  }

  const finished = h.delivered + h.returned;
  if (finished === 0) {
    return {
      level: "NEW",
      successRate: null,
      label: "নতুন কাস্টমার",
      description:
        h.total > 0
          ? `আগে ${h.total}টা অর্ডার আছে, কিন্তু কোনোটা এখনো ডেলিভারি/ফেরত হয়নি।`
          : "এই নম্বরে আগে কোনো অর্ডার নেই।",
    };
  }

  const successRate = h.delivered / finished;

  if (h.returned >= 2 && successRate < 0.5) {
    return {
      level: "HIGH",
      successRate,
      label: "হাই রিস্ক",
      description: `${finished}টার মধ্যে ${h.returned}টা পার্সেল ফেরত দিয়েছে। অগ্রিম ডেলিভারি চার্জ নিন।`,
    };
  }
  if (h.returned >= 1 && successRate < 0.8) {
    return {
      level: "MEDIUM",
      successRate,
      label: "সাবধান",
      description: `${finished}টার মধ্যে ${h.returned}টা ফেরত। ফোন করে কনফার্ম করুন।`,
    };
  }
  return {
    level: "SAFE",
    successRate,
    label: "নিরাপদ",
    description: `${finished}টার মধ্যে ${h.delivered}টা সফল ডেলিভারি।`,
  };
}

export const RISK_CLASS: Record<RiskLevel, string> = {
  BLOCKED: "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900",
  NEW: "bg-zinc-100 text-zinc-700 dark:bg-zinc-500/20 dark:text-zinc-300",
  SAFE: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  MEDIUM: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  HIGH: "bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300",
};
