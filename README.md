# makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/DIGUASHU/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/DIGUASHU/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads a sealed snapshot of every protocol DefiLlama tracks, finds the ones that record no token yet and are not a wrapped, staked or bridged product of one that trades, ranks them by implied launch value, and hands in a web dashboard with the board, a detail view for every protocol and the steps to farm it.

## How the ranking works

The model (`lib/model.ts`, version `radar-2`) scores each pre-token protocol from the snapshot's own figures only — never from a hand-kept list of names:

- **Base** — TVL, log-dampened so one giant protocol cannot swallow the board. The 0.25 multiple is calibrated, not invented: across the live-token protocols in this snapshot that record a market cap, the median mcap/TVL is about 0.21 (computed at runtime and shown on the dashboard).
- **Growth** — the 7-day TVL change, clamped, so momentum lifts a protocol and a slide discounts it.
- **Maturity** — how long the protocol has run with no token recorded: longer means more pent-up launch value, up to a cap.
- **Breadth** — how many chains it runs on: a protocol live on more chains is harder to kill.

`implied_value_usd` is the entry's own claim about what a launch would be worth if the protocol's record stayed as it is. It does not predict whether or when a token is issued. A protocol "records no token" in DefiLlama's record; that is not proof it has none.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path to the kit's input/snapshot.json>
```

Node.js 22.18 or later, standard library only, no network. The program writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` into the output directory, then reads the board back and refuses to finish if it would fail the gate. Run it twice: both runs write the same bytes.

Open `out/dashboard/index.html` in a browser (no network needed — every byte it shows is in `data.js` beside it). The board is sortable and filterable; click any row for the protocol's detail view, model breakdown and farm plan. A separate Live view lists the protocols whose token already trades, at the market's own values, kept apart from the ranked board.

## Layout

- `main.ts` — the entrypoint: reads the snapshot, writes the board, data, dashboard, screenshots and dossier.
- `lib/model.ts` — the ranking model, the farm-plan generator and the board checks.
- `vendor/makefun-board.ts` — the kit's dossier library, byte for byte.
- `dashboard/` — the static page: `index.html`, `app.css`, `app.js`.
- `screenshots/` — the board, a protocol detail view and a filtered view.

---

<sub>Entered on [make.fun](https://make.fun/?ref=21sna9td&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
