ALTER TABLE public.journal_trades ADD COLUMN IF NOT EXISTS setup text;
ALTER TABLE public.journal_trades ADD COLUMN IF NOT EXISTS checklist jsonb;

CREATE TABLE public.signal_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  symbol text NOT NULL,
  side text NOT NULL,
  pattern text,
  entry numeric NOT NULL,
  stop numeric NOT NULL,
  target numeric NOT NULL,
  candle_time text,
  status text NOT NULL DEFAULT 'open',
  resolved_at timestamptz,
  resolved_price numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.signal_log TO authenticated;
GRANT ALL ON public.signal_log TO service_role;
ALTER TABLE public.signal_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their own signals" ON public.signal_log FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE UNIQUE INDEX signal_log_unique ON public.signal_log (user_id, symbol, side, candle_time);

CREATE TABLE public.risk_limits (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  max_daily_loss numeric,
  max_trades_per_day integer,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.risk_limits TO authenticated;
GRANT ALL ON public.risk_limits TO service_role;
ALTER TABLE public.risk_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their own limits" ON public.risk_limits FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER risk_limits_touch BEFORE UPDATE ON public.risk_limits
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();