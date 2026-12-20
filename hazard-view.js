import { show } from "./cull.js";
import * as T from "three";
import { kinds } from "./hazards.js";
import { makeFruit } from "./fruit.js";

// Flat patches follow the slope, so they never sink into the trail.
export function createHazardView(scene, walk, surface, mat) {
  const skin = {
    puddle: [
      mat(0x9a8058),
      mat(0x4d9fc4, {
        roughness: 0.12,
        emissive: 0x1d4f6b,
        emissiveIntensity: 0.3,
      }),
    ],
    mud: [mat(0x6b4a2c), mat(0x3d2817, { roughness: 0.45 })],
    sand: [mat(0xc79a4c), mat(0xe9c878)],
  };
  const stone = mat(0x77807f),
    moss = mat(0x55704a),
    wood = mat(0x5c3b20),
    steel = mat(0xaab4b8, { roughness: 0.4 }),
    leaves = [mat(0xa2622a), mat(0xc98a35), mat(0x7a5a2b)],
    foam = mat(0xd6eef7),
    grain = mat(0xa87b35);
  const lump = new T.DodecahedronGeometry(1, 0),
    orb = new T.SphereGeometry(1, 8, 6),
    spike = new T.ConeGeometry(0.055, 0.2, 4);
  function patch(g, h, r, lift, m) {
    const geo = new T.CircleGeometry(r, 18);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // A wobbly rim looks less like a coin.
      const a = Math.atan2(p.getZ(i), p.getX(i)),
        k = i ? 1 + 0.07 * Math.sin(a * 3 + h.id) : 1,
        x = p.getX(i) * k,
        z = p.getZ(i) * k;
      p.setXYZ(i, x, surface(h.x + x, h.z + z) - surface(h.x, h.z) + lift, z);
    }
    geo.computeVertexNormals();
    const o = new T.Mesh(geo, m);
    o.receiveShadow = true;
    g.add(o);
    return o;
  }
  function add(g, geo, m, x, y, z, w, hh, d) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    if (w) o.scale.set(w, hh, d);
    o.castShadow = true;
    g.add(o);
    return o;
  }
  const items = walk.spots.map((h) => {
    const root = new T.Group();
    root.position.set(h.x, surface(h.x, h.z), h.z);
    scene.add(root);
    const moving = [];
    let cover = null,
      jaws = null;
    if (skin[h.kind]) {
      patch(root, h, h.r * 1.13, 0.015, skin[h.kind][0]);
      patch(root, h, h.r, 0.035, skin[h.kind][1]);
      if (h.kind === "sand")
        for (let i = 0; i < 12; i++)
          moving.push(add(root, orb, grain, 0, 0.05, 0, 0.07, 0.025, 0.07));
      else
        for (let i = 0; i < 5; i++)
          moving.push(
            add(
              root,
              orb,
              h.kind === "mud" ? skin.mud[0] : foam,
              0,
              0.04,
              0,
              0.1,
              0.05,
              0.1,
            ),
          );
    } else if (h.kind === "rock") {
      for (let i = 0; i < 4; i++) {
        const a = i * 1.9 + h.id,
          s = h.r * (i ? 0.36 : 0.62);
        add(
          root,
          lump,
          i === 2 ? moss : stone,
          i ? Math.cos(a) * h.r * 0.75 : 0,
          s * 0.45,
          i ? Math.sin(a) * h.r * 0.75 : 0,
          s,
          s * 0.75,
          s,
        ).rotation.y = a;
      }
    } else {
      patch(root, h, h.r, 0.02, leaves[2]);
      jaws = new T.Group();
      root.add(jaws);
      for (let i = 0; i < 12; i++) {
        const a = i * 0.5236;
        add(
          jaws,
          spike,
          steel,
          Math.cos(a) * h.r * 0.72,
          0.1,
          Math.sin(a) * h.r * 0.72,
        );
      }
      for (const s of [-1, 1])
        add(
          jaws,
          new T.BoxGeometry(h.r * 1.5, 0.05, 0.07),
          wood,
          0,
          0.05,
          s * 0.16,
        );
      cover = new T.Group();
      root.add(cover);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          d = h.r * 0.95 * Math.sqrt(i / 16);
        add(
          cover,
          orb,
          leaves[i % 3],
          Math.cos(a) * d,
          0.07,
          Math.sin(a) * d,
          0.17,
          0.035,
          0.1,
        ).rotation.y = a;
      }
      const bait = makeFruit("蘋果");
      bait.position.y = 0.2;
      cover.add(bait);
    }
    return {
      h,
      root,
      moving,
      cover,
      jaws,
      height: h.kind === "rock" ? 0.75 : 0.45,
    };
  });
  return {
    items,
    update(z, time, t) {
      for (const { h, root, moving, cover, jaws } of items) {
        show(root, Math.abs(h.z - z) < 55);
        if (!root.visible) continue;
        if (cover) {
          const set = walk.ready(h, time);
          cover.visible = set;
          jaws.scale.y = set ? 0.35 : 1.8;
        }
        moving.forEach((o, i) => {
          if (h.kind === "sand") {
            // Grains spiral into the centre.
            const k = 1 - ((t * 0.28 + i / moving.length) % 1),
              a = i * 2.4 + (1 - k) * 4;
            const x = Math.cos(a) * h.r * 0.95 * k,
              zz = Math.sin(a) * h.r * 0.95 * k;
            o.position.set(
              x,
              surface(h.x + x, h.z + zz) - root.position.y + 0.05,
              zz,
            );
          } else {
            const k = (t * 0.5 + i * 0.37) % 1,
              a = i * 2.4 + h.id,
              x = Math.cos(a) * h.r * 0.6,
              zz = Math.sin(a) * h.r * 0.6;
            o.position.set(
              x,
              surface(h.x + x, h.z + zz) - root.position.y + 0.04,
              zz,
            );
            o.scale.setScalar(
              0.02 + (h.kind === "mud" ? 0.1 : 0.06) * Math.sin(k * Math.PI),
            );
          }
        });
      }
    },
    title: (h) => kinds[h.kind].icon + " " + kinds[h.kind].name,
  };
}
