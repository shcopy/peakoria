import { achievements, clock, sortLog, unlocked } from "./book.js";
import { ROUTE } from "./route.js";
import { heroName, sexMark } from "./heroes.js";
import { cached, loadBoard, setSharing, sharing } from "./cloud-board.js";

const node = (tag, text, className) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
};
let tab = "medals",
  order = "time",
  route = ROUTE;
function choices(options, current, pick, className) {
  const row = node("div", "", className);
  for (const [key, text] of options) {
    const b = node("button", text);
    b.setAttribute("aria-pressed", String(key === current));
    b.onclick = () => pick(key);
    row.append(b);
  }
  return row;
}
function logTable(log, redraw) {
  const box = node("div", "", "log");
  box.append(
    choices(
      [
        ["time", "依時間"],
        ["score", "依分數"],
        ["at", "依日期"],
      ],
      order,
      (key) => {
        order = key;
        redraw();
      },
      "sorts",
    ),
  );
  const older = log.some((e) => e.route !== ROUTE);
  if (older)
    box.append(
      choices(
        [
          [ROUTE, "新路線"],
          [1, "舊路線"],
        ],
        route,
        (key) => {
          route = key;
          redraw();
        },
        "sorts",
      ),
    );
  log = log.filter((e) => e.route === (older ? route : ROUTE));
  if (!log.length)
    box.append(node("p", "還沒有紀錄。登頂後會記下你和同隊山友的成績。"));
  sortLog(log, order).forEach((e, i) => {
    const row = node("div", "", e.own ? "entry own" : "entry"),
      who = node("span"),
      mark = node("span");
    who.append(
      node("b", e.name + sexMark(e.sex) + (e.own ? "（你）" : "")),
      node(
        "small",
        heroName(e.hero, e.sex) +
          " · " +
          new Date(e.at).toLocaleDateString("zh-TW") +
          (e.party ? " · 組隊" : ""),
      ),
    );
    mark.append(node("b", clock(e.time)), node("small", e.score + " 分"));
    row.append(node("i", String(i + 1)), who, mark);
    box.append(row);
  });
  return box;
}
let board = "fast",
  loading = false,
  failed = false;
function cloudTable(redraw) {
  const box = node("div", "", "log");
  box.append(
    choices(
      [
        ["fast", "最快登頂"],
        ["high", "最高分"],
      ],
      board,
      (key) => {
        board = key;
        redraw();
      },
      "sorts",
    ),
  );
  const data = cached();
  if (!data || Date.now() - data.at > 30000) {
    if (!loading) {
      loading = true;
      loadBoard().then((got) => {
        loading = false;
        failed = !got;
        if (tab === "cloud") redraw();
      });
    }
  }
  if (!data)
    box.append(
      node("p", failed ? "連不上排行榜，請稍後再試。" : "讀取排行榜中……"),
    );
  else if (!data[board].length)
    box.append(node("p", "還沒有人上榜。登頂新路線就能留名！"));
  else
    data[board].forEach((e, i) => {
      const row = node("div", "", e.mine ? "entry own" : "entry"),
        who = node("span"),
        mark = node("span");
      who.append(
        node("b", e.name + sexMark(e.sex) + (e.mine ? "（你）" : "")),
        node(
          "small",
          heroName(e.hero, e.sex) +
            " · " +
            new Date(e.at).toLocaleDateString("zh-TW"),
        ),
      );
      mark.append(
        node("b", board === "fast" ? clock(e.time) : e.score + " 分"),
        node("small", board === "fast" ? e.score + " 分" : clock(e.time)),
      );
      row.append(
        node("i", i < 3 ? ["🥇", "🥈", "🥉"][i] : String(i + 1)),
        who,
        mark,
      );
      box.append(row);
    });
  const share = node("label", "", "share"),
    check = node("input");
  check.type = "checkbox";
  check.checked = sharing();
  check.onchange = () => setSharing(check.checked);
  share.append(check, node("span", "登頂新路線時上傳我的暱稱與成績"));
  box.append(share);
  return box;
}
export function renderBook(container, book, back) {
  const redraw = () => renderBook(container, book, back);
  const d = book.data,
    done = new Set(unlocked(d).map((a) => a.id));
  const top = node("div", "", "guideTop"),
    close = node("button", "×");
  close.setAttribute("aria-label", "收起登山手冊");
  close.onclick = back;
  top.append(node("h2", "登山手冊"), close);
  const records = node("div", "", "records");
  for (const [label, value] of [
    ["登頂次數", d.summits + " 次"],
    ["最快登頂", d.best === null ? "尚無紀錄" : clock(d.best)],
    ["單趟最高分", d.top + " 分"],
    ...(d.oldBest === null ? [] : [["舊路線最快", clock(d.oldBest)]]),
  ]) {
    const cell = node("div");
    cell.append(node("small", label), node("b", value));
    records.append(cell);
  }
  const list = node("div", "", "medals");
  for (const a of achievements) {
    const got = done.has(a.id),
      [n, max] = a.progress(d),
      active = d.title === a.id;
    const card = node("button", "", got ? "got" : "");
    const text = node("span");
    text.append(node("b", a.name), node("small", a.hint));
    const status = got
      ? active
        ? "稱號使用中"
        : "設為稱號"
      : max > 1
        ? Math.min(n, max) + " / " + max
        : "未達成";
    card.append(node("i", a.icon), text, node("em", status));
    card.disabled = !got;
    if (got) card.setAttribute("aria-pressed", String(active));
    card.onclick = () => {
      book.setTitle(a.id);
      renderBook(container, book, back);
      container
        .querySelectorAll(".medals button")
        [achievements.indexOf(a)].focus({ preventScroll: true });
    };
    list.append(card);
  }
  const hint = node(
    "p",
    "點選已達成的成就可設為稱號，組隊時會顯示在暱稱旁。再點一次取消。",
  );
  const tabs = choices(
    [
      ["medals", "成就"],
      ["log", "成績記錄"],
      ["cloud", "雲端排行榜"],
    ],
    tab,
    (key) => {
      tab = key;
      redraw();
    },
    "tabs",
  );
  container.replaceChildren(
    top,
    node("strong", "成就 " + done.size + " / " + achievements.length),
    records,
    tabs,
    ...(tab === "cloud"
      ? [
          cloudTable(redraw),
          node(
            "p",
            "全球山友共用，各留最快和最高分一筆，前 50 名。只顯示暱稱，不含 IP 或其他資料。",
          ),
        ]
      : tab === "log"
        ? [
            logTable(d.log, redraw),
            node("p", "保存在這個瀏覽器，最多 60 筆。山友的成績來自對方裝置。"),
          ]
        : [hint, list]),
  );
}
