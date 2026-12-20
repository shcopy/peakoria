import * as T from "three";
import { stops, align } from "./adventure.js";

export function createTrail(scene, pathX, height, cube, mat) {
  const timber = mat(0x785535),
    dark = mat(0x273f39),
    orange = mat(0xf69e2c),
    stone = mat(0x71776b),
    blue = mat(0x4bcde4),
    ivory = mat(0xffedc7),
    mint = mat(0x67d799);
  const points = stops.map(({ z, side }, i) => {
    const x = pathX(z) + side * 1.96;
    const site = new T.Group();
    scene.add(site);
    site.position.set(x, height(x, z) + 0.08, z);
    const active = new T.Group();
    site.add(active);
    const pin = new T.Mesh(
      new T.OctahedronGeometry(0.235),
      mat(0xffc54b, { emissive: 0x924a00 }),
    );
    active.add(pin);
    pin.scale.y = 1.6;
    let plank, parcel;
    if (i === 0) {
      cube(0.16, 1.66, 0.15, timber, 0, 0.83, 0, site);
      plank = new T.Group();
      site.add(plank);
      plank.position.y = 1.34;
      cube(1.27, 0.4, 0.15, orange, 0, 0, 0, plank);
      for (const s of [-1, 1])
        cube(
          0.35,
          0.074,
          0.04,
          dark,
          s * 0.113,
          0.024,
          0.09,
          plank,
        ).rotation.z = -s * 0.69;
    } else if (i === 1) {
      cube(0.62, 1.12, 0.52, stone, 0, 0.56, 0, site);
      cube(0.19, 0.17, 0.6, dark, 0, 0.94, 0.31, site);
      cube(1.3, 0.35, 1, stone, 0, 0.175, 0.62, site);
      cube(1.15, 0.05, 0.86, blue, 0, 0.36, 0.62, site);
      cube(0.11, 0.57, 0.1, blue, 0, 0.65, 0.56, site);
    } else if (i === 2) {
      parcel = new T.Group();
      site.add(parcel);
      cube(0.94, 0.76, 0.79, timber, 0, 0.38, 0, parcel);
      for (const s of [-1, 1])
        cube(0.084, 0.78, 0.82, orange, 0.34 * s, 0.39, 0, parcel);
      cube(0.35, 0.105, 0.055, ivory, 0, 0.4, 0.41, parcel);
      cube(0.105, 0.35, 0.055, ivory, 0, 0.4, 0.41, parcel);
    } else if (i === 4) {
      cube(0.5, 0.3, 0.5, stone, 0, 0.15, 0, site);
      cube(0.12, 1.7, 0.12, dark, 0, 1.1, 0, site);
      cube(0.46, 0.5, 0.46, orange, 0, 2, 0, site);
      cube(0.6, 0.1, 0.6, dark, 0, 2.3, 0, site);
    } else if (i === 5) {
      for (const [x, z, h] of [
        [0, 0, 0.8],
        [-0.45, 0.2, 0.5],
        [0.42, -0.1, 0.6],
      ])
        cube(0.5, h, 0.5, dark, x, h / 2, z, site);
      cube(0.22, 0.16, 0.22, orange, 0, 0.86, 0, site);
      cube(0.16, 0.12, 0.16, orange, 0.42, 0.65, -0.1, site);
    } else if (i === 6) {
      cube(0.3, 1.2, 0.3, timber, 0, 0.6, 0, site);
      plank = new T.Group();
      site.add(plank);
      plank.position.y = 1.25;
      cube(1.1, 0.13, 0.13, orange, 0, 0, 0, plank);
      cube(0.13, 0.6, 0.13, ivory, 0, 0, 0, plank);
    } else if (i === 7) {
      cube(1, 0.7, 1, stone, 0, 0.35, 0, site);
      plank = new T.Group();
      site.add(plank);
      plank.position.y = 1.35;
      cube(1.15, 0.14, 0.14, ivory, 0, 0, 0, plank);
      cube(0.14, 1.15, 0.14, ivory, 0, 0, 0, plank);
      cube(0.34, 0.34, 0.2, orange, 0, 0, 0, plank);
    } else {
      cube(0.07, 2, 0.07, dark, 0, 1, 0, site);
      cube(0.99, 0.59, 0.05, orange, -0.49, 1.61, 0, site);
      cube(0.41, 0.12, 0.08, ivory, -0.49, 1.61, 0, site);
      cube(0.12, 0.41, 0.08, ivory, -0.49, 1.61, 0, site);
    }
    return { x, z, site, active, pin, plank, parcel };
  });
  const distance = (s) =>
    s.task < points.length
      ? Math.hypot(s.x - points[s.task].x, s.z - points[s.task].z)
      : Infinity;
  return {
    points,
    distance,
    near: (s) => distance(s) <= 4.6,
    update(s, t) {
      points.forEach(({ site, active, pin, plank, parcel }, i) => {
        site.visible = Math.abs(site.position.z - s.z) < 72;
        active.visible = i === s.task;
        pin.rotation.y = t * 1.65;
        pin.position.y = 2.7 + Math.sin(t * 3) * 0.14;
        if (plank) {
          plank.rotation.z = s.task === i ? (align(s.elapsed) - 0.5) * 1.25 : 0;
          plank.children[0].material = s.task <= i ? orange : mint;
        }
        if (parcel) parcel.visible = s.task < 3;
      });
    },
  };
}
