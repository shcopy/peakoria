// The triathlon on screen: lake, course props, computer racers, the race panel.
import * as T from "three";
import { hiker } from "./hiker.js";
import {
  LEG_RULES,
  LEG_NAMES,
  RACERS,
  CHANGE_TIME,
  CHANGE_TAP,
  GUN,
  legAt,
  racerZ,
  racerTime,
  placing,
  splits,
  aidStations,
  allReady,
} from "./race.js";

const $ = (id) => document.getElementById(id);
export const clockText = (s) => {
  if (s === undefined || !Number.isFinite(s)) return "--:--";
  const t = Math.max(0, s);
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
};

export function createRace({
  scene,
  course,
  height,
  base,
  pathX,
  mesh,
  mat,
  cube,
  solids,
  label,
  mark,
  state,
  player,
  team,
  tell,
  sound,
  onFinish,
}) {
  const { start, finish, legs } = course;
  const waterY = (z) => height(pathX(z), z) + 0.05;
  // The lake surface, a wide strip over the swim leg.
  {
    const v = [],
      idx = [],
      steps = Math.ceil((start - legs.swim + 10) / 2);
    for (let i = 0; i <= steps; i++) {
      const z = start - 4 - i * 2,
        x = pathX(z),
        y = base(z) - 0.3;
      v.push(x - 60, y, z, x + 60, y, z);
      if (i < steps)
        idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const water = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color: 0x3f9ac0,
        roughness: 0.12,
        metalness: 0.1,
        transparent: true,
        opacity: 0.82,
        side: T.DoubleSide,
      }),
    );
    water.receiveShadow = true;
    scene.add(water);
  }
  const surface = (z) => base(z) - 0.3;
  // Orange buoys on both sides of the swim lane.
  const buoy = mat(0xff8a1f);
  for (let z = start - 14; z > legs.swim + 4; z -= 18)
    for (const s of [-1, 1])
      mesh(
        new T.SphereGeometry(0.42, 10, 8),
        buoy,
        pathX(z) + s * 7,
        surface(z) + 0.15,
        z,
        scene,
        false,
      );
  // Arches over the start, both transitions and the finish.
  function arch(z, text, color) {
    const x = pathX(z),
      y = height(x, z);
    for (const s of [-1, 1]) {
      cube(0.35, 4.2, 0.35, mat(color), x + s * 4.2, y + 2.1, z);
      solids.add(x + s * 4.2, z, 0.25);
    }
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 96;
    const g = c.getContext("2d");
    g.fillStyle = "#" + color.toString(16).padStart(6, "0");
    g.fillRect(0, 0, 512, 96);
    g.font = "bold 52px sans-serif";
    g.fillStyle = "#ffffff";
    g.textAlign = "center";
    g.fillText(text, 256, 66);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    mesh(
      new T.BoxGeometry(8.8, 1.1, 0.3),
      new T.MeshStandardMaterial({ map: tex }),
      x,
      y + 4.4,
      z,
    );
  }
  arch(start - 3, "START 起跑", 0x2f7fd0);
  arch(legs.t1 + 2, "T1 轉換區", 0xe08a1e);
  arch(legs.t2 + 2, "T2 轉換區", 0xe08a1e);
  arch(finish + 1, "FINISH 終點", 0xd8432f);
  // Bike racks in the transitions.
  for (const z of [legs.t1 + 6, legs.t2 + 6]) {
    const x = pathX(z) + 5.5,
      y = height(x, z);
    cube(0.08, 0.08, 7, mat(0x9aa3a8), x, y + 0.9, z);
    for (const dz of [-3.4, 3.4])
      cube(0.08, 0.9, 0.08, mat(0x9aa3a8), x, y + 0.45, z + dz);
    solids.box(x, z, 0.2, 3.5);
  }
  // Aid stations: a table of cups beside the course.
  const aids = aidStations(legs, finish).map((z, id) => {
    const x = pathX(z) - 3.4,
      y = height(x, z);
    cube(0.9, 0.08, 2.4, mat(0xf2f2f2), x, y + 0.85, z);
    for (const dz of [-1, 1])
      cube(0.08, 0.85, 0.08, mat(0x777777), x, y + 0.42, z + dz);
    for (let i = 0; i < 5; i++)
      mesh(
        new T.CylinderGeometry(0.06, 0.05, 0.14, 8),
        mat(0x4fb0e0),
        x,
        y + 0.96,
        z - 0.9 + i * 0.45,
      );
    solids.box(x, z, 0.5, 1.2);
    return { id, z, x };
  });

  // Computer racers, each in its own lane.
  const racers = RACERS.map((r, i) => {
    const root = hiker(i + 1, (i * 3) % 8, i % 2);
    scene.add(root);
    return {
      ...r,
      root,
      lane: (i - 2) * 1.3,
      tag: label(),
      time: racerTime(r, course),
      lastZ: start,
    };
  });

  // The race panel.
  const panel = document.createElement("section");
  panel.id = "racePanel";
  panel.innerHTML =
    "<b class='leg'></b><span class='time'></span><span class='rank'></span><small class='note'></small>";
  document.body.append(panel);
  const big = document.createElement("div");
  big.id = "raceBig";
  big.hidden = true;
  document.body.append(big);

  let change = null,
    wall = NaN;
  // The start line in a room: everyone marks themselves ready, then the host fires the gun.
  const lobby = document.createElement("section");
  lobby.id = "raceLobby";
  lobby.hidden = true;
  lobby.innerHTML =
    "<b>等待選手到齊</b><ul></ul><button class='primary ready'>我準備好了</button><button class='secondary go'>全員到齊・開始比賽</button><small></small>";
  document.body.append(lobby);
  const ready = new Map();
  let mine = false,
    told = 0;
  const party = () => team.party;
  const roomIds = () => [party().id, ...party().peers.keys()].filter(Boolean);
  const nameOf = (id) =>
    id === party().id
      ? team.nickname() + "（你）"
      : (party().peers.get(id)?.name ?? "山友");
  function say(step) {
    told = performance.now();
    return !!party().publish?.({ kind: "race", step });
  }
  lobby.querySelector(".ready").onclick = () => {
    mine = !mine;
    ready.set(party().id, mine);
    say(mine ? "ready" : "unready");
  };
  lobby.querySelector(".go").onclick = () => {
    if (!party().hosting || !allReady(roomIds(), ready)) return;
    if (say("go")) fire();
  };
  // Starts the three-second countdown for everyone at once.
  function fire() {
    state().gun = state().elapsed + GUN;
    wall = performance.now() + GUN * 1000;
    lobby.hidden = true;
    sound.cue("throw");
  }
  // Messages from the room about the start. Returns true when it was one.
  function receive(e, id) {
    if (e.kind !== "race") return false;
    if (e.step === "go") {
      if (id === party().host && !started()) fire();
    } else ready.set(id, e.step === "ready");
    return true;
  }
  function lobbyFrame(now) {
    const waiting = !started() && !finished();
    // Not in a room: race straight away.
    if (waiting && !party().code) {
      fire();
      return;
    }
    lobby.hidden = !waiting;
    if (!waiting) return;
    // Repeat my state now and then, so hikers who just joined see it.
    if (now - told > 4000) say(mine ? "ready" : "unready");
    const ids = roomIds();
    lobby.querySelector("ul").replaceChildren(
      ...ids.map((id) => {
        const li = document.createElement("li");
        li.textContent = (ready.get(id) ? "✅ " : "⏳ ") + nameOf(id);
        return li;
      }),
    );
    lobby.querySelector(".ready").textContent = mine
      ? "取消準備"
      : "我準備好了";
    const go = lobby.querySelector(".go");
    go.hidden = !party().hosting;
    go.disabled = !allReady(ids, ready);
    lobby.querySelector("small").textContent = party().hosting
      ? allReady(ids, ready)
        ? "大家都準備好了，按開始！"
        : "等每位選手按「我準備好了」"
      : "全員準備好後，由房主按開始";
  }
  // The gun: the moment the race started. Unset while a room waits for everyone.
  const started = () => Number.isFinite(state().gun);
  // Race time runs on the wall clock, so opening a menu does not stop it and
  // everyone in a room stays on the same second; after a reload it falls back
  // to the game clock.
  const raceTime = () =>
    !started()
      ? -1e9
      : Number.isFinite(wall)
        ? (performance.now() - wall) / 1000
        : state().elapsed - state().gun;
  const leg = () => legAt(state().z, legs);
  const finished = () => state().marks?.run !== undefined;

  function others() {
    const t = raceTime();
    return [
      ...racers.map((r) => ({
        z: racerZ(r, t, course),
        time: t >= r.time ? r.time : undefined,
      })),
      ...[...team.party.peers.values()].map((p) => ({ z: p.z })),
    ];
  }
  const rankNow = () =>
    placing({ z: state().z, time: state().marks?.run }, others());

  // Speed and stamina for the current leg. Transitions and the countdown hold still.
  function pace(sprint) {
    const k = leg();
    if (k === "t1" || k === "t2") return null;
    const r = LEG_RULES[k];
    return {
      speed: sprint ? r.sprint : r.cruise,
      drain: sprint ? r.sprintDrain : r.drain,
      leg: k,
    };
  }
  const blocked = () => raceTime() < 0 || !!change || finished();

  // Marks the end of each leg as the hiker passes it.
  function step(dt) {
    const s = state();
    s.marks ??= {};
    const t = raceTime();
    if (t < 0) return;
    const k = leg();
    if (s.marks.swim === undefined && k !== "swim") {
      s.marks.swim = t;
      tell("🏊 游泳完成 " + clockText(t) + "！上岸換裝");
    }
    if (k === "t2" && s.marks.bike === undefined) {
      s.marks.bike = t;
      tell("🚴 自行車完成 " + clockText(t) + "！");
    }
    if ((k === "t1" || k === "t2") && s.marks[k] === undefined && !change) {
      change = { leg: k, left: CHANGE_TIME };
      tell(
        (k === "t1" ? "換上單車鞋、戴好安全帽" : "停好單車、換上跑鞋") +
          "……連按 E 可以更快",
      );
    }
    if (change) {
      change.left -= dt;
      if (change.left <= 0) {
        s.marks[change.leg] = t;
        // Step past the transition onto the next leg.
        s.z = (change.leg === "t1" ? legs.t1 : legs.t2) - 1;
        s.x = pathX(s.z);
        tell(change.leg === "t1" ? "🚴 出發！騎上公路" : "🏃 開始路跑！");
        sound.cue("rest");
        change = null;
      }
    }
    // Aid stations hand over a cup as the hiker passes.
    for (const a of aids) {
      s.aid ??= [];
      if (s.aid.includes(a.id)) continue;
      if (Math.abs(s.z - a.z) < 2 && Math.abs(s.x - a.x) < 4.5) {
        s.aid = [...s.aid, a.id];
        s.water = Math.min(100, s.water + 30);
        s.st = Math.min(100, s.st + 10);
        sound.cue("drink");
        tell("🥤 補水站！水分 +30、體力 +10");
      }
    }
    if (!finished() && s.z <= finish + 0.5) {
      s.marks.run = t;
      const rank = rankNow();
      sound.cue("summit");
      onFinish({
        time: t,
        rank,
        of: racers.length + 1 + team.party.peers.size,
        splits: splits(s.marks),
      });
    }
  }

  function frame(now, dt, camera) {
    lobbyFrame(now);
    const t = raceTime(),
      me = player().position;
    // The countdown.
    if (!started()) big.hidden = true;
    else if (t < 0 && !finished()) {
      big.hidden = false;
      big.textContent = t < -2 ? "3" : t < -1 ? "2" : "1";
    } else if (t < 0.8 && !finished()) {
      big.hidden = false;
      big.textContent = "GO!";
    } else big.hidden = true;
    for (const r of racers) {
      const z = racerZ(r, t, course),
        k = legAt(z, legs),
        d = Math.abs(z - me.z);
      r.root.visible = d < 70;
      if (!r.root.visible) {
        r.tag.hidden = true;
        continue;
      }
      const x = pathX(z) + (k === "swim" ? r.lane * 2 : r.lane),
        moving = t > 0 && t < r.time && k !== "t1" && k !== "t2",
        speed = Math.abs(r.lastZ - z) / Math.max(dt, 1e-3);
      r.lastZ = z;
      let y = height(x, z) + 0.08;
      if (k === "swim" && t > 0) y = surface(z) - 0.55;
      r.root.position.set(x, y, z);
      r.root.rotation.y = 0;
      r.root.userData.animate(dt, moving ? (k === "bike" ? 1 : 2) : 0, 0);
      r.root.userData.leg(
        k === "swim" && t > 0 ? "swim" : k === "bike" ? "bike" : "race",
        dt,
        speed,
      );
      if (d < 26) mark(r.tag, r.root, k === "swim" ? 0.9 : 2.5, r.name);
      else r.tag.hidden = true;
      r.tag.className = "racer";
    }
    // The panel.
    const s = state(),
      k = leg();
    panel.querySelector(".leg").textContent = finished()
      ? "🏁 完賽"
      : { swim: "🏊 ", t1: "🔄 ", bike: "🚴 ", t2: "🔄 ", run: "🏃 " }[k] +
        LEG_NAMES[k];
    panel.querySelector(".time").textContent = clockText(
      finished() ? s.marks.run : t,
    );
    panel.querySelector(".rank").textContent =
      "第 " +
      rankNow() +
      " / " +
      (racers.length + 1 + team.party.peers.size) +
      " 名";
    panel.querySelector(".note").textContent = change
      ? "換裝中 " + Math.ceil(change.left * 10) / 10 + " 秒 · 連按 E"
      : "";
  }
  // Each press of E in a transition saves a little time.
  function hurry() {
    if (!change) return false;
    change.left = Math.max(0, change.left - CHANGE_TAP);
    return true;
  }
  // Where the hiker's body sits: in the water for the swim.
  function body(y, z) {
    return legAt(z, legs) === "swim" && raceTime() >= 0 ? surface(z) - 0.55 : y;
  }
  const mode = () => {
    const k = leg();
    return k === "swim" && raceTime() >= 0
      ? "swim"
      : k === "bike"
        ? "bike"
        : "race";
  };
  function reset() {
    change = null;
    wall = NaN;
    mine = false;
    ready.clear();
    told = 0;
  }
  return {
    pace,
    blocked,
    receive,
    step,
    frame,
    hurry,
    body,
    mode,
    reset,
    raceTime,
    finished,
    hasChange: () => !!change,
    waterY,
  };
}
