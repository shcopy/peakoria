// A run owns the four counters. Remote peers only advertise their total.
export const rules = [
  { kind: "feed", target: "peer", label: "餵山友", points: 20 },
  { kind: "feed", target: "animal", label: "餵動物", points: 15 },
  { kind: "toss", target: "peer", label: "丟向山友", points: 10 },
  { kind: "toss", target: "animal", label: "丟向動物", points: 5 },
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
