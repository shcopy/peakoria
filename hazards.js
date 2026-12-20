// Ground hazards on the trail. Rules only, so tests can run them.
export const kinds = {
  rock: { name: "絆腳石", icon: "🪨", loss: 6, slow: 0.35, hold: 0.6 },
  trap: {
    name: "獵人陷阱",
    icon: "🪤",
    loss: 12,
    slow: 0,
    hold: 1.3,
    reset: 9,
  },
  puddle: { name: "水窪", icon: "💦", loss: 3, drain: 0, slow: 0.75 },
  mud: { name: "泥沼", icon: "🟤", loss: 2, drain: 4, slow: 0.45 },
  sand: { name: "流沙", icon: "⏳", loss: 3, drain: 7, slow: 0.4, pull: 0.2 },
};
export const FLOOR = 5;
// [kind, z, metres from the trail centre, radius]
export const hazards = [
  ["puddle", 148, 0.9, 0.9],
  ["rock", 137, -0.3, 0.55],
  ["mud", 117.5, -1, 1.2],
  ["trap", 112, 0.9, 0.8],
  ["puddle", 99, 0.2, 1.1],
  ["rock", 95, 1.3, 0.6],
  ["mud", 85, 0.8, 1.3],
  ["trap", 66, -0.2, 0.8],
  ["rock", 60, 1.2, 0.6],
  ["puddle", 31, -0.9, 1.1],
  ["mud", 26, 0.7, 1.3],
  ["trap", 4, 0.9, 0.8],
  ["rock", -5, -0.4, 0.6],
  ["sand", -26, -0.9, 1.4],
  ["rock", -42, 0.9, 0.6],
  ["trap", -57.5, 0, 0.8],
  ["sand", -97.5, 0.9, 1.4],
  ["mud", -111.5, -0.8, 1.3],
  ["trap", -129, 0.8, 0.8],
  ["sand", -134, -0.8, 1.4],
  ["rock", -163, 0.3, 0.6],
  ["puddle", -184.5, 0.9, 1],
  ["rock", -219.5, 0.2, 0.6],
  ["trap", -231.5, -0.9, 0.8],
  ["trap", -354.5, 0.2, 0.8],
  ["rock", -374, -0.9, 0.6],
].map(([kind, z, side, r], id) => ({ id, kind, z, side, r }));

export const hurt = (st, loss) => Math.min(st, Math.max(FLOOR, st - loss));

// Remembers the hazard underfoot, so an entry cost is charged once per visit.
export function createHazardWalk(pathX) {
  let inside = null,
    held = 0,
    slow = 1,
    over = null,
    lost = 0;
  const sprung = new Map();
  const spots = hazards.map((h) => ({ ...h, x: pathX(h.z) + h.side }));
  const ready = (h, time) => (sprung.get(h.id) ?? -Infinity) <= time;
  return {
    spots,
    ready,
    // Sideways offset from the trail centre that "walk along" should aim for.
    detour(z) {
      const h = spots.find(
        (h) =>
          ["mud", "sand", "trap"].includes(h.kind) &&
          z - h.z < h.r + 4.5 &&
          z - h.z > -h.r,
      );
      if (!h) return 0;
      const room = h.r + 0.45;
      return h.side > 0 ? h.side - room : h.side + room;
    },
    under: () => inside?.kind ?? "",
    reset() {
      inside = null;
      over = null;
      lost = 0;
      held = 0;
      slow = 1;
      sprung.clear();
    },
    // Changes state.st and returns the speed factor, with the hazard on entry.
    step(state, jump, time, dt) {
      const before = state.st;
      let cleared = null;
      const below = spots.find(
        (h) => Math.hypot(h.x - state.x, h.z - state.z) < h.r,
      );
      const at =
        jump > 0.3
          ? null
          : (spots.find(
              (h) => Math.hypot(h.x - state.x, h.z - state.z) < h.r,
            ) ?? null);
      let entered = null;
      if (at && at !== inside && ready(at, time)) {
        const kind = kinds[at.kind];
        entered = at;
        state.st = hurt(state.st, kind.loss);
        if (kind.hold) {
          held = time + kind.hold;
          slow = kind.slow;
        }
        if (kind.reset) sprung.set(at.id, time + kind.reset);
      }
      // A jump counts only after landing clear of the hazard underneath.
      if (jump > 0.3) {
        if (below && below !== inside && ready(below, time)) over = below;
      } else if (over) {
        if (!below) cleared = over;
        over = null;
      }
      // Keep the hazard while airborne above it, so hopping in place is no exit.
      if (jump <= 0.3) inside = at;
      const kind = at && kinds[at.kind];
      if (kind?.drain) state.st = hurt(state.st, kind.drain * dt);
      if (kind?.pull) {
        // A steady drag, always weaker than the slowest exhausted step.
        const d = Math.hypot(at.x - state.x, at.z - state.z),
          k = d > 0.05 ? Math.min(d, kind.pull * dt) / d : 0;
        state.x += (at.x - state.x) * k;
        state.z += (at.z - state.z) * k;
      }
      const speed = Math.min(
        time < held ? slow : 1,
        kind && !kind.hold ? kind.slow : 1,
      );
      // Stamina lost while staying put, collected until the caller shows it.
      if (kind?.drain && !entered) lost += before - state.st;
      const drained = () => {
        const n = lost;
        lost = 0;
        return n;
      };
      return {
        speed,
        entered,
        cleared,
        loss: entered ? before - state.st : 0,
        draining: !!kind?.drain,
        drained,
      };
    },
  };
}
