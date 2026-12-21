import * as T from "three";
import { show } from "./cull.js";
import {
  vents,
  ventAt,
  VENT_RADIUS,
  zoneAt,
  SUMMIT,
  edges,
  bridges,
  iceSheets,
  MOUNTAIN,
} from "./world.js";

// Crystals along the snow field, shared with the tap-to-inspect list.
export const crystals = Array.from(
  { length: edges.snow === undefined ? 0 : 72 },
  (_, i) => ({
    z: edges.snow - 6 - i * 2.35,
    side: (i % 2 ? 1 : -1) * (4.2 + (i % 5) * 1.3),
  }),
);

// Scenery of the five upper stages. Groups are hidden when far away.
export function createEnvirons(scene, pathX, height, cube, mat, solids) {
  const parts = [];
  const at = (z) => {
    const g = new T.Group();
    scene.add(g);
    parts.push({ g, z });
    return g;
  };
  const add = (g, geo, m, x, y, z) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    return o;
  };
  const ice = mat(0x9fdcf2, {
      emissive: 0x2b6f94,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    }),
    basalt = mat(0x2d2527),
    glow = mat(0xff5a1c, { emissive: 0xff3c00, emissiveIntensity: 0.9 }),
    plank = mat(0x8f6a45),
    rope = mat(0x4b3a2c),
    marble = mat(0xd9dcf5, { emissive: 0x2b2f66, emissiveIntensity: 0.4 }),
    gold = mat(0xffd36b, { emissive: 0xc98a1c, emissiveIntensity: 0.8 });
  const shard = new T.OctahedronGeometry(1, 0),
    rock = new T.DodecahedronGeometry(1, 0);

  // Slick sheets follow the slope and lie just above the snow.
  const slick = mat(0x8fd6f4, {
    emissive: 0x2c7fa8,
    emissiveIntensity: 0.45,
    roughness: 0.08,
    flatShading: false,
  });
  for (const [from, to] of iceSheets)
    for (let z = from; z > to; z -= 2) {
      const v = [],
        g = at(z);
      for (const [dz, s] of [
        [0, -1],
        [0, 1],
        [-2, -1],
        [-2, 1],
      ]) {
        const px = pathX(z + dz) + s * 2.15;
        v.push(px, height(px, z + dz) + 0.1, z + dz);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(v, 3));
      geo.setIndex([0, 1, 2, 1, 3, 2]);
      geo.computeVertexNormals();
      add(g, geo, slick, 0, 0, 0).castShadow = false;
    }
  // Ice crystals frame the snow field without blocking the trail.
  for (const [i, { z, side }] of crystals.entries()) {
    const x = pathX(z) + side,
      g = at(z);
    solids.add(x, z + 0.3, 0.85);
    for (let k = 0; k < 3; k++) {
      const o = add(
        g,
        shard,
        ice,
        x + (k - 1) * 0.6,
        height(x, z) + 0.7,
        z + k * 0.3,
      );
      o.scale.set(0.35, 1 + ((i + k) % 3) * 0.55, 0.35);
      o.rotation.z = (k - 1) * 0.35;
    }
  }
  // Lava pools beside the trail, plus the erupting vents on it.
  for (let i = 0; i < (MOUNTAIN.lavaPools === false ? 0 : 42); i++) {
    const z = edges.lava - 5 - i * 4,
      s = i % 2 ? 1 : -1,
      x = pathX(z) + s * (6.5 + (i % 3) * 2),
      g = at(z);
    const pool = add(
      g,
      new T.CylinderGeometry(2.1, 2.1, 0.12, 12),
      glow,
      x,
      height(x, z) + 0.15,
      z,
    );
    pool.castShadow = false;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + i,
        o = add(
          g,
          rock,
          basalt,
          x + Math.cos(a) * 2.2,
          height(x, z) + 0.4,
          z + Math.sin(a) * 2.2,
        );
      o.scale.set(0.8, 1 + (k % 2) * 0.8, 0.7);
    }
  }
  const jets = vents.map((v) => {
    const x = pathX(v.z) + v.side,
      y = height(x, v.z),
      g = at(v.z);
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785,
        o = add(
          g,
          rock,
          basalt,
          x + Math.cos(a) * VENT_RADIUS,
          y + 0.12,
          v.z + Math.sin(a) * VENT_RADIUS,
        );
      o.scale.setScalar(0.22);
    }
    const lid = add(
      g,
      new T.CylinderGeometry(1.15, 1.15, 0.1, 12),
      mat(0x5a2c20, { emissive: 0xff4a0a, emissiveIntensity: 0 }),
      x,
      y + 0.13,
      v.z,
    );
    const jet = add(g, new T.ConeGeometry(0.8, 4, 7), glow, x, y + 1.9, v.z);
    jet.castShadow = false;
    return { v, x, lid, jet, y };
  });
  // Plank bridge with rope rails and pennants.
  for (let z = bridges[1][0], i = 0; z >= bridges[1][1]; z -= 1.05, i++) {
    const x = pathX(z),
      y = height(x, z) + 0.2,
      g = i % 5 ? parts.at(-1).g : at(z);
    cube(5, 0.14, 0.92, plank, x, y, z, g);
    if (i % 4 === 0)
      for (const s of [-1, 1]) {
        cube(0.13, 1.25, 0.13, rope, x + s * 2.4, y + 0.6, z, g);
        solids.add(x + s * 2.4, z, 0.1);
        cube(
          0.05,
          0.3,
          0.5,
          mat([0xe9574f, 0xf2c14e, 0x4fb0c6][((i / 4) % 3) | 0]),
          x + s * 2.4,
          y + 1.1,
          z - 0.3,
          g,
        );
      }
  }
  // Star temple: lanterns along the way, columns and a ring at the summit.
  for (let z = edges.star - 4; z > SUMMIT + 6; z -= 8)
    for (const s of [-1, 1]) {
      const x = pathX(z) + s * 3.1,
        y = height(x, z),
        g = at(z);
      cube(0.22, 1.5, 0.22, marble, x, y + 0.75, z, g);
      solids.add(x, z, 0.15);
      add(g, shard, gold, x, y + 1.8, z).scale.setScalar(0.24);
    }
  // The summit ring of columns, for the mountains only.
  let ring = null,
    star = null;
  if (!MOUNTAIN.race) {
    const top = at(SUMMIT),
      cx = pathX(SUMMIT),
      cy = height(cx, SUMMIT);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + 0.39,
        x = cx + Math.cos(a) * 7.5,
        z = SUMMIT + Math.sin(a) * 7.5;
      solids.add(x, z, 0.45);
      add(
        top,
        new T.CylinderGeometry(0.36, 0.44, 5, 8),
        marble,
        x,
        height(x, z) + 2.4,
        z,
      );
      cube(1.1, 0.3, 1.1, marble, x, height(x, z) + 5, z, top);
    }
    ring = add(
      top,
      new T.TorusGeometry(2.1, 0.1, 6, 28),
      gold,
      cx,
      cy + 5.2,
      SUMMIT,
    );
    star = add(top, shard, gold, cx, cy + 5.2, SUMMIT);
    star.scale.set(0.55, 0.9, 0.55);
  }

  const dots = [];
  for (let i = 0; i < 700; i++) {
    const a = i * 2.39996,
      e = 0.08 + 1.35 * ((i * 0.618) % 1);
    dots.push(
      Math.cos(a) * Math.cos(e) * 260,
      Math.sin(e) * 260,
      Math.sin(a) * Math.cos(e) * 260,
    );
  }
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(dots, 3),
    ),
    new T.PointsMaterial({
      color: 0xfff3d0,
      size: 1.7,
      fog: false,
      transparent: true,
      opacity: 0,
    }),
  );
  stars.frustumCulled = false;
  scene.add(stars);

  return {
    // Returns the erupting vent under the hiker, if any.
    burning: (p, time) =>
      jets.find(
        ({ v, x }) =>
          Math.hypot(p.x - x, p.z - v.z) < VENT_RADIUS &&
          ventAt(v, time).state === "erupt",
      ),
    update(z, y, x, time, t, dt) {
      for (const p of parts) show(p.g, Math.abs(p.z - z) < 62);
      for (const { v, lid, jet, y } of jets) {
        const { state, k } = ventAt(v, time);
        lid.material.emissiveIntensity =
          state === "warn" ? 0.3 + k * 1.2 : state === "erupt" ? 1.5 : 0;
        lid.material.color.set(state === "idle" ? 0x5a2c20 : 0xff7a2a);
        jet.visible = state === "erupt";
        jet.scale.set(1, Math.max(0.05, k), 1);
        jet.position.y = y + 0.1 + 2 * k;
      }
      if (ring) ring.rotation.y = t * 0.6;
      if (star) star.rotation.y = -t;
      stars.position.set(x, y, z);
      const want = zoneAt(z) === "star" ? 0.95 : 0;
      stars.material.opacity +=
        (want - stars.material.opacity) * Math.min(1, dt * 1.2);
      stars.visible = stars.material.opacity > 0.02;
    },
  };
}
