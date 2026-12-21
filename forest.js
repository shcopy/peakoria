import {
  favorites,
  makeFruit,
  MEAT,
  PREY,
  eatsFruit,
  foodFor,
  slotFor,
} from "./fruit.js";
import { createCanvasRenderer } from "./fallback.js";
import { zodiac } from "./events.js";
import { modelFor } from "./fauna.js";
import {
  pointsFor,
  resolveImpact,
  counters,
  BERRY_STAMINA,
} from "./scoring.js";
import * as T from "three";
import { cleanMessage, RANGE } from "./events.js";
import { createBattle, createRivals, SCATTER_COST } from "./battle.js";
import { describe } from "./inspect.js";
import { createRaids, foodName, LIMIT } from "./raids.js";
import { oval, group } from "./fauna.js";
import { createWildlife, pinecone, distance, away, HP } from "./wildlife.js";

const $ = (id) => document.getElementById(id);
const chat = $("chatPanel"),
  panel = $("forestPanel"),
  input = $("message"),
  log = $("messages"),
  aim = $("aim");
const SHOT_RANGE = 20;
const chatTip = "只限同房山友 · 離房清空，請勿透露個資";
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
  hazards,
  solids,
  eating,
  awake,
  interrupt,
  shots,
  onImpact,
  onReward,
  jump,
  sound,
  earn,
}) {
  const wild = createWildlife(scene, pathX, height),
    party = team.party,
    rivals = createRivals(scene, pathX, height);
  const species = [...new Set(wild.animals.map((a) => a.name))];
  const portraits = new Map();
  for (const p of wild.patches) solids.add(p.x, p.z, 0.65, { top: 0.75 });
  function guide(container) {
    const fed = state().fed;
    const count = zodiac.filter((n) => fed.includes(n)).length;
    container.querySelector("strong").textContent =
      "十二生肖 " +
      count +
      "/12 · 全部 " +
      fed.length +
      "/" +
      species.length +
      " · 攝影 " +
      shots().length +
      "/" +
      species.length;
    const grid = container.querySelector(".animalGrid");
    grid.replaceChildren();
    for (const name of [
      ...zodiac,
      ...species.filter((n) => !zodiac.includes(n)),
    ]) {
      const a = wild.animals
        .filter((x) => x.name === name)
        .reduce((a, b) =>
          distance(a, state()) < distance(b, state()) ? a : b,
        );
      const card = document.createElement("div"),
        title = document.createElement("b"),
        hint = document.createElement("small");
      card.classList.toggle("fed", fed.includes(name));
      title.textContent =
        (fed.includes(name) ? "✓ " : "") +
        name +
        (shots().includes(name) ? " 📷" : "");
      const d = distance(a, state());
      hint.textContent =
        d <= RANGE
          ? "可互動"
          : (a.z < state().z ? "前方 " : "回頭 ") + Math.ceil(d) + " m";
      if (!portraits.has(name)) {
        const obj = new T.Group();
        modelFor(obj, name);
        const preview = createCanvasRenderer();
        preview.setSize(192, 120);
        const canvas = preview.portrait(obj);
        canvas.removeAttribute("style");
        portraits.set(name, canvas);
      }
      const favorite = document.createElement("span");
      favorite.className = "favorite";
      favorite.textContent = eatsFruit(name)
        ? "♥ " + favorites[name]
        : "🍖 " + MEAT[name] + "（野外吃" + PREY[name] + "）";
      card.append(portraits.get(name), title, favorite, hint);
      grid.append(card);
    }
  }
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
      if (away(a)) continue;
      const d = distance(a.raid ?? a, state());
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
    for (const r of rivals) {
      const d = distance(r, state());
      if (d <= RANGE)
        options.push({
          key: "r" + r.id,
          id: r.id,
          target: "rival",
          name: r.name,
          d,
        });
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
              { animal: "動物 · ", peer: "山友 · ", rival: "挑戰者 · " }[
                o.target
              ] +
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
    $("guideBtn").textContent =
      "動物圖鑑 · 已餵食 " +
      state().fed.length +
      " / " +
      species.length +
      "  ›";
    $("stash").textContent =
      "松果 " +
      s.cones +
      " · 水果 " +
      s.berries +
      " · 魚 " +
      (s.fish ?? 0) +
      " · 蟲 " +
      (s.bugs ?? 0) +
      " · 蛙 " +
      (s.frogs ?? 0);
    $("gather").textContent =
      dist > 4
        ? "走近果叢 · " + Math.ceil(dist) + " m"
        : wait > 0
          ? "果叢再生中 · " + wait + " 秒"
          : "採集松果 × 3、水果 × 3";
    $("gather").disabled =
      dist > 4 || wait > 0 || (s.cones >= 12 && s.berries >= 12);
    const peer = selected?.target === "peer",
      rival = selected?.target === "rival";
    const fruit = selected
      ? peer || rival
        ? "野莓"
        : foodFor(selected.name)
      : "水果";
    const needsUpdate =
      peer && party.peers.get(selected.id)?.score === undefined;
    for (const kind of ["toss", "feed"]) {
      const verb = kind === "feed" ? "餵" + fruit : "丟松果";
      const title =
        verb +
        (selected && !rival ? " +" + pointsFor(kind, selected.target) : "");
      if ($(kind).textContent !== title) $(kind).textContent = title;
    }
    $("toss").disabled = !selected || rival || !s.cones || now < cooldown;
    const meat = selected?.target === "animal" && !eatsFruit(selected.name);
    $("feed").disabled =
      !selected ||
      rival ||
      !(meat ? s[slotFor(selected.name)] : s.berries) ||
      now < cooldown ||
      needsUpdate;
    $("smash").disabled = !selected || !s.berries || now < cooldown;
    const runners = battle.contenders();
    $("scatter").disabled =
      s.berries < SCATTER_COST || runners.length < 2 || now < cooldown;
    const backed = selected?.target === "animal" ? selected.id : -1;
    $("scatterHint").textContent =
      runners.length < 2
        ? "附近動物不夠，往前走再辦搶食大會。"
        : "會來搶：" +
          runners
            .map((a) => (a.id === backed ? "🎯" : "") + a.name)
            .join("、") +
          "。" +
          (runners.some((a) => a.id === backed)
            ? "猜中冠軍 +30。"
            : "先在清單選一隻來猜冠軍。");
    $("wildHint").textContent = needsUpdate
      ? "這位山友需先重新整理遊戲才能接野莓。"
      : !s.cones && !s.berries
        ? "先到紅色果叢旁採集，每種最多帶 12 個。"
        : !selected
          ? "繼續沿山道尋找動物，或靠近山友。"
          : rival
            ? selected.name + " 想找人打水果大戰！先命中 3 次就贏。"
            : peer
              ? "野莓最多幫山友恢復 " +
                BERRY_STAMINA +
                " 點體力，松果不扣體力。"
              : selected.name + " 喜歡" + fruit + "，果籃會自動配對。";
  }
  aim.onchange = () => updatePanel(performance.now());
  function gather(p = nearest()) {
    const now = performance.now(),
      s = state();
    if (!canAct() || distance(p, s) > 4 || now < p.ready) return;
    p.ready = now + 15000;
    s.cones = Math.min(12, s.cones + 3);
    s.berries = Math.min(12, s.berries + 3);
    save();
    updatePanel(now);
    sound.cue("gather");
    tell("松果和綜合果籃已補充！");
  }
  $("gather").onclick = () => gather();
  function launch(event, source, now, senderName = "你") {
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
    const item =
      event.kind === "feed"
        ? makeFruit(animal ? foodFor(animal.name) : "野莓")
        : pinecone();
    scene.add(item);
    flights.add({
      source,
      target,
      animal,
      item,
      event,
      senderName,
      targetName: animal?.name ?? party.peers.get(event.id)?.name ?? "山友",
      start: now,
      origin: new T.Vector3(),
      duration: 520 + distance(source.position, target.position) * 31,
    });
    return true;
  }
  function use(kind, picked) {
    const now = performance.now(),
      s = state();
    let slot = kind === "feed" ? "berries" : "cones";
    const choice = picked ?? targets().find((o) => o.key === aim.value);
    const animal = choice?.target === "animal" && wild.animals[choice.id];
    // Meat eaters take food caught in the wild instead of fruit.
    if (kind === "feed" && animal && !eatsFruit(animal.name)) {
      slot = slotFor(animal.name);
      if (!s[slot])
        return tell(
          animal.name +
            "要吃" +
            MEAT[animal.name] +
            "。" +
            {
              fish: "到瀑布水潭、山泉或雪原冰洞釣魚",
              bugs: "到森林倒木下找昆蟲",
              frogs: "到森林小水塘抓青蛙",
            }[slot],
        );
    }
    if (
      !canAct() ||
      busy() ||
      !s[slot] ||
      !choice ||
      (kind === "feed" &&
        choice.target === "peer" &&
        party.peers.get(choice.id)?.score === undefined)
    )
      return;
    const event = { kind, target: choice.target, id: choice.id };
    if (!launch(event, player(), now)) return;
    sound.cue("throw");
    stop();
    cooldown = now + 1500;
    s[slot]--;
    party.publish?.(event);
    save();
    close();
  }
  const guessable = () => {
    const id = targets().find((o) => o.key === aim.value);
    return id?.target === "animal" ? id.id : -1;
  };
  function smash(choice) {
    const now = performance.now();
    if (!canAct() || busy() || !choice) return;
    if (!state().berries) return tell("水果用完了，到果叢採集再戰");
    if (!battle.smash(choice, now)) return;
    stop();
    cooldown = now + 1100;
    if (choice.target !== "rival")
      party.publish?.({ kind: "smash", target: choice.target, id: choice.id });
    save();
    close();
  }
  $("smash").onclick = () => smash(targets().find((o) => o.key === aim.value));
  $("duelThrow").onclick = () => smash(battle.fighting);
  $("scatter").onclick = () => {
    const now = performance.now(),
      s = state();
    if (!canAct() || busy() || s.berries < SCATTER_COST) return;
    const event = {
      kind: "scatter",
      ...battle.spotAhead(),
      seed: Math.floor(Math.random() * 1e6),
    };
    if (!battle.scatter(event, guessable(), now)) return;
    s.berries -= SCATTER_COST;
    cooldown = now + 6500;
    party.publish?.(event);
    stop();
    save();
    close();
  };
  $("feed").onclick = () => use("feed");
  $("toss").onclick = () => use("toss");
  party.onEvent = (event, id, p) => {
    if (event.kind === "chat") message(p.name, event.text);
    else if (event.kind === "smash" || event.kind === "scatter")
      battle.receive(event, id, p.name, performance.now());
    else launch(event, team.remote.get(id)?.model, performance.now(), p.name);
  };
  const pos = new T.Vector3();
  function label() {
    const span = document.createElement("span");
    $("forestLabels").append(span);
    return span;
  }
  // Numbers that rise above the hiker: stamina lost, speed, food and so on.
  const pops = new Set();
  function popup(text, tone = "loss") {
    const el = label();
    el.className = "pop " + tone;
    // Push earlier lines up, so quick changes never cover each other.
    for (const p of pops) p.lift += 0.34;
    pops.add({ el, text, start: performance.now(), lift: 0 });
  }
  function popFrame(now) {
    for (const p of pops) {
      const age = (now - p.start) / 1500;
      if (age >= 1) {
        p.el.remove();
        pops.delete(p);
        continue;
      }
      mark(p.el, player(), 2.3 + p.lift + 0.55 * age, p.text);
      p.el.style.opacity = Math.min(1, 3 * (1 - age));
    }
  }
  const animalLabels = wild.animals.map(() => label()),
    rivalLabels = rivals.map(() => label()),
    patchLabels = wild.patches.map(() => label()),
    dangerLabel = label();
  dangerLabel.className = "danger";
  // Name, health pips and a contentment bar above an animal.
  function status(el, a) {
    const key = a.name + a.hp + "/" + a.sat;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.className = "beast";
      el.innerHTML =
        "<b></b><span class='hp'></span><span class='sat'><i></i></span>";
      el.querySelector("b").textContent = a.name;
      el.querySelector(".hp").textContent =
        "❤".repeat(a.hp) + "🤍".repeat(HP - a.hp);
      el.querySelector("i").style.width = a.sat + "%";
      el.querySelector(".sat").title = "滿意度 " + a.sat + "%";
      el.querySelector(".sat").dataset.v = a.sat >= 100 ? "😊 滿足" : "";
    }
    // mark() only moves it: the text it compares is what the label already says.
    mark(
      el,
      a.root,
      a.id === 1 && innerWidth < 540 ? -0.2 : a.height + 0.25,
      el.textContent,
    );
  }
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
  const battle = createBattle({
    scene,
    wild,
    rivals,
    team,
    player,
    state,
    height,
    jump,
    active: canAct,
    tell,
    save,
    earn: (kind, target) => {
      const points = earn(kind, target);
      onImpact({ kind });
      return points;
    },
    reward: (type, name) => {
      if (name && !state().fed.includes(name)) state().fed.push(name);
      onReward(type, name);
    },
    label,
    mark,
    sound,
    onHit: (animal, now) => raids.hit(animal, now),
    ui: {
      box: $("duel"),
      name: $("duelName"),
      hearts: $("duelHearts"),
      button: $("duelThrow"),
      stop: $("duelStop"),
    },
  });
  // What a raider carries in its mouth.
  let loot = null;
  function carry(a, food) {
    loot?.removeFromParent();
    loot = null;
    if (!a) return;
    if (food === "meals") {
      loot = new T.Group();
      oval(loot, 0xfff4d4, 0, 0, 0, 0.15, 0.14, 0.09);
      oval(loot, 0x193d34, 0, -0.05, 0, 0.09, 0.08, 0.1);
    } else loot = makeFruit("蘋果");
    loot.scale.setScalar(1.15 / a.root.scale.x);
    a.mouth.add(loot);
  }
  const take = { berries: "水果", meals: "飯糰" };
  const raids = createRaids({
    animals: wild.animals,
    pathX,
    solids,
    emit(type, raid, back) {
      const { a, food } = raid,
        s = state(),
        item = take[food],
        most = food === "meals" ? 99 : 12;
      const gain = () => (s[food] = Math.min(most, s[food] + 1));
      const pay = (target) => {
        const points = earn("raid", target);
        onImpact({ kind: "raid" });
        onReward("guard");
        return " ＋" + points + " 分";
      };
      if (type === "notice") {
        sound.cue("alert");
        sound.cry(a.name);
        tell("❗ " + a.name + "盯上你的" + item + "！快跑、跳開或丟松果");
      } else if (type === "steal") {
        s[food] = Math.max(0, s[food] - 1);
        interrupt();
        carry(a, food);
        popup(item + " -1");
        sound.cue("snatch");
        tell("🐾 " + a.name + "搶走 1 份" + item + "！跑步追上去搶回來");
      } else if (type === "recover") {
        gain();
        carry(null);
        popup(item + " +1", "gain");
        sound.cue("victory");
        tell("💪 搶回" + item + "了！" + pay("recover"));
      } else if (type === "scare") {
        sound.cry(a.name);
        tell("🌰 " + a.name + "被趕跑了，" + item + "安全！" + pay("keep"));
      } else if (type === "shake") {
        sound.cue("pickup");
        tell("🏃 甩掉" + a.name + "，守住" + item + "！" + pay("keep"));
      } else if (type === "miss") {
        sound.cue("dodge");
        tell("跳開了！" + a.name + "撲了個空");
      } else if (type === "eaten") {
        carry(null);
        a.kind = "feed";
        sound.cue("munch");
        tell(a.name + "把" + item + "吃光了……下次早點丟松果！");
      } else if (type === "trade") {
        if (back) gain();
        carry(null);
        tell(
          a.name +
            "吃飽了，" +
            (back ? "放下" + item : "不搶了") +
            "，開心回家",
        );
      }
      if (type !== "notice" && type !== "miss") save();
    },
  });
  function raidFrame(now, dt) {
    const s = state();
    raids.step(
      {
        x: s.x,
        z: s.z,
        jump: jump(),
        eating: eating(),
        busy: !!battle.fighting || !panel.hidden || !chat.hidden,
      },
      s,
      now,
      dt,
    );
    const raid = raids.current;
    if (loot && !raid?.carrying) carry(null);
    const live = raid && raid.phase !== "home";
    $("raid").hidden = !live;
    if (!live) return;
    const left = 1 - (now - raid.since) / LIMIT[raid.phase];
    // Say where to look, since the animal often comes from behind the camera.
    const spot = pos
      .copy(raid.a.root.position)
      .applyMatrix4(camera.matrixWorldInverse);
    const where =
      Math.abs(spot.x) > Math.abs(spot.z)
        ? spot.x < 0
          ? "左邊"
          : "右邊"
        : spot.z < -camera.position.distanceTo(player().position)
          ? "前方"
          : "身後";
    $("raidText").textContent =
      raid.phase === "flee"
        ? "追" + where + "的" + raid.a.name + "！"
        : where + "有" + raid.a.name + "想搶" + foodName[raid.food];
    $("raidMeter").style.width =
      (raid.phase === "notice" ? 1 : Math.max(0, left)) * 100 + "%";
    const text = s.cones ? "丟松果 " + s.cones + "（X）" : "沒有松果";
    if ($("raidThrow").textContent !== text) $("raidThrow").textContent = text;
    $("raidThrow").disabled = !s.cones || now < cooldown;
  }
  function repel() {
    const now = performance.now(),
      raid = raids.current,
      s = state();
    if (!raid || raid.phase === "home" || !awake() || busy() || !s.cones)
      return;
    const event = { kind: "toss", target: "animal", id: raid.a.id };
    if (!launch(event, player(), now)) return tell("太遠了，丟不到");
    s.cones--;
    cooldown = now + 1200;
    sound.cue("throw");
    party.publish?.(event);
  }
  $("raidThrow").onclick = repel;
  function impact(f, now) {
    const { animal, target, event } = f,
      food = event.kind === "feed";
    // The raid message says more than the usual reaction, so keep it on screen.
    let raided = false;
    if (animal) {
      animal.kind = event.kind;
      animal.until = now + (food ? 2700 : 1500);
      sound.cry(animal.name);
      if (f.source === player())
        raided = food ? raids.feed(animal, now) : raids.hit(animal, now);
      if (food) animal.sat = Math.min(100, animal.sat + 20);
      else {
        animal.hp = Math.max(0, animal.hp - 1);
        animal.sat = Math.max(0, animal.sat - 10);
        if (animal.hp <= 0) wild.scare(animal, now, f.source.position);
      }
    }
    const { points, restored } = resolveImpact(state(), f, player());
    if (points && animal && food && !state().fed.includes(animal.name)) {
      state().fed.push(animal.name);
      if ($("guide")) guide($("guide"));
    }
    if (points) onImpact(event, animal?.name);
    if (!animal) sound.cue(food ? "pickup" : "bump");
    const el = label();
    el.className = "effect";
    const reaction = food ? "♥ " + f.item.name : animal ? "咻！" : "噗！";
    effects.add({
      target,
      el,
      animal,
      fruit: food ? f.item : null,
      text: reaction + (points ? " +" + points : ""),
      start: now,
    });
    if (target === player()) {
      const gain =
        restored > 0 ? "體力 +" + Number(restored.toFixed(1)) : "體力已滿";
      tell(
        food
          ? f.senderName + " 分享了野莓 ♥ " + gain
          : f.senderName + " 丟來了松果！",
      );
    } else if (points && raided) save();
    else if (points) {
      const msg = food
        ? "餵了「" +
          f.targetName +
          "」" +
          f.item.name +
          (animal ? "，滿意度 " + animal.sat + "%" : "")
        : animal
          ? animal.hp > 0
            ? animal.name + "被松果打中！血量 " + animal.hp + "/" + HP
            : animal.name + "受不了逃走了！約一分鐘後回來"
          : "松果輕輕碰到" + f.targetName + "！";
      tell(msg + " ＋" + points + " 分");
      save();
    }
  }
  function receiveBerry(target, item, t) {
    if (!target.userData.handsBusy) target.userData.catchBerry(t);
    target.userData.palm.getWorldPosition(item.position);
    item.position.y += 0.064;
    item.scale.setScalar(0.68 * (1 - T.MathUtils.smoothstep(t, 0.42, 0.61)));
  }
  function animate(now) {
    for (const f of flights) {
      const { source, item, target, animal, start, origin, duration } = f;
      if (!target.parent || !source.parent) {
        scene.remove(item);
        flights.delete(f);
        if (source === player() && !target.parent) {
          const slot = f.event.kind === "feed" ? "berries" : "cones";
          state()[slot] = Math.min(12, state()[slot] + 1);
          tell("山友已離開，道具已放回背包。");
        }
        continue;
      }
      const elapsed = Math.max(0, now - start);
      if (elapsed < 760) source.userData.toss(elapsed / 760);
      if (!f.released) {
        source.userData.palm.getWorldPosition(origin);
        f.released = elapsed >= 425;
      }
      const t = T.MathUtils.clamp((elapsed - 425) / duration, 0, 1);
      const catchFood = !animal && f.event.kind === "feed";
      if (catchFood) {
        receiveBerry(target, item, (elapsed - 425 - duration) / 1100);
        pos.copy(item.position);
      } else if (animal) {
        animal.mouth.getWorldPosition(pos);
      } else {
        pos.copy(target.position);
        pos.y += 1.25;
      }
      item.position.lerpVectors(origin, pos, t);
      item.position.y += 0.5 * 19.6 * (duration / 1000) ** 2 * t * (1 - t);
      item.rotation.z = t * 9;
      if (t >= 1) {
        if (f.event.kind !== "feed") scene.remove(item);
        flights.delete(f);
        if (target.parent) impact(f, now);
      }
    }
    for (const fx of effects) {
      const age = (now - fx.start) / 1400;
      if (age >= 1 || !fx.target.parent) {
        if (fx.fruit) scene.remove(fx.fruit);
        fx.el.remove();
        effects.delete(fx);
        continue;
      }
      if (fx.fruit && fx.animal) {
        fx.animal.mouth.getWorldPosition(fx.fruit.position);
        fx.fruit.scale.setScalar(1 - T.MathUtils.smoothstep(age, 0.18, 0.67));
      } else if (fx.fruit) {
        receiveBerry(fx.target, fx.fruit, (now - fx.start) / 1100);
      } else if (!fx.animal && age < 0.48)
        fx.target.userData.flinch(age / 0.48);
      mark(fx.el, fx.target, (fx.animal?.height ?? 2.28) + age, fx.text);
      fx.el.style.opacity = Math.min(1, 3 * (1 - age));
    }
  }
  function reset(saved) {
    close();
    for (const f of flights) scene.remove(f.item);
    for (const f of effects) {
      f.el.remove();
      if (f.fruit) scene.remove(f.fruit);
    }
    flights.clear();
    battle.reset();
    raids.reset(performance.now());
    carry(null);
    $("raid").hidden = true;
    for (const p of pops) p.el.remove();
    pops.clear();
    effects.clear();
    for (const a of wild.animals) {
      a.until = 0;
      a.gone = null;
      a.root.scale.setScalar(a.base);
      a.hp = HP;
      a.sat = 0;
    }
    for (const p of wild.patches) p.ready = 0;
    cooldown = 0;
    signature = "";
    state().interactions = counters(saved?.interactions);
    state().fed = species.filter(
      (n) => Array.isArray(saved?.fed) && saved.fed.includes(n),
    );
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
  // Which species are inside the current photo frame and close enough to see.
  function inFrame() {
    const names = new Set();
    for (const a of wild.animals) {
      if (!a.root.visible || distance(a, state()) > SHOT_RANGE) continue;
      pos.copy(a.root.position);
      pos.y += a.height * 0.5;
      pos.project(camera);
      if (Math.abs(pos.z) < 1 && Math.abs(pos.x) < 0.9 && Math.abs(pos.y) < 0.9)
        names.add(a.name);
    }
    return [...names];
  }
  // Animals and challengers near the hiker, at their current positions.
  function bodies() {
    const list = [];
    for (const a of wild.animals)
      if (a.root.visible && Math.abs(a.root.position.z - state().z) < 6)
        list.push({ x: a.root.position.x, z: a.root.position.z, r: a.girth });
    for (const r of rivals)
      if (Math.abs(r.z - state().z) < 6) list.push({ x: r.x, z: r.z, r: 0.36 });
    return list;
  }
  // Things in the forest that can be tapped, with what can be done to them.
  function inspectables() {
    const s = state(),
      list = [];
    const live = (id) => targets().find((o) => o.key === id);
    const actions = (id, food) => {
      const choice = live(id),
        off = !choice || !canAct() || busy();
      const far = choice ? "" : "（太遠）";
      const verbs = food
        ? [
            {
              label: "餵" + food + far,
              off: off || !s.berries,
              run: () => use("feed", live(id)),
            },
            {
              label: "丟松果" + far,
              off: off || !s.cones,
              run: () => use("toss", live(id)),
            },
          ]
        : [];
      return [
        ...verbs,
        {
          label: "水果大戰" + far,
          off: off || !s.berries,
          run: () => smash(live(id)),
        },
      ];
    };
    const add = (type, id, root, r, h, info, act) =>
      list.push({
        type,
        key: id,
        r,
        h,
        get x() {
          return root.position.x;
        },
        get y() {
          return root.position.y;
        },
        get z() {
          return root.position.z;
        },
        info,
        actions: act,
      });
    for (const a of wild.animals)
      if (a.root.visible)
        add(
          "animal",
          "a" + a.id,
          a.root,
          a.girth * 1.1,
          a.height,
          () =>
            describe("animal", {
              name: a.name,
              fed: s.fed.includes(a.name),
              shot: shots().includes(a.name),
            }),
          () => actions("a" + a.id, favorites[a.name]),
        );
    for (const v of rivals)
      if (v.root.visible)
        add(
          "rival",
          "r" + v.id,
          v.root,
          0.5,
          2,
          () => describe("rival", v),
          () => actions("r" + v.id),
        );
    for (const [id, m] of team.remote)
      if (m.model.visible)
        add(
          "peer",
          "p" + id,
          m.model,
          0.5,
          2,
          () => {
            const p = party.peers.get(id);
            return p ? describe("peer", p) : null;
          },
          () => actions("p" + id, "野莓"),
        );
    wild.patches.forEach((p, i) => {
      if (!p.root.visible) return;
      const wait = () => Math.ceil((p.ready - performance.now()) / 1000);
      add(
        "bush",
        "b" + i,
        p.root,
        0.8,
        0.8,
        () => describe("bush", { wait: wait() }),
        (d) => [
          {
            label:
              d > 4
                ? "採集（再靠近）"
                : wait() > 0
                  ? "再生中 " + wait() + " 秒"
                  : "採集",
            off:
              d > 4 ||
              wait() > 0 ||
              !canAct() ||
              (s.cones >= 12 && s.berries >= 12),
            run: () => gather(p),
          },
        ],
      );
    });
    return list;
  }
  const ring = label();
  ring.className = "focus";
  ring.hidden = true;
  return {
    inspectables,
    // Shows a small pointer above the object described on the card.
    point(item) {
      if (!item) return void (ring.hidden = true);
      mark(ring, { position: item }, item.h + 0.35, "▼");
    },
    popup,
    label,
    mark,
    bodies,
    inFrame,
    guide,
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
      if (e.code === "KeyX" && raids.current) {
        repel();
        return true;
      }
      if (e.code === "KeyQ" && battle.fighting) {
        smash(battle.fighting);
        return true;
      }
      if ((e.code === "KeyT" && party.code) || e.code === "KeyG") {
        if (!e.repeat && canAct()) toggle(e.code === "KeyT" ? chat : panel);
        return true;
      }
      return false;
    },
    frame(now, dt) {
      wild.frame(now, state());
      animate(now);
      battle.frame(now, dt);
      popFrame(now);
      if (awake()) raidFrame(now, dt);
      else $("raid").hidden = true;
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
      // Warn about the next hazard ahead, once it is close enough to react.
      const s = state(),
        danger = hazards.items
          .filter(
            ({ h }) =>
              h.z < s.z + 1 && distance(h, s) < 11 && distance(h, s) > 1,
          )
          .sort((a, b) => distance(a.h, s) - distance(b.h, s))[0];
      if (danger && canAct())
        mark(dangerLabel, danger.root, danger.height, hazards.title(danger.h));
      else dangerLabel.hidden = true;
      rivals.forEach((r, i) => {
        if (canAct() && distance(r, state()) <= 12)
          mark(rivalLabels[i], r.root, r.height, "⚔ " + r.name);
        else rivalLabels[i].hidden = true;
      });
      for (const a of wild.animals) {
        const tag = animalLabels[a.id];
        if (away(a)) {
          tag.hidden = true;
          continue;
        }
        const hunting =
          raids.current?.a === a && raids.current.phase !== "home";
        if (hunting && awake()) {
          tag.dataset.key = "";
          tag.className = "";
          mark(
            tag,
            a.root,
            a.height,
            (a.raid && raids.current.carrying ? "💨 " : "❗ ") + a.name,
          );
        } else if (canAct() && distance(a.raid ?? a, state()) <= 12)
          status(tag, a);
        else tag.hidden = true;
      }
      // Every bush close by says whether it can be picked now.
      const me = state(),
        full = me.cones >= 12 && me.berries >= 12;
      wild.patches.forEach((p, i) => {
        const el = patchLabels[i],
          d = distance(p, me);
        if (!canAct() || d > 14) return void (el.hidden = true);
        const wait = Math.ceil((p.ready - now) / 1000);
        el.className = wait > 0 || full ? "" : "ripe";
        mark(
          el,
          p.root,
          1.05,
          wait > 0
            ? "⏳ 果叢再生 " + wait + " 秒"
            : full
              ? "🎒 背包已滿"
              : d <= 4
                ? "🍎 可採集！"
                : "🍎 可採集 · " + Math.ceil(d) + " m",
        );
      });
    },
  };
}
