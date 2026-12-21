// Ground hazards on the trail. Rules only, so tests can run them.
import { hazardSpots } from "./route.js";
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
export const hazards = hazardSpots;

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
    // Standing still only brings stamina back on firm, free ground.
    canRest: (time) => !kinds[inside?.kind]?.drain && time >= held,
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
