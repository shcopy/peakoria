import { oval, group, strand, eyes } from "./fauna.js";

// Guests of the high trail. Each returns its own mouth point as [y, z].
const ink = 0x271912,
  ivory = 0xfff6e2,
  gold = 0xffb631;
const both = [-1, 1];
function bear(root, name) {
  const panda = name === "熊貓",
    koala = name === "無尾熊",
    fur = panda || name === "北極熊" ? ivory : 0x9aa0a8,
    limb = panda ? 0x24211f : fur;
  const head = group(root, 0, 0.82, 0.12),
    tail = group(root, 0, 0.3, -0.36);
  oval(root, fur, 0, 0.47, 0, 0.4, 0.46, 0.36);
  if (panda) oval(root, limb, 0, 0.72, 0.01, 0.35, 0.16, 0.32);
  if (koala) oval(root, ivory, 0, 0.45, 0.16, 0.28, 0.34, 0.24);
  oval(head, fur, 0, 0.22, 0, 0.36, 0.32, 0.31);
  oval(head, koala ? fur : ivory, 0, 0.13, 0.25, 0.17, 0.12, 0.13);
  if (koala) oval(head, ink, 0, 0.2, 0.33, 0.07, 0.12, 0.06);
  else oval(head, ink, 0, 0.18, 0.37, 0.065, 0.045, 0.035);
  for (const s of both) {
    oval(root, limb, s * 0.37, 0.52, 0.12, 0.12, 0.29, 0.14).rotation.z =
      s * 0.34;
    oval(root, limb, s * 0.25, 0.13, 0.22, 0.16, 0.14, 0.25);
    const r = koala ? 0.2 : 0.11;
    oval(
      head,
      panda ? limb : fur,
      s * (koala ? 0.38 : 0.26),
      koala ? 0.36 : 0.49,
      -0.02,
      r,
      r,
      0.07,
    );
    oval(
      head,
      panda ? 0x3a3330 : 0xe6b7ab,
      s * (koala ? 0.38 : 0.26),
      koala ? 0.36 : 0.49,
      0.04,
      r * 0.6,
      r * 0.6,
      0.04,
    );
    if (panda)
      oval(head, limb, s * 0.14, 0.26, 0.24, 0.1, 0.115, 0.07).rotation.z =
        s * 0.5;
  }
  eyes(head, 0.135, 0.27, panda ? 0.3 : 0.28, 0.04);
  oval(tail, fur, 0, 0, 0, 0.1, 0.1, 0.1);
  root.scale.setScalar(koala ? 0.72 : name === "北極熊" ? 1.25 : 1);
  return { head, tail, mouth: [0.08, 0.38] };
}
function fox(root) {
  const fur = 0xe06a1f,
    head = group(root, 0, 0.62, 0.36),
    tail = group(root, 0, 0.5, -0.42);
  oval(root, fur, 0, 0.45, 0, 0.24, 0.24, 0.5);
  oval(root, ivory, 0, 0.4, 0.22, 0.19, 0.2, 0.28);
  oval(head, fur, 0, 0.15, 0.04, 0.25, 0.21, 0.22);
  oval(head, ivory, 0, 0.08, 0.22, 0.13, 0.09, 0.2);
  oval(head, ink, 0, 0.11, 0.42, 0.045, 0.035, 0.035);
  eyes(head, 0.12, 0.19, 0.21, 0.035);
  for (const s of both) {
    oval(head, fur, s * 0.16, 0.38, 0, 0.085, 0.19, 0.05).rotation.z = -s * 0.2;
    oval(head, ink, s * 0.17, 0.5, 0.01, 0.045, 0.07, 0.04);
    for (const l of both) {
      oval(root, fur, s * 0.14, 0.28, l * 0.3, 0.075, 0.2, 0.09);
      oval(root, ink, s * 0.14, 0.1, l * 0.3, 0.06, 0.11, 0.08);
    }
  }
  oval(tail, fur, 0, 0.1, -0.22, 0.15, 0.15, 0.33).rotation.x = 0.5;
  oval(tail, ivory, 0, 0.27, -0.45, 0.1, 0.1, 0.16).rotation.x = 0.5;
  return { head, tail, mouth: [0.06, 0.42] };
}
function bird(root, owl) {
  const coat = owl ? 0x8a5a33 : 0x22304a,
    head = group(root, 0, owl ? 0.62 : 0.74, 0.02),
    tail = group(root, 0, 0.16, -0.24),
    wings = [];
  oval(root, coat, 0, 0.42, 0, 0.29, 0.4, 0.26);
  oval(root, owl ? 0xe9cf9d : ivory, 0, 0.39, 0.09, 0.22, 0.33, 0.2);
  oval(head, coat, 0, 0.16, 0, owl ? 0.3 : 0.23, 0.23, 0.22);
  for (const s of both) {
    const wing = oval(
      root,
      owl ? 0x6d4323 : coat,
      s * 0.29,
      0.43,
      0,
      0.07,
      0.29,
      0.16,
    );
    wings.push(wing);
    oval(root, gold, s * 0.12, 0.035, 0.1, 0.1, 0.04, 0.16);
    oval(
      head,
      ivory,
      s * 0.11,
      0.17,
      owl ? 0.16 : 0.13,
      owl ? 0.13 : 0.1,
      owl ? 0.13 : 0.12,
      0.08,
    );
    if (owl)
      oval(head, coat, s * 0.2, 0.39, 0, 0.06, 0.12, 0.05).rotation.z =
        -s * 0.4;
  }
  eyes(head, 0.1, 0.18, owl ? 0.23 : 0.2, owl ? 0.06 : 0.035);
  oval(head, gold, 0, 0.09, 0.25, 0.05, 0.05, owl ? 0.07 : 0.13);
  oval(tail, coat, 0, 0, 0, 0.12, 0.05, 0.14);
  return {
    head,
    tail,
    mouth: [0.08, 0.36],
    animate(t, _, dodge = 0) {
      wings.forEach(
        (w, i) =>
          (w.rotation.z =
            both[i] * (0.2 + 0.15 * Math.sin(t * 4) + Math.abs(dodge))),
      );
    },
  };
}
function tortoise(root) {
  const skin = 0x8d9a4a,
    head = group(root, 0, 0.34, 0.5),
    tail = group(root, 0, 0.2, -0.55);
  oval(root, 0x6b4a2b, 0, 0.38, 0, 0.46, 0.34, 0.55);
  oval(root, 0xc09a56, 0, 0.22, 0, 0.5, 0.1, 0.58);
  for (let i = 0; i < 7; i++) {
    const a = i * 1.047;
    oval(
      root,
      i % 2 ? 0xa9713a : 0x92602f,
      i === 6 ? 0 : 0.27 * Math.sin(a),
      i === 6 ? 0.7 : 0.58,
      i === 6 ? 0 : 0.32 * Math.cos(a),
      0.14,
      0.06,
      0.15,
    );
  }
  oval(head, skin, 0, -0.02, -0.08, 0.1, 0.1, 0.2);
  oval(head, skin, 0, 0.09, 0.09, 0.16, 0.15, 0.18);
  eyes(head, 0.1, 0.15, 0.18, 0.032);
  for (const s of both)
    for (const l of both)
      oval(root, skin, s * 0.36, 0.13, l * 0.34, 0.13, 0.14, 0.16);
  oval(tail, skin, 0, 0, 0, 0.05, 0.05, 0.12);
  return { head, tail, mouth: [0.05, 0.26] };
}
function elephant(root) {
  const skin = 0x8e98a6,
    head = group(root, 0, 1.0, 0.5),
    tail = group(root, 0, 0.95, -0.66),
    ears = [];
  oval(root, skin, 0, 0.9, 0, 0.52, 0.5, 0.72);
  oval(head, skin, 0, 0.14, 0.08, 0.36, 0.36, 0.33);
  strand(head, skin, 0.13, [
    [0, 0.08, 0.34],
    [0, -0.18, 0.52],
    [0, -0.45, 0.55],
    [0, -0.6, 0.68],
  ]);
  for (const s of both) {
    ears.push(oval(head, 0x7c8695, s * 0.46, 0.18, -0.06, 0.3, 0.36, 0.06));
    strand(head, ivory, 0.055, [
      [s * 0.18, -0.06, 0.32],
      [s * 0.22, -0.2, 0.52],
      [s * 0.22, -0.16, 0.68],
    ]);
    for (const l of both) {
      oval(root, skin, s * 0.29, 0.38, l * 0.4, 0.17, 0.4, 0.18);
      oval(root, ivory, s * 0.29, 0.07, l * 0.4 + 0.1, 0.13, 0.06, 0.08);
    }
  }
  eyes(head, 0.24, 0.2, 0.3, 0.04);
  strand(tail, skin, 0.04, [
    [0, 0, 0],
    [0, -0.25, -0.12],
    [0.04, -0.48, -0.1],
  ]);
  return {
    head,
    tail,
    mouth: [-0.1, 0.42],
    animate(t) {
      ears.forEach(
        (e, i) => (e.rotation.y = both[i] * (0.35 + 0.3 * Math.sin(t * 2.4))),
      );
    },
  };
}
function giraffe(root) {
  const coat = 0xf2c057,
    spot = 0xa9602a,
    head = group(root, 0, 1.75, 0.52),
    tail = group(root, 0, 0.98, -0.45);
  oval(root, coat, 0, 0.95, 0, 0.28, 0.28, 0.5);
  strand(root, coat, 0.15, [
    [0, 0.98, 0.3],
    [0, 1.4, 0.44],
    [0, 1.85, 0.53],
  ]);
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1;
    if (i < 8)
      oval(
        root,
        spot,
        s * 0.24,
        0.9 + (i % 3) * 0.1,
        i * 0.1 - 0.36,
        0.05,
        0.075,
        0.08,
      );
    else
      oval(
        root,
        spot,
        s * 0.1,
        1.1 + (i - 8) * 0.17,
        0.36 + (i - 8) * 0.05,
        0.05,
        0.07,
        0.07,
      );
  }
  oval(head, coat, 0, 0.1, 0.04, 0.15, 0.15, 0.17);
  oval(head, ivory, 0, 0.04, 0.22, 0.11, 0.09, 0.16);
  eyes(head, 0.12, 0.14, 0.12, 0.036);
  for (const s of both) {
    oval(head, coat, s * 0.2, 0.16, -0.04, 0.11, 0.05, 0.04);
    oval(head, coat, s * 0.06, 0.28, 0, 0.022, 0.1, 0.022);
    oval(head, ink, s * 0.06, 0.38, 0, 0.037, 0.037, 0.037);
    for (const l of both) {
      oval(root, coat, s * 0.17, 0.47, l * 0.32, 0.065, 0.48, 0.075);
      oval(root, ink, s * 0.17, 0.05, l * 0.32, 0.075, 0.055, 0.095);
    }
  }
  strand(tail, coat, 0.03, [
    [0, 0, 0],
    [0, -0.2, -0.08],
    [0, -0.4, -0.08],
  ]);
  oval(tail, ink, 0, -0.45, -0.08, 0.05, 0.09, 0.05);
  return { head, tail, mouth: [0.03, 0.4] };
}
const makers = {
  熊貓: bear,
  北極熊: bear,
  無尾熊: bear,
  狐狸: fox,
  企鵝: (r) => bird(r, false),
  貓頭鷹: (r) => bird(r, true),
  陸龜: tortoise,
  大象: elephant,
  長頸鹿: giraffe,
};
export const moreAnimal = (root, name) => makers[name]?.(root, name);

const leaf = 0x71b63a,
  twig = 0x633c1c;
const fruits = {
  鳳梨(p) {
    p(0xe8a21f, 0, -0.04, 0, 0.13, 0.17, 0.13);
    for (let i = 0; i < 12; i++)
      p(
        0xb9771b,
        0.115 * Math.cos(i * 2.4),
        -0.13 + i * 0.016,
        0.115 * Math.sin(i * 2.4),
        0.028,
        0.028,
        0.028,
      );
    for (let i = 0; i < 6; i++)
      p(
        0x3f8a3a,
        0.05 * Math.cos(i * 1.05),
        0.19,
        0.05 * Math.sin(i * 1.05),
        0.026,
        0.1,
        0.026,
      ).rotation.set(0.5 * Math.sin(i * 1.05), 0, -0.5 * Math.cos(i * 1.05));
  },
  檸檬(p) {
    p(0xffe438, 0, 0, 0, 0.16, 0.115, 0.115);
    for (const s of both) p(0xf3d32c, s * 0.155, 0, 0, 0.04, 0.035, 0.035);
    p(leaf, 0.1, 0.1, 0, 0.08, 0.018, 0.04);
  },
  橘子(p) {
    p(0xff8c1a, 0, 0, 0, 0.15, 0.13, 0.15);
    p(twig, 0, 0.14, 0, 0.015, 0.03, 0.015);
    p(leaf, 0.07, 0.145, 0, 0.08, 0.018, 0.045);
  },
  櫻桃(p) {
    for (const s of both) {
      p(0xc9102f, s * 0.085, -0.06, 0, 0.08, 0.08, 0.08);
      p(twig, s * 0.045, 0.07, 0, 0.011, 0.1, 0.011).rotation.z = s * 0.45;
    }
    p(leaf, 0.06, 0.16, 0, 0.08, 0.018, 0.045);
  },
  椰子(p) {
    p(0x6b4426, 0, 0, 0, 0.16, 0.16, 0.16);
    for (let i = 0; i < 3; i++)
      p(
        0x2b190e,
        0.045 * Math.cos(i * 2.1),
        0.045 * Math.sin(i * 2.1),
        0.148,
        0.02,
        0.02,
        0.016,
      );
  },
  藍莓(p) {
    for (let i = 0; i < 5; i++)
      p(
        i % 2 ? 0x3a56a8 : 0x4f72cc,
        0.09 * Math.cos(i * 1.26),
        i === 4 ? 0.08 : 0,
        0.09 * Math.sin(i * 1.26),
        0.07,
        0.07,
        0.07,
      );
    p(leaf, 0.06, 0.14, 0, 0.08, 0.018, 0.045);
  },
  荔枝(p) {
    p(0xd8344f, 0, 0, 0, 0.12, 0.13, 0.12);
    p(ivory, 0.03, -0.03, 0.06, 0.09, 0.09, 0.08);
    p(twig, 0, 0.14, 0, 0.013, 0.04, 0.013);
  },
  哈密瓜(p) {
    p(0xb9c977, 0, 0, 0, 0.18, 0.16, 0.18);
    for (let i = 0; i < 6; i++)
      p(
        0xe8e6b5,
        0.165 * Math.cos(i * 1.05),
        0,
        0.165 * Math.sin(i * 1.05),
        0.022,
        0.13,
        0.022,
      );
    p(twig, 0, 0.17, 0, 0.018, 0.04, 0.018);
  },
  百香果(p) {
    p(0x6a2a6c, 0, 0, 0, 0.13, 0.13, 0.12);
    p(0xf6b62a, 0, 0, 0.07, 0.1, 0.1, 0.06);
    for (let i = 0; i < 5; i++)
      p(
        ink,
        0.05 * Math.cos(i * 1.26),
        0.05 * Math.sin(i * 1.26),
        0.125,
        0.013,
        0.018,
        0.012,
      );
  },
  楊桃(p) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      p(
        i % 2 ? 0xf6d93a : 0xe3cf2e,
        0.07 * Math.sin(a),
        0.07 * Math.cos(a),
        0,
        0.045,
        0.1,
        0.15,
      ).rotation.z = -a;
    }
  },
};
export const moreFruit = (name, part) => fruits[name]?.(part);
