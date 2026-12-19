import * as T from "three";
import { ANIMAL_Z } from "./events.js";

const sphere = new T.SphereGeometry(1, 9, 7),
  mats = new Map();
function oval(parent, color, x, y, z, w, h, d) {
  if (!mats.has(color))
    mats.set(
      color,
      new T.MeshStandardMaterial({ color, roughness: 0.87, flatShading: true }),
    );
  const part = new T.Mesh(sphere, mats.get(color));
  part.position.set(x, y, z);
  part.scale.set(w, h, d);
  part.castShadow = true;
  parent.add(part);
  return part;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const cream = 0xffebc2,
  dark = 0x271912;
function animal(root, type) {
  const deer = type === 0,
    hare = type === 1,
    fur = [0xb8652c, 0xc6a991, 0xc5511d][type];
  const chest = deer ? 0.72 : 0.38;
  oval(root, fur, 0, chest, 0, 0.32, 0.35, 0.59);
  oval(root, cream, 0, chest - 0.15, 0.14, 0.275, 0.21, 0.41);
  const head = group(root, 0, chest + 0.16, 0.36);
  oval(head, fur, 0, 0.12, 0.09, 0.215, 0.29, 0.21).rotation.x = 0.51;
  oval(head, fur, 0, 0.32, 0.2, 0.25, 0.23, 0.265);
  oval(head, cream, 0, 0.245, 0.395, 0.161, 0.124, 0.17);
  oval(head, dark, 0, 0.285, 0.538, 0.075, 0.052, 0.046);
  for (const s of [-1, 1]) {
    oval(head, dark, s * 0.178, 0.365, 0.372, 0.046, 0.055, 0.05);
    oval(head, 0xffffff, s * 0.182, 0.385, 0.408, 0.014, 0.014, 0.014);
    const ear = group(head, s * 0.14, 0.445, 0.16);
    ear.rotation.z = -s * (deer ? 0.94 : 0.28);
    const earLen = hare ? 0.29 : deer ? 0.16 : 0.095;
    oval(ear, fur, 0, earLen, 0, 0.094, earLen + 0.049, 0.064);
    oval(ear, 0xed9f82, 0, earLen, 0.05, 0.048, earLen * 0.82, 0.023);
    if (deer) {
      oval(
        head,
        0x754329,
        s * 0.11,
        0.626,
        0.12,
        0.03,
        0.214,
        0.034,
      ).rotation.z = -s * 0.21;
      oval(
        head,
        0x754329,
        s * 0.172,
        0.692,
        0.15,
        0.026,
        0.104,
        0.028,
      ).rotation.z = -s * 0.76;
      for (let k = 0; k < 5; k++)
        oval(
          root,
          cream,
          s * (k === 0 ? 0.245 : 0.296),
          chest + 0.09 + (k % 2) * 0.09,
          k * 0.15 - 0.34,
          0.03,
          0.05,
          0.046,
        );
    }
    for (const l of [-1, 1]) {
      oval(
        root,
        fur,
        s * 0.165,
        chest * 0.56,
        l * 0.31,
        deer ? 0.077 : 0.124,
        chest * 0.55,
        deer ? 0.092 : 0.17,
      );
      oval(
        root,
        deer ? dark : cream,
        s * 0.165,
        0.069,
        l * 0.31 + 0.03,
        0.081,
        0.079,
        0.117,
      );
    }
  }
  const tail = group(root, 0, chest, -0.47);
  if (type === 2) {
    oval(tail, 0x963714, 0, 0.34, -0.265, 0.22, 0.55, 0.222).rotation.x = -0.45;
    oval(tail, fur, 0, 0.75, -0.317, 0.225, 0.34, 0.304).rotation.x = 0.7;
    oval(tail, cream, 0, 0.888, -0.12, 0.142, 0.17, 0.16);
  } else
    oval(
      tail,
      cream,
      0,
      0.13,
      -0.074,
      0.117,
      deer ? 0.197 : 0.119,
      0.128,
    ).rotation.x = -0.58;
  root.scale.setScalar([1, 0.68, 0.56][type]);
  return { head, tail };
}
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
    const cone = projectile(false);
    fruit.add(cone);
    cone.position.set(s * 0.37, 0.105, 0.52);
    cone.rotation.z = s * 1.15;
  }
  return fruit;
}
export function projectile(berry) {
  const g = new T.Group();
  if (berry) {
    oval(g, 0xf6323b, 0, 0, 0, 0.128, 0.13, 0.128);
    oval(g, 0x73b442, 0.07, 0.13, 0, 0.096, 0.033, 0.053).rotation.z = 0.27;
  } else
    for (let k = 0; k < 4; k++) {
      const r = 0.122 - k * 0.014;
      oval(g, k % 2 ? 0xd5853a : 0x8a4620, 0, k * 0.075 - 0.11, 0, r, 0.091, r);
    }
  return g;
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function createWildlife(scene, pathX, height) {
  const patches = [],
    animals = ANIMAL_Z.map((z, i) => {
      const side = i % 2 ? 1 : -1,
        type = i % 3,
        root = group(scene);
      const x = pathX(z) + side * (i === 0 ? 2.28 : 1.95);
      const pz = i === 0 ? 158.4 : z + 2,
        px = i === 0 ? -1.32 : pathX(pz) - side * 2.1;
      const bush = group(scene, px, height(px, pz) + 0.06, pz);
      patches.push({
        x: px,
        z: pz,
        root: bush,
        fruit: grove(bush, i),
        ready: 0,
      });
      return {
        id: i,
        name: ["梅花鹿", "野兔", "赤腹松鼠"][type],
        type,
        root,
        x,
        z,
        side,
        ...animal(root, type),
        until: 0,
      };
    });
  function frame(now, player) {
    for (const p of patches) {
      p.root.visible = Math.abs(p.z - player.z) < 32;
      p.fruit.visible = p.ready <= now;
    }
    for (const a of animals) {
      const { root, x, z, side, head, tail, id, type } = a;
      root.visible = Math.abs(z - player.z) < 34;
      if (!root.visible) continue;
      const t = now * 0.001 + id * 2.1,
        remaining = Math.max(0, (a.until - now) / 1000);
      const food = a.kind === "feed" && remaining > 0,
        dodge = !food && remaining > 0;
      const step = dodge ? Math.sin((remaining * Math.PI) / 1.5) : 0;
      const graze = food
        ? Math.min(1, remaining * 4, (2.7 - remaining) * 4)
        : 0;
      const hop = type === 1 ? Math.max(0, Math.sin(t * 3.2)) ** 6 : 0;
      const xx = x + side * step * 1.85 + 0.24 * Math.sin(t * 1.6),
        zz = z + 0.26 * Math.sin(t * 0.9);
      root.position.set(
        xx,
        height(xx, zz) +
          0.085 +
          0.24 * hop +
          0.51 * Math.abs(Math.sin(step * Math.PI)),
        zz,
      );
      root.rotation.y =
        -side * (0.83 + 0.23 * Math.sin(t * 0.77) - step * 2.05);
      root.rotation.x = 0.025 * Math.sin(3 * t) + 0.27 * graze;
      head.rotation.x =
        0.1 +
        0.12 * Math.sin(t * 1.7) +
        graze * (0.91 + 0.15 * Math.sin(12 * t));
      head.rotation.y = 0.33 * Math.sin(t * 0.97);
      tail.rotation.z = 0.24 * Math.sin(t * 5);
    }
  }
  return { patches, animals, frame };
}
