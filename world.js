// Route layout, zone rules and weather. No rendering here, so tests can run it.
export const START = 160;
export const SUMMIT = -385;
export const CAMPS = [-80, -145];
export const stages = [
  ["登山口", 160, "前往迷霧森林", "沿著山徑與黃色路標前進。"],
  ["迷霧森林", 104, "穿越瀑布峽谷", "注意視野，跟隨山徑。"],
  ["瀑布峽谷", 47, "挑戰絕壁山徑", "穿越木橋，向前探索。"],
  ["絕壁山徑", -12, "前往高山營地", "坡度提高，記得補充體力。"],
  ["高山營地", -80, "前往雲海平台", "按 E 使用營地補給。"],
  ["雲海平台", -145, "穿越冰晶雪原", "最後一處營地，按 E 補給再出發。"],
  ["冰晶雪原", -185, "闖過熔岩峽谷", "地面結冰會滑行，提早轉向。"],
  ["熔岩峽谷", -245, "走上風之天橋", "火口發亮就繞開，別站在上面。"],
  ["風之天橋", -310, "尋找星空神殿", "側風會推人，偏離橋面會變慢。"],
  ["星空神殿", -358, "登上天頂星台", "天色已暗，跟著星燈前進。"],
  ["天頂星台", SUMMIT, "抵達山頂！", "與三角點互動完成登頂。"],
].map(([name, z, next, desc]) => ({ name, z, next, desc }));

// tint multiplies the grass texture, so snow needs values far above one.
export const zones = {
  forest: { sky: 0xa8d8e0, light: 1 },
  snow: { sky: 0xd5e8f2, light: 1.05, tint: [3.3, 2.8, 9], hsl: [205, 35, 82] },
  lava: {
    sky: 0x8d5a4c,
    light: 0.75,
    tint: [0.36, 0.17, 0.5],
    hsl: [12, 22, 21],
  },
  bridge: { sky: 0xc3d4ea, light: 1, tint: [1.7, 1.35, 5], hsl: [215, 12, 56] },
  star: {
    sky: 0x1c2350,
    light: 0.55,
    tint: [0.75, 0.6, 4.2],
    hsl: [236, 28, 34],
  },
};
const edges = [
  ["snow", -172],
  ["lava", -236],
  ["bridge", -300],
  ["star", -350],
];
export const zoneAt = (z) =>
  edges.findLast(([, start]) => z <= start)?.[0] ?? "forest";
// Blend colours over a few metres to avoid a hard seam across the trail.
export function tintAt(z, grass) {
  const near = [-6, -3, 0, 3, 6].map((d) => zones[zoneAt(z + d)].tint ?? grass);
  return [0, 1, 2].map((i) => near.reduce((sum, c) => sum + c[i], 0) / 5);
}

export const weathers = {
  clear: {
    label: "晴朗",
    icon: "☀",
    speed: 1,
    water: 1,
    tip: "天氣放晴，恢復正常速度",
  },
  tail: {
    label: "順風",
    icon: "🍃",
    speed: 1.2,
    water: 1,
    tip: "吹起順風，爬山變快了",
  },
  hot: {
    label: "烈日",
    icon: "🔥",
    speed: 0.9,
    water: 2.5,
    tip: "烈日當空，水分消耗變快",
  },
  fog: {
    label: "迷霧",
    icon: "🌫",
    speed: 0.85,
    water: 1,
    tip: "山區起霧，放慢腳步",
  },
  rain: {
    label: "陣雨",
    icon: "🌧",
    speed: 0.75,
    water: 0.6,
    tip: "山區陣雨，路滑難行",
  },
  snow: {
    label: "飄雪",
    icon: "❄",
    speed: 0.8,
    water: 1,
    tip: "積雪拖慢腳步，地面還會打滑",
  },
  storm: {
    label: "暴風雪",
    icon: "🌨",
    speed: 0.6,
    water: 1.2,
    tip: "暴風雪來襲，撐過去就會變小",
  },
  ash: {
    label: "火山灰",
    icon: "🌋",
    speed: 0.9,
    water: 1.8,
    tip: "空氣悶熱，記得喝水",
  },
  wind: {
    label: "強風",
    icon: "💨",
    speed: 0.8,
    water: 1,
    tip: "側風很強，往反方向修正",
  },
};
const table = {
  forest: ["tail", "hot", "fog", "rain", "clear", "rain", "fog"],
  snow: ["snow", "storm"],
  lava: ["ash"],
  bridge: ["wind"],
  star: ["clear", "tail", "fog"],
};
export const defaultWeather = (z) => table[zoneAt(z)].at(0);
export const entryWeather = (z) =>
  zoneAt(z) === "forest" ? "clear" : defaultWeather(z);
export function nextWeather(z, current, roll) {
  const options = table[zoneAt(z)].filter((w) => w !== current);
  return options.length
    ? options[Math.min(options.length - 1, Math.floor(roll * options.length))]
    : current;
}

// Vents glow first and erupt later. Offsets are measured from the trail centre.
export const vents = [
  [-242, -1.1],
  [-249, 1.2],
  [-255, 0],
  [-261, -1.3],
  [-267, 1],
  [-273, -0.4],
  [-280, 1.3],
  [-286, -1.2],
  [-293, 0.3],
].map(([z, side], i) => ({ z, side, phase: i * 1.37 }));
export const VENT_RADIUS = 1.35;
export function ventAt(vent, time) {
  const t = (((time + vent.phase) % 3.6) + 3.6) % 3.6;
  if (t < 1.5) return { state: "idle", k: 0 };
  if (t < 2.5) return { state: "warn", k: t - 1.5 };
  return { state: "erupt", k: Math.sin(((t - 2.5) / 1.1) * Math.PI) };
}
export const gust = (time) =>
  3 * Math.sin(time * 0.9) * (0.55 + 0.45 * Math.sin(time * 0.37));
// Off the planks on the bridge, hikers scramble over loose rock.
export const terrainSpeed = (z, off) =>
  zoneAt(z) === "bridge" && Math.abs(off) > 2.6 ? 0.5 : 1;
export function glide(velocity, want, z, dt) {
  const k = zoneAt(z) === "snow" ? 1 - Math.exp(-dt * 2.1) : 1;
  velocity.x += (want.x - velocity.x) * k;
  velocity.z += (want.z - velocity.z) * k;
  return velocity;
}
