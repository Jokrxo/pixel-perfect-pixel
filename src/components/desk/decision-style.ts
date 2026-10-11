import { CheckCircle2, Eye, XCircle } from "lucide-react";

import type { Decision } from "@/lib/risk-gate";

export const decisionStyle: Record<
  Decision,
  { label: string; className: string; icon: typeof Eye }
> = {
  approved: {
    label: "Approved",
    className: "border-bullish/40 bg-bullish/10 text-bullish",
    icon: CheckCircle2,
  },
  watchlist: {
    label: "Watchlist",
    className: "border-warning/40 bg-warning/10 text-warning",
    icon: Eye,
  },
  rejected: {
    label: "Rejected",
    className: "border-bearish/40 bg-bearish/10 text-bearish",
    icon: XCircle,
  },
};
