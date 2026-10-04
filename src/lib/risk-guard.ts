import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";

export type RiskLimits = { max_daily_loss: number | null; max_trades_per_day: number | null };

export async function getLimits(): Promise<RiskLimits> {
  const { data } = await supabase
    .from("risk_limits")
    .select("max_daily_loss, max_trades_per_day")
    .maybeSingle();
  return { max_daily_loss: data?.max_daily_loss ?? null, max_trades_per_day: data?.max_trades_per_day ?? null };
}

export async function saveLimits(limits: RiskLimits) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Sign in first.");
  const { error } = await supabase
    .from("risk_limits")
    .upsert({ user_id: u.user.id, ...limits }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type GuardState = {
  ready: boolean;
  signedIn: boolean;
  limits: RiskLimits;
  tradesToday: number;
  pnlToday: number;
  lossHit: boolean;
  countHit: boolean;
  locked: boolean;
  reason: string | null;
};

/** Daily risk guard: compares today's journal trades against the user's limits. */
export function useRiskGuard(): GuardState {
  const { user } = useSession();
  const q = useQuery({
    queryKey: ["risk-guard", user?.id],
    enabled: !!user,
    refetchInterval: 60_000,
    queryFn: async () => {
      const [limits, trades] = await Promise.all([
        getLimits(),
        supabase.from("journal_trades").select("net_gain").eq("trade_date", today()),
      ]);
      const rows = trades.data ?? [];
      return {
        limits,
        tradesToday: rows.length,
        pnlToday: rows.reduce((s, r) => s + Number(r.net_gain ?? 0), 0),
      };
    },
  });
  const limits = q.data?.limits ?? { max_daily_loss: null, max_trades_per_day: null };
  const tradesToday = q.data?.tradesToday ?? 0;
  const pnlToday = q.data?.pnlToday ?? 0;
  const lossHit = limits.max_daily_loss !== null && limits.max_daily_loss > 0 && -pnlToday >= limits.max_daily_loss;
  const countHit =
    limits.max_trades_per_day !== null && limits.max_trades_per_day > 0 && tradesToday >= limits.max_trades_per_day;
  return {
    ready: !!q.data,
    signedIn: !!user,
    limits,
    tradesToday,
    pnlToday,
    lossHit,
    countHit,
    locked: lossHit || countHit,
    reason: lossHit
      ? "Daily loss limit reached — stop trading for today."
      : countHit
        ? "Daily trade limit reached — no more entries today."
        : null,
  };
}
