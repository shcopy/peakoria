import * as T from "three";
import { createCanvasRenderer } from "./fallback.js";
import { heroes, heroName, sexes } from "./heroes.js";
import { hiker, colors } from "./hiker.js";
const names = ["琥珀橘", "湖水藍", "楓葉紅", "紫羅蘭", "苔蘚綠"];
const portraits = new Map();
function portrait(color, hero, sex) {
  const key = [color, hero, sex].join();
  if (!portraits.has(key)) {
    const holder = new T.Group(),
      model = hiker(color, hero, sex);
    model.userData.animate(0.02, 0, 0);
    model.rotation.y = Math.PI;
    holder.add(model);
    const view = createCanvasRenderer();
    view.setSize(150, 170);
    const canvas = view.portrait(holder);
    canvas.removeAttribute("style");
    portraits.set(key, canvas);
  }
  return portraits.get(key);
}
// Draws the character grid and jacket swatches. Calls pick on every change.
export function heroPicker(container, look, pick) {
  const sex = document.createElement("div"),
    grid = document.createElement("div"),
    row = document.createElement("div");
  sex.className = "tabs";
  sex.setAttribute("role", "group");
  sex.setAttribute("aria-label", "性別");
  sexes.forEach(({ name, mark }, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = mark.trim() + " " + name;
    b.setAttribute("aria-pressed", String(look.sex === i));
    b.onclick = () => change({ sex: i });
    sex.append(b);
  });
  grid.className = "heroGrid";
  row.className = "swatches";
  heroes.forEach((_, i) => {
    const b = document.createElement("button"),
      name = document.createElement("span");
    b.type = "button";
    b.setAttribute("aria-pressed", String(look.hero === i));
    name.textContent = heroName(i, look.sex);
    b.append(portrait(look.color, i, look.sex), name);
    b.onclick = () => change({ hero: i });
    grid.append(b);
  });
  colors.forEach((c, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.style.background = c;
    b.setAttribute("aria-label", names[i]);
    b.setAttribute("aria-pressed", String(look.color === i));
    b.onclick = () => change({ color: i });
    row.append(b);
  });
  function change(next) {
    Object.assign(look, next);
    pick(look);
    heroPicker(container, look, pick);
  }
  container.replaceChildren(sex, grid, row);
}
