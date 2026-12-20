import * as T from "three";
import { moreAnimal } from "./fauna-more.js";

const sphere = new T.SphereGeometry(1, 9, 7),
  mats = new Map();
export function oval(parent, color, x, y, z, w, h, d) {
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
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const cream = 0xffebc2,
  dark = 0x271912;
function woodlandAnimal(root, type) {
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

// Curved horns, whiskers and tails built from linked tapers for both renderers.
const gold = 0xffb631,
  rose = 0xec8a79,
  brown = 0x61321b;
export function strand(parent, c, r, path) {
  const from = new T.Vector3(),
    to = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  for (let i = 1; i < path.length; i++) {
    from.fromArray(path[i - 1]);
    to.fromArray(path[i]);
    const mid = from.clone().lerp(to, 0.5),
      width = r * (1 - (0.48 * (i - 1)) / path.length);
    const part = oval(
      parent,
      c,
      mid.x,
      mid.y,
      mid.z,
      width,
      from.distanceTo(to) * 0.6 + width * 0.32,
      width,
    );
    part.quaternion.setFromUnitVectors(up, to.sub(from).normalize());
  }
}
const sides = [-1, 1];
export function eyes(parent, x, y, z, size = 0.05) {
  for (const s of sides) {
    oval(parent, dark, s * x, y, z, size, size * 1.15, size);
    oval(
      parent,
      0xfffbec,
      s * x,
      y + size * 0.34,
      z + size * 0.86,
      size * 0.33,
      size * 0.34,
      size * 0.22,
    );
  }
}
function monkey(root) {
  const fur = 0x884021,
    face = 0xffca8a;
  const head = group(root, 0, 0.8, 0.08),
    tail = group(root, 0, 0.36, -0.18);
  oval(root, fur, 0, 0.52, 0, 0.31, 0.44, 0.27);
  oval(root, face, 0, 0.5, 0.2, 0.21, 0.32, 0.09);
  oval(head, fur, 0, 0.22, 0, 0.39, 0.37, 0.34);
  oval(head, fur, 0.04, 0.546, -0.03, 0.08, 0.16, 0.104).rotation.z = 0.43;
  for (const s of sides) {
    oval(root, fur, s * 0.21, 0.21, 0.07, 0.156, 0.21, 0.168);
    oval(root, brown, s * 0.2, 0.073, 0.23, 0.139, 0.07, 0.172);
    oval(root, fur, s * 0.31, 0.53, 0.05, 0.102, 0.33, 0.11).rotation.z =
      0.29 * s;
    oval(root, face, s * 0.398, 0.25, 0.139, 0.105, 0.115, 0.121);
    oval(head, fur, s * 0.37, 0.22, 0, 0.162, 0.165, 0.11);
    oval(head, rose, s * 0.4, 0.22, 0.077, 0.1, 0.109, 0.057);
    oval(head, face, s * 0.124, 0.248, 0.238, 0.192, 0.213, 0.12);
  }
  oval(head, face, 0, 0.103, 0.293, 0.246, 0.148, 0.141);
  eyes(head, 0.132, 0.269, 0.351, 0.056);
  oval(head, brown, 0, 0.146, 0.43, 0.063, 0.034, 0.02);
  strand(head, brown, 0.013, [
    [-0.09, 0.077, 0.402],
    [0, 0.04, 0.418],
    [0.09, 0.077, 0.402],
  ]);
  strand(tail, fur, 0.071, [
    [0, 0, 0],
    [0, 0.12, -0.36],
    [0.05, 0.43, -0.52],
    [0.17, 0.63, -0.56],
    [0.37, 0.58, -0.52],
    [0.44, 0.42, -0.51],
    [0.34, 0.36, -0.47],
  ]);
  return {
    head,
    tail,
    animate(t) {
      head.rotation.z = 0.12 * Math.sin(t * 2);
    },
  };
}
function rooster(root) {
  const head = group(root, 0, 0.58, 0.15),
    tail = group(root, 0, 0.53, -0.26),
    wings = [];
  oval(root, 0xb1411c, 0, 0.46, 0, 0.27, 0.28, 0.41);
  oval(head, 0xff922d, 0, 0.12, 0.02, 0.213, 0.27, 0.218);
  oval(head, 0xe64420, 0, 0.28, 0.079, 0.182, 0.191, 0.177);
  for (let i = 0; i < 3; i++)
    oval(
      head,
      0xe52e22,
      0,
      0.455 + i * 0.022,
      0.191 - i * 0.114,
      0.05,
      0.112,
      0.08,
    );
  oval(head, gold, 0, 0.232, 0.294, 0.092, 0.06, 0.155);
  oval(head, 0xc52619, 0, 0.102, 0.226, 0.065, 0.121, 0.055);
  eyes(head, 0.123, 0.31, 0.202, 0.033);
  for (const s of sides) {
    wings.push(oval(root, 0x125551, s * 0.22, 0.49, -0.042, 0.106, 0.19, 0.32));
    oval(root, gold, s * 0.113, 0.156, 0, 0.032, 0.157, 0.034);
    for (const n of [-1, 1])
      oval(
        root,
        gold,
        s * 0.113 + n * 0.036,
        0.034,
        0.064,
        0.029,
        0.028,
        0.125,
      ).rotation.y = n * 0.29;
  }
  for (let i = 0; i < 5; i++) {
    oval(
      tail,
      [0x154238, 0x24716b, 0x18343b][i % 3],
      (i - 2) * 0.062,
      0.16,
      -0.199,
      0.078,
      0.33,
      0.092,
    ).rotation.x = -0.35 - i * 0.156;
  }
  return {
    head,
    tail,
    animate(t, g, dodge) {
      wings.forEach(
        (w, i) =>
          (w.rotation.z =
            sides[i] * (0.13 + 0.19 * Math.sin(4 * t) + dodge * 0.95)),
      );
    },
  };
}
function serpent(root, dragon) {
  const jade = dragon ? 0x127e74 : 0x679332;
  const head = group(root, 0, dragon ? 0.86 : 0.42, 0.37),
    tail = group(root),
    parts = [];
  const count = dragon ? 17 : 15;
  for (let i = 0; i < count; i++) {
    const ring = group(root),
      r = (dragon ? 0.197 : 0.118) * (1 - 0.72 * (i / count) ** 2);
    parts.push(ring);
    oval(
      ring,
      i % 4 === 2 ? (dragon ? 0x2aa886 : 0xb4c047) : jade,
      0,
      0,
      0,
      r,
      r,
      dragon ? 0.205 : 0.131,
    );
    if (dragon) {
      oval(ring, 0xffdb84, 0, -r * 0.68, 0, r * 0.81, r * 0.41, 0.131);
      if (i % 2 === 0)
        oval(ring, gold, 0, r, 0.005, 0.052, 0.134, 0.066).rotation.x = -0.55;
    }
  }
  oval(head, jade, 0, 0.122, 0.071, 0.27, 0.197, 0.304);
  oval(
    head,
    dragon ? 0xffd279 : 0xf2de93,
    0,
    0.049,
    0.206,
    0.213,
    0.078,
    0.237,
  );
  eyes(head, 0.184, 0.19, 0.255, 0.053);
  if (dragon) {
    oval(head, jade, 0, 0.145, 0.342, 0.19, 0.108, 0.205);
    for (const s of sides) {
      oval(head, dark, s * 0.09, 0.196, 0.491, 0.033, 0.021, 0.034);
      oval(
        head,
        0xff8927,
        s * 0.183,
        0.291,
        0.216,
        0.142,
        0.04,
        0.054,
      ).rotation.z = s * 0.38;
      oval(
        head,
        0xed7021,
        s * 0.24,
        0.14,
        -0.079,
        0.123,
        0.206,
        0.099,
      ).rotation.z = s * 0.69;
      strand(head, gold, 0.048, [
        [s * 0.12, 0.23, 0],
        [s * 0.172, 0.44, -0.105],
        [s * 0.204, 0.562, -0.288],
      ]);
      strand(head, gold, 0.03, [
        [s * 0.17, 0.42, -0.091],
        [s * 0.265, 0.54, -0.03],
      ]);
      strand(head, gold, 0.022, [
        [s * 0.13, 0.102, 0.409],
        [s * 0.36, 0.04, 0.439],
        [s * 0.55, 0.098, 0.291],
        [s * 0.616, 0.242, 0.205],
      ]);
      for (const k of [3, 9]) {
        strand(parts[k], jade, 0.065, [
          [s * 0.115, 0, 0],
          [s * 0.316, -0.102, -0.12],
          [s * 0.316, -0.235, 0.02],
        ]);
        oval(parts[k], gold, s * 0.316, -0.25, 0.069, 0.079, 0.049, 0.119);
      }
    }
    oval(
      parts.at(-1),
      0xf89029,
      0,
      0.083,
      -0.149,
      0.089,
      0.13,
      0.245,
    ).rotation.x = 0.46;
  } else {
    const tongue = group(head, 0, 0.077, 0.384);
    for (const s of sides)
      strand(tongue, 0xff3b56, 0.017, [
        [0, 0, 0],
        [0, 0, 0.093],
        [s * 0.05, 0, 0.168],
      ]);
    tail.userData.tongue = tongue;
  }
  function animate(t, graze) {
    const sway = (k) => Math.sin(t * 2.5 - k * 0.52);
    head.position.x = 0.096 * sway(0);
    head.position.y = (dragon ? 0.86 : 0.42) - 0.19 * graze;
    if (!dragon) tail.userData.tongue.scale.z = Math.max(0.02, Math.sin(7 * t));
    parts.forEach((ring, i) => {
      const u = i / (count - 1);
      const x = dragon
        ? (0.096 + u * 0.31) * sway(i)
        : 0.096 * sway(i) + u * 0.16 * Math.sin(i * 0.61);
      const y = dragon
        ? 0.84 -
          0.19 * graze +
          0.24 * Math.sin(-i * 0.59 + t * 2) * Math.min(i / 4, 1)
        : 0.11 + (0.31 - 0.19 * graze) * Math.max(0, 1 - i / 4);
      ring.position.set(x, y, 0.36 - i * (dragon ? 0.142 : 0.097));
    });
  }
  animate(0, 0);
  return { head, tail, animate };
}
const coats = {
  老虎: [0xf18120, 0.61, 1.04],
  獅子: [0xe6a239, 0.64, 1.12],
  馬: [0x9e4929, 0.82, 1.19],
  老鼠: [0x98969b, 0.32, 0.55],
  水牛: [0x544945, 0.64, 1.16],
  綿羊: [0xfff2d7, 0.55, 0.97],
  山犬: [0xba6430, 0.51, 0.89],
  野豬: [0x724433, 0.46, 1.04],
  獨角獸: [0xfffaf4, 0.82, 1.15],
};
function beast(root, name) {
  const [fur, h, scale] = coats[name];
  root.scale.setScalar(scale);
  const lion = name === "獅子",
    tiger = name === "老虎",
    unicorn = name === "獨角獸",
    horse = name === "馬" || unicorn,
    mouse = name === "老鼠",
    ox = name === "水牛",
    sheep = name === "綿羊",
    dog = name === "山犬",
    boar = name === "野豬";
  const hoof = horse || ox || sheep || boar,
    face = sheep ? 0x4c3629 : fur;
  const mane = 0x763214,
    head = group(root, 0, h + (horse ? 0.438 : 0.134), 0.413),
    tail = group(root, 0, h + 0.06, -0.47);
  oval(root, fur, 0, h, 0, ox || boar ? 0.402 : 0.341, 0.341, 0.612);
  oval(
    root,
    mouse || dog || lion || tiger ? cream : fur,
    0,
    h - 0.099,
    0.093,
    0.292,
    0.243,
    0.46,
  );
  oval(
    root,
    fur,
    0,
    h + 0.16,
    0.355,
    0.23,
    horse ? 0.489 : 0.253,
    0.239,
  ).rotation.x = 0.257;
  for (const s of sides) {
    for (const l of sides) {
      const x = s * 0.195,
        z = l * 0.35;
      oval(root, fur, x, h * 0.701, z, 0.128, h * 0.42, 0.158);
      oval(root, sheep ? face : fur, x, h * 0.37, z, 0.084, h * 0.33, 0.098);
      oval(
        root,
        hoof ? dark : mouse ? rose : cream,
        x,
        0.072,
        z + 0.034,
        0.105,
        0.076,
        0.126,
      );
    }
    const ear = group(head, s * 0.194, 0.36, 0.009);
    ear.rotation.z = -s * (ox || sheep ? 1.41 : 0.46);
    const r = mouse ? 0.171 : 0.096,
      len = dog || horse ? 0.177 : mouse ? 0.17 : 0.104;
    oval(ear, face, 0, len * 0.6, 0, r, len, 0.075);
    oval(ear, rose, 0, len * 0.65, 0.054, r * 0.67, len * 0.69, 0.033);
  }
  oval(head, face, 0, 0.232, 0.094, ox || lion ? 0.308 : 0.266, 0.246, 0.265);
  const snout = horse ? 0.48 : mouse || boar ? 0.419 : 0.367;
  oval(
    head,
    unicorn ? 0xffdfe6 : horse ? 0x6b3825 : sheep || ox || boar ? face : cream,
    0,
    horse ? 0.112 : 0.161,
    0.278,
    0.176,
    0.131,
    horse ? 0.264 : 0.165,
  );
  if (ox || boar || horse) {
    oval(head, boar ? 0xd4856e : 0x3a2926, 0, 0.137, snout, 0.152, 0.09, 0.077);
    for (const s of sides)
      oval(head, dark, s * 0.071, 0.148, snout + 0.068, 0.028, 0.033, 0.021);
  } else oval(head, mouse ? rose : dark, 0, 0.189, 0.437, 0.072, 0.046, 0.045);
  eyes(head, 0.162, 0.285, 0.296, mouse ? 0.057 : 0.045);
  if (lion) {
    for (let i = 0; i < 13; i++) {
      const a = (2 * Math.PI * i) / 13;
      oval(
        head,
        i % 2 ? mane : 0x97401b,
        0.33 * Math.sin(a),
        0.195 + 0.325 * Math.cos(a),
        -0.018,
        0.161,
        0.198,
        0.191,
      ).rotation.z = -a;
    }
  } else if (tiger) {
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const z = (i - 2) * 0.179;
        oval(
          root,
          dark,
          s * (0.328 - z * z * 0.51),
          h + 0.082,
          z,
          0.052,
          0.227 - (i % 2) * 0.059,
          0.041,
        ).rotation.x = 0.28 * (i % 2 ? 1 : -1);
      }
      for (let i = 0; i < 2; i++)
        oval(
          head,
          dark,
          s * 0.215,
          0.182 + i * 0.083,
          0.226,
          0.091,
          0.027,
          0.042,
        ).rotation.z = 0.26 * s;
      oval(head, cream, s * 0.113, 0.152, 0.348, 0.112, 0.084, 0.088);
    }
    for (let i = -1; i <= 1; i++)
      oval(
        head,
        dark,
        i * 0.079,
        0.416,
        0.214,
        0.026,
        0.079,
        0.041,
      ).rotation.x = -0.51;
  } else if (horse) {
    for (let i = 0; i < 6; i++)
      oval(
        root,
        unicorn ? [0xff9ac1, 0xb79cf2, 0x8fd3f4][i % 3] : dark,
        0,
        h + 0.256 + i * 0.122,
        0.167 + i * 0.047,
        0.079,
        0.142,
        0.108,
      ).rotation.x = -0.28;
    oval(head, cream, 0, 0.309, 0.319, 0.052, 0.185, 0.038).rotation.x = -0.42;
    if (unicorn)
      oval(head, gold, 0, 0.6, 0.2, 0.045, 0.24, 0.045).rotation.x = 0.35;
  } else if (ox) {
    for (const s of sides)
      strand(head, cream, 0.077, [
        [s * 0.21, 0.36, 0],
        [s * 0.42, 0.39, -0.046],
        [s * 0.562, 0.52, -0.046],
        [s * 0.58, 0.686, -0.02],
      ]);
  } else if (sheep) {
    for (let i = 0; i < 12; i++) {
      const a = (2 * Math.PI * i) / 12;
      oval(
        root,
        cream,
        0.285 * Math.cos(a),
        h + 0.12,
        0.448 * Math.sin(a),
        0.17,
        0.24,
        0.183,
      );
    }
    for (let i = -1; i <= 1; i++)
      oval(head, cream, i * 0.124, 0.425, 0.099, 0.151, 0.131, 0.162);
  } else if (boar) {
    for (const s of sides)
      strand(head, cream, 0.041, [
        [s * 0.129, 0.087, 0.321],
        [s * 0.204, 0.134, 0.4],
        [s * 0.214, 0.257, 0.418],
      ]);
    for (let i = 0; i < 6; i++)
      oval(
        root,
        dark,
        0,
        h + 0.323,
        i * 0.125 - 0.326,
        0.056,
        0.12,
        0.081,
      ).rotation.x = -0.54;
  } else if (mouse) {
    for (const s of sides)
      for (let i = -1; i <= 1; i++)
        strand(head, cream, 0.008, [
          [s * 0.069, 0.15, 0.397],
          [s * 0.38, 0.147 + i * 0.074, 0.436],
        ]);
  } else if (dog) {
    for (const s of sides)
      oval(head, cream, s * 0.12, 0.333, 0.293, 0.046, 0.02, 0.018);
    oval(head, rose, 0, 0.066, 0.405, 0.051, 0.08, 0.026);
    oval(root, 0xb22c1a, 0, h + 0.154, 0.354, 0.253, 0.061, 0.269);
  }
  if (horse) {
    oval(
      tail,
      unicorn ? 0xc59cf0 : dark,
      0,
      -0.238,
      -0.21,
      0.101,
      0.41,
      0.143,
    ).rotation.x = 0.38;
  } else if (mouse || dog || boar) {
    strand(tail, mouse ? rose : fur, mouse ? 0.036 : dog ? 0.115 : 0.036, [
      [0, 0, 0],
      [0, 0.031, -0.235],
      [0.065, 0.274, -0.339],
      [0.151, 0.356, -0.269],
      [0.158, 0.26, -0.14],
    ]);
  } else if (!sheep) {
    const path = [
      [0, 0, 0],
      [0, -0.158, -0.277],
      [0.07, -0.289, -0.493],
      [0.185, -0.131, -0.65],
      [0.19, 0.112, -0.662],
    ];
    strand(tail, fur, tiger ? 0.079 : 0.049, path);
    oval(tail, lion ? mane : dark, ...path.at(-1), 0.079, 0.134, 0.078);
    if (tiger)
      for (const p of path.slice(1, -1))
        oval(tail, dark, ...p, 0.073, 0.076, 0.073);
  } else oval(tail, cream, 0, 0, -0.152, 0.101, 0.103, 0.092);
  return {
    head,
    tail,
    animate(t) {
      tail.rotation.y = 0.39 * Math.sin(t * (dog ? 8 : 2.6));
    },
  };
}
export function modelFor(root, name) {
  const legacy = ["梅花鹿", "野兔", "赤腹松鼠"].indexOf(name);
  const extra = moreAnimal(root, name);
  const parts = extra
    ? extra
    : legacy >= 0
      ? woodlandAnimal(root, legacy)
      : name === "猴子"
        ? monkey(root)
        : name === "公雞"
          ? rooster(root)
          : name === "青蛇" || name === "東方神龍"
            ? serpent(root, name === "東方神龍")
            : beast(root, name);
  // Target the head of each model, including the hovering dragon.
  const mouth = group(
    parts.head,
    0,
    extra ? extra.mouth[0] : legacy >= 0 ? 0.26 : 0.15,
    extra
      ? extra.mouth[1]
      : name === "馬" || name === "獨角獸"
        ? 0.53
        : name === "青蛇"
          ? 0.35
          : legacy >= 0
            ? 0.52
            : 0.426,
  );
  const box = new T.Box3().setFromObject(root),
    size = box.getSize(new T.Vector3()),
    height = box.max.y - root.position.y + 0.17;
  // One circle for the body, between its width and its length.
  const girth = T.MathUtils.clamp((size.x + size.z) * 0.2, 0.28, 0.75);
  return { ...parts, mouth, height, girth };
}
