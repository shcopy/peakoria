// The handbook outlives a single journey. It is kept apart from the trail save.
import { zodiac } from "./events.js";
import { favorites } from "./fruit.js";

const KEY = "peakoria-book-v1";
const species = Object.keys(favorites);
export const FAST = 70;
const flag = (id) => (d) => [d.flags.includes(id) ? 1 : 0, 1];
// The index is the title ID on the network. Append only, never reorder.
export const achievements = [
  {
    id: "summit",
    icon: "⛰",
    name: "雲海旅人",
    hint: "第一次登上雲海之巔",
    progress: (d) => [d.summits, 1],
  },
  {
    id: "patrol",
    icon: "🧭",
    name: "山林守護者",
    hint: "在一趟旅程完成三項巡山任務",
    progress: flag("patrol"),
  },
  {
    id: "badges",
    icon: "✦",
    name: "徽章收藏家",
    hint: "在一趟旅程集滿 5 枚山徑徽章",
    progress: flag("badges"),
  },
  {
    id: "zodiac",
    icon: "🐉",
    name: "生肖之友",
    hint: "餵過全部十二生肖，可跨旅程累計",
    progress: (d) => [zodiac.filter((n) => d.fed.includes(n)).length, 12],
  },
  {
    id: "friends",
    icon: "♥",
    name: "山林知己",
    hint: "餵過全部 15 種動物",
    progress: (d) => [d.fed.length, species.length],
  },
  {
    id: "photo",
    icon: "📷",
    name: "生態攝影師",
    hint: "拍到 5 種動物",
    progress: (d) => [d.shots.length, 5],
  },
  {
    id: "album",
    icon: "🎞",
    name: "山林攝影集",
    hint: "拍齊 15 種動物",
    progress: (d) => [d.shots.length, species.length],
  },
  {
    id: "fast",
    icon: "⚡",
    name: "疾風行者",
    hint: FAST + " 秒內登頂",
    progress: (d) => [d.best !== null && d.best <= FAST ? 1 : 0, 1],
  },
  {
    id: "storm",
    icon: "☂",
    name: "風雨無阻",
    hint: "在陣雨或迷霧中登頂",
    progress: flag("storm"),
  },
  {
    id: "party",
    icon: "👥",
    name: "並肩登頂",
    hint: "和連線中的山友同隊登頂",
    progress: flag("party"),
  },
  {
    id: "share",
    icon: "🍓",
    name: "分享家",
    hint: "累計餵山友 10 次",
    progress: (d) => [d.shares, 10],
  },
  {
    id: "score",
    icon: "★",
    name: "互動達人",
    hint: "單趟旅程互動 200 分",
    progress: (d) => [d.top, 200],
  },
  {
    id: "veteran",
    icon: "🏔",
    name: "老山友",
    hint: "累計登頂 10 次",
    progress: (d) => [d.summits, 10],
  },
];
const flags = ["patrol", "badges", "storm", "party"];
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
const pick = (list, v) =>
  Array.isArray(v) ? list.filter((x) => v.includes(x)) : [];
const reached = (a, d) => {
  const [n, max] = a.progress(d);
  return n >= max;
};
export function cleanBook(raw) {
  const d = {
    summits: count(raw?.summits),
    best: Number.isFinite(raw?.best) && raw.best > 0 ? raw.best : null,
    top: count(raw?.top),
    shares: count(raw?.shares),
    fed: pick(species, raw?.fed),
    shots: pick(species, raw?.shots),
    flags: pick(flags, raw?.flags),
    title: "",
  };
  const a = achievements.find((a) => a.id === raw?.title);
  if (a && reached(a, d)) d.title = a.id;
  return d;
}
// Newer clients may send IDs that this version does not know yet.
export const validTitle = (v) =>
  v === undefined || (Number.isInteger(v) && v >= 0 && v < 64);
export const titleName = (i) => achievements[i]?.name ?? "";
export const clock = (sec) => {
  const s = Math.round(sec);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
export const unlocked = (d) => achievements.filter((a) => reached(a, d));

export function createBook(storage, onUnlock = () => {}) {
  let data = cleanBook();
  // Another tab may have written since, so start from the stored copy.
  function read() {
    try {
      const raw = storage?.getItem(KEY);
      if (raw) data = cleanBook(JSON.parse(raw));
    } catch {}
    return data;
  }
  function update(change, quiet = false) {
    const before = new Set(unlocked(read()).map((a) => a.id));
    const next = structuredClone(data);
    change(next);
    data = cleanBook(next);
    try {
      storage?.setItem(KEY, JSON.stringify(data));
    } catch {}
    const fresh = unlocked(data).filter((a) => !before.has(a.id));
    if (fresh.length && !quiet) onUnlock(fresh);
    return fresh;
  }
  read();
  return {
    get data() {
      return data;
    },
    titleIndex() {
      const i = achievements.findIndex((a) => a.id === data.title);
      return i < 0 ? undefined : i;
    },
    setTitle: (id) => update((d) => (d.title = d.title === id ? "" : id)),
    fed: (name) => update((d) => d.fed.push(name)),
    shared: () => update((d) => d.shares++),
    scored: (n) => n > data.top && update((d) => (d.top = n)),
    flag: (id) => data.flags.includes(id) || update((d) => d.flags.push(id)),
    photographed(names) {
      const added = names.filter((n) => !read().shots.includes(n));
      if (added.length) update((d) => d.shots.push(...added));
      return added;
    },
    // Idempotent, so progress made before 2.4 is kept and never counted twice.
    absorb(saved) {
      if (!saved) return;
      update((d) => {
        if (Array.isArray(saved.fed)) d.fed.push(...saved.fed);
        if (saved.win) d.summits = Math.max(1, d.summits);
        if (saved.task === 4) d.flags.push("patrol");
        if (saved.coins >= 5) d.flags.push("badges");
      }, true);
    },
    summit({ elapsed, weather, party }) {
      const previous = read().best;
      const fresh = update((d) => {
        d.summits++;
        d.best = d.best === null ? elapsed : Math.min(d.best, elapsed);
        if (weather) d.flags.push("storm");
        if (party) d.flags.push("party");
      }, true);
      return { fresh, record: previous !== null && elapsed < previous };
    },
  };
}
