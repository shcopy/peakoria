import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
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
const skin = "#d49570",
  hair = "#372620",
  pants = "#394551",
  cord = "#252e2c",
  belt = "#233e3a",
  leather = "#805537",
  cream = "#e5c997";
export function hiker(color = 0) {
  const root = new T.Group(),
    hip = joint(root, 0, 0.95, 0),
    torso = joint(hip, 0, 0.02, 0),
    head = joint(torso, 0, 0.69, -0.018);
  const coat = colors[color];
  const legs = [],
    arms = [];
  oval(hip, pants, 0, 0, 0, 0.208, 0.15, 0.156);
  box(torso, coat, 0, 0.303, 0, 0.456, 0.593, 0.308, 0.113);
  oval(torso, coat, 0, 0.498, 0, 0.264, 0.136, 0.155);
  tube(torso, skin, 0, 0.627, 0, 0.078, 0.094, 0.152);
  oval(torso, coat, 0, 0.573, 0.061, 0.233, 0.102, 0.164);
  box(torso, cord, 0, 0.298, -0.157, 0.013, 0.53, 0.008);
  box(torso, belt, 0, 0.104, 0.003, 0.479, 0.079, 0.341, 0.027);
  box(torso, "#77857b", 0, 0.104, -0.17, 0.082, 0.055, 0.019);
  oval(head, skin, 0, 0.094, -0.028, 0.147, 0.185, 0.146);
  oval(head, skin, 0, 0.057, -0.166, 0.027, 0.034, 0.031);
  oval(head, hair, 0, 0.131, 0.012, 0.155, 0.185, 0.156);
  oval(head, hair, 0, 0.005, 0.129, 0.065, 0.09, 0.072);
  oval(head, hair, 0.021, -0.05, 0.196, 0.054, 0.122, 0.054).rotation.x = -0.45;
  tube(head, cream, 0, 0.199, -0.025, 0.246, 0.255, 0.022).userData.cap = true;
  tube(head, "#d1b384", 0, 0.257, -0.017, 0.146, 0.17, 0.12).userData.cap =
    true;
  oval(head, cream, 0, 0.313, -0.016, 0.146, 0.026, 0.146).userData.cap = true;
  tube(head, leather, 0, 0.226, -0.016, 0.167, 0.174, 0.032).userData.cap =
    true;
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
    const arm = joint(torso, s * 0.244, 0.486, 0),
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
    tube(pack, "#92aeb3", s * 0.236, -0.04, 0.036, 0.049, 0.049, 0.222);
    tube(pack, cord, s * 0.236, 0.087, 0.036, 0.037, 0.037, 0.036);
    box(pack, "#235449", s * 0.222, -0.109, 0.04, 0.133, 0.151, 0.143, 0.037);
  }
  let phase = 0,
    walk = 0;
  root.userData.color = color;
  root.userData.animate = (dt, gait, jump, wave = 0) => {
    walk = T.MathUtils.damp(walk, gait ? 1 : 0, 12, dt);
    phase += dt * (gait === 2 ? 12 : 8) * walk;
    const stride = Math.sin(phase) * walk;
    torso.rotation.x = -0.09 - 0.05 * walk;
    torso.rotation.y = stride * 0.125;
    hip.position.y = 0.95 + 0.034 * Math.abs(stride);
    for (let i = 0; i < 2; i++) {
      const { thigh, shin, foot } = legs[i],
        { arm, elbow, s } = arms[i];
      const step = stride * s,
        lift = Math.max(0, Math.cos(phase) * s) * walk;
      thigh.rotation.x = step * 0.47 + lift * 0.26 + jump * 0.23;
      shin.rotation.x = -lift * 0.84 - jump * 0.44;
      foot.rotation.x = -thigh.rotation.x - shin.rotation.x * 0.73;
      arm.rotation.x = -step * 0.34 - 0.07;
      elbow.rotation.x = 0.35 + walk * 0.18;
      if (s === -1)
        arm.rotation.z = wave > 0 ? -2.45 + 0.28 * Math.sin(wave * 14) : -0.11;
      if (elbow.userData.pole)
        elbow.userData.pole.rotation.x =
          -elbow.rotation.x - arm.rotation.x + 0.12 + step * 0.24;
    }
  };
  root.traverse((o) => {
    if (o.isMesh) o.userData.hikerPart = true;
  });
  return root;
}
