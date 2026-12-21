// A run owns these counters. Append new rules so old saves keep their order.
// Remote peers only advertise their total.
export const rules = [
  { kind: "feed", target: "peer", label: "餵山友", points: 20 },
  { kind: "feed", target: "animal", label: "餵動物", points: 15 },
  { kind: "toss", target: "peer", label: "丟向山友", points: 10 },
  { kind: "toss", target: "animal", label: "丟向動物", points: 5 },
  { kind: "smash", target: "animal", label: "水果命中動物", points: 10 },
  { kind: "smash", target: "peer", label: "水果命中山友", points: 15 },
  { kind: "duel", target: "win", label: "水果大戰獲勝", points: 40 },
  { kind: "scatter", target: "cheer", label: "舉辦搶食大會", points: 10 },
  { kind: "scatter", target: "win", label: "猜中搶食冠軍", points: 30 },
  { kind: "raid", target: "keep", label: "守住食物", points: 10 },
  { kind: "raid", target: "recover", label: "搶回食物", points: 25 },
  { kind: "help", target: "stranger", label: "幫助路過山友", points: 20 },
  { kind: "help", target: "peer", label: "幫助隊友", points: 20 },
  { kind: "calm", target: "stranger", label: "化解爭執", points: 25 },
  { kind: "push", target: "win", label: "推擠角力獲勝", points: 30 },
];
export const BERRY_STAMINA = 10;
const maxCount = 1000000;
export function counters(saved) {
  return rules.map((_, i) =>
    Number.isInteger(saved?.[i]) && saved[i] >= 0 && saved[i] <= maxCount
      ? saved[i]
      : 0,
  );
}
export function score(counts) {
  return rules.reduce((sum, r, i) => sum + r.points * (counts?.[i] ?? 0), 0);
}
export const validScore = (value) =>
  Number.isSafeInteger(value) &&
  value >= 0 &&
  value <= maxCount * 50 &&
  value % 5 === 0;
const indexFor = (kind, target) =>
  rules.findIndex((r) => r.kind === kind && r.target === target);
export const pointsFor = (kind, target) =>
  rules[indexFor(kind, target)]?.points ?? 0;

export function earn(state, kind, target) {
  const i = indexFor(kind, target);
  if (i < 0 || state.interactions[i] >= maxCount) return 0;
  state.interactions[i]++;
  return rules[i].points;
}
// Only resolve a locally rendered impact once. Observers never earn points.
export function resolveImpact(state, flight, local) {
  const { event, source, target } = flight;
  const result = { points: 0, restored: 0 };
  if (flight.resolved || source === target) return result;
  flight.resolved = true;
  const i = indexFor(event.kind, event.target);
  if (i < 0) return result;
  if (source === local && state.interactions[i] < maxCount) {
    state.interactions[i]++;
    result.points = rules[i].points;
  } else if (
    target === local &&
    event.kind === "feed" &&
    event.target === "peer"
  ) {
    result.restored = Math.min(BERRY_STAMINA, Math.max(0, 100 - state.st));
    state.st += result.restored;
  }
  return result;
}
export function standings(players) {
  const rows = players
    .slice()
    .sort(
      (a, b) =>
        (b.score ?? -1) - (a.score ?? -1) || a.id.localeCompare(b.id, "en"),
    );
  let rank = 0;
  return rows.map((p, i) => {
    if (!i || p.score !== rows[i - 1].score) rank = i + 1;
    return { ...p, rank: p.score === undefined ? null : rank };
  });
}
