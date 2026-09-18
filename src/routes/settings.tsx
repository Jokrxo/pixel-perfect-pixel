import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

const STORAGE_KEY = "ict-companion-settings";

const defaultSettings = {
  serviceUrl: "http://127.0.0.1:8000",
  newsWindowMinutes: 60,
  mt5Path: "",
  mt5Login: "",
  mt5Password: "",
  mt5Server: "",
  telegramToken: "",
  telegramChatId: "",
};

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
  head: () => ({
    meta: [
      { title: "ICT Companion — Settings" },
      {
        name: "description",
        content: "Configure the local service connection, MT5 settings, and basic companion alerts.",
      },
      { property: "og:title", content: "ICT Companion — Settings" },
      { property: "og:description", content: "Configure the local ICT service, MT5 connection, and companion alerts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function SettingsPage() {
  const [settings, setSettings] = useState(defaultSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as typeof defaultSettings;
      setSettings({ ...defaultSettings, ...parsed });
    } catch {
      // ignore invalid saved data
    }
  }, []);

  const updateField = (field: keyof typeof defaultSettings, value: string | number) => {
    setSettings((current) => ({ ...current, [field]: value }));
    setSaved(false);
  };

  const save = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    setSaved(true);
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="label-xs">Settings</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Companion configuration</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/"
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            Dashboard
          </Link>
          <Link
            to="/news"
            className="rounded-md border border-border bg-secondary px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-foreground transition-colors hover:bg-accent"
          >
            News
          </Link>
        </div>
      </header>

      <section className="panel mt-8 p-5 sm:p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <Field
            label="Service URL"
            value={settings.serviceUrl}
            onChange={(value) => updateField("serviceUrl", value)}
            placeholder="http://127.0.0.1:8000"
          />

          <Field
            label="News window (minutes)"
            type="number"
            value={String(settings.newsWindowMinutes)}
            onChange={(value) => updateField("newsWindowMinutes", Number(value || 60))}
          />

          <Field
            label="MT5 Login"
            value={settings.mt5Login}
            onChange={(value) => updateField("mt5Login", value)}
            placeholder="0"
          />

          <Field
            label="MT5 Server"
            value={settings.mt5Server}
            onChange={(value) => updateField("mt5Server", value)}
            placeholder="MetaQuotes-Demo"
          />

          <Field
            label="MT5 Path"
            value={settings.mt5Path}
            onChange={(value) => updateField("mt5Path", value)}
            placeholder="C:/Program Files/MetaTrader 5"
          />

          <Field
            label="MT5 Password"
            value={settings.mt5Password}
            onChange={(value) => updateField("mt5Password", value)}
            placeholder="••••••"
          />

          <Field
            label="Telegram Token"
            value={settings.telegramToken}
            onChange={(value) => updateField("telegramToken", value)}
            placeholder="123456:ABCDEF"
          />

          <Field
            label="Telegram Chat ID"
            value={settings.telegramChatId}
            onChange={(value) => updateField("telegramChatId", value)}
            placeholder="-1001234567890"
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            onClick={save}
            className="rounded-md bg-primary px-4 py-2 font-mono text-xs uppercase tracking-[0.2em] text-primary-foreground transition-opacity hover:opacity-90"
          >
            Save settings
          </button>
          {saved && <span className="text-sm text-bullish">Saved locally in this browser.</span>}
        </div>
      </section>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="label-xs">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-ring"
      />
    </label>
  );
}
