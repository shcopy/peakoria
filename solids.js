// Solid objects on the ground plane. The hiker is a circle that cannot overlap them.
export const BODY = 0.36;
const CELL = 6,
  CORRIDOR = 1.25;
export function createSolids(pathX) {
  const cells = new Map();
  const put = (o, reach) => {
    for (
      let k = Math.floor((o.z - reach) / CELL);
      k <= Math.floor((o.z + reach) / CELL);
      k++
    ) {
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(o);
    }
  };
  // Returns the push needed to leave a solid, or null when clear of it.
  function overlap(o, x, z) {
    if (o.hw) {
      const dx = x - o.x,
        dz = z - o.z,
        px = o.hw + BODY - Math.abs(dx),
        pz = o.hd + BODY - Math.abs(dz);
      if (px <= 0 || pz <= 0) return null;
      return px < pz
        ? { x: Math.sign(dx) || 1, z: 0, depth: px }
        : { x: 0, z: Math.sign(dz) || 1, depth: pz };
    }
    const dx = x - o.x,
      dz = z - o.z,
      d = Math.hypot(dx, dz),
      depth = o.r + BODY - d;
    if (depth <= 0) return null;
    // Two hikers on one spot part in opposite directions.
    if (d < 1e-3) return { x: o.nudge ?? 1, z: 0, depth };
    return { x: dx / d, z: dz / d, depth };
  }
  const blocks = (o, jump) =>
    jump < (o.top ?? Infinity) && (!o.when || o.when());
  return {
    // Scenery never narrows the middle of the trail.
    add(x, z, r, options = {}) {
      const room = Math.abs(x - pathX(z)) - CORRIDOR - BODY;
      r = Math.min(r, room);
      if (r > 0.04) put({ x, z, r, ...options }, r + BODY);
    },
    box: (x, z, hw, hd) => put({ x, z, hw, hd }, hd + BODY),
    // An obstacle meant to sit on the course itself, so it is never trimmed.
    block: (x, z, r) => put({ x, z, r }, r + BODY),
    near: (z) => cells.get(Math.floor(z / CELL)) ?? [],
    // Moves in short steps, so a slow frame cannot tunnel through a trunk.
    move(body, dx, dz, jump, others, dt) {
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
      const started = new Set();
      const list = () =>
        [...(cells.get(Math.floor(body.z / CELL)) ?? []), ...others].filter(
          (o) => blocks(o, jump),
        );
      for (const o of list()) if (overlap(o, body.x, body.z)) started.add(o);
      let hit = false;
      for (let i = 0; i < steps; i++) {
        body.x += dx / steps;
        body.z += dz / steps;
        for (let pass = 0; pass < 3; pass++) {
          let clear = true;
          for (const o of list()) {
            const p = overlap(o, body.x, body.z);
            if (!p) continue;
            clear = false;
            hit = true;
            // Someone already inside is eased out instead of being snapped.
            const gentle = started.has(o);
            if (gentle && pass) continue;
            const push = gentle ? Math.min(p.depth, (4 * dt) / steps) : p.depth;
            body.x += p.x * (push + 1e-4);
            body.z += p.z * (push + 1e-4);
          }
          if (clear) break;
        }
      }
      return hit;
    },
    overlaps: (x, z, others = []) =>
      [...(cells.get(Math.floor(z / CELL)) ?? []), ...others].some(
        (o) => blocks(o, 0) && overlap(o, x, z),
      ),
  };
}
