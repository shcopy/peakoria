import * as T from "three";
import { oval, group } from "./fauna.js";
import { favorites, makeFruit, juice } from "./fruit.js";
import { hiker } from "./hiker.js";
import { SUMMIT } from "./world.js";

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const HEARTS = 3;
export const SPLASH = 6;
export const SCATTER_COST = 3;
const FLOOR = 10;

// Every client picks the same runners and winner from the same event.
export function contest(animals, spot, seed) {
  const runners = animals
    .map((a) => ({ a, d: flat(a, spot) }))
    .filter(({ d }) => d < 46)
    .sort((m, n) => m.d - n.d || m.a.id - n.a.id)
    .slice(0, 3)
    .map(({ a }) => a);
  let h = (seed + 1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return {
    runners,
    winner: runners[((h ^ (h >>> 16)) >>> 0) % Math.max(1, runners.length)],
  };
}
// Stamina never drops below the floor, so a fruit fight cannot end a climb.
export function splash(state) {
  const loss = Math.max(0, Math.min(SPLASH, state.st - FLOOR));
  state.st -= loss;
  return loss;
}
export const dodged = (body, jump, spot) =>
  flat(body, spot) > 1.05 || jump > 0.55;

export const rivalList = [
  ["阿岳", 133, 2, 4, 0],
  ["小嵐", 10, 1, 3, 1],
  ["石頭伯", -62, 2, 0, 0],
  ["雪兒", -199, 6, 1, 1],
  ["星野", -336, 7, 3, 2],
];
export function createRivals(scene, pathX, height) {
  return rivalList.map(([name, z, hero, color, sex], id) => {
    const root = hiker(color, hero, sex),
      x = pathX(z) + (id % 2 ? -1.75 : 1.75);
    root.position.set(x, height(x, z) + 0.08, z);
    root.rotation.y = id % 2 ? -Math.PI * 0.7 : Math.PI * 0.7;
    scene.add(root);
    return { id, name, x, z, root, height: 2.2, hurt: 0, win: 0 };
  });
}

export function createBattle({
  scene,
  wild,
  rivals,
  team,
  player,
  state,
  height,
  jump,
  active,
  tell,
  save,
  earn,
  reward,
  label,
  mark,
  sound,
  ui,
}) {
  const shots = new Set(),
    splats = new Set(),
    scrambles = new Set(),
    rest = new Map();
  let duel = null,
    hurt = -Infinity,
    stolenAt = 0;
  const keyOf = (c) => c.target + ":" + c.id;
  const bodyOf = (c) =>
    c.target === "animal"
      ? wild.animals[c.id]?.root
      : c.target === "rival"
        ? rivals[c.id]?.root
        : team.remote.get(c.id)?.model;
  const any = () => {
    const list = Object.keys(juice);
    return list[Math.floor(Math.random() * list.length)];
  };
  function fire(source, aim, fruit, now, extra) {
    const item = makeFruit(fruit);
    item.scale.setScalar(1.25);
    scene.add(item);
    const from = source.position.clone();
    from.y += extra.foe ? 0.9 : 1.5;
    shots.add({
      item,
      from,
      to: aim.clone(),
      start: now + (extra.delay ?? 0),
      duration: 430 + from.distanceTo(aim) * 34,
      fruit,
      source,
      ...extra,
    });
  }
  const aimAt = (root, spread = 0) =>
    root.position
      .clone()
      .add(
        new T.Vector3(
          (Math.random() - 0.5) * spread,
          0,
          (Math.random() - 0.5) * spread,
        ),
      );
  function refresh() {
    ui.box.hidden = !duel;
    if (!duel) return;
    ui.name.textContent = duel.name;
    ui.hearts.textContent =
      duel.target === "peer"
        ? "命中 " + duel.hits + " 次"
        : "❤".repeat(duel.hp) + "🤍".repeat(HEARTS - duel.hp);
    ui.button.textContent = "丟水果 " + state().berries + "（Q）";
    ui.button.disabled = !state().berries;
  }
  function end(message) {
    duel = null;
    refresh();
    if (message) tell(message);
  }
  function begin(choice, now) {
    if (duel && keyOf(duel) === keyOf(choice)) return true;
    const until = rest.get(keyOf(choice)) ?? 0;
    if (now < until) {
      tell(
        choice.name +
          " 還在休息，" +
          Math.ceil((until - now) / 1000) +
          " 秒後再戰",
      );
      return false;
    }
    duel = { ...choice, hp: HEARTS, hits: 0, next: now + 1900 };
    refresh();
    return true;
  }
  // The caller has checked the cooldown. Returns whether a fruit was thrown.
  function smash(choice, now) {
    if (!state().berries || !bodyOf(choice) || !begin(choice, now))
      return false;
    state().berries--;
    sound.cue("throw");
    const root = bodyOf(choice);
    fire(player(), aimAt(root), any(), now, {
      mine: choice,
      delay: 330,
      swing: now,
    });
    refresh();
    return true;
  }
  function receive(event, id, name, now) {
    const source = team.remote.get(id)?.model;
    if (!source) return;
    if (event.kind === "scatter") return scatter(event, null, now);
    const me = event.target === "peer" && event.id === team.party.id;
    const root = me ? player() : bodyOf(event);
    if (!root) return;
    fire(source, aimAt(root), any(), now, {
      delay: 330,
      swing: now,
      atMe: me,
      name,
      show: root,
    });
    if (me && !duel) {
      begin({ target: "peer", id, name }, now);
      tell(name + " 朝你丟水果！移動閃避，按 Q 回敬");
    }
  }
  function burst(point, fruit, now, text, body) {
    const g = group(scene, point.x, point.y, point.z);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        drop = oval(g, juice[fruit], 0, 0, 0, 0.09, 0.09, 0.09);
      drop.userData.v = new T.Vector3(
        Math.cos(a) * 1.6,
        1.5 + (i % 3) * 0.7,
        Math.sin(a) * 1.6,
      );
    }
    const el = label();
    el.className = "effect";
    splats.add({ g, el, text, start: now, body });
  }
  function land(s, now) {
    scene.remove(s.item);
    const point = s.to.clone();
    point.y += 1;
    if (s.atMe) {
      if (!active() || dodged(player().position, jump(), s.to)) {
        if (active() && s.foe)
          state().berries = Math.min(12, state().berries + 1);
        if (active()) sound.cue("dodge");
        burst(
          s.to,
          s.fruit,
          now,
          "閃過！" + (s.foe && active() ? " 撿到水果 +1" : ""),
          null,
        );
      } else {
        const loss = splash(state());
        hurt = now;
        sound.cue("splat");
        burst(
          point,
          s.fruit,
          now,
          "啪！" + s.fruit + (loss ? " 體力 -" + Math.round(loss) : ""),
          null,
        );
      }
      refresh();
      return;
    }
    if (!s.mine) return burst(point, s.fruit, now, "啪！" + s.fruit, s.show);
    const root = bodyOf(s.mine);
    if (!root || !root.parent) return;
    const foe = duel && keyOf(duel) === keyOf(s.mine) ? duel : null;
    const quick = s.mine.target !== "peer" && Math.random() < 0.2;
    if (quick || flat(root.position, s.to) > 1.5) {
      if (quick && s.mine.target === "animal") {
        const a = wild.animals[s.mine.id];
        a.kind = "toss";
        a.until = now + 1500;
      }
      sound.cue("dodge");
      return burst(s.to, s.fruit, now, "被閃開了！", null);
    }
    const points = earn(
      "smash",
      s.mine.target === "animal" ? "animal" : "peer",
    );
    sound.cue("splat");
    burst(point, s.fruit, now, "啪！" + s.fruit + " +" + points, root);
    if (s.mine.target === "rival") rivals[s.mine.id].hurt = now;
    if (foe) {
      foe.hits++;
      if (foe.target !== "peer" && --foe.hp <= 0) win(foe, now);
    }
    refresh();
    save();
  }
  function win(foe, now) {
    rest.set(keyOf(foe), now + 25000);
    state().berries = Math.min(12, state().berries + 3);
    const points = earn("duel", "win");
    if (foe.target === "animal") {
      const a = wild.animals[foe.id];
      a.kind = "feed";
      a.until = now + 2700;
    } else rivals[foe.id].win = now;
    reward("duel");
    sound.cue("victory");
    if (foe.target === "animal") sound.cry(foe.name);
    end("🏆 " + foe.name + " 認輸了！水果 +3、" + points + " 分");
  }
  function scatter(event, backed, now) {
    const { runners, winner } = contest(wild.animals, event, event.seed);
    if (!winner) return false;
    sound.cue("dash");
    const pile = group(scene, event.x, height(event.x, event.z) + 0.2, event.z);
    runners.forEach((a, i) => {
      const f = makeFruit(favorites[a.name]);
      f.position.set(Math.cos(i * 2.1) * 0.3, 0, Math.sin(i * 2.1) * 0.3);
      f.scale.setScalar(1.4);
      pile.add(f);
      const angle = i * 2.1 + 0.6;
      a.rush = {
        x: event.x + Math.cos(angle) * 1.15,
        z: event.z + Math.sin(angle) * 1.15,
        cx: event.x,
        cz: event.z,
        start: now,
        stay: a === winner ? 6200 : 4300,
      };
    });
    const el = label();
    el.className = "effect";
    scrambles.add({
      pile,
      runners,
      winner,
      backed,
      own: backed !== null,
      start: now,
      el,
    });
    return true;
  }
  const spotAhead = () => {
    const p = player(),
      a = p.rotation.y;
    return {
      x: Math.round((p.position.x - Math.sin(a) * 3.4) * 100) / 100,
      z: Math.max(
        SUMMIT - 6,
        Math.round((p.position.z - Math.cos(a) * 3.4) * 100) / 100,
      ),
    };
  };
  const contenders = () => contest(wild.animals, spotAhead(), 0).runners;
  function steal(now) {
    if (duel || now < stolenAt || state().berries < 4) return;
    const thief = wild.animals.find(
      (a) =>
        ["猴子", "狐狸", "赤腹松鼠"].includes(a.name) &&
        !a.rush &&
        a.until <= now &&
        flat(a.root.position, player().position) < 2.8,
    );
    if (!thief) return;
    stolenAt = now + 45000;
    sound.cry(thief.name);
    state().berries--;
    thief.kind = "toss";
    thief.until = now + 1500;
    fire(player(), aimAt(thief.root), favorites[thief.name], now, {
      loot: true,
    });
    tell("🐾 " + thief.name + "搶走 1 份水果！用水果大戰贏回來");
    save();
  }
  function frame(now, dt) {
    const on = active();
    for (const r of rivals) {
      r.root.visible = Math.abs(r.z - state().z) < 40;
      if (!r.root.visible) continue;
      r.root.userData.animate(dt, 0, 0, 0);
      const me = player().position;
      if (flat(r, me) < 14) {
        const want = Math.atan2(r.x - me.x, r.z - me.z),
          d = want - r.root.rotation.y;
        r.root.rotation.y +=
          Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 5);
      }
      if (now - r.win < 3000) r.root.userData.strike(2, now / 1000);
      else if (now - r.hurt < 520) r.root.userData.flinch((now - r.hurt) / 520);
    }
    if (duel) {
      const root = bodyOf(duel);
      if (!root) end();
      else if (flat(root.position, player().position) > 19)
        end("離開太遠，水果大戰結束");
      else if (!on) duel.next = Math.max(duel.next, now + 1100);
      else if (duel.target !== "peer" && now > duel.next) {
        if (state().st <= FLOOR + 1) end("體力見底，先休戰補充體力吧！");
        else {
          duel.next = now + 1650 + Math.random() * 900;
          const rival = duel.target === "rival";
          fire(
            root,
            aimAt(player(), 0.7),
            rival ? any() : favorites[duel.name],
            now,
            {
              foe: true,
              atMe: true,
              delay: rival ? 330 : 0,
              swing: rival ? now : undefined,
            },
          );
        }
      }
    }
    if (on) steal(now);
    for (const s of shots) {
      if (s.swing !== undefined && now - s.swing < 760 && s.source.parent)
        s.source.userData.toss?.(Math.max(0, now - s.swing) / 760);
      const t = (now - s.start) / s.duration;
      s.item.visible = t >= 0;
      if (t < 0) continue;
      if (t >= 1) {
        shots.delete(s);
        if (s.loot) scene.remove(s.item);
        else land(s, now);
        continue;
      }
      s.item.position.lerpVectors(s.from, s.to, t);
      s.item.position.y +=
        (s.atMe || s.mine ? 1.1 * t : 0.6 * t) +
        2.2 * t * (1 - t) * (s.duration / 700);
      s.item.rotation.set(t * 7, 0, t * 9);
    }
    if (now - hurt < 520) player().userData.flinch((now - hurt) / 520);
    for (const s of splats) {
      const age = (now - s.start) / 1000;
      if (age > 1.3) {
        scene.remove(s.g);
        s.el.remove();
        splats.delete(s);
        continue;
      }
      s.g.visible = age < 0.75;
      for (const d of s.g.children) {
        d.position.copy(d.userData.v).multiplyScalar(age);
        d.position.y -= 4.9 * age * age;
        d.scale.setScalar(0.1 * (1 - age));
      }
      mark(s.el, s.g, 0.9 + age * 0.7, s.text);
      s.el.style.opacity = Math.min(1, 3 * (1.3 - age));
    }
    for (const s of scrambles) {
      const age = now - s.start;
      if (age > 6200) {
        scene.remove(s.pile);
        s.el.remove();
        scrambles.delete(s);
        continue;
      }
      s.pile.children.forEach((f, i) => {
        const k = T.MathUtils.smoothstep(age, 3900 + i * 420, 4500 + i * 420);
        f.scale.setScalar(1.4 * (1 - k));
        f.position.y =
          age < 1300 ? 0 : 0.22 * Math.abs(Math.sin(age * 0.012 + i));
      });
      mark(
        s.el,
        age > 4000 ? s.winner.root : s.pile,
        age > 4000 ? s.winner.height : 1.7,
        age > 4000
          ? "👑 " + s.winner.name
          : age > 1300
            ? "搶！搶！搶！"
            : "開飯囉～",
      );
      if (age > 4000 && !s.done) {
        s.done = true;
        s.winner.kind = "feed";
        s.winner.until = now + 2100;
        sound.cry(s.winner.name);
        const names = s.winner.name + "搶到水果！";
        if (!s.own) {
          tell(names);
          continue;
        }
        const guessed = s.backed === s.winner.id;
        const points = earn("scatter", guessed ? "win" : "cheer");
        reward(guessed ? "guess" : "cheer", s.winner.name);
        sound.cue(guessed ? "victory" : "pickup");
        tell((guessed ? "🎯 猜中了！" : "") + names + " ＋" + points + " 分");
        save();
      }
    }
  }
  ui.stop.onclick = () => end("雙方休戰，握手言和");
  return {
    smash,
    scatter,
    receive,
    contenders,
    spotAhead,
    frame,
    refresh,
    get fighting() {
      return duel;
    },
    reset() {
      for (const s of shots) scene.remove(s.item);
      for (const s of splats) {
        scene.remove(s.g);
        s.el.remove();
      }
      for (const s of scrambles) {
        scene.remove(s.pile);
        s.el.remove();
      }
      for (const a of wild.animals) a.rush = null;
      shots.clear();
      splats.clear();
      scrambles.clear();
      rest.clear();
      hurt = -Infinity;
      stolenAt = 0;
      end();
    },
  };
}
