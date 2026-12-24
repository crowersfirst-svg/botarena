// BotArena entry builder (Node 22+).
// Writes game/, screenshots/ and dossier.json to /output (override with OUTPUT_DIR).
// Screenshots are deterministic SVG renders computed from the same engine that
// ships in game/index.html, so seed + duel-log hash in them match the live app.
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here: string = dirname(fileURLToPath(import.meta.url));
const out: string = process.env.OUTPUT_DIR ?? "/output";
mkdirSync(join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });

const html: string = readFileSync(join(here, "game", "index.html"), "utf8");
copyFileSync(join(here, "game", "index.html"), join(out, "game", "index.html"));

// Load the pure engine out of the shipped page so previews use real numbers.
const coreMatch: RegExpMatchArray | null = html.match(/<script id="core">([\s\S]*?)<\/script>/);
if (!coreMatch) throw new Error("core engine script not found in game/index.html");
const engine: any = new Function(
  coreMatch[1] + "\nreturn { BOTS, runDuel, roundRobin, compareVersions };"
)();

const esc = (s: unknown): string =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function svg(title: string, lines: string[]): string {
  const body: string = lines
    .map((l: string, i: number) =>
      `<text x="48" y="${150 + i * 42}" font-family="monospace" font-size="26" fill="#e8ecf8">${esc(l)}</text>`)
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
<rect width="1280" height="800" fill="#0b0f1a"/>
<rect x="24" y="24" width="1232" height="752" rx="18" fill="#131a2e" stroke="#2a3560"/>
<text x="48" y="92" font-family="sans-serif" font-size="44" font-weight="bold" fill="#ffb020">${esc(title)}</text>
${body}
</svg>\n`;
}

const duel: any = engine.runDuel("taktik-v2", "sprint", 42);
const mid: any = duel.steps[13];
const shots: Record<string, string> = {
  "1-arena-live.svg": svg("BotArena — live duel", [
    `Seed ${duel.seed} · duel-log hash ${duel.hash}`,
    `Taktik v2 vs Sprint — leg ${mid.leg + 1}, order ${mid.index + 1}/30`,
    `Order: ${mid.size} units, ceiling ${mid.ceiling} pts, cost ${mid.cost} pts`,
    `Bids: Taktik v2 ${mid.bids[0] ?? "pass"} · Sprint ${mid.bids[1] ?? "pass"}`,
    `Why: ${mid.reason}`,
    `Score so far (leg): ${mid.scoreAfter[0]} : ${mid.scoreAfter[1]}`,
    `Final totals: ${duel.totals[0]} : ${duel.totals[1]}`,
  ]),
  "2-replay.svg": svg("BotArena — replay", [
    `Seed ${duel.seed} · duel-log hash ${duel.hash}`,
    ...duel.steps.slice(17, 27).map((s: any) =>
      `Leg ${s.leg + 1} #${s.index + 1} size ${s.size} ceil ${s.ceiling} bids ${s.bids[0] ?? "pass"}/${s.bids[1] ?? "pass"} -> ${s.winner === -1 ? "unfilled" : s.winner === 0 ? "Taktik v2" : "Sprint"} (+${s.profit})`),
  ]),
  "3-leaderboard.svg": svg("BotArena — leaderboard", [
    "Round-robin, 12 seeds per pairing, 3 pts/win, 1 pt/draw",
    ...engine.roundRobin(1000, 12).map((r: any, i: number) =>
      `${i + 1}. ${r.name}  ${r.w}W ${r.d}D ${r.l}L  ${r.pts} pts  avg ${(r.score / r.duels).toFixed(1)}`),
  ]),
  "4-version-comparison.svg": (() => {
    const c: any = engine.compareVersions("taktik-v1", "taktik-v2", 777, 6);
    return svg("BotArena — version comparison", [
      `Taktik v1 vs Taktik v2, same 3 opponents, seeds 777..782`,
      ...c.rows.map((r: any) => `vs ${r.opponent}: v1 ${r.scoreX} · v2 ${r.scoreY} · delta ${r.diff >= 0 ? "+" : ""}${r.diff}`),
      `Totals: v1 ${c.totX} · v2 ${c.totY} · ${c.changed.length} orders changed outcome`,
    ]);
  })(),
};
for (const [name, content] of Object.entries(shots)) {
  writeFileSync(join(out, "screenshots", name), content);
}

const dossier: Record<string, unknown> = {
  title: "BotArena: a replayable duel arena for autonomous bots",
  summary:
    "Static browser app where two bot strategies place sealed bids on 30 delivery orders, " +
    "played twice with seats swapped. Deterministic seeded engine, move-by-move replay with " +
    "duel-log hash, round-robin leaderboard, version comparison on identical seeds, " +
    "developer page with bot interface and JSON duel-log export/import.",
  howToRun: "Open game/index.html in desktop Chrome. No build step, no network requests.",
  screens: ["Arena / live duel", "Replay", "Leaderboard", "Version comparison", "Developer"],
  bots: engine.BOTS.map((b: any) => ({ id: b.id, name: b.name, style: b.style })),
  determinism:
    "mulberry32 order stream + pure bot functions; FNV-1a hash of the canonical duel log " +
    "shown on Arena and Replay screens (seed 42 example hash " + duel.hash + ").",
  screenshots: Object.keys(shots).map((n: string) => "screenshots/" + n),
  license: "MIT",
};
writeFileSync(join(out, "dossier.json"), JSON.stringify(dossier, null, 2) + "\n");
console.log("BotArena entry written to " + out + " (game/, screenshots/, dossier.json)");
