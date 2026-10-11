import { DEFAULT_ACCOUNT, type AccountContext, type Decision } from "@/lib/risk-gate";

const SETTINGS_KEY = "desk-account-v1";
const LOG_KEY = "desk-decision-log-v1";
const LOG_LIMIT = 60;

/** The part of the account context the trader types in (the guard fills in the rest). */
export type DeskSettings = Pick<
  AccountContext,
  "balance" | "riskPct" | "openRiskPct" | "maxOpenRiskPct" | "drawdownPct" | "maxDrawdownPct"
>;

export const DEFAULT_SETTINGS: DeskSettings = {
  balance: DEFAULT_ACCOUNT.balance,
  riskPct: DEFAULT_ACCOUNT.riskPct,
  openRiskPct: DEFAULT_ACCOUNT.openRiskPct,
  maxOpenRiskPct: DEFAULT_ACCOUNT.maxOpenRiskPct,
  drawdownPct: DEFAULT_ACCOUNT.drawdownPct,
  maxDrawdownPct: DEFAULT_ACCOUNT.maxDrawdownPct,
};

export type LogEntry = {
  at: string;
  symbol: string;
  from: Decision | null;
  to: Decision;
  note: string;
};

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable (private mode); the desk still works without it.
  }
}

export function loadSettings(): DeskSettings {
  const saved = read<Partial<DeskSettings>>(SETTINGS_KEY) ?? {};
  const merged = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof DeskSettings)[]) {
    const value = saved[key];
    if (typeof value === "number" && Number.isFinite(value)) merged[key] = value;
  }
  return merged;
}

export function saveSettings(settings: DeskSettings) {
  write(SETTINGS_KEY, settings);
}

export function loadLog(): LogEntry[] {
  const saved = read<LogEntry[]>(LOG_KEY);
  return Array.isArray(saved) ? saved : [];
}

export function appendLog(entries: LogEntry[]): LogEntry[] {
  if (!entries.length) return loadLog();
  const next = [...entries, ...loadLog()].slice(0, LOG_LIMIT);
  write(LOG_KEY, next);
  return next;
}

export function clearLog() {
  write(LOG_KEY, []);
}

/** Last known decision per symbol, derived from the log (newest entry wins). */
export function lastDecisions(log: LogEntry[]): Record<string, Decision> {
  const out: Record<string, Decision> = {};
  for (const entry of [...log].reverse()) out[entry.symbol] = entry.to;
  return out;
}

export function notifyBrowser(title: string, body: string) {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(title, { body });
    }
  } catch {
    // Notifications are best-effort.
  }
}
