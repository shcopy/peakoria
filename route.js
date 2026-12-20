// Where everything stands on the mountain. Every other module reads positions from here.
// z falls from START to SUMMIT along the trail; side is metres from its centre.
export const ROUTE = 2; // Raise when the layout changes, so old saves and times are told apart.
export const START = 160;
export const SUMMIT = -1340;
export const pathX = (z) =>
  Math.sin((160 - z) * 0.028) * 17 + Math.sin((160 - z) * 0.061) * 5;

export const edges = { snow: -590, lava: -770, bridge: -945, star: -1130 };
const order = Object.entries(edges);
export const zoneAt = (z) =>
  order.findLast(([, start]) => z <= start)?.[0] ?? "forest";

export const stages = [
  ["登山口", START, "前往迷霧森林", "沿著山徑與黃色路標前進。"],
  ["迷霧森林", 40, "穿越瀑布峽谷", "注意視野，跟隨山徑。"],
  ["瀑布峽谷", -90, "挑戰絕壁山徑", "穿越木橋，過橋後有溪谷營地。"],
  ["絕壁山徑", -230, "前往高山營地", "坡度提高，記得補充體力。"],
  ["高山營地", -375, "前往雲海平台", "按 E 使用營地補給。"],
  ["雲海平台", -520, "穿越冰晶雪原", "在營地補給後再進雪原。"],
  ["冰晶雪原", -600, "闖過熔岩峽谷", "藍色冰面又快又滑，提早轉向。"],
  ["熔岩峽谷", -775, "走上風之天橋", "整排火口會同時噴發，等熄滅再衝。"],
  ["風之天橋", -950, "尋找星空神殿", "側風會推人，偏離橋面會變慢。"],
  ["星空神殿", -1140, "登上天頂星台", "最後一處營地，跟著星燈前進。"],
  ["天頂星台", SUMMIT, "抵達山頂！", "與三角點互動完成登頂。"],
].map(([name, z, next, desc]) => ({ name, z, next, desc }));

export const CAMPS = [
  { z: -165, name: "溪谷營地", color: 0x6fae6a },
  { z: -375, name: "高山營地", color: 0xe1a74d },
  { z: -520, name: "雲海平台營地", color: 0x4f9fc4 },
  { z: -752, name: "冰原營地", color: 0xd9694f },
  { z: -1150, name: "星空營地", color: 0x9b7fe0 },
];
// Planked stretches, from the lower end to the upper end.
export const bridges = [
  [-82, -104],
  [-952, -1124],
];
export const onBridge = (z) => bridges.some(([a, b]) => z <= a && z >= b);
// Slick blue ice inside the snow field.
export const iceSheets = [
  [-610, -632],
  [-650, -674],
  [-704, -730],
];
export const onSheet = (z) => iceSheets.some(([a, b]) => z <= a && z >= b);

export const taskSpots = [
  [96, 1],
  [-30, -1],
  [-262, 1],
  [CAMPS[1].z, -1],
  [-690, -1],
  [-862, 1],
  [-1040, -1],
  [-1255, 1],
].map(([z, side]) => ({ z, side }));

// Places things one after another, moving each uphill until it has room.
const taken = [];
const free = (z, gap) => taken.every((t) => Math.abs(t.z - z) >= gap + t.gap);
function settle(z, gap, reach = 12) {
  for (let k = 0; k <= reach; k += 0.5)
    for (const at of [z - k, z + k])
      if (free(at, gap)) {
        taken.push({ z: at, gap });
        return at;
      }
  return null;
}
for (const { z } of taskSpots) taken.push({ z, gap: 4.4 });
for (const { z } of CAMPS) taken.push({ z, gap: 2 });

const herd = [
  "梅花鹿 猴子",
  "老虎 獅子 馬 老鼠 水牛 野兔 東方神龍 青蛇 綿羊 公雞 山犬 野豬 赤腹松鼠 猴子 梅花鹿 熊貓 獅子 馬 狐狸 老虎 野兔",
  "企鵝 北極熊 狐狸 企鵝 無尾熊",
  "陸龜 大象 野豬 陸龜 東方神龍",
  "長頸鹿 貓頭鷹 猴子 長頸鹿 貓頭鷹",
  "獨角獸 貓頭鷹 熊貓 獨角獸 大象 梅花鹿",
]
  .join(" ")
  .split(" ");
// The index is the target ID on the network, so all players need the same list.
export const encounters = herd.map((name, i) => {
  if (i < 2) {
    const z = [155.5, 156.95][i];
    taken.push({ z, gap: 2.4 });
    return [name, z];
  }
  return [name, settle(140 - ((i - 2) * 1455) / (herd.length - 3), 2.4)];
});

export const badges = [
  132, 60, -60, -185, -300, -430, -560, -640, -800, -980, -1085, -1285,
].map((z) => settle(z, 1));
export const rivalSpots = [118, -50, -330, -601, -778, -1010, -1200].map((z) =>
  settle(z, 1.2),
);

// Vents: lone ones to walk around, and full rows that must be timed.
export const vents = [];
for (const [z, kind] of [
  [-786, 1.1],
  [-797, -1],
  [-808, 0],
  [-818, "row"],
  [-829, 1.2],
  [-839, -1.1],
  [-849, "row"],
  [-874, 0],
  [-884, "row"],
  [-894, 1],
  [-904, -1.2],
  [-914, "row"],
  [-922, "row"],
  [-933, 0.2],
])
  for (const side of kind === "row" ? [-2.3, 0, 2.3] : [kind])
    vents.push({ z, side, phase: (-z * 0.37) % 3.6, row: kind === "row" });

const pattern = {
  forest: "puddle rock mud trap rock sand puddle trap mud rock sand",
  snow: "rock trap puddle rock",
  star: "trap rock sand rock",
};
const sizes = { rock: 0.6, trap: 0.8, puddle: 1.1, mud: 1.3, sand: 1.4 };
const sides = {
  rock: [-0.3, 1, 0.2, -0.9],
  puddle: [0.9, -0.2, -0.9],
  other: [0.9, -0.9, -0.8, 0.8],
};
export const hazardSpots = [];
for (let z = 147, n = 0; z > SUMMIT + 12; z -= 16.5) {
  const kinds = pattern[zoneAt(z)]?.split(" ");
  if (!kinds || zoneAt(z - 9) !== zoneAt(z + 9)) continue;
  const kind = kinds[n % kinds.length],
    r = sizes[kind],
    options = sides[kind] ?? sides.other;
  const nearBridge = bridges.some(([a, b]) => z < a + 16 && z > b - 4);
  if (nearBridge) continue;
  const at = settle(z, r + 0.2, 5);
  if (at === null) continue;
  hazardSpots.push({
    id: n,
    kind,
    z: at,
    side: options[n % options.length],
    r,
  });
  n++;
}

// The first route, kept only to carry old journeys over.
const before = [160, 104, 47, -12, -80, -145, -185, -245, -310, -358, -385];
const oldBadges = [132, 81, 17, -49, -116, -180, -262, -330];
export function carryZ(z) {
  if (z >= before[0]) return z;
  for (let i = 1; i < before.length; i++)
    if (z >= before[i]) {
      const k = (before[i - 1] - z) / (before[i - 1] - before[i]);
      return stages[i - 1].z + (stages[i].z - stages[i - 1].z) * k;
    }
  return SUMMIT + 8;
}
// Moves a saved journey to the matching place on this route.
export function carrySave(s) {
  if (!s || s.route === ROUTE) return s;
  const num = (v, d) => (Number.isFinite(v) ? v : d);
  const z = carryZ(num(s.z, START)),
    best = Math.min(z, carryZ(num(s.best, START)));
  const { camp, camp2, ...rest } = s;
  const collected = (Array.isArray(s.collected) ? s.collected : [])
    .map((old) => badges[oldBadges.indexOf(old)])
    .filter((v) => v !== undefined);
  return {
    ...rest,
    route: ROUTE,
    z,
    best,
    x: pathX(z),
    stage: Math.max(
      0,
      stages.findLastIndex((p) => best <= p.z + 2),
    ),
    task: [0, 1, 2, 3, 4, num(s.z, 0) < -245 ? 7 : 5, 8][s.task] ?? 0,
    camps: [...(camp ? [1] : []), ...(camp2 ? [2] : [])],
    collected,
    coins: collected.length,
    // Keep the pace honest: the same progress takes longer here.
    elapsed: num(s.elapsed, 0) * 2.75,
    meals: num(s.meals, 3) + 2,
    bottles: num(s.bottles, 3) + 2,
    fill: 0,
    filling: false,
  };
}
