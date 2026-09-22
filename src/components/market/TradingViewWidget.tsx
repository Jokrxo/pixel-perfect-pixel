import { useEffect, useRef } from "react";

type Props = {
  /** TradingView embed script name, e.g. "advanced-chart", "technical-analysis". */
  widget: string;
  config: Record<string, unknown>;
  height?: number;
  className?: string;
};

const SCRIPT_BASE = "https://s3.tradingview.com/external-embedding/embed-widget-";

/**
 * Mounts an official TradingView embed widget. The widget renders its own
 * iframe, so values inside it are live from TradingView but not readable by
 * this app.
 */
export function TradingViewWidget({ widget, config, height = 420, className }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const serialised = JSON.stringify(config);

  useEffect(() => {
    const node = holder.current;
    if (!node) return;

    node.innerHTML = "";

    const inner = document.createElement("div");
    inner.className = "tradingview-widget-container__widget";
    inner.style.height = "100%";
    inner.style.width = "100%";
    node.appendChild(inner);

    const script = document.createElement("script");
    script.src = `${SCRIPT_BASE}${widget}.js`;
    script.type = "text/javascript";
    script.async = true;
    script.innerHTML = serialised;
    node.appendChild(script);

    return () => {
      node.innerHTML = "";
    };
  }, [widget, serialised]);

  return (
    <div
      ref={holder}
      className={className ?? "tradingview-widget-container"}
      style={{ height, width: "100%" }}
    />
  );
}
