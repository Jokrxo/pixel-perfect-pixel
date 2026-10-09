import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RiskGuardBanner } from "@/components/RiskGuardBanner";
import { saveLimits, useRiskGuard } from "@/lib/risk-guard";

export function RiskGuardSettings() {
  const g = useRiskGuard();
  const qc = useQueryClient();
  const [loss, setLoss] = useState("");
  const [count, setCount] = useState("");
  useEffect(() => {
    if (!g.ready) return;
    setLoss(g.limits.max_daily_loss?.toString() ?? "");
    setCount(g.limits.max_trades_per_day?.toString() ?? "");
  }, [g.ready, g.limits.max_daily_loss, g.limits.max_trades_per_day]);

  const save = useMutation({
    mutationFn: () =>
      saveLimits({
        max_daily_loss: loss.trim() ? Number(loss) : null,
        max_trades_per_day: count.trim() ? Math.round(Number(count)) : null,
      }),
    onSuccess: () => {
      toast.success("Daily risk guard saved.");
      qc.invalidateQueries({ queryKey: ["risk-guard"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save."),
  });

  return (
    <section className="console-section mt-4 p-4">
      <p className="label-xs">Daily risk guard</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Once today's journal losses or trade count hit these limits, signal buttons and the pre-trade checklist lock until tomorrow.
      </p>
      <form
        className="mt-3 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid gap-2">
          <Label className="label-xs">Max daily loss (account currency)</Label>
          <Input inputMode="decimal" value={loss} onChange={(e) => setLoss(e.target.value)} placeholder="e.g. 200" className="w-48 font-mono text-xs" />
        </div>
        <div className="grid gap-2">
          <Label className="label-xs">Max trades per day</Label>
          <Input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} placeholder="e.g. 3" className="w-36 font-mono text-xs" />
        </div>
        <button type="submit" disabled={save.isPending} className="h-9 rounded-md bg-primary px-4 font-mono text-xs uppercase tracking-[0.2em] text-primary-foreground disabled:opacity-50">
          {save.isPending ? "Saving…" : "Save limits"}
        </button>
      </form>
      <RiskGuardBanner />
    </section>
  );
}
