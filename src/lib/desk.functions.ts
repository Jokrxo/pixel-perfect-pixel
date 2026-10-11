import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getAiTradePlans, type AnalystResult } from "@/lib/analyst.functions";
import { getSignals, type SignalsResult } from "@/lib/signals.functions";

export type DeskSnapshot = {
  generatedAt: string;
  signals: SignalsResult;
  analyst: AnalystResult;
};

/**
 * One pass of the desk's front half: scan (computed signals) then plan (AI analyst).
 * The risk gate runs in the browser afterwards because it needs the trader's own
 * account context. Both upstream calls are cached server-side, so polling is cheap.
 */
export const getDeskSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<DeskSnapshot> => {
    const signals = await getSignals();
    const generatedAt = new Date().toISOString();
    if (!signals.available) {
      return {
        generatedAt,
        signals,
        analyst: { available: false, reason: signals.reason, generatedAt, plans: [] },
      };
    }
    // Sequential on purpose: the analyst reuses the signals just cached, so the
    // price provider is hit once per pass, not twice.
    const analyst = await getAiTradePlans();
    return { generatedAt, signals, analyst };
  });
