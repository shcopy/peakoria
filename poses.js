// The ID sent to friends is index + 1, and zero means no pose. Append only.
export const poses = [
  { name: "比耶", icon: "✌" },
  { name: "萬歲", icon: "🙌" },
  { name: "叉腰", icon: "😎" },
  { name: "大字跳", icon: "🤸" },
  { name: "坐下休息", icon: "🧘" },
  { name: "指向遠方", icon: "👉" },
  { name: "飛踢", icon: "🥋" },
  { name: "害羞", icon: "🙈" },
];
export const validStance = (v) =>
  v === undefined || (Number.isInteger(v) && v >= 0 && v < 64);

// left/right arm: [x, z outward, elbow]; legs: [thigh x, outward, shin]
const body = {
  1: { l: [0.75, 0.75, 2.05], r: [-0.45, 0.85, 1.5], head: 0.16, vee: true },
  2: { l: [0, 2.6, 0.15], r: [0, 2.6, 0.15], head: 0, bounce: 0.05 },
  3: { l: [-0.45, 0.85, 1.5], r: [-0.45, 0.85, 1.5], head: 0, chest: 0.12 },
  4: {
    l: [0, 2.15, 0.1],
    r: [0, 2.15, 0.1],
    ll: [0, 0.62, 0],
    rl: [0, 0.62, 0],
    head: 0,
    hop: 0.5,
  },
  5: {
    l: [-0.5, 0.35, 0.1],
    r: [-0.5, 0.35, 0.1],
    ll: [1.5, 0.16, -0.12],
    rl: [1.5, 0.16, -0.12],
    head: 0.08,
    hip: 0.2,
  },
  6: { l: [1.45, 0.75, 0], r: [-0.3, 0.6, 1.3], head: 0, turn: 0.35 },
  7: {
    l: [0.9, 0.5, 1.6],
    r: [0.4, 0.7, 1.7],
    ll: [1.55, 0.1, -0.05],
    rl: [-0.2, 0.1, -0.4],
    head: 0,
    hop: 0.22,
    chest: 0.25,
  },
  8: {
    l: [1.5, -0.12, 2.05],
    r: [1.5, -0.12, 2.05],
    ll: [0.1, -0.08, 0],
    rl: [0.1, -0.08, 0],
    head: 0.2,
  },
};
export function strike({ hip, torso, head, legs, arms }, id, t) {
  const p = body[id];
  if (!p) return;
  if (arms[0].vee) arms[0].vee.visible = !!p.vee;
  const beat = Math.sin(t * 4);
  torso.rotation.set(p.chest ?? 0, p.turn ?? 0, 0);
  head.rotation.set(0, -(p.turn ?? 0) * 0.4, p.head + 0.03 * beat);
  hip.position.y =
    (p.hip ?? 0.95) +
    (p.hop ?? 0) * (0.75 + 0.25 * beat) +
    (p.bounce ?? 0) * Math.abs(beat);
  arms.forEach(({ arm, elbow, s }, i) => {
    const [x, out, bend] = i ? p.r : p.l;
    arm.rotation.set(x, 0, s * out);
    elbow.rotation.set(bend, 0, 0);
    if (elbow.userData.pole) elbow.userData.pole.visible = false;
  });
  legs.forEach(({ thigh, shin, foot }, i) => {
    const [x, out, bend] = (i ? p.rl : p.ll) ?? [0, 0.05, 0];
    thigh.rotation.set(x, 0, (i ? 1 : -1) * out);
    shin.rotation.x = bend;
    foot.rotation.x = p.hip ? -0.2 : 0;
  });
}
