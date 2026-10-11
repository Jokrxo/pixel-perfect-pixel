import { createServerFn } from "@tanstack/react-start";

import { computeSignals, type SignalsResult } from "@/lib/signals.server";

export type {
  InstrumentSignal,
  SignalSide,
  SignalTrend,
  SignalsResult,
} from "@/lib/signals.server";

export const getSignals = createServerFn({ method: "GET" }).handler(
  async (): Promise<SignalsResult> => computeSignals(),
);
