// The handbook outlives a single journey. It is kept apart from the trail save.
import { zodiac } from "./events.js";
import { favorites, eatsFruit, MEAT } from "./fruit.js";
import { HABITATS } from "./route.js";
import { ROUTE, badges, storeKey } from "./route.js";

const KEY = storeKey("peakoria-book-v1");
// Everything that once lived on the trail, so old handbooks stay valid.
const species = [...Object.keys(favorites), ...Object.keys(MEAT)];
// Who lives on the mountains now, and which of them eat fruit.
const wild = [...new Set(Object.values(HABITATS).flat())];
const fruitEaters = wild.filter(eatsFruit);
export const FAST = 360;
export const BADGES = badges.length;
const LOG = 60;
const flag = (id) => (d) => [d.flags.includes(id) ? 1 : 0, 1];
// The index is the title ID on the network. Append only, never reorder.
export const achievements = [
  {
    id: "summit",
    icon: "⛰",
    name: "雲海旅人",
    hint: "第一次登上天頂星台",
    progress: (d) => [d.summits, 1],
  },
  {
    id: "patrol",
    icon: "🧭",
    name: "山林守護者",
    hint: "在一趟旅程完成七項巡山任務",
    progress: flag("patrol"),
  },
  {
    id: "badges",
    icon: "✦",
    name: "徽章收藏家",
    hint: "在一趟旅程集滿 " + BADGES + " 枚山徑徽章",
    progress: flag("badges"),
  },
  {
    id: "zodiac",
    icon: "🐉",
    name: "生肖之友",
    hint: "餵過或拍到全部十二生肖（肉食的拍到就算），可跨旅程累計",
    progress: (d) => [
      zodiac.filter((n) => d.fed.includes(n) || d.shots.includes(n)).length,
      12,
    ],
  },
  {
    id: "friends",
    icon: "♥",
    name: "山林知己",
    hint: "餵過山上全部 " + fruitEaters.length + " 種吃水果的動物",
    progress: (d) => [
      fruitEaters.filter((n) => d.fed.includes(n)).length,
      fruitEaters.length,
    ],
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
    hint: "拍齊山上 " + wild.length + " 種動物",
    progress: (d) => [
      wild.filter((n) => d.shots.includes(n)).length,
      wild.length,
    ],
  },
  {
    id: "fast",
    icon: "⚡",
    name: "疾風行者",
    hint: FAST / 60 + " 分鐘內登頂",
    progress: (d) => [
      (d.best !== null && d.best <= FAST) || d.flags.includes("fast") ? 1 : 0,
      1,
    ],
  },
  {
    id: "lava",
    icon: "🌋",
    name: "熔岩舞者",
    hint: "沒被火口噴到，通過熔岩峽谷",
    progress: flag("lava"),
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
  {
    id: "duel",
    icon: "🍉",
    name: "水果戰神",
    hint: "水果大戰獲勝 10 次",
    progress: (d) => [d.duels, 10],
  },
  {
    id: "guess",
    icon: "🎯",
    name: "搶食神算",
    hint: "猜中搶食冠軍 3 次",
    progress: (d) => [d.guesses, 3],
  },
  {
    id: "model",
    icon: "✌",
    name: "山林名模",
    hint: "用 5 種姿勢拍照",
    progress: (d) => [d.poses.length, 5],
  },
  {
    id: "guard",
    icon: "🍙",
    name: "護食高手",
    hint: "守住或搶回食物 10 次",
    progress: (d) => [d.guards, 10],
  },
];
const flags = ["patrol", "badges", "lava", "party", "fast"];
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
const pick = (list, v) =>
  Array.isArray(v) ? list.filter((x) => v.includes(x)) : [];
const ids = Array.from({ length: 64 }, (_, i) => i);
function cleanEntry(e) {
  if (
    !e ||
    typeof e.name !== "string" ||
    !Number.isFinite(e.time) ||
    e.time < 0
  )
    return null;
  const name = Array.from(e.name.replace(/[\p{C}<>]/gu, "").trim())
    .slice(0, 12)
    .join("");
  if (!name || !Number.isFinite(e.at)) return null;
  return {
    name,
    hero: ids.includes(e.hero) ? e.hero : 0,
    sex: [0, 1].includes(e.sex) ? e.sex : 2,
    time: e.time,
    score: count(e.score),
    at: e.at,
    own: e.own === true,
    party: e.party === true,
    // Entries written before routes were numbered belong to the first one.
    route: e.route === ROUTE ? ROUTE : 1,
  };
}
const reached = (a, d) => {
  const [n, max] = a.progress(d);
  return n >= max;
};
const seconds = (v) => (Number.isFinite(v) && v > 0 ? v : null);
export function cleanBook(raw) {
  const d = {
    summits: count(raw?.summits),
    route: ROUTE,
    best: raw?.route === ROUTE ? seconds(raw.best) : null,
    // Best time on the first, shorter route.
    oldBest: raw?.route === ROUTE ? seconds(raw.oldBest) : seconds(raw?.best),
    top: count(raw?.top),
    shares: count(raw?.shares),
    duels: count(raw?.duels),
    guesses: count(raw?.guesses),
    guards: count(raw?.guards),
    poses: pick(ids, raw?.poses),
    log: (Array.isArray(raw?.log) ? raw.log : [])
      .map(cleanEntry)
      .filter(Boolean)
      .slice(-LOG),
    fed: pick(species, raw?.fed),
    shots: pick(species, raw?.shots),
    flags: pick(flags, [
      ...(Array.isArray(raw?.flags) ? raw.flags : []),
      // An earlier "fast" medal is kept, although its time no longer counts.
      ...(raw?.route !== ROUTE && (seconds(raw?.best) ?? 999) <= 120
        ? ["fast"]
        : []),
    ]),
    title: "",
  };
  const a = achievements.find((a) => a.id === raw?.title);
  if (a && reached(a, d)) d.title = a.id;
  return d;
}
export { validTitle } from "./protocol.js";
export const titleName = (i) => achievements[i]?.name ?? "";
export const clock = (sec) => {
  const s = Math.round(sec);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
export function sortLog(log, by) {
  const order = {
    time: (a, b) => a.time - b.time,
    score: (a, b) => b.score - a.score || a.time - b.time,
    at: (a, b) => b.at - a.at,
  }[by];
  return log.slice().sort(order);
}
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
    duel: () => update((d) => d.duels++),
    guess: () => update((d) => d.guesses++),
    guard: () => update((d) => d.guards++),
    posed: (id) => data.poses.includes(id) || update((d) => d.poses.push(id)),
    // A friend who rejoins still advertises the same climb, so match it.
    log(entry) {
      const known = read().log.some(
        (e) =>
          !e.own &&
          !entry.own &&
          e.name === entry.name &&
          Math.abs(e.time - entry.time) < 0.01,
      );
      if (!known) update((d) => d.log.push({ ...entry, route: ROUTE }), true);
      return !known;
    },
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
        if (saved.task >= (saved.route === ROUTE ? 8 : 6))
          d.flags.push("patrol");
        if (saved.coins >= (saved.route === ROUTE ? BADGES : 8))
          d.flags.push("badges");
      }, true);
    },
    summit({ elapsed, party, points = 0 }) {
      const previous = read().best;
      const fresh = update((d) => {
        d.summits++;
        d.top = Math.max(d.top, points);
        d.best = d.best === null ? elapsed : Math.min(d.best, elapsed);
        if (party) d.flags.push("party");
      }, true);
      return { fresh, record: previous !== null && elapsed < previous };
    },
  };
}
