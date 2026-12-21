import { favorites, MEAT, PREY, eatsFruit } from "./fruit.js";
import { kinds, FLOOR } from "./hazards.js";
import { raiders, foodName } from "./raids.js";
import { stops } from "./adventure.js";
import { HEARTS, SPLASH } from "./battle.js";

// Finds the object under a tap. Each item: { x, y, z, r, h } in world space.
// project returns { x, y, depth, scale } in pixels, or null when off screen.
export function pick(items, tap, project, hidden = () => false) {
  let best = null;
  for (const item of items) {
    const p = project(item.x, item.y + item.h / 2, item.z);
    if (!p) continue;
    // Small or distant things keep a finger-sized target.
    const w = Math.max(20, item.r * p.scale),
      h = Math.max(22, (item.h / 2) * p.scale);
    const off = Math.hypot((tap.x - p.x) / w, (tap.y - p.y) / h);
    if (off > 1.12 || hidden(item)) continue;
    // Nearer objects win. Scenery yields to things you can use.
    const rank = p.depth + off * 1.5 + (item.plain ? 6 : 0);
    if (!best || rank < best.rank) best = { item, rank };
  }
  return best?.item ?? null;
}

const pct = (n) => Math.round(n * 100) + "%";
export function hazardText(kind) {
  const k = kinds[kind];
  return (
    "踩到扣 " +
    k.loss +
    " 點體力" +
    (k.drain ? "，停留每秒再扣 " + k.drain + " 點" : "") +
    (k.slow ? "，速度降到 " + pct(k.slow) : "，困住 " + k.hold + " 秒") +
    (k.pull ? "，還會往中心拉" : "") +
    "。可繞過或跳過，體力最低扣到 " +
    FLOOR +
    " 點。"
  );
}
export const taskUse = [
  "看準指針進入綠區時按互動。完成得 1 個飯糰。",
  "按互動後在泉邊停留 2 秒。完成得 2 瓶水。",
  "按互動背起箱子，送到高山營地的橘旗。",
  "把補給箱交到這裡，體力全滿並得 2 個飯糰。",
  "按互動後在燈旁停留 2 秒。完成恢復 30 點體力，得 2 個飯糰。",
  "按互動後在岩堆旁停留 2 秒。完成恢復 40 點水分，得 2 瓶水。",
  "看準指針進入綠區時按互動。完成得 2 個飯糰。",
  "看準指針進入綠區時按互動。完成後體力全滿。",
];
// Returns { icon, title, text } for every kind of object on the mountain.
export function describe(type, d = {}) {
  switch (type) {
    case "animal": {
      const raid = raiders[d.name];
      return {
        icon: "🐾",
        title: d.name,
        text:
          (eatsFruit(d.name)
            ? "最愛" + favorites[d.name] + "。餵越多越滿意，餵食 +15 分。"
            : "肉食動物，野外吃" +
              PREY[d.name] +
              "，不吃水果，可以餵野外抓到的" +
              MEAT[d.name] +
              "。") +
          "被松果打中會扣血，打五下會逃走，約一分鐘後回來。" +
          (raid ? "⚠ 會搶你的" + foodName[raid.wants] + "。" : "") +
          (d.fed ? " ✓ 已餵過" : " 還沒餵過") +
          (d.shot ? " · 📷 已拍到" : " · 還沒拍到"),
      };
    }
    case "rival":
      return {
        icon: "⚔",
        title: d.name,
        text:
          "挑戰者。水果大戰先命中 " +
          HEARTS +
          " 次獲勝，得 40 分和 3 份水果。被打中扣 " +
          SPLASH +
          " 點體力。",
      };
    case "peer":
      return {
        icon: "🧑‍🤝‍🧑",
        title: d.name,
        text:
          "同隊山友" +
          (d.win ? "，已登頂" : "") +
          "。餵野莓可幫對方恢復 10 點體力，也能互丟松果和水果。",
      };
    case "bush":
      return {
        icon: "🍓",
        title: "果叢",
        text:
          "4 公尺內可採集 3 顆松果和 3 份水果，各最多帶 12 個。採完 15 秒後再生。" +
          (d.wait > 0 ? "再生中，還要 " + d.wait + " 秒。" : ""),
      };
    case "hazard":
      return {
        icon: kinds[d.kind].icon,
        title: kinds[d.kind].name,
        text: hazardText(d.kind),
      };
    case "vent":
      return {
        icon: "🌋",
        title: "熔岩火口",
        text: "發亮約 1 秒後噴發，踩到扣 14 點體力並被彈開。等它熄滅再走，或從旁邊繞過。",
      };
    case "task":
      return {
        icon: "◆",
        title: stops[d.index].name,
        text:
          taskUse[d.index] +
          (d.task > d.index
            ? " ✓ 已完成"
            : d.task < d.index
              ? " 需先完成前面的巡山任務。"
              : ""),
      };
    case "badge":
      return {
        icon: "✦",
        title: "山徑徽章",
        text: "走近就會自動收集。一趟集滿 12 枚可達成「徽章收藏家」。",
      };
    case "camp":
      return {
        icon: "⛺",
        title: d.name,
        text:
          "休息可讓體力和水分全滿，不限次數。" +
          (d.used ? "首次補給已領取。" : "首次休息另得 2 瓶水和 2 個飯糰。"),
      };
    case "cabin":
      return {
        icon: "🏠",
        title: "山屋",
        text: "登山口的山屋，是旅程的起點。這裡沒有補給。",
      };
    case "sign":
      return { icon: "🪧", title: d.name, text: "關卡路標。" + d.desc };
    case "summit":
      return {
        icon: "△",
        title: "山頂三角點",
        text: d.win
          ? "你已經登頂了，可以拍照留念。"
          : "在 7 公尺內按互動即可登頂，並記下時間與分數。",
      };
    case "waterfall":
      return {
        icon: "💧",
        title: "瀑布",
        text: "峽谷裡的風景，不能取水。要補水請找前一段的山泉或營地。",
      };
    case "tree":
      return {
        icon: "🌲",
        title: "樹木",
        text: "會擋住去路，也能拉開動物的追趕。請從旁邊繞過。",
      };
    case "rock":
      return {
        icon: "🪨",
        title: d.low ? "矮石" : "大石",
        text: d.low
          ? "會擋路，但可以跳過去。不會扣體力。"
          : "太高跳不過，請從旁邊繞過。不會扣體力。",
      };
    case "ice":
      return {
        icon: "❄",
        title: "冰晶",
        text: "雪原的裝飾，會擋路。附近地面結冰會打滑，提早轉向。",
      };
    case "self":
      return {
        icon: "🎒",
        title: d.name + "（你）",
        text:
          "體力 " +
          Math.round(d.st) +
          "%、水分 " +
          Math.round(d.water) +
          "%、速度 " +
          pct(d.pace) +
          "。低於 5% 會走得很慢，記得喝水和吃飯糰。",
      };
  }
  return null;
}

// The card itself. It follows one object until closed or left behind.
export function createInspector({ box, distance, mark, onOpen }) {
  const $ = (name) => box.querySelector("[data-" + name + "]");
  let item = null,
    opened = 0,
    key = "";
  // On touch screens the opening tap can also click whatever appears under it.
  box.addEventListener(
    "click",
    (e) => {
      if (performance.now() - opened < 400) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  function close() {
    item = null;
    key = "";
    box.hidden = true;
    mark(null);
  }
  function refresh() {
    if (!item) return;
    const info = item.info(),
      d = item.type === "self" ? 0 : distance(item);
    if (!info || d > 34) return close();
    $("title").textContent = info.icon + " " + info.title;
    $("far").textContent =
      item.type === "self" ? "" : Math.max(1, Math.round(d)) + " m";
    $("text").textContent = info.text;
    const actions = item.actions?.(d) ?? [];
    const next = JSON.stringify(actions.map((a) => [a.label, !!a.off]));
    if (next !== key) {
      key = next;
      $("actions").replaceChildren(
        ...actions.map((a, i) => {
          const b = document.createElement("button");
          b.textContent = a.label;
          b.disabled = !!a.off;
          // Look the action up again, since the card may have changed since.
          b.onclick = () => {
            const now = item?.actions?.(distance(item))[i];
            if (now && !now.off) now.run();
            refresh();
          };
          return b;
        }),
      );
      $("actions").hidden = !actions.length;
    }
  }
  $("close-info").onclick = close;
  return {
    close,
    refresh,
    frame: () => item && mark(item),
    get open() {
      return !!item;
    },
    show(found) {
      if (!found || (item && found.key === item.key)) return close();
      item = found;
      key = "";
      opened = performance.now();
      box.hidden = false;
      onOpen();
      refresh();
    },
  };
}
