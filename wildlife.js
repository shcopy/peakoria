import { show } from "./cull.js";
import * as T from "three";
import { encounters } from "./events.js";
import { oval, group, modelFor } from "./fauna.js";
function grove(root, i) {
  const fruit = group(root);
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4,
      x = 0.31 * Math.cos(a),
      z = 0.28 * Math.sin(a),
      y = 0.32 + 0.1 * Math.sin(k * 4);
    oval(root, k % 2 ? 0x4d862e : 0x2b6839, x, y, z, 0.36, 0.31, 0.35);
    oval(fruit, 0xf3353d, x * 1.7, y + 0.21, z * 1.7, 0.09, 0.1, 0.09);
    oval(
      fruit,
      0xff8745,
      x * 1.7 - 0.1,
      y + 0.25,
      z * 1.7,
      0.068,
      0.068,
      0.068,
    );
  }
  for (const s of [-1, 1]) {
    const flower = group(root, s * 0.68, 0, s * 0.29);
    oval(flower, 0x658d32, 0, 0.28, 0, 0.018, 0.3, 0.019);
    oval(flower, 0x75a542, 0.08, 0.23, 0, 0.06, 0.21, 0.046).rotation.z = -0.69;
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI) / 5;
      oval(
        flower,
        i % 2 ? 0xffce55 : 0xfffae2,
        0.089 * Math.sin(a),
        0.58 + 0.067 * Math.cos(a),
        -0.059 * Math.cos(a),
        0.065,
        0.09,
        0.06,
      ).rotation.z = -a;
    }
    oval(flower, 0xf48d17, 0, 0.6, 0.049, 0.06, 0.06, 0.06);
    const cone = pinecone();
    fruit.add(cone);
    cone.position.set(s * 0.37, 0.105, 0.52);
    cone.rotation.z = s * 1.15;
  }
  return fruit;
}
export function pinecone() {
  const g = new T.Group();
  g.name = "松果";
  for (let k = 0; k < 4; k++) {
    const r = 0.122 - k * 0.014;
    oval(g, k % 2 ? 0xd5853a : 0x8a4620, 0, k * 0.075 - 0.11, 0, r, 0.091, r);
  }
  return g;
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const AWAY = 60000;
// Five pinecone hits send an animal away; feeding fills its contentment.
export const HP = 5;
const FLEE = 1300,
  RETURN = 800;
// True while a scared animal is gone from the trail.
export const away = (a, now = performance.now()) =>
  !!a.gone && now < a.gone.back + RETURN;
export function createWildlife(scene, pathX, height) {
  const patches = [],
    animals = encounters.map(([name, z, penSide], i) => {
      const pen = penSide !== undefined,
        side = pen ? -1 : i === 0 || i % 2 ? -1 : 1,
        root = group(scene);
      const x = pen
        ? pathX(z) + penSide
        : i === 0
          ? pathX(z) - 2.28
          : i === 1
            ? -1.04
            : pathX(z) + side * 1.95;
      if (i !== 1 && !pen) {
        const pz = i === 0 ? 158.4 : z + 2,
          px = i === 0 ? -1.47 : pathX(pz) - side * 2.1;
        const bush = group(scene, px, height(px, pz) + 0.06, pz);
        patches.push({
          x: px,
          z: pz,
          root: bush,
          fruit: grove(bush, i),
          ready: 0,
        });
      }
      return {
        id: i,
        name,
        pen,
        root,
        x,
        z,
        side,
        ...modelFor(root, name),
        base: root.scale.x,
        until: 0,
        hp: HP,
        sat: 0,
      };
    });
  // A pinecone hit sends the animal running; it comes back about a minute later.
  function scare(a, now, from) {
    a.rush = null;
    const dx = a.root.position.x - from.x,
      dz = a.root.position.z - from.z,
      d = Math.hypot(dx, dz) || 1;
    a.gone = {
      start: now,
      back: now + AWAY,
      x: a.root.position.x,
      z: a.root.position.z,
      dx: dx / d,
      dz: dz / d,
      heading: Math.atan2(dx, dz),
    };
  }
  // Runs away, shrinking into the bushes, then stays hidden until it returns.
  function fleeing(a, now) {
    const g = a.gone,
      age = now - g.start;
    if (age > AWAY + RETURN) {
      a.gone = null;
      a.hp = HP;
      a.root.scale.setScalar(a.base);
      return false;
    }
    if (age >= FLEE && now < g.back) {
      show(a.root, false);
      return true;
    }
    if (now >= g.back) {
      // Walks back in where it lives.
      a.root.scale.setScalar(a.base * Math.max(0.01, (now - g.back) / RETURN));
      return false;
    }
    const k = age / FLEE,
      run = 9 * k * (2 - k),
      x = g.x + g.dx * run,
      z = g.z + g.dz * run;
    show(a.root, true);
    a.root.position.set(
      x,
      height(x, z) + 0.085 + 0.25 * Math.abs(Math.sin(now * 0.02)),
      z,
    );
    a.root.rotation.y = g.heading;
    a.root.scale.setScalar(a.base * Math.max(0.01, 1 - k * k));
    a.animate?.(now * 0.003, 0, 0);
    return true;
  }
  function frame(now, player) {
    for (const p of patches) {
      show(p.root, Math.abs(p.z - player.z) < 32);
      p.fruit.visible = p.ready <= now;
    }
    for (const a of animals) {
      const { root, x, z, side, head, tail, id, name } = a;
      if (a.gone && fleeing(a, now)) continue;
      show(root, Math.abs(z - player.z) < 34 || !!a.rush || !!a.raid);
      if (!root.visible) continue;
      const t = now * 0.001 + id * 2.1,
        remaining = Math.max(0, (a.until - now) / 1000);
      const food = a.kind === "feed" && remaining > 0,
        dodge = !food && remaining > 0;
      const step = dodge ? Math.sin((remaining * Math.PI) / 1.5) : 0;
      const graze = food
        ? Math.min(1, remaining * 4, (2.7 - remaining) * 4)
        : 0;
      const hop =
        name === "野兔" || name === "猴子"
          ? Math.max(0, Math.sin(t * 3.2)) ** 6
          : 0;
      const xx = x + side * step * 1.85 + 0.24 * Math.sin(t * 1.6),
        zz = z + 0.26 * Math.sin(t * 0.9);
      root.position.set(
        xx,
        height(xx, zz) +
          0.085 +
          (name === "東方神龍" ? 0.34 + 0.16 * Math.sin(t * 2) : 0) +
          (name === "猴子" ? 0.1 : 0.24) * hop +
          0.51 * Math.abs(Math.sin(step * Math.PI)),
        zz,
      );
      let heading = null;
      if (a.rush) {
        // Dash to the fruit, jostle around it, then trot home.
        const r = a.rush,
          age = now - r.start;
        if (age > r.stay + 1500) a.rush = null;
        else {
          const back = age > r.stay,
            k = back
              ? 1 - T.MathUtils.smoothstep(age, r.stay, r.stay + 1500)
              : T.MathUtils.smoothstep(age, 0, 1300);
          const shove =
            age > 1300 && !back ? 0.3 * Math.sin(now * 0.011 + id) : 0;
          const px = r.x + shove * (r.cx - r.x),
            pz = r.z + shove * (r.cz - r.z);
          const gx = xx + (px - xx) * k,
            gz = zz + (pz - zz) * k;
          root.position.set(
            gx,
            height(gx, gz) +
              0.085 +
              (name === "東方神龍" ? 0.34 : 0) +
              (k < 1 || shove
                ? 0.16 * Math.abs(Math.sin(now * 0.014 + id))
                : 0),
            gz,
          );
          heading = back
            ? Math.atan2(xx - gx, zz - gz)
            : Math.atan2(r.cx - gx, r.cz - gz);
        }
      }
      if (a.raid && !a.rush) {
        const { x: rx, z: rz, moving } = a.raid;
        root.position.set(
          rx,
          height(rx, rz) +
            0.085 +
            (moving ? 0.2 * Math.abs(Math.sin(now * 0.016 + id)) : 0),
          rz,
        );
        heading = a.raid.heading;
      }
      a.animate?.(t, graze, step);
      root.rotation.y =
        heading ?? -side * (0.83 + 0.23 * Math.sin(t * 0.77) - step * 2.05);
      root.rotation.x =
        0.025 * Math.sin(3 * t) +
        (name === "青蛇" || name === "東方神龍" ? 0 : 0.19) * graze;
      head.rotation.x =
        0.1 +
        0.12 * Math.sin(t * 1.7) +
        graze * (0.91 + 0.15 * Math.sin(12 * t));
      head.rotation.y = 0.33 * Math.sin(t * 0.97);
      tail.rotation.z = 0.24 * Math.sin(t * 5);
    }
  }
  return { patches, animals, frame, scare };
}
