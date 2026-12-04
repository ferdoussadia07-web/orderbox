import { ShieldAlert, ShieldCheck, ShieldQuestion, ShieldX, Ban } from "lucide-react";
import { RISK_CLASS, type RiskResult } from "@/lib/risk";
import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

const ICONS = {
  BLOCKED: Ban,
  NEW: ShieldQuestion,
  SAFE: ShieldCheck,
  MEDIUM: ShieldAlert,
  HIGH: ShieldX,
};

/** রঙের সাথে আইকন + লেখা, যাতে শুধু রঙের উপর নির্ভর করতে না হয় */
export function RiskBadge({
  risk,
  showRate = true,
  className,
}: {
  risk: RiskResult;
  showRate?: boolean;
  className?: string;
}) {
  const Icon = ICONS[risk.level];
  return (
    <span
      title={risk.description}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        RISK_CLASS[risk.level],
        className,
      )}
    >
      <Icon className="size-3" />
      {risk.label}
      {showRate && risk.successRate !== null && <span>· {formatPercent(risk.successRate)}</span>}
    </span>
  );
}
