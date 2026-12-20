import { achievements, clock, unlocked } from "./book.js";

const node = (tag, text, className) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
};
export function renderBook(container, book, back) {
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
  container.replaceChildren(
    top,
    node("strong", "成就 " + done.size + " / " + achievements.length),
    records,
    node(
      "p",
      "點選已達成的成就可設為稱號，組隊時會顯示在暱稱旁。再點一次取消。",
    ),
    list,
  );
}
