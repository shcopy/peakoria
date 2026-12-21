// Helping, quarrelling and shoving matches, with other players and with hikers on the trail.
// Rules only: no scene, no page, so tests can run them directly.

export const REACH = 4; // metres to reach another hiker
export const PUSH_TIME = 4000; // a shoving match lasts four seconds
export const MAX_TAPS = 60;
export const FLOOR = 10; // a lost match never leaves less stamina than this
export const PUSH_LOSS = 8;

// Hikers who need a hand.
export const NEEDS = {
  cramp: {
    who: "抽筋的山友",
    ask: "哎唷……腳抽筋了，有沒有東西可以吃？",
    give: "送一個飯糰",
    item: "meals",
    thanks: "得救了！這兩顆水果和剛釣到的小魚給你。",
    gift: { berries: 2, fish: 1 },
  },
  thirst: {
    who: "口渴的山友",
    ask: "水喝完了，好渴……可以分我一點嗎？",
    give: "分一瓶水",
    item: "bottles",
    thanks: "太感謝了！三顆松果和一隻青蛙給你。",
    gift: { cones: 3, frogs: 1 },
  },
  sprain: {
    who: "扭傷的山友",
    ask: "我扭到腳了，可以扶我起來嗎？",
    give: "扶他起來",
    item: null,
    thanks: "有你真好！幫你按按肩膀，體力 +20，這些昆蟲也給你。",
    gift: { st: 20, bugs: 1 },
  },
};
// Hikers who pick a quarrel.
export const GRUMPS = {
  cutter: {
    who: "插隊的山友",
    ask: "讓開讓開！我趕時間，別擋路！",
    calm: "好好說：大家排隊慢慢走",
    sorry: "好啦……是我太急了，這條小魚算賠罪。",
  },
  blocker: {
    who: "擋路的山友",
    ask: "這是我的拍照點，等我拍完一百張再說！",
    calm: "好好說：拍一張就讓大家過",
    sorry: "說得也是，我拍好了，路讓給你。這隻青蛙請你。",
  },
  litter: {
    who: "亂丟果皮的山友",
    ask: "果皮丟路邊又怎樣？反正會爛掉！",
    calm: "好好說：動物吃了會生病",
    sorry: "原來如此……我撿起來了。謝謝你提醒，這些昆蟲給你。",
  },
};
// Playful lines only: a quarrel here is banter, never insults.
export const TAUNTS = [
  "你走好慢喔！",
  "我的背包比你帥！",
  "剛剛那顆水果是你丟的吧！",
  "敢不敢比誰先到營地？",
  "你的帽子歪了啦！",
  "哼，山頂見！",
];
export const BACKTALK = [
  "走得慢是在欣賞風景啦！",
  "你才是迷路大王！",
  "我的水果比你的甜！",
  "等一下別哭著找我要水！",
];
export const HELPS = {
  lift: { label: "扶一把", cost: { st: 8 }, gain: { st: 15 } },
  water: { label: "分一瓶水", cost: { bottles: 1 }, gain: { bottles: 1 } },
  meal: { label: "分一個飯糰", cost: { meals: 1 }, gain: { meals: 1 } },
  fish: { label: "分一條小魚", cost: { fish: 1 }, gain: { fish: 1 } },
  bugs: { label: "分一些昆蟲", cost: { bugs: 1 }, gain: { bugs: 1 } },
  frogs: { label: "分一隻青蛙", cost: { frogs: 1 }, gain: { frogs: 1 } },
  cheer: { label: "加油打氣", cost: {}, gain: { st: 5 } },
};

// Whether the giver has what a help costs.
export function canGive(state, what) {
  const cost = HELPS[what]?.cost;
  if (!cost) return false;
  return Object.entries(cost).every(([k, n]) =>
    k === "st" ? state.st - n >= FLOOR : (state[k] ?? 0) >= n,
  );
}
function apply(state, change, sign) {
  for (const [k, n] of Object.entries(change)) {
    if (k === "st") state.st = Math.min(100, Math.max(0, state.st + sign * n));
    else state[k] = Math.max(0, Math.min(99, (state[k] ?? 0) + sign * n));
  }
}
export const payHelp = (state, what) => apply(state, HELPS[what].cost, -1);
export const takeHelp = (state, what) => apply(state, HELPS[what].gain, 1);
export const takeGift = (state, gift) => apply(state, gift, 1);
// Wild food a grumpy hiker hands over when making peace.
export const PEACE = {
  cutter: { fish: 1 },
  blocker: { frogs: 1 },
  litter: { bugs: 1 },
};
// The wild food the hiker has least of, to even out the pack.
export const scarcest = (state) =>
  ["fish", "bugs", "frogs"].reduce((a, k) =>
    (state[k] ?? 0) < (state[a] ?? 0) ? k : a,
  );
export const WILD_NAMES = { fish: "小魚", bugs: "昆蟲", frogs: "青蛙" };

// The better you treat people, the likelier a calm word works.
export const calmChance = (helped) => Math.min(0.9, 0.5 + 0.1 * helped);

// A shoving match: taps weighed by how much stamina is left.
export const pushPower = (taps, st) =>
  Math.min(MAX_TAPS, Math.max(0, taps | 0)) * (0.6 + (0.4 * st) / 100);
// A hiker on the trail taps about five times a second, give or take.
export const strangerTaps = (roll) => Math.round(16 + roll * 10);
// 1 = the first side wins, -1 = the second, 0 = too close to call.
export function pushResult(a, b) {
  const gap = a - b;
  return Math.abs(gap) < 1 ? 0 : gap > 0 ? 1 : -1;
}
// Losing costs stamina, never below the floor.
export function pushLoss(state) {
  const loss = Math.max(0, Math.min(PUSH_LOSS, state.st - FLOOR));
  state.st -= loss;
  return loss;
}

const idOk = (id) =>
  typeof id === "string" && id.length > 0 && id.length <= 128;
// Room events for these, checked on every client and on the server.
export function validSocial(e) {
  if (!idOk(e.id)) return false;
  if (e.kind === "help") return Object.hasOwn(HELPS, e.what);
  if (e.kind === "taunt")
    return Number.isInteger(e.line) && e.line >= 0 && e.line < TAUNTS.length;
  if (e.kind === "backtalk")
    return Number.isInteger(e.line) && e.line >= 0 && e.line < BACKTALK.length;
  if (e.kind === "makeup") return true;
  if (e.kind === "push") {
    if (e.step === "done")
      return (
        Number.isInteger(e.taps) &&
        e.taps >= 0 &&
        e.taps <= MAX_TAPS &&
        Number.isFinite(e.st) &&
        e.st >= 0 &&
        e.st <= 100
      );
    return ["ask", "yes", "no"].includes(e.step);
  }
  return false;
}
export const SOCIAL = ["help", "taunt", "backtalk", "makeup", "push"];
