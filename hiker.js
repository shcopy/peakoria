import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { heroAt, headgear } from "./heroes.js";
import { strike } from "./poses.js";
export const colors = ["#ed8922", "#379fbc", "#d6534c", "#8671c9", "#88ab45"];
const geometries = new Map(),
  materials = new Map();
function cached(store, key, f) {
  if (!store.has(key)) store.set(key, f());
  return store.get(key);
}
const cloth = (c) =>
  cached(
    materials,
    c,
    () => new T.MeshStandardMaterial({ color: c, roughness: 0.81 }),
  );
const put = (parent, o, x, y, z) => {
  parent.add(o);
  o.position.set(x, y, z);
  return o;
};
const joint = (p, x, y, z) => put(p, new T.Group(), x, y, z);
function part(p, g, c, x, y, z) {
  const m = new T.Mesh(g, cloth(c));
  m.castShadow = m.receiveShadow = true;
  return put(p, m, x, y, z);
}
function oval(p, c, x, y, z, w, h, d) {
  const m = part(
    p,
    cached(geometries, "oval", () => new T.SphereGeometry(1, 12, 9)),
    c,
    x,
    y,
    z,
  );
  m.scale.set(w, h, d);
  return m;
}
function box(p, c, x, y, z, w, h, d, r = 0.015) {
  const key = [w, h, d, r].join();
  return part(
    p,
    cached(geometries, key, () => new RoundedBoxGeometry(w, h, d, 1, r)),
    c,
    x,
    y,
    z,
  );
}
function tube(p, c, x, y, z, r, b, h) {
  return part(
    p,
    cached(
      geometries,
      "t" + [r, b, h],
      () => new T.CylinderGeometry(r, b, h, 14),
    ),
    c,
    x,
    y,
    z,
  );
}
const base = { skin: "#d49570", hair: "#372620", pants: "#394551" };
const cord = "#252e2c",
  belt = "#233e3a",
  leather = "#805537",
  cream = "#e5c997";
// Solve the two bones in torso space. Keep the elbow outside the jacket.
function reach(arm, elbow, grip, blend) {
  const down = new T.Vector3(0, -1, 0);
  const axis = grip.clone().sub(arm.position);
  const d = T.MathUtils.clamp(axis.length(), 0.05, 0.6139);
  axis.normalize();
  const side = new T.Vector3(-0.55, -1, -0.57);
  side.addScaledVector(axis, -side.dot(axis)).normalize();
  const along = (d * d + 0.304 ** 2 - 0.31 ** 2) / (2 * d);
  const bend = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(side, Math.sqrt(Math.max(0, 0.304 ** 2 - along ** 2)));
  const upper = new T.Quaternion().setFromUnitVectors(
    down,
    bend.clone().normalize(),
  );
  const lower = new T.Quaternion().setFromUnitVectors(
    down,
    axis.multiplyScalar(d).sub(bend).normalize(),
  );
  arm.quaternion.slerp(upper, blend);
  elbow.quaternion.slerp(upper.invert().multiply(lower), blend);
}
function provisions(torso, head, { arm, elbow }, spare, skin) {
  const bottle = joint(torso, 0, 0, 0),
    rice = joint(torso, 0, 0, 0);
  bottle.name = "canteen";
  rice.name = "onigiri";
  bottle.visible = rice.visible = false;
  tube(bottle, "#178da0", 0, -0.025, 0, 0.061, 0.062, 0.218);
  tube(bottle, "#d8ebed", 0, -0.127, 0, 0.062, 0.061, 0.025);
  tube(bottle, "#86d5dc", 0, 0.092, 0, 0.034, 0.061, 0.036);
  tube(bottle, cord, 0, 0.121, 0, 0.039, 0.039, 0.027);
  tube(bottle, "#eef5e1", 0, 0.145, 0, 0.023, 0.023, 0.022);
  // Fingers curve around the outside of the canteen, clear of the sleeve.
  oval(bottle, skin, -0.055, -0.016, 0.002, 0.026, 0.054, 0.038);
  for (let i = 0; i < 4; i++)
    oval(bottle, skin, -0.035, 0.017 - i * 0.021, -0.045, 0.037, 0.013, 0.018);
  const grain = "#fff4d4";
  box(rice, grain, 0, 0.015, 0, 0.174, 0.118, 0.109, 0.039);
  oval(rice, grain, 0, 0.057, 0, 0.068, 0.065, 0.053);
  box(rice, "#193d34", 0, -0.012, 0, 0.081, 0.084, 0.114, 0.009);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      oval(
        rice,
        "#c49d56",
        s * (0.017 + i * 0.014),
        0.085 - i * 0.012,
        -0.051,
        0.005,
        0.003,
        0.004,
      );
  }
  const lips = oval(head, "#8a4834", 0, 0.012, -0.157, 0.029, 0.005, 0.006);
  const bitePoint = joint(head, 0, 0.012, -0.167);
  bitePoint.name = "mouth";
  joint(bottle, 0, 0.156, 0).name = "spout";
  return (action) => {
    const p = action?.progress ?? 0,
      drink = action?.type === "drink";
    const smooth = (lo, hi) => T.MathUtils.smoothstep(p, lo, hi);
    const raised = smooth(0.08, 0.37) * (1 - smooth(0.66, 0.93));
    const hold = smooth(0, 0.12) * (1 - smooth(0.86, 1));
    const sip = smooth(0.34, 0.47) * (1 - smooth(0.59, 0.7));
    const chew = smooth(0.4, 0.48) * (1 - smooth(0.72, 0.83));
    const lift = drink ? raised : raised * (1 - 0.48 * smooth(0.43, 0.52));
    const nod = Math.sin(p * 70);
    head.rotation.x = drink
      ? 0.12 * raised + 0.23 * sip + 0.023 * sip * nod
      : -0.165 * raised + 0.044 * chew * nod;
    head.rotation.y = 0.15 * raised;
    lips.scale.y = 0.005 + (drink ? 0.006 * raised : 0.012 * chew * (1 + nod));
    torso.rotation.y += hold * 0.18;
    bottle.visible = drink && hold > 0.01;
    rice.visible = !drink && hold > 0.01;
    spare.forEach((o) => (o.visible = !bottle.visible));
    if (!hold) return;
    const prop = drink ? bottle : rice;
    const scale =
      smooth(0.06, 0.15) *
      (1 - smooth(0.85, 0.94)) *
      (drink ? 1 : 1 - 0.35 * smooth(0.44, 0.53));
    prop.scale.setScalar(scale);
    prop.rotation.set(
      drink ? lift * 1.33 + sip * 0.61 : lift * 0.46,
      0,
      -0.29 * lift,
    );
    const mouth = bitePoint.position
      .clone()
      .applyQuaternion(head.quaternion)
      .add(head.position);
    const contact = new T.Vector3(0, drink ? 0.156 : 0.114, drink ? 0 : 0.026)
      .multiplyScalar(scale)
      .applyQuaternion(prop.quaternion);
    const grip = new T.Vector3(-0.405, 0.15, -0.07).lerp(
      mouth.sub(contact),
      lift,
    );
    grip.z -= 0.12 * Math.sin(Math.PI * lift);
    grip.x -= 0.11 * Math.sin(Math.PI * lift);
    prop.position.copy(grip);
    reach(arm, elbow, grip, hold);
  };
}

export function hiker(color = 0, hero = 0, sex = 2) {
  const look = heroAt(hero),
    { skin, hair, pants } = { ...base, ...look };
  const root = new T.Group(),
    hip = joint(root, 0, 0.95, 0),
    torso = joint(hip, 0, 0.02, 0),
    head = joint(torso, 0, 0.69, -0.018);
  const coat = colors[color];
  const legs = [],
    arms = [];
  const woman = sex === 1,
    man = sex === 0;
  const wide = woman ? 0.9 : man ? 1.05 : 1;
  oval(hip, pants, 0, 0, 0, woman ? 0.222 : 0.208, 0.15, 0.156);
  box(torso, coat, 0, 0.303, 0, 0.456 * wide, 0.593, 0.308, 0.113);
  oval(torso, coat, 0, 0.498, 0, 0.264 * wide, 0.136, 0.155);
  tube(torso, skin, 0, 0.627, 0, 0.078, 0.094, 0.152);
  oval(torso, coat, 0, 0.573, 0.061, 0.233 * wide, 0.102, 0.164);
  box(torso, cord, 0, 0.298, -0.157, 0.013, 0.53, 0.008);
  box(torso, belt, 0, 0.104, 0.003, 0.479 * wide, 0.079, 0.341, 0.027);
  box(torso, "#77857b", 0, 0.104, -0.17, 0.082, 0.055, 0.019);
  oval(head, skin, 0, 0.094, -0.028, 0.147, 0.185, 0.146);
  oval(head, skin, 0, 0.057, -0.166, 0.027, 0.034, 0.031);
  oval(head, hair, 0, 0.131, 0.012, 0.155, 0.185, 0.156);
  if (!man) {
    oval(head, hair, 0, 0.005, 0.129, 0.065, 0.09, 0.072);
    oval(head, hair, 0.021, -0.05, 0.196, 0.054, 0.122, 0.054).rotation.x =
      -0.45;
  } else if (!["robot", "space"].includes(look.hat)) {
    // Short sideburns and a trimmed beard line.
    for (const s of [-1, 1])
      oval(head, hair, s * 0.128, 0.04, -0.055, 0.022, 0.07, 0.04);
    if (look.hat !== "ninja")
      oval(head, hair, 0, -0.058, -0.098, 0.075, 0.032, 0.05);
  }
  if (woman && !["robot", "space"].includes(look.hat)) {
    // Long hair falls in front of both shoulders, clear of the backpack.
    if (look.hat !== "twintails")
      for (const s of [-1, 1]) {
        oval(head, hair, s * 0.142, 0.015, -0.03, 0.036, 0.13, 0.06);
        oval(
          head,
          hair,
          s * 0.148,
          -0.16,
          -0.085,
          0.038,
          0.14,
          0.045,
        ).rotation.z = s * 0.08;
      }
    oval(head, "#c75a5a", 0, 0.01, -0.166, 0.034, 0.011, 0.01);
  } else if (woman)
    for (const s of [-1, 1])
      oval(
        head,
        coat,
        s * 0.06 + 0.1,
        0.33,
        -0.05,
        0.055,
        0.036,
        0.025,
      ).rotation.z = s * 0.4;
  if (look.hat === "explorer") {
    tube(head, cream, 0, 0.199, -0.025, 0.246, 0.255, 0.022).userData.cap =
      true;
    tube(head, "#d1b384", 0, 0.257, -0.017, 0.146, 0.17, 0.12).userData.cap =
      true;
    oval(head, cream, 0, 0.313, -0.016, 0.146, 0.026, 0.146).userData.cap =
      true;
    tube(head, leather, 0, 0.226, -0.016, 0.167, 0.174, 0.032).userData.cap =
      true;
  } else headgear(look.hat, head, { oval, box, tube }, coat, sex);
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.14, 0.07, 0, 0.024, 0.043, 0.024);
    oval(head, "#203133", s * 0.064, 0.095, -0.158, 0.062, 0.041, 0.018);
    const thigh = joint(hip, s * 0.112, 0, 0),
      shin = joint(thigh, 0, -0.414, 0),
      foot = joint(shin, 0, -0.407, 0);
    tube(thigh, pants, 0, -0.2, 0, 0.111, 0.083, 0.42);
    oval(thigh, pants, 0, -0.408, 0, 0.087, 0.089, 0.09);
    box(thigh, "#465560", s * 0.093, -0.197, 0.008, 0.035, 0.143, 0.144);
    tube(shin, pants, 0, -0.191, 0.008, 0.088, 0.066, 0.395);
    tube(shin, "#26333a", 0, -0.307, 0, 0.079, 0.079, 0.067);
    box(foot, leather, 0, -0.035, -0.048, 0.161, 0.142, 0.278, 0.049);
    box(foot, cord, 0, -0.105, -0.047, 0.169, 0.046, 0.293, 0.017);
    box(foot, "#433b33", 0, 0.03, 0.013, 0.161, 0.079, 0.169, 0.03);
    for (let i = 0; i < 3; i++)
      box(
        foot,
        "#c89860",
        0,
        0.034 - i * 0.012,
        -0.058 - i * 0.022,
        0.11,
        0.009,
        0.009,
      );
    legs.push({ thigh, shin, foot });
    const arm = joint(torso, s * 0.244 * wide, 0.486, 0),
      elbow = joint(arm, 0, -0.304, 0);
    arm.rotation.z = s * 0.112;
    oval(arm, coat, 0, -0.028, 0, 0.092, 0.109, 0.093);
    tube(arm, coat, 0, -0.159, 0, 0.092, 0.074, 0.293);
    oval(elbow, coat, 0, 0, 0, 0.074, 0.078, 0.077);
    tube(elbow, coat, 0, -0.13, 0, 0.076, 0.055, 0.266);
    tube(elbow, cord, 0, -0.263, 0, 0.057, 0.057, 0.039);
    oval(elbow, skin, 0, -0.31, -0.012, 0.051, 0.08, 0.054);
    box(torso, belt, s * 0.157, 0.38, -0.134, 0.056, 0.44, 0.057).rotation.z =
      -s * 0.16;
    oval(torso, belt, s * 0.157, 0.563, 0, 0.044, 0.056, 0.16);
    if (s === 1) {
      const pole = joint(elbow, 0, -0.31, -0.029);
      tube(pole, cord, 0, 0, 0, 0.024, 0.022, 0.189);
      tube(pole, "#a7b8af", 0, -0.431, 0, 0.011, 0.009, 0.72);
      tube(pole, cord, 0, -0.805, 0, 0.026, 0.012, 0.074);
      elbow.userData.pole = pole;
    }
    arms.push({ arm, elbow, s });
  }
  const spare = [];
  const pack = joint(torso, 0, 0.344, 0.245);
  box(pack, "#164643", 0, 0, 0, 0.441, 0.554, 0.261, 0.074);
  box(pack, "#28655b", 0, -0.016, 0.125, 0.331, 0.342, 0.117, 0.045);
  box(pack, "#34766a", 0, 0.212, 0.044, 0.455, 0.139, 0.287, 0.057);
  box(pack, "#cda268", 0, 0.044, 0.19, 0.085, 0.058, 0.014);
  box(pack, cream, 0, 0.048, 0.2, 0.036, 0.023, 0.008);
  tube(pack, "#af8553", 0, -0.246, 0.135, 0.081, 0.081, 0.615).rotation.z =
    Math.PI / 2;
  for (const s of [-1, 1]) {
    box(pack, belt, s * 0.132, 0.052, 0.183, 0.03, 0.325, 0.02);
    box(pack, "#98aaa3", s * 0.132, 0.121, 0.194, 0.041, 0.04, 0.022);
    tube(pack, cord, s * 0.163, -0.246, 0.135, 0.087, 0.087, 0.032).rotation.z =
      Math.PI / 2;
    tube(
      pack,
      "#dec59a",
      s * 0.309,
      -0.246,
      0.135,
      0.069,
      0.069,
      0.009,
    ).rotation.z = Math.PI / 2;
    tube(
      pack,
      leather,
      s * 0.315,
      -0.246,
      0.135,
      0.034,
      0.034,
      0.01,
    ).rotation.z = Math.PI / 2;
    const flask = tube(
      pack,
      "#178da0",
      s * 0.236,
      -0.04,
      0.036,
      0.049,
      0.049,
      0.222,
    );
    const cap = tube(pack, cord, s * 0.236, 0.087, 0.036, 0.037, 0.037, 0.036);
    if (s === -1) spare.push(flask, cap);
    box(pack, "#235449", s * 0.222, -0.109, 0.04, 0.133, 0.151, 0.143, 0.037);
  }
  const cargo = joint(pack, 0, 0.366, 0.03);
  cargo.visible = false;
  box(cargo, leather, 0, 0, 0, 0.37, 0.19, 0.22);
  for (const s of [-1, 1])
    box(cargo, coat, s * 0.136, 0, 0, 0.032, 0.198, 0.23);
  box(cargo, cream, 0, 0, 0.114, 0.12, 0.038, 0.01);
  box(cargo, cream, 0, 0, 0.114, 0.038, 0.12, 0.01);
  const gesture = provisions(torso, head, arms[0], spare, skin);
  // Two raised fingers, only shown by the peace-sign pose.
  const vee = (arms[0].vee = joint(arms[0].elbow, 0, -0.39, -0.012));
  for (const s of [-1, 1])
    oval(vee, skin, s * 0.028, -0.035, 0, 0.014, 0.062, 0.015).rotation.z =
      s * 0.3;
  vee.visible = false;
  let phase = 0,
    walk = 0;
  root.userData.color = color;
  const left = arms[0];
  root.userData.palm = joint(left.elbow, 0, -0.31, -0.012);
  // Bring a caught berry from the open palm to the mouth and then lower the arm.
  root.userData.catchBerry = (t) => {
    const lift =
      T.MathUtils.smoothstep(t, 0, 0.47) *
      (1 - T.MathUtils.smoothstep(t, 0.7, 1));
    const hold =
      T.MathUtils.smoothstep(t, -0.32, 0) *
      (1 - T.MathUtils.smoothstep(t, 0.72, 1));
    head.rotation.x += lift * (-0.125 + 0.05 * Math.sin(t * 32));
    head.rotation.y += lift * 0.17;
    const mouth = new T.Vector3(0, 0.012, -0.167)
      .applyQuaternion(head.quaternion)
      .add(head.position);
    const grip = new T.Vector3(-0.385, 0.34, -0.365).lerp(
      mouth.add(new T.Vector3(-0.03, -0.07, -0.04)),
      lift,
    );
    reach(left.arm, left.elbow, grip, hold);
  };
  root.userData.toss = (t) => {
    const swing = T.MathUtils.smoothstep(t, 0.29, 0.63);
    const weight =
      T.MathUtils.smoothstep(t, 0, 0.28) *
      (1 - T.MathUtils.smoothstep(t, 0.65, 1));
    left.arm.rotation.x = T.MathUtils.lerp(
      left.arm.rotation.x,
      -0.8 + 2.55 * swing,
      weight,
    );
    left.arm.rotation.z = T.MathUtils.lerp(
      left.arm.rotation.z,
      -0.78 + 0.52 * swing,
      weight,
    );
    left.elbow.rotation.x = T.MathUtils.lerp(
      left.elbow.rotation.x,
      1.95 - 1.7 * swing,
      weight,
    );
    torso.rotation.y += weight * (0.35 - 0.68 * swing);
  };
  root.userData.flinch = (t) => {
    const w = Math.sin(t * Math.PI);
    torso.rotation.z = w * 0.16 * Math.sin(t * 10);
    hip.position.y -= 0.12 * w;
    torso.rotation.x -= 0.22 * w;
  };
  // Tools for catching wild food, held in the right hand only while in use.
  const right = arms[1],
    hand = joint(right.elbow, 0, -0.33, -0.02),
    toolMat = new T.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.8 }),
    tools = {};
  const stick = (len, r = 0.018) =>
    new T.Mesh(new T.CylinderGeometry(r, r, len, 6), toolMat);
  {
    const rod = new T.Group(),
      pole = stick(1.7, 0.016);
    pole.position.y = 0.8;
    rod.add(pole);
    const line = new T.Mesh(
      new T.CylinderGeometry(0.004, 0.004, 1.2, 4),
      new T.MeshBasicMaterial({ color: 0xf2f2f2 }),
    );
    line.position.set(0, 1.05, -0.35);
    line.rotation.x = 0.9;
    rod.add(line);
    rod.rotation.x = -1.1;
    tools.fish = rod;
    const net = new T.Group(),
      handle = stick(1.1);
    handle.position.y = 0.55;
    const hoop = new T.Mesh(
      new T.TorusGeometry(0.17, 0.014, 6, 16),
      new T.MeshStandardMaterial({ color: 0x8a8f94 }),
    );
    hoop.position.y = 1.2;
    const mesh = new T.Mesh(
      new T.ConeGeometry(0.16, 0.25, 12, 1, true),
      new T.MeshStandardMaterial({
        color: 0xe8efe6,
        transparent: true,
        opacity: 0.55,
        side: T.DoubleSide,
      }),
    );
    mesh.position.y = 1.08;
    mesh.rotation.x = Math.PI;
    net.add(handle, hoop, mesh);
    net.rotation.x = -1.2;
    tools.frogs = net;
    const jar = new T.Mesh(
      new T.CylinderGeometry(0.07, 0.07, 0.14, 10),
      new T.MeshStandardMaterial({
        color: 0xbfe2ef,
        transparent: true,
        opacity: 0.6,
      }),
    );
    jar.position.y = -0.05;
    tools.bugs = jar;
    for (const t of Object.values(tools)) {
      t.visible = false;
      hand.add(t);
    }
  }
  // Casting a rod, crouching at a log, or scooping a pond; t runs from 0 to 1.
  root.userData.catchWild = (kind, t) => {
    for (const [k, tool] of Object.entries(tools)) tool.visible = k === kind;
    if (!kind) return;
    const S = T.MathUtils.smoothstep,
      inOut = S(t, 0, 0.15) * (1 - S(t, 0.88, 1));
    if (kind === "fish") {
      const cast = S(t, 0.08, 0.28),
        reel = S(t, 0.72, 0.9),
        bob = t > 0.3 && t < 0.72 ? Math.sin(t * 60) * 0.05 : 0;
      right.arm.rotation.x = -1.4 + 1.1 * cast - 0.9 * reel + bob;
      right.elbow.rotation.x = 0.5;
      left.arm.rotation.x = -0.9 * inOut;
      left.elbow.rotation.x = 0.9 * inOut;
      torso.rotation.x += 0.15 * cast - 0.2 * reel;
    } else if (kind === "bugs") {
      const down = S(t, 0, 0.25) * (1 - S(t, 0.8, 1)),
        dig = t > 0.25 && t < 0.8 ? Math.sin(t * 40) * 0.25 : 0;
      hip.position.y -= 0.38 * down;
      torso.rotation.x += 0.7 * down;
      for (const { thigh, shin } of legs) {
        thigh.rotation.x += -1.1 * down;
        shin.rotation.x += 1.6 * down;
      }
      left.arm.rotation.x = -1.2 * down + dig;
      left.elbow.rotation.x = 0.4;
      right.arm.rotation.x = -0.9 * down;
      right.elbow.rotation.x = 0.8 * down;
      head.rotation.x += 0.4 * down;
    } else {
      const lean = inOut,
        scoop = S(t, 0.2, 0.45) * (1 - S(t, 0.55, 0.85));
      torso.rotation.x += 0.45 * lean;
      hip.position.y -= 0.12 * lean;
      right.arm.rotation.x = -0.6 - 1.1 * scoop;
      right.elbow.rotation.x = 0.3;
      left.arm.rotation.x = -0.7 * lean;
    }
  };
  // A road bike under the hiker, shown only for the cycling leg.
  const bike = new T.Group(),
    frameMat = new T.MeshStandardMaterial({ color: 0xd8432f, roughness: 0.5 }),
    tyre = new T.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 }),
    wheels = [];
  for (const z of [-0.52, 0.52]) {
    const w = new T.Mesh(new T.TorusGeometry(0.34, 0.035, 6, 20), tyre);
    w.rotation.y = Math.PI / 2;
    w.position.set(0, 0.36, z);
    const spokes = new T.Mesh(
      new T.CylinderGeometry(0.31, 0.31, 0.01, 8, 1, true),
      new T.MeshStandardMaterial({ color: 0xbbbbbb, wireframe: true }),
    );
    spokes.rotation.z = Math.PI / 2;
    w.add(spokes);
    bike.add(w);
    wheels.push(w);
  }
  // Frame: seat tube, down tube, top tube, stays and fork.
  const bar3 = (y1, z1, y2, z2) => {
    const len = Math.hypot(y2 - y1, z2 - z1),
      m = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, len, 6), frameMat);
    m.position.set(0, (y1 + y2) / 2, (z1 + z2) / 2);
    m.rotation.x = Math.atan2(z2 - z1, y2 - y1);
    bike.add(m);
  };
  bar3(0.38, -0.06, 0.86, 0.14);
  bar3(0.38, -0.06, 0.8, -0.42);
  bar3(0.86, 0.14, 0.8, -0.42);
  bar3(0.38, -0.06, 0.36, 0.52);
  bar3(0.86, 0.14, 0.36, 0.52);
  bar3(0.8, -0.42, 0.36, -0.52);
  bar3(0.8, -0.42, 0.92, -0.45);
  const crank = new T.Mesh(
    new T.CylinderGeometry(0.06, 0.06, 0.05, 10),
    new T.MeshStandardMaterial({ color: 0x555555 }),
  );
  crank.rotation.z = Math.PI / 2;
  crank.position.set(0, 0.38, -0.06);
  bike.add(crank);
  const seat = new T.Mesh(new T.BoxGeometry(0.1, 0.04, 0.24), tyre);
  seat.position.set(0, 0.89, 0.17);
  const bar = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.42, 6), tyre);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.93, -0.47);
  bike.add(seat, bar);
  bike.visible = false;
  root.add(bike);
  // Swimming, cycling or running; the walk cycle drives the pose.
  // Conventions for these joints: a positive x turn swings an arm or thigh
  // forward, a negative one bends a knee back; the torso leans forward when negative.
  const THIGH = 0.414,
    SHIN = 0.407,
    BB = { y: 0.38, z: -0.06 },
    CRANK = 0.16;
  // Two-bone reach: the angles that put the ankle at (y, z) from the hip.
  function reachLeg(hy, hz, ty, tz) {
    const dy = ty - hy,
      dz = tz - hz,
      far = Math.min(Math.hypot(dy, dz), THIGH + SHIN - 0.005),
      down = Math.atan2(-dz, -dy),
      atHip = Math.acos(
        (THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far),
      ),
      atAnkle = Math.acos(
        (SHIN * SHIN + far * far - THIGH * THIGH) / (2 * SHIN * far),
      );
    const thigh = down + atHip;
    return { thigh, shin: down - atAnkle - thigh };
  }
  root.userData.leg = (mode, dt, speed, dive = null) => {
    const racing = ["swim", "bike", "race", "dive"].includes(mode);
    bike.visible = mode === "bike";
    pack.visible = !racing;
    for (const { elbow } of arms)
      if (elbow.userData.pole) elbow.userData.pole.visible = !racing;
    hip.rotation.x = 0;
    if (mode === "dive" && dive) {
      // Arms stretched past the head, body straightening out as it flies in.
      hip.rotation.x = -1.5 * dive.tilt;
      hip.position.set(0, 0.95 - 0.6 * dive.tilt, 0);
      torso.rotation.set(-0.15 * (1 - dive.tilt), 0, 0);
      head.rotation.set(0.25, 0, 0);
      for (const { arm, elbow, s } of arms) {
        arm.rotation.set(Math.PI * (0.55 + 0.45 * dive.tilt), 0, s * 0.08);
        elbow.rotation.x = 0.05;
      }
      for (const { thigh, shin, foot } of legs) {
        thigh.rotation.set(0.25 * (1 - dive.tilt), 0, 0);
        shin.rotation.x = -0.3 * (1 - dive.tilt);
        foot.rotation.x = -1.2 * dive.tilt;
      }
    } else if (mode === "swim") {
      // Front crawl: face down, body rolling, arms turning over in turn.
      const p = phase * 0.7,
        turn = Math.PI * 2;
      hip.rotation.x = -1.5;
      hip.position.y = 0.3;
      hip.position.z = 0;
      torso.rotation.x = 0;
      torso.rotation.y = 0.35 * Math.sin(p);
      head.rotation.x = -0.35;
      head.rotation.y = 0.9 * Math.max(0, Math.sin(p)) ** 6;
      for (const { arm, elbow, s } of arms) {
        const a = (((p + (s > 0 ? Math.PI : 0)) % turn) + turn) % turn,
          angle = Math.PI - a;
        arm.rotation.set(angle, 0, s * 0.12);
        // Pull with a long arm, bring it back over the water with a high elbow.
        elbow.rotation.x = angle < 0 ? 1.2 : 0.25;
      }
      for (const [i, { thigh, shin, foot }] of legs.entries()) {
        thigh.rotation.set(0.18 * Math.sin(p * 3 + i * Math.PI), 0, 0);
        shin.rotation.x =
          -0.15 - 0.12 * Math.max(0, Math.sin(p * 3 + i * Math.PI));
        foot.rotation.x = -1.3;
      }
    } else if (mode === "bike") {
      // Seated on the saddle, leaning to the bars, feet turning the cranks.
      const p = phase * 0.8;
      for (const w of wheels) w.rotation.x -= speed * dt * 3;
      hip.position.set(0, 0.95, 0.16);
      torso.rotation.x = -0.75;
      torso.rotation.y = 0;
      head.rotation.x = 0.55;
      for (const [i, { thigh, shin, foot }] of legs.entries()) {
        const a = p + i * Math.PI,
          ty = BB.y + CRANK * Math.cos(a) + 0.07,
          tz = BB.z + CRANK * Math.sin(a);
        const r = reachLeg(0.95, 0.16, ty, tz);
        thigh.rotation.set(r.thigh, 0, 0);
        shin.rotation.x = r.shin;
        foot.rotation.x = -(r.thigh + r.shin) + 0.15;
      }
      for (const { arm, elbow, s } of arms) {
        arm.rotation.set(1.6, 0, s * 0.08);
        elbow.rotation.x = 0.2;
      }
    } else hip.position.z = 0;
  };
  // Tiredness from 0 (fresh) to 1 (spent): panting, hunched shoulders, heavy arms.
  root.userData.tire = (t, level) => {
    if (level <= 0) return;
    const breath = Math.sin(t * (5 + 7 * level));
    torso.rotation.x += 0.1 + 0.32 * level + 0.07 * level * breath;
    torso.scale.set(1 + 0.03 * level * breath, 1, 1 + 0.03 * level * breath);
    head.rotation.x = 0.2 * level + 0.12 * level * breath;
    hip.position.y -= 0.04 * level;
    for (const { arm, elbow } of arms) {
      arm.rotation.x *= 1 - 0.35 * level;
      elbow.rotation.x *= 1 - 0.3 * level;
    }
  };
  root.userData.strike = (id, t) =>
    strike({ hip, torso, head, legs, arms }, id, t);
  root.userData.animate = (
    dt,
    gait,
    jump,
    wave = 0,
    action = null,
    carrying = false,
  ) => {
    root.userData.handsBusy = !!action;
    vee.visible = false;
    cargo.visible = carrying;
    walk = T.MathUtils.damp(walk, gait ? 1 : 0, 12, dt);
    phase += dt * (gait === 2 ? 12 : 8) * walk;
    const stride = Math.sin(phase) * walk;
    torso.rotation.z = 0;
    head.rotation.z = 0;
    head.rotation.x = 0;
    torso.scale.set(1, 1, 1);
    torso.rotation.x = -0.09 - 0.05 * walk;
    torso.rotation.y = stride * 0.125;
    hip.position.y = 0.95 + 0.034 * Math.abs(stride);
    for (let i = 0; i < 2; i++) {
      const { thigh, shin, foot } = legs[i],
        { arm, elbow, s } = arms[i];
      const step = stride * s,
        lift = Math.max(0, Math.cos(phase) * s) * walk;
      thigh.rotation.z = 0;
      thigh.rotation.x = step * 0.47 + lift * 0.26 + jump * 0.23;
      shin.rotation.x = -lift * 0.84 - jump * 0.44;
      foot.rotation.x = -thigh.rotation.x - shin.rotation.x * 0.73;
      arm.rotation.set(-step * 0.34 - 0.07, 0, s * 0.112);
      elbow.rotation.set(0.35 + walk * 0.18, 0, 0);
      if (s === -1)
        arm.rotation.z =
          wave > 0 && !action ? -2.45 + 0.28 * Math.sin(wave * 14) : -0.11;
      if (elbow.userData.pole) {
        elbow.userData.pole.visible = true;
        elbow.userData.pole.rotation.x =
          -elbow.rotation.x - arm.rotation.x + 0.12 + step * 0.24;
      }
    }
    gesture(action);
  };
  root.scale.setScalar((look.size ?? 1) * (woman ? 0.97 : 1));
  root.traverse((o) => {
    if (o.isMesh) o.userData.hikerPart = true;
  });
  return root;
}
