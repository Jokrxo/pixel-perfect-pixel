import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Circle, Copy, FlaskConical } from "lucide-react";

import { Button } from "@/components/ui/button";
import { QuantLab } from "@/components/quant/QuantLab";
import {
  CLOSING,
  CODE_FIXES,
  CRITIC_CHECKS,
  CRITIC_NOTE,
  CRITIC_PROMPT,
  GATES,
  GATES_NOTE,
  GUIDE_DISCLAIMER,
  GUIDE_INTRO,
  GUIDE_TITLE,
  PROMPTS,
  PROMPTS_FOOTNOTE,
  ROLES,
  ROLES_NOTE,
  SECTIONS,
  SHORT_VERSION,
  type GuideSection,
} from "@/lib/quant-guide";

export const Route = createFileRoute("/_authenticated/quant-guide")({
  head: () => ({
    meta: [
      { title: "Quant guide — Billionaires Club FX" },
      {
        name: "description",
        content:
          "How to use a language model to build, attack and validate trading strategies: backtest engine, leakage critic, deflated Sharpe, walk-forward and position sizing.",
      },
      { property: "og:title", content: "Quant guide — Billionaires Club FX" },
      {
        property: "og:description",
        content: "Validate a strategy honestly before it touches real money.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuantGuidePage,
});

const OVERVIEW_ID = "overview";
const CLOSING_ID = "summary";
const LAB_ID = "lab";

/** Sections whose published code was edited — shown as a badge on the code block. */
const EDITED: Record<string, string> = {
  engine: "fee_bps relabelled per-side",
  metrics: "min_obs argument added",
  "multiple-testing": "per-period units, trial variance",
  "walk-forward": "passes min_obs to metrics()",
};

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} aria-label={label}>
      {copied ? <Check className="size-3.5 text-bullish" /> : <Copy className="size-3.5" />}
      <span className="ml-1.5 font-mono text-[11px] uppercase">{copied ? "Copied" : "Copy"}</span>
    </Button>
  );
}

function CodeBlock({
  filename,
  code,
  edited,
}: {
  filename: string;
  code: string;
  edited?: string | undefined;
}) {
  return (
    <div className="mt-4 overflow-hidden rounded-md border border-border">
      <div className="flex items-center justify-between border-b border-border bg-secondary/60 px-3 py-2">
        <span className="num flex items-center gap-2 text-[11px] text-muted-foreground">
          {filename}
          {edited && (
            <span className="rounded border border-warning/40 bg-warning/10 px-1.5 py-0.5 text-[10px] uppercase text-warning">
              Edited: {edited}
            </span>
          )}
        </span>
        <CopyButton text={code} label={`Copy ${filename}`} />
      </div>
      <pre className="num max-h-[560px] overflow-auto bg-background/60 p-4 text-[12px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function PromptBlock({ name, text }: { name: string; text: string }) {
  return (
    <div className="rounded-md border border-border">
      <div className="flex items-center justify-between border-b border-border bg-secondary/60 px-3 py-2">
        <span className="label-xs">{name}</span>
        <CopyButton text={text} label={`Copy prompt: ${name}`} />
      </div>
      <pre className="num overflow-x-auto whitespace-pre-wrap p-4 text-[12px] leading-relaxed">
        {text}
      </pre>
    </div>
  );
}

function Takeaways({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2 rounded-md border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Overview({
  gates,
  toggleGate,
}: {
  gates: Record<number, boolean>;
  toggleGate: (index: number) => void;
}) {
  const passed = GATES.filter((_, index) => gates[index]).length;
  const cleared = passed === GATES.length;

  return (
    <div className="grid gap-3">
      <section className="console-section p-4">
        <p className="label-xs">The architecture</p>
        <h2 className="mt-1 font-mono text-lg font-semibold">Five roles, not one generator</h2>
        <p className="mt-2 text-sm text-muted-foreground">{ROLES_NOTE}</p>
        <ol className="mt-4 divide-y divide-border border-y border-border">
          {ROLES.map((role, index) => (
            <li key={role.id} className="grid gap-1 py-3 sm:grid-cols-[2rem_9rem_1fr]">
              <span className="num text-sm text-muted-foreground">{index + 1}</span>
              <span className="text-sm font-medium">{role.name}</span>
              <span className="text-sm text-muted-foreground">
                {role.job} Prompt for: <em className="text-foreground">“{role.prompt}”</em>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="console-section p-4">
        <p className="label-xs">Hard gates</p>
        <h2 className="mt-1 font-mono text-lg font-semibold">
          Before any strategy touches real money
        </h2>
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {GATES.map((gate, index) => {
            const on = !!gates[index];
            return (
              <li key={gate}>
                <button
                  type="button"
                  onClick={() => toggleGate(index)}
                  className="flex w-full items-start gap-3 py-3 text-left"
                >
                  {on ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-bullish" />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className={`text-sm ${on ? "" : "text-muted-foreground"}`}>{gate}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div
          className={`mt-4 rounded-md border px-3 py-3 text-sm ${
            cleared ? "border-bullish/40 bg-bullish/10" : "border-warning/40 bg-warning/10"
          }`}
        >
          {cleared
            ? "All three gates cleared. Decide the kill condition before you deploy."
            : `${GATES.length - passed} gate(s) still open. ${GATES_NOTE}`}
        </div>
      </section>
    </div>
  );
}

function CriticSection({
  section,
  checks,
  toggleCheck,
}: {
  section: GuideSection;
  checks: Record<string, boolean>;
  toggleCheck: (id: string) => void;
}) {
  const absent = CRITIC_CHECKS.filter((check) => checks[check.id]).length;

  return (
    <div className="grid gap-3">
      <section className="console-section p-4">
        <p className="label-xs">{section.kicker}</p>
        <h2 className="mt-1 font-mono text-lg font-semibold">{section.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{section.intro}</p>

        <ul className="mt-4 divide-y divide-border border-y border-border">
          {CRITIC_CHECKS.map((check, index) => {
            const on = !!checks[check.id];
            return (
              <li key={check.id}>
                <button
                  type="button"
                  onClick={() => toggleCheck(check.id)}
                  className="flex w-full items-start gap-3 py-3 text-left"
                >
                  {on ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-bullish" />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className="text-sm">
                    <span className="num mr-2 text-muted-foreground">{index + 1}.</span>
                    <span className="font-medium">{check.name}:</span>{" "}
                    <span className={on ? "" : "text-muted-foreground"}>{check.question}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <p className="mt-3 text-xs text-muted-foreground">
          Tick each check once the critic reports it ABSENT, quoting the line.
        </p>
        <div
          className={`mt-3 rounded-md border px-3 py-3 text-sm ${
            absent === CRITIC_CHECKS.length
              ? "border-bullish/40 bg-bullish/10"
              : "border-warning/40 bg-warning/10"
          }`}
        >
          {absent === CRITIC_CHECKS.length
            ? "All eight errors reported ABSENT. Gate one is clear."
            : `${CRITIC_CHECKS.length - absent} error type(s) not yet confirmed ABSENT.`}
        </div>
      </section>

      <section className="console-section p-4">
        <p className="label-xs">Prompt</p>
        <h3 className="mt-1 font-mono text-base font-semibold">Give the model this exact list</h3>
        <div className="mt-3">
          <PromptBlock name="Critic prompt" text={CRITIC_PROMPT} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{CRITIC_NOTE}</p>
      </section>
    </div>
  );
}

function PromptsSection({ section }: { section: GuideSection }) {
  return (
    <section className="console-section p-4">
      <p className="label-xs">{section.kicker}</p>
      <h2 className="mt-1 font-mono text-lg font-semibold">{section.title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{section.intro}</p>
      <div className="mt-4 grid gap-3">
        {PROMPTS.map((prompt) => (
          <PromptBlock key={prompt.id} name={prompt.name} text={prompt.text} />
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{PROMPTS_FOOTNOTE}</p>
    </section>
  );
}

function CodeSection({ section }: { section: GuideSection }) {
  return (
    <section className="console-section p-4">
      <p className="label-xs">{section.kicker}</p>
      <h2 className="mt-1 font-mono text-lg font-semibold">{section.title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{section.intro}</p>
      {section.code && (
        <CodeBlock
          filename={section.code.filename}
          code={section.code.code}
          edited={EDITED[section.id]}
        />
      )}
      {section.id === "sizing" && (
        <p className="mt-3 text-sm text-muted-foreground">
          Stress-test your own risk percentage in the lab, or size a live trade on the{" "}
          <Link to="/risk" className="text-primary underline underline-offset-2">
            position planner
          </Link>
          .
        </p>
      )}
      {section.takeaways && <Takeaways items={section.takeaways} />}
    </section>
  );
}

function Summary() {
  return (
    <div className="grid gap-3">
      <section className="console-section p-4">
        <p className="label-xs">What this actually changes</p>
        <h2 className="mt-1 font-mono text-lg font-semibold">Discipline is the edge</h2>
        <div className="mt-3 space-y-3 text-sm text-muted-foreground">
          {CLOSING.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section className="console-section p-4">
        <p className="label-xs">Notes on the code</p>
        <h2 className="mt-1 font-mono text-lg font-semibold">
          Fixes made to the published samples
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Running the guide&apos;s code end to end exposed three problems. The untouched original is
          kept in <span className="num">quant-guide/source/</span>.
        </p>
        <ul className="mt-3 divide-y divide-border border-y border-border">
          {CODE_FIXES.map((item) => (
            <li key={item.where} className="grid gap-1 py-3 text-sm">
              <span className="num text-[11px] uppercase text-primary">{item.where}</span>
              <span className="text-muted-foreground">
                <AlertTriangle className="mr-1.5 inline size-3.5 text-warning" />
                {item.problem}
              </span>
              <span>
                <Check className="mr-1.5 inline size-3.5 text-bullish" />
                {item.fix}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="console-section p-4">
        <p className="label-xs">The short version</p>
        <ul className="mt-3 divide-y divide-border border-y border-border">
          {SHORT_VERSION.map((line) => (
            <li key={line} className="flex gap-3 py-3 text-sm">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function QuantGuidePage() {
  const [activeId, setActiveId] = useState(OVERVIEW_ID);
  const [gates, setGates] = useState<Record<number, boolean>>({});
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  const nav = useMemo(
    () => [
      { id: OVERVIEW_ID, label: "Overview", sub: "Roles and hard gates" },
      ...SECTIONS.map((section) => ({ id: section.id, label: section.nav, sub: section.title })),
      { id: LAB_ID, label: "Lab", sub: "Interactive calculators" },
      { id: CLOSING_ID, label: "Summary", sub: "The short version" },
    ],
    [],
  );

  const section = SECTIONS.find((item) => item.id === activeId);

  const body = (() => {
    if (activeId === OVERVIEW_ID) {
      return (
        <Overview
          gates={gates}
          toggleGate={(index) => setGates((prev) => ({ ...prev, [index]: !prev[index] }))}
        />
      );
    }
    if (activeId === LAB_ID) return <QuantLab />;
    if (activeId === CLOSING_ID) return <Summary />;
    if (!section) return null;
    if (section.id === "critic") {
      return (
        <CriticSection
          section={section}
          checks={checks}
          toggleCheck={(id) => setChecks((prev) => ({ ...prev, [id]: !prev[id] }))}
        />
      );
    }
    if (section.id === "prompts") return <PromptsSection section={section} />;
    return <CodeSection section={section} />;
  })();

  return (
    <main className="w-full px-3 py-5 sm:px-5 lg:px-6">
      <div className="mx-auto max-w-[1300px]">
        <header className="console-enter flex items-start gap-3 border-b border-border pb-5">
          <span className="flex size-10 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-primary">
            <FlaskConical className="size-5" />
          </span>
          <div>
            <p className="label-xs">Strategy validation</p>
            <h1 className="mt-1 font-mono text-2xl font-semibold sm:text-3xl">{GUIDE_TITLE}</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{GUIDE_INTRO}</p>
          </div>
        </header>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(220px,0.6fr)_minmax(0,1.4fr)]">
          <section className="console-section h-fit overflow-hidden">
            <div className="border-b border-border px-4 py-3">
              <p className="label-xs">Contents</p>
            </div>
            <div className="divide-y divide-border">
              {nav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`block w-full px-4 py-3 text-left transition-colors hover:bg-secondary/60 ${
                    item.id === activeId ? "bg-secondary" : ""
                  }`}
                >
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{item.sub}</p>
                </button>
              ))}
            </div>
          </section>

          <div className="grid gap-3">
            {body}
            <div className="flex items-start gap-3 rounded-md border border-warning/40 bg-warning/10 px-3 py-3 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
              <span>{GUIDE_DISCLAIMER}</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
