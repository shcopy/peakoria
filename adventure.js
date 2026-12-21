import { taskSpots, MOUNTAIN } from "./route.js";
export const SUPPLIES = {
  drink: {
    item: "bottles",
    stat: "water",
    amount: 42,
    label: "水分",
    name: "飲水",
    duration: 3.45,
  },
  eat: {
    item: "meals",
    stat: "st",
    amount: 38,
    label: "體力",
    name: "飯糰",
    duration: 3.65,
  },
};
export function replenish(state, type) {
  const { item, stat, amount } = SUPPLIES[type];
  if (state[item] <= 0 || state[stat] >= 100) return 0;
  const gain = Math.min(100 - state[stat], amount);
  state[item]--;
  state[stat] += gain;
  return gain;
}
// A task index records the next interaction, including the delivery pickup.
const quests = [
  {
    name: "修復林道路標",
    verb: "校正路標",
    timing: true,
    goal: "看準指針進入綠區時按互動。",
  },
  {
    name: "山泉取水",
    verb: "開始取水",
    working: "正在取水",
    goal: "啟動取水後，在泉邊停留 2 秒。",
  },
  {
    name: "營地運補",
    verb: "領取補給箱",
    goal: "領取補給箱，送往高山營地。",
  },
  {
    name: "送達高山營地",
    verb: "交付補給箱",
    goal: "把補給箱交到營地的橘旗。",
  },
  {
    name: "點亮雪地信號燈",
    verb: "點燃信號燈",
    working: "正在生火",
    goal: "啟動後在燈旁停留 2 秒，小心打滑。",
  },
  {
    name: "採集火山岩",
    verb: "採集岩樣",
    working: "正在採集",
    goal: "啟動後在岩堆旁停留 2 秒，注意附近火口。",
  },
  {
    name: "固定天橋繩索",
    verb: "拉緊繩索",
    timing: true,
    goal: "看準指針進入綠區時按互動。",
  },
  {
    name: "校準星盤",
    verb: "對準星盤",
    timing: true,
    goal: "看準指針進入綠區時按互動。",
  },
];
// The triathlon has no patrol tasks.
export const stops = MOUNTAIN.race
  ? []
  : quests.map((q, i) => ({ ...q, ...taskSpots[i] }));
export const completed = (s) => [0, 1, 2, 2, 3, 4, 5, 6, 7][s.task];
export const QUESTS = 7;
export const align = (t) => 0.5 + 0.5 * Math.sin(t * 2.35);
export const inZone = (t) => Math.abs(align(t) - 0.5) <= 0.2;
export function tryTask(s, near, dt = 0, press = false) {
  if (!near || s.task >= stops.length) {
    if (s.filling) {
      s.filling = false;
      s.fill = 0;
      return "離開太遠，動作中斷";
    }
    return;
  }
  if (!press && !s.filling) return;
  switch (s.task) {
    case 0:
      if (!inZone(s.elapsed)) return "等指針進入綠色範圍，再按互動";
      s.task++;
      s.meals++;
      return "路標已修復！獲得飯糰 × 1";
    case 1:
      s.filling = true;
      s.fill = (s.fill || 0) + dt;
      if (s.fill < 2) return;
      s.fill = 0;
      s.filling = false;
      s.bottles += 2;
      s.task++;
      return "取水完成！飲水 × 2";
    case 2:
      s.task++;
      return "已背起補給箱，前往高山營地";
    case 3:
      s.task++;
      s.meals += 2;
      s.st = 100;
      return "送達營地！體力恢復，飯糰 × 2";
    case 4:
      s.filling = true;
      s.fill = (s.fill || 0) + dt;
      if (s.fill < 2) return;
      s.fill = 0;
      s.filling = false;
      s.task++;
      s.meals += 2;
      s.st = Math.min(100, s.st + 30);
      return "信號燈點亮了！體力 +30，飯糰 × 2";
    case 5:
      s.filling = true;
      s.fill = (s.fill || 0) + dt;
      if (s.fill < 2) return;
      s.fill = 0;
      s.filling = false;
      s.task++;
      s.bottles += 2;
      s.water = Math.min(100, s.water + 40);
      return "岩樣採集完成！水分 +40，飲水 × 2";
    case 6:
      if (!inZone(s.elapsed)) return "等指針進入綠色範圍，再按互動";
      s.task++;
      s.meals += 2;
      return "天橋繩索固定好了！飯糰 × 2";
    case 7:
      if (!inZone(s.elapsed)) return "等指針進入綠色範圍，再按互動";
      s.task++;
      s.st = 100;
      return "星盤校準完成！體力全滿";
  }
}
