import * as T from "three";
import { cleanMessage, RANGE } from "./events.js";
import { createWildlife, projectile, distance } from "./wildlife.js";

const $ = (id) => document.getElementById(id);
const chat = $("chatPanel"),
  panel = $("forestPanel"),
  input = $("message"),
  log = $("messages"),
  aim = $("aim");
const chatTip = "只限同房山友 · 離房清空，最多 50 則";
export function createForest({
  scene,
  team,
  camera,
  height,
  pathX,
  player,
  state,
  tell,
  save,
  canAct,
  stop,
}) {
  const wild = createWildlife(scene, pathX, height),
    party = team.party;
  const flights = new Set(),
    effects = new Set();
  let unread = 0,
    lastChat = -Infinity,
    cooldown = 0,
    nextUpdate = 0,
    signature = "";
  const busy = () => performance.now() < cooldown;
  function close() {
    if (
      chat.contains(document.activeElement) ||
      panel.contains(document.activeElement)
    )
      document.activeElement.blur();
    panel.hidden = chat.hidden = true;
    $("forestBtn").classList.remove("active");
  }
  function toggle(el) {
    const open = el.hidden;
    close();
    if (!open) return;
    stop();
    el.hidden = false;
    if (el === chat) {
      unread = 0;
      $("unread").hidden = true;
      $("chatHint").textContent = party.peers.size
        ? chatTip
        : "等待山友加入後即可聊天";
      log.scrollTop = log.scrollHeight;
      if (!matchMedia("(pointer:coarse)").matches) input.focus();
    } else {
      $("forestBtn").classList.add("active");
      updatePanel(performance.now());
    }
  }
  $("chatBtn").onclick = () => toggle(chat);
  $("forestBtn").onclick = () => canAct() && toggle(panel);
  for (const button of document.querySelectorAll("[data-close]"))
    button.onclick = close;
  function message(name, text, own = false) {
    const p = document.createElement("p"),
      b = document.createElement("b");
    b.textContent = name;
    if (own) b.className = "own";
    p.append(b, document.createTextNode(text));
    log.append(p);
    if (log.childElementCount > 50) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    if (chat.hidden && !own) {
      $("unread").hidden = false;
      $("unread").textContent = String(Math.min(99, ++unread));
      tell(
        name +
          " 說「" +
          Array.from(text).slice(0, 24).join("") +
          (Array.from(text).length > 24 ? "…" : "") +
          "」",
      );
    }
  }
  function say(text) {
    const clean = cleanMessage(text),
      now = performance.now();
    if (!clean) return false;
    if (now - lastChat < 650) {
      $("chatHint").textContent = "請稍等一下再傳送";
      return false;
    }
    if (!party.publish?.({ kind: "chat", text: clean })) {
      $("chatHint").textContent = "等待山友加入後即可聊天";
      return false;
    }
    lastChat = now;
    $("chatHint").textContent = chatTip;
    message("我", clean, true);
    return true;
  }
  $("say").onsubmit = (e) => {
    e.preventDefault();
    if (say(input.value)) input.value = "";
  };
  for (const b of $("phrases").children) b.onclick = () => say(b.textContent);
  function nearest() {
    return wild.patches.reduce((a, b) =>
      distance(state(), a) <= distance(state(), b) ? a : b,
    );
  }
  function targets() {
    const options = [];
    for (const a of wild.animals) {
      const d = distance(a, state());
      if (d <= RANGE)
        options.push({
          key: "a" + a.id,
          id: a.id,
          target: "animal",
          name: a.name,
          d,
        });
    }
    for (const [id, p] of party.peers) {
      const d = distance(p, state());
      if (d <= RANGE)
        options.push({ key: "p" + id, id, target: "peer", name: p.name, d });
    }
    return options;
  }
  function updatePanel(now) {
    const s = state(),
      p = nearest(),
      dist = distance(p, s),
      wait = Math.ceil((p.ready - now) / 1000);
    const list = targets();
    const key = JSON.stringify(
      list.map((o) => [o.key, o.name, Math.round(o.d)]),
    );
    if (signature !== key) {
      signature = key;
      const prev = aim.value;
      aim.replaceChildren(
        ...list.map(
          (o) =>
            new Option(
              (o.target === "animal" ? "動物 · " : "山友 · ") +
                o.name +
                "  " +
                Math.round(o.d) +
                " m",
              o.key,
            ),
        ),
      );
      if (!list.length) aim.add(new Option("附近沒有目標", ""));
      else
        aim.value = list.some((o) => o.key === prev)
          ? prev
          : list.reduce((a, b) => (a.target === b.target && b.d < a.d ? b : a))
              .key;
    }
    const selected = list.find((o) => o.key === aim.value);
    $("stash").textContent = "松果 " + s.cones + " · 野莓 " + s.berries;
    $("gather").textContent =
      dist > 4
        ? "走近果叢 · " + Math.ceil(dist) + " m"
        : wait > 0
          ? "果叢再生中 · " + wait + " 秒"
          : "採集松果 × 3、野莓 × 3";
    $("gather").disabled =
      dist > 4 || wait > 0 || (s.cones >= 12 && s.berries >= 12);
    $("toss").disabled = !selected || !s.cones || now < cooldown;
    $("feed").disabled =
      selected?.target !== "animal" || !s.berries || now < cooldown;
    $("wildHint").textContent =
      !s.cones && !s.berries
        ? "先到紅色果叢旁採集，每種最多帶 12 個。"
        : !selected
          ? "繼續沿山道尋找動物，或靠近山友。"
          : selected.target === "peer"
            ? "松果只會讓山友縮一下，不扣體力。"
            : "餵食後會出現愛心，丟松果會讓牠跳開。";
  }
  aim.onchange = () => updatePanel(performance.now());
  $("gather").onclick = () => {
    const now = performance.now(),
      p = nearest(),
      s = state();
    if (!canAct() || distance(p, s) > 4 || now < p.ready) return;
    p.ready = now + 15000;
    s.cones = Math.min(12, s.cones + 3);
    s.berries = Math.min(12, s.berries + 3);
    save();
    updatePanel(now);
    tell("已撿起松果、採到野莓！");
  };
  function launch(event, source, now) {
    const animal = event.target === "animal" ? wild.animals[event.id] : null;
    const target =
      animal?.root ??
      (event.id === party.id ? player() : team.remote.get(event.id)?.model);
    if (
      !target ||
      !source ||
      source === target ||
      distance(source.position, target.position) > RANGE + 4
    )
      return false;
    const item = projectile(event.kind === "feed");
    scene.add(item);
    flights.add({
      source,
      target,
      animal,
      item,
      event,
      start: now,
      origin: new T.Vector3(),
      duration: 520 + distance(source.position, target.position) * 31,
    });
    return true;
  }
  function use(kind) {
    const now = performance.now(),
      s = state(),
      slot = kind === "feed" ? "berries" : "cones";
    const choice = targets().find((o) => o.key === aim.value);
    if (
      !canAct() ||
      busy() ||
      !s[slot] ||
      !choice ||
      (kind === "feed" && choice.target !== "animal")
    )
      return;
    const event = { kind, target: choice.target, id: choice.id };
    if (!launch(event, player(), now)) return;
    stop();
    cooldown = now + 1500;
    s[slot]--;
    party.publish?.(event);
    save();
    close();
  }
  $("feed").onclick = () => use("feed");
  $("toss").onclick = () => use("toss");
  party.onEvent = (event, id, p) => {
    if (event.kind === "chat") message(p.name, event.text);
    else launch(event, team.remote.get(id)?.model, performance.now());
  };
  const pos = new T.Vector3();
  function label() {
    const span = document.createElement("span");
    $("forestLabels").append(span);
    return span;
  }
  const animalLabel = label(),
    patchLabel = label();
  function mark(el, root, y, text) {
    pos.copy(root.position);
    pos.y += y;
    pos.project(camera);
    el.hidden =
      pos.z < 0 ||
      pos.z > 1 ||
      Math.abs(pos.x) > 0.87 ||
      Math.abs(pos.y) > 0.92;
    if (el.hidden) return;
    if (el.textContent !== text) el.textContent = text;
    el.style.left = (pos.x + 1) * 50 + "%";
    el.style.top = (1 - pos.y) * 50 + "%";
  }
  function impact(f, now) {
    const { animal, target, event } = f,
      food = event.kind === "feed";
    if (animal) {
      animal.kind = event.kind;
      animal.until = now + (food ? 2700 : 1500);
    }
    const el = label();
    el.className = "effect";
    effects.add({
      target,
      el,
      animal,
      text: food ? "♥ 好吃！" : animal ? "咻！" : "噗！",
      start: now,
    });
    if (target === player()) tell("山友的松果飛來啦！");
    else if (f.source === player())
      tell(
        animal
          ? animal.name + (food ? "低頭吃起了野莓 ♥" : "輕巧地跳開了！")
          : "松果輕輕碰到山友了！",
      );
  }
  function animate(now) {
    for (const f of flights) {
      const { source, item, target, animal, start, origin, duration } = f;
      const elapsed = Math.max(0, now - start);
      if (elapsed < 760) source.userData.toss(elapsed / 760);
      if (!f.released) {
        source.userData.palm.getWorldPosition(origin);
        f.released = elapsed >= 425;
      }
      const t = T.MathUtils.clamp((elapsed - 425) / duration, 0, 1);
      pos.copy(target.position);
      pos.y += animal ? (animal.type === 0 ? 0.89 : 0.41) : 1.25;
      item.position.lerpVectors(origin, pos, t);
      item.position.y += 0.5 * 19.6 * (duration / 1000) ** 2 * t * (1 - t);
      item.rotation.z = t * 9;
      if (t >= 1) {
        scene.remove(item);
        flights.delete(f);
        if (target.parent) impact(f, now);
      }
    }
    for (const fx of effects) {
      const age = (now - fx.start) / 1400;
      if (age >= 1 || !fx.target.parent) {
        fx.el.remove();
        effects.delete(fx);
        continue;
      }
      if (!fx.animal && age < 0.48) fx.target.userData.flinch(age / 0.48);
      mark(fx.el, fx.target, (fx.animal ? 1.3 : 2.28) + age, fx.text);
      fx.el.style.opacity = Math.min(1, 3 * (1 - age));
    }
  }
  function reset(saved) {
    close();
    for (const f of flights) scene.remove(f.item);
    for (const f of effects) f.el.remove();
    flights.clear();
    effects.clear();
    for (const a of wild.animals) a.until = 0;
    for (const p of wild.patches) p.ready = 0;
    cooldown = 0;
    signature = "";
    aim.replaceChildren();
    if (saved !== undefined)
      for (const k of ["cones", "berries"])
        state()[k] = Number.isInteger(saved?.[k])
          ? T.MathUtils.clamp(saved[k], 0, 12)
          : 0;
  }
  party.onReset = () => {
    reset();
    log.replaceChildren();
    $("toast").textContent = "";
    $("toast").style.opacity = 0;
    input.value = "";
    lastChat = -Infinity;
    unread = 0;
    $("unread").hidden = true;
  };
  return {
    close,
    reset,
    busy,
    handleKey(e) {
      if (e.code === "Escape" && (!chat.hidden || !panel.hidden)) {
        close();
        return true;
      }
      if (e.target === input || e.target === aim) return true;
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if ((e.code === "KeyT" && party.code) || e.code === "KeyG") {
        if (!e.repeat && canAct()) toggle(e.code === "KeyT" ? chat : panel);
        return true;
      }
      return false;
    },
    frame(now) {
      wild.frame(now, state());
      animate(now);
      if (now > nextUpdate) {
        nextUpdate = now + 180;
        if (!panel.hidden) updatePanel(now);
        if (!chat.hidden) {
          $("chatCount").textContent = party.peers.size + 1 + " 人在線";
          if (!party.peers.size)
            $("chatHint").textContent = "等待山友加入後即可聊天";
          else if (
            $("chatHint").textContent.startsWith("等待") ||
            now - lastChat > 1000
          )
            $("chatHint").textContent = chatTip;
        }
      }
      const a = wild.animals.reduce(
          (best, a) =>
            distance(a, state()) <= 10 &&
            (!best || distance(a, state()) < distance(best, state()))
              ? a
              : best,
          null,
        ),
        p = nearest();
      if (canAct() && a && a.until <= now)
        mark(animalLabel, a.root, a.type === 0 ? 1.9 : 1.25, a.name);
      else animalLabel.hidden = true;
      if (canAct() && distance(p, state()) < 8 && now >= p.ready)
        mark(patchLabel, p.root, 1.05, "✦ 果叢");
      else patchLabel.hidden = true;
    },
  };
}
