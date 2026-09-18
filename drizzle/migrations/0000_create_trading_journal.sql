CREATE TABLE public.journal_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  trade_date date NOT NULL DEFAULT (now()::date),
  trade_time time,
  market_conditions text,
  asset_class text NOT NULL DEFAULT 'Forex',
  account_balance numeric,
  side text NOT NULL DEFAULT 'Buy',
  lots numeric,
  pair text NOT NULL,
  entry_price numeric,
  exit_price numeric,
  stop_loss numeric,
  take_profit numeric,
  cost numeric,
  net_gain numeric,
  pct numeric,
  duration_minutes integer,
  target_stop_note text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX journal_trades_user_date_idx ON public.journal_trades (user_id, trade_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_trades TO authenticated;
GRANT ALL ON public.journal_trades TO service_role;

ALTER TABLE public.journal_trades ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own trades"
  ON public.journal_trades
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER journal_trades_touch
BEFORE UPDATE ON public.journal_trades
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();