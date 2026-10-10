/**
 * Content of "Claude Trading Guide" — a workflow for using a language model to
 * build, attack and validate trading strategies without fooling yourself.
 * Code samples are illustrative; test them before risking capital.
 */

export type GuideCode = {
  language: "python";
  filename: string;
  code: string;
};

export type GuideSection = {
  id: string;
  nav: string;
  title: string;
  kicker: string;
  intro: string;
  code?: GuideCode;
  takeaways?: string[];
};

export const GUIDE_TITLE = "Claude Trading Guide";

export const GUIDE_INTRO =
  "Backtest engine. Leakage detection. Multiple-testing correction. Walk-forward validation. Position sizing. Five years ago that list was a hedge fund job description. Today it's one evening and a language model. But the tool cuts both ways — it removed the skill barrier without removing the discipline barrier, and now that ideas are free, discipline is the entire edge. Here's how to build both halves.";

export const GUIDE_DISCLAIMER =
  "DYOR. Nothing here is financial advice. All code is illustrative — test it yourself before risking capital.";

export type Role = { id: string; name: string; job: string; prompt: string };

export const ROLES: Role[] = [
  {
    id: "hypothesis",
    name: "Hypothesis",
    job: "Proposes an idea with a stated economic reason.",
    prompt: "Give me a mechanism, not a pattern.",
  },
  {
    id: "code",
    name: "Code",
    job: "Writes the vectorized backtest.",
    prompt: "Shift signals. Include costs. No loops.",
  },
  {
    id: "critic",
    name: "Critic",
    job: "Attacks the code for look-ahead bias and leakage.",
    prompt: "Find every way this backtest lies.",
  },
  {
    id: "statistician",
    name: "Statistician",
    job: "Corrects for how many things you've tried.",
    prompt: "Deflate the Sharpe for N trials.",
  },
  {
    id: "risk",
    name: "Risk",
    job: "Sizes it so being wrong doesn't end the account.",
    prompt: "Size for the path, not the destination.",
  },
];

export const ROLES_NOTE =
  "The mistake is treating the model as a strategy generator. It isn't. It's five different roles, and the generator is the least important one.";

export const GATES: string[] = [
  "The critic finds no leakage",
  "The deflated Sharpe clears the multiple-testing bar",
  "Out-of-sample performance survives walk-forward",
];

export const GATES_NOTE = "Skip any gate and you've built a very fast way to lose money.";

export const CRITIC_CHECKS: { id: string; name: string; question: string }[] = [
  {
    id: "look-ahead",
    name: "Look-ahead",
    question: "Is the signal shifted before becoming a position?",
  },
  {
    id: "survivorship",
    name: "Survivorship",
    question: "Does the asset list include delisted tickers?",
  },
  {
    id: "repainting",
    name: "Repainting",
    question:
      "Does any indicator use future data (centered moving averages, zigzag, unshifted resample)?",
  },
  { id: "costs", name: "Costs", question: "Are fees AND slippage applied on turnover?" },
  {
    id: "fill",
    name: "Fill assumption",
    question: "Does it assume execution at a price that was never actually available?",
  },
  {
    id: "fitting",
    name: "Parameter fitting",
    question: "How many parameters, and were they chosen by looking at the whole dataset?",
  },
  {
    id: "sample",
    name: "Sample",
    question: "Does the test period contain both a bull and a bear regime?",
  },
  {
    id: "alignment",
    name: "Data alignment",
    question: "Are all series on the same timezone and bar-close convention?",
  },
];

export const CRITIC_PROMPT = `Review this backtest for the following errors. For each one,
state PRESENT or ABSENT and quote the line.

1. Look-ahead: is the signal shifted before becoming a position?
2. Survivorship: does the asset list include delisted tickers?
3. Repainting: does any indicator use future data (centered
   moving averages, zigzag, unshifted resample)?
4. Costs: are fees AND slippage applied on turnover?
5. Fill assumption: does it assume execution at a price that
   was never actually available?
6. Parameter fitting: how many parameters, and were they
   chosen by looking at the whole dataset?
7. Sample: does the test period contain both a bull and a
   bear regime?
8. Data alignment: are all series on the same timezone and
   bar-close convention?

Do not summarize. Quote lines.`;

export const CRITIC_NOTE =
  "The last instruction matters. Without it you get reassurance instead of review.";

export const PROMPTS: { id: string; name: string; text: string }[] = [
  {
    id: "hypothesis",
    name: "Hypothesis, not pattern",
    text: `Propose a testable trading hypothesis for BTC on the 4H
timeframe. State the ECONOMIC MECHANISM — who is on the
other side and why they lose. If you cannot name the
counterparty, the idea is a pattern, not an edge.
Then write the exact entry, exit, and invalidation rules.`,
  },
  {
    id: "adversarial",
    name: "Adversarial review",
    text: `You are a quant risk manager whose job is to reject this
strategy. Find every reason it would fail in live trading
that a backtest cannot show. Be specific and hostile.
Assume the author is fooling themselves.`,
  },
  {
    id: "regime",
    name: "Regime split",
    text: `Split this backtest into bull, bear, and chop regimes using
a 200-period moving average. Report metrics per regime.
If the edge exists in only one regime, say so directly.`,
  },
  {
    id: "accounting",
    name: "Honest accounting",
    text: `I have tested N variations of this idea. Compute the
deflated Sharpe ratio for the best result. Tell me plainly
whether this is distinguishable from noise.`,
  },
];

export const PROMPTS_NOTE =
  "Generic prompts produce generic garbage. These four are the ones that earn their place.";

export const PROMPTS_FOOTNOTE =
  "That last one is the one people skip. It's the only one that will ever save you money.";

export const SECTIONS: GuideSection[] = [
  {
    id: "engine",
    nav: "1. Backtest engine",
    title: "The backtest engine",
    kicker: "Step 1",
    intro:
      "If this is wrong, everything downstream is wrong. Build it once, build it correctly, never rewrite it.",
    code: {
      language: "python",
      filename: "engine.py",
      code: "import numpy as np\nimport pandas as pd\nfrom dataclasses import dataclass\n\n@dataclass\nclass Config:\n    initial_capital: float = 10_000\n    fee_bps: float = 5.0        # per-side exchange fee, charged on every unit of turnover\n    slippage_bps: float = 3.0   # crypto spreads are wider than you think\n    max_leverage: float = 1.0\n    periods_per_year: int = 365 # crypto trades 24/7\n\ndef backtest(prices: pd.Series, signal: pd.Series, cfg: Config):\n    \"\"\"\n    prices: close prices, datetime index\n    signal: target position, -1 to +1, computed from data\n            available AT that timestamp\n    \"\"\"\n    # THE MOST IMPORTANT LINE IN THIS ARTICLE.\n    # You act on the NEXT bar, not the one you just saw.\n    position = signal.shift(1).fillna(0).clip(\n        -cfg.max_leverage, cfg.max_leverage\n    )\n\n    returns = np.log(prices / prices.shift(1)).fillna(0)\n    gross = position * returns\n\n    turnover = position.diff().abs().fillna(0)\n    costs = turnover * (cfg.fee_bps + cfg.slippage_bps) / 1e4\n\n    net = gross - costs\n    equity = cfg.initial_capital * np.exp(net.cumsum())\n\n    return pd.DataFrame({\n        'position': position,\n        'gross': gross,\n        'costs': costs,\n        'net': net,\n        'equity': equity,\n    })\n",
    },
    takeaways: [
      "That shift(1) is the difference between a strategy and a fantasy. Without it you're buying at a price you only knew about after the candle closed. Every AI-generated backtest I've reviewed that showed a Sharpe above 3 was missing it.",
    ],
  },
  {
    id: "metrics",
    nav: "2. Metrics",
    title: "Metrics that don't lie",
    kicker: "Step 2",
    intro: "Return alone tells you nothing. These four tell you whether the thing is tradeable.",
    code: {
      language: "python",
      filename: "metrics.py",
      code: "def metrics(net: pd.Series, cfg: Config, min_obs: int = 100):\n    r = net.dropna()\n    if len(r) < min_obs:\n        return {'error': 'insufficient_data'}\n\n    ann_return = r.mean() * cfg.periods_per_year\n    ann_vol = r.std() * np.sqrt(cfg.periods_per_year)\n    sharpe = ann_return / ann_vol if ann_vol > 0 else 0\n\n    equity = np.exp(r.cumsum())\n    peak = equity.cummax()\n    dd = (equity - peak) / peak\n    max_dd = dd.min()\n\n    # how long you sat underwater — the number that\n    # actually decides whether you'd have held on\n    underwater = (dd < 0).astype(int)\n    longest_dd = underwater.groupby(\n        (underwater != underwater.shift()).cumsum()\n    ).sum().max()\n\n    return {\n        'sharpe': round(sharpe, 2),\n        'ann_return': round(ann_return * 100, 1),\n        'max_drawdown': round(max_dd * 100, 1),\n        'longest_dd_days': int(longest_dd),\n        'calmar': round(ann_return / abs(max_dd), 2) if max_dd else 0,\n        'n_obs': len(r),\n    }\n",
    },
    takeaways: [
      "Sharpe above 2 on daily crypto data is a red flag, not a trophy. It usually means leakage. Above 3 means it's certain.",
    ],
  },
  {
    id: "critic",
    nav: "3. Critic",
    title: "The critic: eight ways your backtest is lying",
    kicker: "Step 3",
    intro: "Give the model your code and this exact list. Do it every time.",
  },
  {
    id: "multiple-testing",
    nav: "4. Multiple testing",
    title: "Multiple testing: the part everyone skips",
    kicker: "Step 4",
    intro:
      "You tested 80 variations. One had a Sharpe of 1.8. Is it real? Almost certainly not. The expected maximum Sharpe from N random strategies grows with N. Test enough noise and the best of it looks brilliant. The correction, from Bailey and López de Prado:",
    code: {
      language: "python",
      filename: "deflated_sharpe.py",
      code: "from scipy.stats import norm\n\n\ndef deflated_sharpe(sharpe, n_trials, n_obs, skew=0.0, kurtosis=3.0,\n                    periods_per_year=365, sharpe_var=None):\n    \"\"\"\n    sharpe: annualized Sharpe of your BEST strategy\n    n_trials: how many variations you tested. Be honest.\n    n_obs: number of return observations behind that Sharpe\n    sharpe_var: variance of per-period Sharpes across your trials\n                (defaults to the pure-noise value, 1 / (n_obs - 1))\n    \"\"\"\n    euler = 0.5772156649\n\n    # the test works in per-period units, so de-annualize first\n    sr = sharpe / np.sqrt(periods_per_year)\n    var = sharpe_var if sharpe_var is not None else 1 / (n_obs - 1)\n\n    # expected max Sharpe from n_trials of pure noise\n    if n_trials < 2:\n        expected_max = 0.0\n    else:\n        expected_max = np.sqrt(var) * (\n            (1 - euler) * norm.ppf(1 - 1/n_trials)\n            + euler * norm.ppf(1 - 1/(n_trials * np.e))\n        )\n\n    denom = np.sqrt(\n        1 - skew * sr + ((kurtosis - 1) / 4) * sr**2\n    )\n    dsr = norm.cdf(\n        (sr - expected_max) * np.sqrt(n_obs - 1) / denom\n    )\n\n    return {\n        'deflated_sharpe': round(dsr, 3),\n        # reported annualized so it compares with your Sharpe\n        'expected_max_from_noise': round(expected_max * np.sqrt(periods_per_year), 2),\n        'verdict': 'PASS' if dsr > 0.95 else 'REJECT',\n    }\n",
    },
    takeaways: [
      "Run it on your best result. Most people discover their winner is indistinguishable from noise, and that discovery is worth more than any strategy they were about to trade.",
      "Count every variation you tried. Every parameter tweak is a trial. Lying to this function only works on yourself.",
    ],
  },
  {
    id: "walk-forward",
    nav: "5. Walk-forward",
    title: "Walk-forward: the only test that matters",
    kicker: "Step 5",
    intro: "One train/test split can be gotten lucky. Walk-forward can't.",
    code: {
      language: "python",
      filename: "walk_forward.py",
      code: "def walk_forward(prices, strategy_fn, cfg,\n                 train_days=180, test_days=60):\n    \"\"\"\n    strategy_fn(train_prices) -> fitted params\n    Optimize on the past, trade the future, roll forward.\n    \"\"\"\n    results = []\n    i = 0\n    while i + train_days + test_days <= len(prices):\n        train = prices.iloc[i : i + train_days]\n        test = prices.iloc[i + train_days : i + train_days + test_days]\n\n        params = strategy_fn(train)          # fit on train only\n        signal = params['signal_fn'](test)   # apply to unseen data\n        bt = backtest(test, signal, cfg)\n\n        results.append({\n            'start': test.index[0],\n            **metrics(bt['net'], cfg, min_obs=min(30, test_days)),\n        })\n        i += test_days\n\n    df = pd.DataFrame(results)\n    return {\n        'folds': df,\n        'mean_sharpe': round(df['sharpe'].mean(), 2),\n        'positive_folds': f\"{(df['sharpe'] > 0).sum()}/{len(df)}\",\n        'worst_fold': round(df['sharpe'].min(), 2),\n    }\n",
    },
    takeaways: [
      "Judge a strategy on positive_folds and worst_fold, never on the aggregate. A system that made everything in one fold and bled in the rest is a system that got lucky once.",
    ],
  },
  {
    id: "sizing",
    nav: "6. Sizing",
    title: "Sizing: where accounts actually die",
    kicker: "Step 6",
    intro:
      "Your edge can be real and still kill you. Direction is the cheap part — surviving the path to being right is the expensive one.",
    code: {
      language: "python",
      filename: "position_size.py",
      code: "def position_size(capital, entry, stop, risk_pct=0.01,\n                  max_position_pct=0.20):\n    \"\"\"\n    risk_pct: fraction of capital lost if the stop hits\n    \"\"\"\n    risk_per_unit = abs(entry - stop)\n    if risk_per_unit == 0:\n        raise ValueError('stop cannot equal entry')\n\n    units = (capital * risk_pct) / risk_per_unit\n    notional = units * entry\n\n    cap = capital * max_position_pct\n    if notional > cap:\n        units = cap / entry\n        notional = cap\n\n    return {\n        'units': round(units, 6),\n        'notional': round(notional, 2),\n        'pct_of_capital': round(notional / capital * 100, 1),\n        'loss_if_stopped': round(units * risk_per_unit, 2),\n    }\n",
    },
    takeaways: [
      "One percent risk per trade sounds timid until you model twelve losses in a row — which happens to a 45% win rate roughly once a year. At 1% you're down 11% and still trading. At 5% you're down 46% and need to double just to recover.",
    ],
  },
  {
    id: "prompts",
    nav: "7. Prompts",
    title: "The prompts that actually work",
    kicker: "Step 7",
    intro: PROMPTS_NOTE,
  },
  {
    id: "production",
    nav: "8. Production",
    title: "Production: what runs after you deploy",
    kicker: "Step 8",
    intro: "A validated strategy is not a finished strategy. It decays.",
    code: {
      language: "python",
      filename: "health_check.py",
      code: "def health_check(live_returns, backtest_metrics, window=30):\n    \"\"\"Run daily. Halt when it fires.\"\"\"\n    recent = live_returns.tail(window)\n    live_sharpe = (\n        recent.mean() / recent.std() * np.sqrt(365)\n        if recent.std() > 0 else 0\n    )\n\n    equity = np.exp(live_returns.cumsum())\n    dd = (equity.iloc[-1] - equity.cummax().iloc[-1]) / equity.cummax().iloc[-1]\n\n    alerts = []\n    if live_sharpe < backtest_metrics['sharpe'] * 0.5:\n        alerts.append('SHARPE_DECAY')\n    if dd < backtest_metrics['max_drawdown'] / 100 * 1.5:\n        alerts.append('DRAWDOWN_EXCEEDED')\n\n    return {\n        'live_sharpe': round(live_sharpe, 2),\n        'current_dd': round(dd * 100, 1),\n        'alerts': alerts,\n        'action': 'HALT' if alerts else 'CONTINUE',\n    }\n",
    },
    takeaways: [
      "Decide the kill condition before you deploy, while you're still objective. You will not be objective at the moment it triggers.",
    ],
  },
];

export const CLOSING: string[] = [
  'The bottleneck was never generating ideas. Anyone could think of "buy when RSI is oversold." The bottleneck was the discipline to test it honestly and the skill to build the test.',
  "AI removed the skill barrier. It did not remove the discipline barrier — and now that ideas are free, discipline is the entire edge.",
  "The trader who runs 200 hypotheses a week through this stack and rejects 199 of them is doing the job correctly. The one who runs 200 and trades the best-looking curve is doing something much faster and much worse than what they were doing before.",
  "Same tool. Opposite outcomes.",
];

export const SHORT_VERSION: string[] = [
  "The shift(1) is not optional. Most AI backtests are missing it.",
  "Sharpe above 2 on daily crypto data means leakage until proven otherwise.",
  "Count every variation you test. Deflate the Sharpe accordingly.",
  "Judge on the worst walk-forward fold, not the average.",
  "Size for the path. Being right and liquidated pays the same as being wrong.",
  "Decide the kill condition before deploying.",
  "Generation is free now. Validation is the job.",
];

export type CodeFix = { where: string; problem: string; fix: string };

/** Changes made to the guide's published code. Original text is kept in quant-guide/source/. */
export const CODE_FIXES: CodeFix[] = [
  {
    where: "metrics() / walk_forward()",
    problem:
      "walk_forward uses 60-day test folds, but metrics() rejects anything under 100 observations, so every fold came back empty and the run crashed with a KeyError.",
    fix: "metrics() takes a min_obs argument (default still 100); walk_forward passes min(30, test_days).",
  },
  {
    where: "deflated_sharpe()",
    problem:
      "It combined an annualized Sharpe with daily observation counts, and its expected-maximum term assumed unit variance across trials, so the test was far too lenient or too harsh depending on the inputs.",
    fix: "Works in per-period units (new periods_per_year argument) and scales the expected maximum by the trial variance (new sharpe_var argument, default 1 / (n_obs - 1)). The noise ceiling is reported annualized.",
  },
  {
    where: "Config.fee_bps",
    problem:
      "Labelled round-trip, but charged on every unit of turnover (each side), so a true round-trip fee was counted twice.",
    fix: "Relabelled per-side. Enter half your round-trip fee, or the per-side fee directly.",
  },
];
