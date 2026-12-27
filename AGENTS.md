<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep analyst display calculations in a browser-safe helper and desk visuals in focused market components, so presentation never changes the signal engine.
- Render trade maps only from finite, directionally valid plan levels; label them as schematics and distinguish QQQ proxy prices from NAS100 execution prices.
- Derive account gauges only from authenticated journal records and saved risk limits; never imply broker exposure is connected.
- Keep broker integration out of the research UI; ThinkTrader is the only future target and order execution stays disabled until official authorization and explicit user activation.
- Apply the candle-age gate and role reviews to one shared signal snapshot; deterministic code, not AI commentary, controls vetoes and displayed price levels.
