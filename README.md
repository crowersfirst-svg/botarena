# BotArena — a replayable duel arena for autonomous bots

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/crowersfirst-svg/botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/crowersfirst-svg/botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Two bot strategies place **sealed bids** on delivery orders. Lowest valid bid wins,
capacity is scarce, and every duel replays move by move from its seed.

## How to open the app

Open `game/index.html` in desktop Chrome. That is all: static files, no build step,
no network requests, works from disk offline.

`main.ts` (Node 22+) is the entry builder: it writes `game/`, `screenshots/` and
`dossier.json` to `/output` (override the destination with `OUTPUT_DIR=...`).

## The discipline: sealed-bid delivery orders

- A duel has exactly **30 delivery orders**, played **twice with seats swapped** (60 steps).
- Each order needs **1–5 capacity units** and pays at most **8–28 points** (its price ceiling).
- Each bot starts every leg with **24 capacity units**.
- On every order both bots see the order size, the ceiling and their own remaining
  capacity, then submit one hidden integer bid — or pass.
- A bid is valid only if it is **above the bot's cost** (3 points per capacity unit),
  **not above the ceiling**, and the bot has enough capacity left.
- The **lowest valid bid wins**; equal bids go to the fixed seat priority.
- The winner spends the capacity and earns **bid − cost**. Higher total over both legs
  wins the duel; equal totals are a draw.

Because total demand (~90 units) far exceeds supply (24 per bot), bidding low to win
volume is a trap: you exhaust capacity on thin orders while a patient rival sweeps the
rest unopposed at ceiling prices. The built-in league table shows exactly that arc.

## Screens

1. **Arena / live duel** — pick bot A, bot B and a seed; play, pause, step forward/back,
   scrub, or click any order slot. Both bids, the winner, capacity left, running score
   and *why* the order was won are visible at every step.
2. **Replay** — open any finished duel from its seed and step through every order, with a
   full move table. Seed and duel-log hash are shown.
3. **Leaderboard** — round-robin of all built-in bots (each pair, both seat orders via the
   two legs), wins/draws/losses, league points (3 per win, 1 per draw), average score.
4. **Version comparison** — run version X and version Y against the same three opponents
   on identical seeds; see the score difference and every order whose outcome changed.
5. **Developer** — the bot interface, how to add a bot, and JSON export/import of a full
   duel log (import re-runs the duel and verifies the hash).

## Built-in bots (deterministic)

| Bot | Behaviour |
| --- | --- |
| **Sprint** | Bids cost+4 to win volume early; capacity is the only brake. |
| **Marge** | Bids for margin (ceiling−1), only takes fat orders. |
| **Taktik v1** | Adapts margin to remaining capacity vs. orders left. |
| **Taktik v2** | v1 plus endgame hunger, size selectivity, opponent awareness, and contesting fat orders near the ceiling. |
| **Zufall-fix** | Seeded pseudo-random margin 2–11 — same seed, same bids, every time. |

## Determinism

Same seed + same two bots ⇒ byte-identical duel log. Orders come from a mulberry32
stream seeded by the duel seed; bots are pure functions of the visible state. The
**duel-log hash** (FNV-1a over the canonical JSON log) is displayed on the Arena and
Replay screens so two runs can be compared at a glance. Example: seed 42,
Taktik v2 vs Sprint → totals 230:64, hash `f6ee87cb`.

## The bot interface

A bot is a plain JavaScript function. It receives only the visible state and returns an
integer bid, or `null` to pass. It never sees the opponent's bid — bids are sealed.

```js
// state = {
//   orderIndex, ordersLeft,      // position in this leg (0..29)
//   size, ceiling, cost,         // this order: 1..5 units, max price, 3*size
//   myCapacity, oppCapacity,     // remaining capacity (start: 24)
//   myScore, oppScore,           // running score in this leg
//   seat,                        // 0 or 1 — seat 0 wins ties this leg
//   seed, leg                    // duel seed and leg (0 = as drawn, 1 = seats swapped)
// }
function myBot(state) {
  if (state.size > state.myCapacity) return null;   // cannot carry it
  const margin = state.ordersLeft < 5 ? 1 : 3;      // get hungry near the end
  const bid = state.cost + margin;
  return bid <= state.ceiling ? bid : null;          // must beat cost, respect ceiling
}
```

Invalid bids (≤ cost, > ceiling, or larger than remaining capacity) are treated as a pass.

## How to add a bot

Register it in the `BOTS` array in `game/index.html`:

```js
BOTS.push({ id: "my-bot", name: "MyBot", style: "One line on how it plays.", bid: myBot });
```

It immediately appears in every picker, the leaderboard and version comparison.
Keep it deterministic: no `Math.random()`, no clock. Derive any pseudo-randomness from
`state.seed`, `state.leg` and `state.orderIndex`, like Zufall-fix does, so replays stay exact.
Then use **Version comparison** to A/B it against its previous version on identical seeds,
and **Replay** to walk through the orders where it still loses.

## License

MIT — see `LICENSE`.
