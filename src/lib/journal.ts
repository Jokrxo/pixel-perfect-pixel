import { supabase } from "@/integrations/supabase/client";

export type Trade = {
  id: string;
  trade_date: string;
  trade_time: string | null;
  market_conditions: string | null;
  asset_class: string;
  account_balance: number | null;
  side: string;
  lots: number | null;
  pair: string;
  entry_price: number | null;
  exit_price: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  cost: number | null;
  net_gain: number | null;
  pct: number | null;
  duration_minutes: number | null;
  target_stop_note: string | null;
  notes: string | null;
  setup?: string | null;
  checklist?: unknown;
};

export type NewTrade = Omit<Trade, "id">;

export async function listTrades(): Promise<Trade[]> {
  const { data, error } = await supabase
    .from("journal_trades")
    .select("*")
    .order("trade_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as Trade[];
}

export async function insertTrade(trade: Partial<NewTrade>) {
  const { error } = await supabase.from("journal_trades").insert(trade as never);
  if (error) throw error;
}

export async function deleteTrade(id: string) {
  const { error } = await supabase.from("journal_trades").delete().eq("id", id);
  if (error) throw error;
}

export function summarise(trades: Trade[]) {
  const closed = trades.filter((t) => t.net_gain !== null);
  const wins = closed.filter((t) => (t.net_gain ?? 0) > 0);
  const losses = closed.filter((t) => (t.net_gain ?? 0) < 0);
  const totalNet = closed.reduce((sum, t) => sum + (t.net_gain ?? 0), 0);
  const grossWin = wins.reduce((sum, t) => sum + (t.net_gain ?? 0), 0);
  const grossLoss = Math.abs(losses.reduce((sum, t) => sum + (t.net_gain ?? 0), 0));
  const durations = closed.map((t) => t.duration_minutes).filter((d): d is number => d !== null);

  let running = 0;
  const equity = [...closed]
    .reverse()
    .map((t, index) => {
      running += t.net_gain ?? 0;
      return { index: index + 1, equity: Number(running.toFixed(2)), label: t.trade_date };
    });

  return {
    total: trades.length,
    closed: closed.length,
    wins: wins.length,
    losses: losses.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    totalNet,
    avgWin: wins.length ? grossWin / wins.length : 0,
    avgLoss: losses.length ? grossLoss / losses.length : 0,
    profitFactor: grossLoss ? grossWin / grossLoss : grossWin ? Infinity : 0,
    avgDuration: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0,
    equity,
  };
}
