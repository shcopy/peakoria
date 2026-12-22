// Where everything stands on the mountain. Every other module reads positions from here.
// z falls from START to SUMMIT along the trail; side is metres from its centre.
// There are two mountains; the page picks one before anything is built.

export const MOUNTAINS = [
  {
    key: "main",
    name: "峰境主峰",
    line: "雲海星台線",
    route: 2, // Raise when the layout changes, so old saves and times are told apart.
    start: 160,
    summit: -1340,
    pathX: (z) =>
      Math.sin((160 - z) * 0.028) * 17 + Math.sin((160 - z) * 0.061) * 5,
    edges: { snow: -590, lava: -770, bridge: -945, star: -1130 },
    stages: [
      ["登山口", 160, "前往迷霧森林", "沿著山徑與黃色路標前進。"],
      ["迷霧森林", 40, "穿越瀑布峽谷", "注意視野，跟隨山徑。"],
      ["瀑布峽谷", -90, "挑戰絕壁山徑", "穿越木橋，過橋後有溪谷營地。"],
      ["絕壁山徑", -230, "前往高山營地", "坡度提高，記得補充體力。"],
      ["高山營地", -375, "前往雲海平台", "前方岔路：雲海步道或雲杉林道。"],
      ["雲海平台", -520, "穿越冰晶雪原", "在營地補給後再進雪原。"],
      ["冰晶雪原", -600, "闖過熔岩峽谷", "藍色冰面又快又滑，提早轉向。"],
      ["熔岩峽谷", -775, "走上風之天橋", "整排火口會同時噴發，等熄滅再衝。"],
      ["風之天橋", -950, "尋找星空神殿", "側風會推人，偏離橋面會變慢。"],
      ["星空神殿", -1140, "登上天頂星台", "最後一處營地，跟著星燈前進。"],
      ["天頂星台", -1340, "抵達山頂！", "與三角點互動完成登頂。"],
    ],
    camps: [
      [-165, "溪谷營地", 0x6fae6a],
      [-375, "高山營地", 0xe1a74d],
      [-520, "雲海平台營地", 0x4f9fc4],
      [-752, "冰原營地", 0xd9694f],
      [-1150, "星空營地", 0x9b7fe0],
    ],
    bridges: [
      [-82, -104],
      [-952, -1124],
    ],
    ice: [
      [-610, -632],
      [-650, -674],
      [-704, -730],
    ],
    tasks: [
      [96, 1],
      [-30, -1],
      [-262, 1],
      [-375, -1],
      [-690, -1],
      [-862, 1],
      [-1040, -1],
      [-1255, 1],
    ],
    fork: {
      from: -392,
      to: -505,
      side: -1,
      main: "雲海步道",
      branch: "雲杉林道",
      mainNote: "較直，有泥沼與陷阱",
      branchNote: "繞一點路，有山泉和觀景台",
    },
    badges: [
      132, 60, -60, -185, -300, -430, -560, -640, -800, -980, -1085, -1285,
    ],
    rivals: [118, -50, -330, -601, -778, -1010, -1200],
    vents: [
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
    ],
  },
  {
    key: "south",
    name: "南峰",
    line: "星湖夕照線",
    route: 3,
    start: 160,
    summit: -1040,
    pathX: (z) =>
      -Math.sin((160 - z) * 0.023) * 19 + Math.sin((160 - z) * 0.072) * 4,
    edges: { snow: -330, lava: -500, bridge: -655, star: -830 },
    stages: [
      ["南峰登山口", 160, "走進竹林步道", "南峰比主峰短，但更陡、更熱鬧。"],
      ["竹林步道", 60, "前往雙瀑溪谷", "竹林裡的動物很多，小心食物被搶。"],
      ["雙瀑溪谷", -40, "登上杜鵑稜線", "過了木橋就是溪畔營地。"],
      ["杜鵑稜線", -150, "前往星湖營地", "前方岔路：稜線捷徑或湖畔步道。"],
      ["星湖營地", -275, "爬上霧凇坡", "按 E 使用營地補給。"],
      ["霧凇坡", -335, "穿越銀杉雪谷", "雪地變滑，體力消耗變快。"],
      ["銀杉雪谷", -420, "走過火口原", "冰面又快又滑，提早轉向。"],
      ["火口原", -505, "走上夕照雲橋", "火口一排排噴發，抓空檔衝過去。"],
      ["夕照雲橋", -660, "尋找星湖神殿", "長橋上側風很強。"],
      ["星湖神殿", -835, "登上南峰頂", "最後一處營地，跟著星燈前進。"],
      ["南峰頂", -1040, "抵達山頂！", "與三角點互動完成登頂。"],
    ],
    camps: [
      [-95, "溪畔營地", 0x6fae6a],
      [-275, "星湖營地", 0xe1a74d],
      [-470, "雪谷營地", 0x4f9fc4],
      [-845, "星湖之頂營地", 0x9b7fe0],
    ],
    bridges: [
      [-30, -50],
      [-662, -822],
    ],
    ice: [
      [-430, -450],
      [-478, -494],
    ],
    tasks: [
      [104, 1],
      [12, -1],
      [-120, 1],
      [-275, -1],
      [-390, -1],
      [-585, 1],
      [-740, -1],
      [-960, 1],
    ],
    fork: {
      from: -160,
      to: -262,
      side: 1,
      main: "湖畔步道",
      branch: "稜線捷徑",
      mainNote: "沿湖慢慢走，有泥沼與陷阱",
      branchNote: "風大但有山泉和觀景台",
    },
    badges: [
      136, 70, -15, -110, -210, -310, -400, -455, -560, -700, -900, -1000,
    ],
    rivals: [120, -60, -230, -410, -560, -760, -950],
    vents: [
      [-512, -1],
      [-522, 1.1],
      [-532, "row"],
      [-545, 0],
      [-556, "row"],
      [-568, -1.2],
      [-596, "row"],
      [-608, 1],
      [-619, "row"],
      [-630, -0.6],
      [-640, "row"],
    ],
  },
  {
    key: "kili",
    name: "吉力馬札羅山",
    line: "草原冰河線",
    route: 4,
    start: 160,
    summit: -1240,
    pathX: (z) =>
      Math.sin((160 - z) * 0.019 + 0.6) * 18 -
      Math.sin(0.6) * 18 +
      Math.sin((160 - z) * 0.067) * 5,
    // Rainforest down low, alpine desert in the middle, glacier on top.
    edges: { lava: -470, snow: -900 },
    savanna: 40,
    lavaPools: false,
    bareSnow: true,
    gate: 1800,
    top: 5895,
    looks: {
      lava: {
        sky: 0xc9bca8,
        light: 0.98,
        tint: [1.25, 1.02, 0.86],
        hsl: [30, 18, 52],
      },
    },
    weather: { lava: ["clear", "wind", "fog", "hot"] },
    hazards: { lava: "rock sand rock puddle" },
    stages: [
      [
        "馬查美登山口",
        160,
        "穿越山腳草原",
        "非洲最高峰，山腳是動物出沒的草原。",
      ],
      ["山腳草原", 70, "走進熱帶雨林", "獅子、長頸鹿和大象都住在這裡。"],
      ["熱帶雨林", -30, "前往馬查美營地", "雨林潮濕，猴子在樹上跳來跳去。"],
      ["馬查美營地", -150, "穿過石楠荒原", "前方岔路：雨林主步道或瀑布小徑。"],
      ["石楠荒原", -270, "登上希拉高原", "樹越來越矮，換成大片石楠灌木。"],
      ["希拉高原", -400, "爬上熔岩塔", "按 E 使用營地補給。"],
      ["熔岩塔", -520, "走過巴蘭科峽谷", "高山荒漠，空氣稀薄，多注意體力。"],
      ["巴蘭科峽谷", -640, "前往卡蘭加谷", "峽谷吊橋側風強，小心通過。"],
      ["卡蘭加谷", -760, "抵達巴拉夫營地", "最後一段補給前的路。"],
      ["巴拉夫營地", -880, "攻頂烏呼魯峰", "跨過冰河，半夜出發看日出。"],
      [
        "烏呼魯峰",
        -1240,
        "抵達山頂！",
        "與三角點互動完成登頂，海拔 5,895 公尺。",
      ],
    ],
    camps: [
      [-150, "馬查美營地", 0x6fae6a],
      [-400, "希拉營地", 0xe1a74d],
      [-645, "巴蘭科營地", 0xd9694f],
      [-880, "巴拉夫營地", 0x4f9fc4],
    ],
    bridges: [
      [-100, -120],
      [-660, -745],
    ],
    ice: [
      [-950, -972],
      [-1030, -1052],
    ],
    tasks: [
      [104, 1],
      [0, -1],
      [-120, 1],
      [-400, -1],
      [-560, -1],
      [-600, 1],
      [-700, -1],
      [-1150, 1],
    ],
    fork: {
      from: -165,
      to: -255,
      side: -1,
      main: "雨林主步道",
      branch: "瀑布小徑",
      mainNote: "路寬好走，有泥沼",
      branchNote: "繞一點路，有山泉和觀景台",
    },
    badges: [136, 80, 10, -90, -200, -310, -440, -560, -700, -820, -980, -1150],
    rivals: [120, -60, -300, -540, -780, -960, -1180],
    vents: [],
    // Who lives where on this mountain, overriding the shared habitats.
    habitat: {
      savanna: "獅子 長頸鹿 大象 陸龜 獅子 長頸鹿 大象",
      forest: "猴子 野豬 青蛇 貓頭鷹 大象 老鼠 猴子",
      lava: "老鼠 貓頭鷹",
      snow: "",
    },
    pen: ["無尾熊"],
  },
  {
    key: "tri",
    name: "鐵人三項賽",
    line: "湖泊公路線",
    route: 5,
    race: true,
    start: 160,
    summit: -2290,
    pathX: (z) =>
      Math.sin((160 - z) * 0.009) * 22 + Math.sin((160 - z) * 0.031) * 6,
    // One long green valley: a lake, a road along the river, a trail to the finish.
    edges: { bridge: -2350 },
    slope: 0.012,
    // Race day: no fog or storms, only sun, heat or a tailwind.
    weather: { forest: ["clear", "tail", "hot", "clear"] },
    // Where each leg ends, from the start line down the course.
    legs: { swim: -88, t1: -100, bike: -1400, t2: -1410 },
    stages: [
      ["起跑沙灘", 160, "游向第一轉換區", "跟著橘色浮球游，按跑步可以衝刺。"],
      ["湖泊游泳", 148, "游到對岸上岸", "游泳很耗體力，別一直衝刺。"],
      ["第一轉換區", -88, "換裝騎上單車", "連按 E 可以換得更快。"],
      ["公路自行車", -100, "沿河騎向第二轉換區", "補水站經過就能拿水。"],
      ["第二轉換區", -1400, "放好單車開始路跑", "連按 E 可以換得更快。"],
      ["路跑", -1410, "衝向終點拱門", "最後一段，體力留給衝刺。"],
      ["終點", -2290, "完賽！", "穿過終點拱門就完成比賽。"],
    ],
    camps: [],
    bridges: [
      [-620, -640],
      [-2330, -2340],
    ],
    ice: [],
    tasks: [],
    fork: {
      none: true,
      from: -2400,
      to: -2450,
      side: 1,
      main: "",
      branch: "",
      mainNote: "",
      branchNote: "",
    },
    badges: [],
    rivals: [],
    vents: [],
    habitat: {},
    hazards: { forest: "" },
    // Obstacles on the course: puddles, fallen rocks and mud on the road,
    // and on the run sand traps too. Jump over them running; steer round them on the bike.
    raceHazards: {
      bike: "puddle rock mud rock puddle",
      run: "rock puddle mud rock sand",
    },
    pen: [],
    gate: 120,
    top: 160,
  },
];

const PICK = "peakoria-mountain";
let picked = 0;
try {
  const key = globalThis.localStorage?.getItem(PICK);
  picked = Math.max(
    0,
    MOUNTAINS.findIndex((m) => m.key === key),
  );
} catch {}
export const MOUNTAIN = MOUNTAINS[picked];
// Saves the choice; the page reloads so everything is rebuilt for that mountain.
export function chooseMountain(key) {
  try {
    globalThis.localStorage?.setItem(PICK, key);
  } catch {}
}
// Each mountain keeps its own journey, handbook and leaderboard.
export const storeKey = (base) =>
  picked === 0 ? base : base.replace("-v1", "") + "-" + MOUNTAIN.key;

export const ROUTE = MOUNTAIN.route;
export const START = MOUNTAIN.start;
export const SUMMIT = MOUNTAIN.summit;
export const pathX = MOUNTAIN.pathX;

export const edges = MOUNTAIN.edges;
const order = Object.entries(edges);
export const zoneAt = (z) =>
  order.findLast(([, start]) => z <= start)?.[0] ?? "forest";

export const stages = MOUNTAIN.stages.map(([name, z, next, desc]) => ({
  name,
  z,
  next,
  desc,
}));

export const CAMPS = MOUNTAIN.camps.map(([z, name, color]) => ({
  z,
  name,
  color,
}));
// Planked stretches, from the lower end to the upper end.
export const bridges = MOUNTAIN.bridges;
export const onBridge = (z) => bridges.some(([a, b]) => z <= a && z >= b);
// Slick blue ice inside the snow field.
export const iceSheets = MOUNTAIN.ice;
export const onSheet = (z) => iceSheets.some(([a, b]) => z <= a && z >= b);

export const taskSpots = MOUNTAIN.tasks.map(([z, side]) => ({ z, side }));

// The fork: a second track leaves the trail at `from` and joins it again at `to`.
export const FORK = MOUNTAIN.fork;
const WIDE = 14;
export const forkAt = (z) => z < FORK.from && z > FORK.to;
const smooth = (a, b, t) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
// How far the side track is from the trail at z, signed.
export const forkOffset = (z) => {
  if (!forkAt(z)) return 0;
  const t = (FORK.from - z) / (FORK.from - FORK.to);
  return FORK.side * WIDE * smooth(0, 0.28, t) * smooth(1, 0.72, t);
};
export const branchX = (z) => pathX(z) + forkOffset(z);
// Distance from a point to the nearest walkable track.
export const trackGap = (x, z) => {
  const main = Math.abs(x - pathX(z));
  return forkAt(z) ? Math.min(main, Math.abs(x - branchX(z))) : main;
};
// True when the side track is the nearer one at this point.
export const onBranch = (x, z) =>
  forkAt(z) &&
  Math.abs(forkOffset(z)) > 3 &&
  Math.abs(x - branchX(z)) < Math.abs(x - pathX(z));
// The centre of the track this hiker walks on.
export const trackX = (z, branch) => (branch ? branchX(z) : pathX(z));
// The spring and the lookout along the side track.
export const forkStops = [
  { kind: "spring", t: 0.42 },
  { kind: "lookout", t: 0.62 },
].map(({ kind, t }) => {
  const z = FORK.from - (FORK.from - FORK.to) * t;
  // On the right, where the phone screen leaves the view open.
  return { kind, z, x: branchX(z) + 2.2 };
});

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
const span = START - SUMMIT;

// Who lives where, by the ground and the weather. The farm is the trailhead's
// meadow; the two legends live only at the star temple. A mountain can name
// its own (Kilimanjaro's savanna and rainforest).
const habitat = {
  farm: "馬 水牛 綿羊 公雞 老鼠",
  forest: "猴子 梅花鹿 赤腹松鼠 野豬 野兔 狐狸 青蛇 貓頭鷹 山犬 老虎 熊貓",
  snow: "北極熊 狐狸 企鵝 野兔 綿羊",
  lava: "陸龜 青蛇 老鼠 陸龜",
  bridge: "綿羊 猴子 貓頭鷹",
  star: "貓頭鷹 東方神龍 獨角獸 狐狸",
};
const words = (v) => (v ? v.split(" ") : []);
export const HABITATS = Object.fromEntries(
  Object.entries({ ...habitat, ...MOUNTAIN.habitat }).map(([k, v]) => [
    k,
    words(v),
  ]),
);
// Animals rescued from far away, cared for in a pen by the trailhead.
const RESCUED = "獅子 長頸鹿 大象 無尾熊";
export const PEN = MOUNTAIN.pen ?? words(RESCUED);
// Every animal on any of the mountains, for the handbook.
export const ALL_WILD = [
  ...new Set([
    ...Object.values(habitat).flatMap(words),
    ...MOUNTAINS.flatMap((m) => [
      ...Object.values(m.habitat ?? {}).flatMap(words),
      ...(m.pen ?? words(RESCUED)),
    ]),
  ]),
];
export const habitatAt = (z) =>
  MOUNTAIN.savanna !== undefined
    ? z > MOUNTAIN.savanna
      ? "savanna"
      : zoneAt(z)
    : z > START - 130
      ? "farm"
      : zoneAt(z);
const HERD = 44;
const greeters =
  MOUNTAIN.savanna !== undefined ? ["長頸鹿", "猴子"] : ["梅花鹿", "猴子"];
// The rescue pen: right of the trail, a little way up from the start.
export const PEN_SPOT = { z: START - 34, side: 10 };
// The index is the target ID on the network, so all players need the same list.
// Each entry is [name, z] or, for the pen, [name, z, metres from the trail].
const turn = {};
export const encounters = [
  ...Array.from({ length: HERD }, (_, i) => {
    if (MOUNTAIN.race) return null;
    if (i < 2) {
      const z = [155.5, 156.95][i];
      taken.push({ z, gap: 2.4 });
      return [greeters[i], z];
    }
    const z = settle(140 - ((i - 2) * (span - 45)) / (HERD - 3), 2.4),
      home = habitatAt(z),
      list = HABITATS[home] ?? [];
    if (!list.length || z === null) return null;
    turn[home] = (turn[home] ?? -1) + 1;
    return [list[turn[home] % list.length], z];
  }),
  ...PEN.map((name, i) => [
    name,
    PEN_SPOT.z + (i - (PEN.length - 1) / 2) * 4,
    PEN_SPOT.side + (i % 2 ? 2.5 : 0),
  ]),
].filter(Boolean);

export const badges = MOUNTAIN.badges.map((z) => settle(z, 1));
export const rivalSpots = MOUNTAIN.rivals.map((z) => settle(z, 1.2));
// Where meat eaters' food is found in the wild: fish in clear water and under
// the ice, insects under fallen logs, frogs in forest ponds.
export const FOREST_END = Math.max(...Object.values(edges));
const woods = (f) => START - 25 - (START - 25 - FOREST_END - 20) * f;
export const forageSpots = MOUNTAIN.race
  ? []
  : [
      {
        kind: "fish",
        z: bridges[0][0] + 3,
        side: -3.8,
        place: "瀑布水潭",
      },
      ...iceSheets.map(([, end]) => ({
        kind: "fish",
        z: settle(end - 5, 1.6) ?? end - 5,
        side: 3.6,
        place: "冰洞",
      })),
      ...[0.18, 0.47, 0.78].map((f) => ({
        kind: "bugs",
        z: settle(woods(f), 1.8),
        side: 3.4,
        place: "倒木",
      })),
      ...[0.08, 0.33, 0.62].map((f) => ({
        kind: "frogs",
        z: settle(woods(f), 2),
        side: -3.6,
        place: "小水塘",
      })),
    ]
      .filter((f) => f.z !== null)
      .map((f, id) => ({ id, ...f }));
// Other hikers on the trail: some need a hand, some pick a quarrel.
const moods = ["cramp", "cutter", "thirst", "blocker", "sprain", "litter"];
export const strangerSpots = MOUNTAIN.race
  ? []
  : [0.06, 0.15, 0.25, 0.35, 0.45, 0.56, 0.67, 0.78, 0.89].map((f, i) => ({
      id: i,
      kind: moods[i % moods.length],
      z: settle(START - span * f, 2.2),
      side: i % 2 ? -2.3 : 2.3,
    }));

// Vents: lone ones to walk around, and full rows that must be timed.
export const vents = [];
for (const [z, kind] of MOUNTAIN.vents)
  for (const side of kind === "row" ? [-2.3, 0, 2.3] : [kind])
    vents.push({ z, side, phase: (-z * 0.37) % 3.6, row: kind === "row" });

const pattern = {
  forest: "puddle rock mud trap rock sand puddle trap mud rock sand",
  snow: "rock trap puddle rock",
  star: "trap rock sand rock",
  ...MOUNTAIN.hazards,
};
const sizes = { rock: 0.6, trap: 0.8, puddle: 1.1, mud: 1.3, sand: 1.4 };
const sides = {
  rock: [-0.3, 1, 0.2, -0.9],
  puddle: [0.9, -0.2, -0.9],
  other: [0.9, -0.9, -0.8, 0.8],
};
export const hazardSpots = [];
// Which leg of the race a point is on (the race has no zones to go by).
function raceLeg(z) {
  const l = MOUNTAIN.legs;
  return z > l.swim
    ? "swim"
    : z > l.t1
      ? "t1"
      : z > l.bike
        ? "bike"
        : z > l.t2
          ? "t2"
          : "run";
}
for (let z = 147, n = 0, slot = 0; z > SUMMIT + 12; z -= 16.5, slot++) {
  let kinds = pattern[zoneAt(z)]?.split(" ").filter(Boolean);
  if (MOUNTAIN.race) {
    const leg = raceLeg(z),
      l = MOUNTAIN.legs;
    // None in the water, in transitions, or right after them; half as many on the fast bike.
    kinds =
      (leg === "bike" && slot % 2 === 0 && z < l.t1 - 20) ||
      (leg === "run" && z < l.t2 - 15 && z > SUMMIT + 25)
        ? MOUNTAIN.raceHazards[leg].split(" ")
        : [];
  }
  if (!kinds?.length || zoneAt(z - 9) !== zoneAt(z + 9)) continue;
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
  // Only the main peak ever had another layout.
  if (picked !== 0) return null;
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
