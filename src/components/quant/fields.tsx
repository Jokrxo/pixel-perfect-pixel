import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NumField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  return (
    <div className="grid gap-2">
      <Label className="label-xs">{label}</Label>
      <Input
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="font-mono text-xs"
      />
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ResultRow({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`num text-sm ${emphasis ? "font-semibold text-primary" : ""}`}>{value}</span>
    </div>
  );
}

export function Verdict({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`mt-3 rounded-md border px-3 py-3 text-sm ${
        ok ? "border-bullish/40 bg-bullish/10" : "border-warning/40 bg-warning/10"
      }`}
    >
      {children}
    </div>
  );
}
