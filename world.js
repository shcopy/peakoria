// Zone looks, weather and ground rules. No rendering here, so tests can run it.
import { zoneAt, edges, onSheet, vents, pathX, MOUNTAIN } from "./route.js";
export * from "./route.js";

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
  ...MOUNTAIN.looks,
};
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
  ...MOUNTAIN.weather,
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

// Vents glow first and erupt later.
export const VENT_RADIUS = 1.35;
export function ventAt(vent, time) {
  const t = (((time + vent.phase) % 3.6) + 3.6) % 3.6;
  if (t < 1.5) return { state: "idle", k: 0 };
  if (t < 2.5) return { state: "warn", k: t - 1.5 };
  return { state: "erupt", k: Math.sin(((t - 2.5) / 1.1) * Math.PI) };
}
// Whether someone walking uphill should wait for the vent ahead to die down.
export function ventAhead(x, z, time) {
  return vents.some((v) => {
    const ahead = z - v.z;
    if (ahead < 1.2 || ahead > 3.4) return false;
    if (Math.abs(pathX(v.z) + v.side - x) > VENT_RADIUS + 0.5) return false;
    const { state, k } = ventAt(v, time);
    return state === "erupt" || (state === "warn" && k > 0.15);
  });
}
export const passedLava = (z) => z < edges.bridge - 1 && z > edges.bridge - 20;
export const gust = (time) =>
  3.8 * Math.sin(time * 0.9) * (0.55 + 0.45 * Math.sin(time * 0.37));
// Off the planks on the bridge, hikers scramble over loose rock.
export const terrainSpeed = (z, off) =>
  zoneAt(z) === "bridge" && Math.abs(off) > 2.6 ? 0.5 : onSheet(z) ? 1.3 : 1;
export function glide(velocity, want, z, dt) {
  const k =
    zoneAt(z) === "snow" ? 1 - Math.exp(-dt * (onSheet(z) ? 1 : 2.1)) : 1;
  velocity.x += (want.x - velocity.x) * k;
  velocity.z += (want.z - velocity.z) * k;
  return velocity;
}
