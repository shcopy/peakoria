// Other hikers: helping, quarrelling and shoving matches, on the trail and in a party.
import { hiker } from "./hiker.js";
import { strangerSpots } from "./route.js";
import {
  NEEDS,
  GRUMPS,
  TAUNTS,
  BACKTALK,
  HELPS,
  REACH,
  PUSH_TIME,
  SOCIAL,
  canGive,
  payHelp,
  takeHelp,
  takeGift,
  calmChance,
  pushPower,
  strangerTaps,
  pushResult,
  pushLoss,
  PEACE,
  scarcest,
  WILD_NAMES,
} from "./social.js";

const $ = (id) => document.getElementById(id);
const pick = (list) => Math.floor(Math.random() * list.length);
const BUBBLE = 3600;

export function createSocial({
  scene,
  height,
  pathX,
  solids,
  team,
  player,
  state,
  tell,
  save,
  label,
  mark,
  popup,
  sound,
  earn,
  stop,
  canAct,
  shove,
  spareTool = () => "",
}) {
  // The sheet that holds every conversation.
  const sheet = document.createElement("section");
  sheet.id = "social";
  sheet.hidden = true;
  sheet.innerHTML =
    "<header><b></b><button aria-label='關閉'>×</button></header><p></p><div class='choices'></div>";
  document.body.append(sheet);
  const title = sheet.querySelector("b"),
    text = sheet.querySelector("p"),
    choices = sheet.querySelector(".choices");
  sheet.querySelector("header button").onclick = close;
  // The shoving-match meter.
  const meter = document.createElement("section");
  meter.id = "pushMeter";
  meter.hidden = true;
  meter.innerHTML =
    "<b></b><div class='bar'><i></i></div><small></small><button>推！</button>";
  document.body.append(meter);
  const meterName = meter.querySelector("b"),
    meterBar = meter.querySelector("i"),
    meterNote = meter.querySelector("small"),
    meterBtn = meter.querySelector("button");
  meterBtn.onpointerdown = (e) => {
    e.preventDefault();
    tap();
  };

  const strangers = strangerSpots.map((s) => {
    const x = pathX(s.z) + s.side,
      grump = !!GRUMPS[s.kind],
      root = hiker((s.id * 3) % 8, (s.id * 5) % 8, s.id % 3);
    root.position.set(x, height(x, s.z) + 0.08, s.z);
    root.rotation.y = s.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(root);
    solids.add(x, s.z, 0.45, { when: () => !root.userData.gone });
    return {
      ...s,
      x,
      root,
      grump,
      info: grump ? GRUMPS[s.kind] : NEEDS[s.kind],
      mood: 0,
      bubble: label(),
      say: "",
      sayUntil: 0,
      wave: 0,
      leave: 0,
    };
  });
  const remoteBubbles = new Map();
  const mine = { el: label(), say: "", until: 0 };
  let talking = null,
    match = null,
    pending = null,
    waitAnswer = 0;

  const outcome = (s) => state().strangers?.[s.id];
  function settle(s, result) {
    state().strangers = { ...(state().strangers ?? {}), [s.id]: result };
    save();
  }
  const kindness = () =>
    Object.values(state().strangers ?? {}).filter((r) => r === "helped").length;
  function speak(s, line) {
    s.say = line;
    s.sayUntil = performance.now() + BUBBLE;
  }
  function selfSay(line) {
    mine.say = line;
    mine.until = performance.now() + BUBBLE;
  }
  function peerSay(id, line) {
    let b = remoteBubbles.get(id);
    if (!b) remoteBubbles.set(id, (b = { el: label(), say: "", until: 0 }));
    b.say = line;
    b.until = performance.now() + BUBBLE;
  }

  function show(name, words, buttons) {
    title.textContent = name;
    text.textContent = words;
    choices.replaceChildren(
      ...buttons.map(([label, act, off]) => {
        const b = document.createElement("button");
        b.textContent = label;
        b.disabled = !!off;
        b.onclick = act;
        return b;
      }),
    );
    sheet.hidden = false;
  }
  function close() {
    sheet.hidden = true;
    talking = null;
  }

  // Who is close enough to talk to: a hiker on the trail or someone in the party.
  function near() {
    const me = player().position;
    let best = null,
      d = REACH;
    for (const s of strangers) {
      if (s.root.userData.gone) continue;
      const k = Math.hypot(s.x - me.x, s.z - me.z);
      if (k < d) [best, d] = [{ type: "stranger", s }, k];
    }
    for (const [id, m] of team.remote) {
      const k = Math.hypot(m.x - me.x, m.z - me.z);
      if (k < d) [best, d] = [{ type: "peer", id, m }, k];
    }
    return best;
  }
  const nameOf = (id) => team.party.peers.get(id)?.name ?? "山友";
  function hint() {
    const n = near();
    if (!n) return "";
    if (n.type === "peer") return "E · 和" + nameOf(n.id) + "互動";
    const done = outcome(n.s);
    return done ? "" : "E · 和" + n.s.info.who + "說話";
  }

  function open() {
    const n = near();
    if (!n || match) return false;
    if (n.type === "stranger" && outcome(n.s)) return false;
    stop();
    if (n.type === "peer") peerMenu(n.id);
    else strangerMenu(n.s);
    return true;
  }

  // ----- hikers on the trail -----
  function strangerMenu(s) {
    if (outcome(s)) return false;
    talking = { s };
    speak(s, s.info.ask);
    if (!s.grump) {
      const need = s.info.item,
        have = need ? state()[need] : 1;
      show(s.info.who, "「" + s.info.ask + "」", [
        [
          s.info.give + (need ? "（剩 " + have + "）" : ""),
          () => help(s),
          need && have < 1,
        ],
        ["先離開", close],
      ]);
    } else if (s.mood >= 2) dare(s);
    else
      show(s.info.who, "「" + s.info.ask + "」", [
        [s.info.calm, () => calm(s)],
        ["嗆回去", () => argue(s)],
        ["讓一讓", () => yieldTo(s)],
      ]);
    return true;
  }
  function help(s) {
    if (s.info.item) state()[s.info.item]--;
    takeGift(state(), s.info.gift);
    earn("help", "stranger");
    settle(s, "helped");
    speak(s, s.info.thanks);
    s.wave = performance.now() + 1900;
    sound.cue("rest");
    popup("幫助山友 +20 分", "gain");
    // Half the hikers you help also hand over a tool they carry spare.
    const tool = s.id % 2 === 0 ? spareTool() : "";
    tell(
      "你幫了" +
        s.info.who +
        "：「" +
        s.info.thanks +
        "」" +
        (tool ? "還多給你一個" + tool + "！" : ""),
    );
    close();
  }
  function calm(s) {
    if (Math.random() < calmChance(kindness())) {
      takeGift(state(), PEACE[s.kind]);
      earn("calm", "stranger");
      settle(s, "calm");
      speak(s, s.info.sorry);
      popup("化解爭執 +25 分", "gain");
      tell(s.info.who + "：「" + s.info.sorry + "」");
      close();
    } else {
      s.mood++;
      speak(s, "少囉嗦！");
      if (s.mood >= 2) return dare(s);
      show(
        s.info.who,
        "對方聽不進去：「少囉嗦！」幫助過越多山友，好好說越容易成功。",
        [
          ["再好好說一次", () => calm(s)],
          ["嗆回去", () => argue(s)],
          ["讓一讓", () => yieldTo(s)],
        ],
      );
    }
  }
  function argue(s) {
    const line = BACKTALK[pick(BACKTALK)],
      back = TAUNTS[pick(TAUNTS)];
    selfSay(line);
    setTimeout(() => speak(s, back), 700);
    s.mood++;
    sound.cue("throw");
    if (s.mood >= 2) return dare(s);
    show(s.info.who, "你：「" + line + "」\n對方：「" + back + "」", [
      ["再嗆一句", () => argue(s)],
      [s.info.calm, () => calm(s)],
      ["算了，讓一讓", () => yieldTo(s)],
    ]);
  }
  function dare(s) {
    speak(s, "不服氣？來比力氣！輸的讓路！");
    show(
      s.info.who,
      "吵到火大了！對方要跟你比推擠角力：四秒內一直按「推！」，體力越多越有力。輸了會被推開、體力 -8。",
      [
        ["推擠角力", () => startPush({ type: "stranger", s })],
        [s.info.calm, () => calm(s)],
        ["算了，讓一讓", () => yieldTo(s)],
      ],
    );
  }
  function yieldTo(s) {
    speak(s, "哼！");
    tell("你讓了路，" + s.info.who + "哼了一聲。");
    close();
  }

  // ----- hikers in the party -----
  // Wild food to share: whichever the hiker carries most of.
  const WILD = ["fish", "bugs", "frogs"];
  const wildShare = (s) =>
    WILD.reduce((best, k) => ((s[k] ?? 0) > (s[best] ?? 0) ? k : best), "fish");
  function peerMenu(id) {
    talking = { peer: id };
    const name = nameOf(id),
      s = state();
    show(name, "要和" + name + "做什麼？", [
      ...["lift", "water", "meal", "cheer", wildShare(s)].map((what) => [
        HELPS[what].label +
          (what === "lift" ? "（你 -8 體力，他 +15）" : "") +
          (what === "water" ? "（剩 " + s.bottles + "）" : "") +
          (what === "meal" ? "（剩 " + s.meals + "）" : "") +
          (WILD.includes(what) ? "（剩 " + (s[what] ?? 0) + "）" : ""),
        () => give(id, what),
        !canGive(s, what),
      ]),
      ["嗆聲鬥嘴", () => taunt(id)],
      ["推擠角力", () => ask(id)],
    ]);
  }
  const publish = (e) => !!team.party.publish?.(e);
  function give(id, what) {
    if (!canGive(state(), what) || !publish({ kind: "help", id, what }))
      return tell("送不出去，請確認還在隊伍裡");
    payHelp(state(), what);
    if (what === "cheer") takeHelp(state(), "cheer");
    earn("help", "peer");
    selfSay(
      what === "cheer"
        ? "加油！一起登頂！"
        : "給你，" + HELPS[what].label + "！",
    );
    sound.cue("wave");
    popup("幫助山友 +20 分", "gain");
    save();
    close();
  }
  function taunt(id) {
    const line = pick(TAUNTS);
    if (!publish({ kind: "taunt", id, line })) return;
    selfSay(TAUNTS[line]);
    close();
  }
  function ask(id) {
    if (!publish({ kind: "push", id, step: "ask" })) return;
    pending = id;
    waitAnswer = performance.now() + 15000;
    tell("已向" + nameOf(id) + "提出推擠角力，等對方回應……");
    close();
  }

  // Events from the party. Returns true when the event was one of these.
  function receive(e, id) {
    if (!SOCIAL.includes(e.kind)) return false;
    const me = e.id === team.party.id,
      name = nameOf(id);
    if (e.kind === "help") {
      peerSay(
        id,
        e.what === "cheer" ? "加油！一起登頂！" : HELPS[e.what].label + "！",
      );
      if (me) {
        takeHelp(state(), e.what);
        popup(HELPS[e.what].label, "gain");
        tell(
          name +
            ({
              lift: " 扶了你一把！體力 +15",
              water: " 分你一瓶水！",
              meal: " 分你一個飯糰！",
              cheer: " 幫你加油！體力 +5",
              fish: " 分你一條小魚！",
              bugs: " 分你一些昆蟲！",
              frogs: " 分你一隻青蛙！",
            }[e.what] ?? ""),
        );
        sound.cue("wave");
        save();
      }
    } else if (e.kind === "taunt" || e.kind === "backtalk") {
      const line = (e.kind === "taunt" ? TAUNTS : BACKTALK)[e.line];
      peerSay(id, line);
      if (me && !match) {
        talking = { peer: id };
        show(name, name + " 對你說：「" + line + "」", [
          ["回嘴", () => backtalk(id)],
          ["和好", () => makeup(id)],
          ["推擠角力", () => ask(id)],
        ]);
      }
    } else if (e.kind === "makeup") {
      peerSay(id, "🤝 和好啦！");
      if (me) {
        takeHelp(state(), "cheer");
        tell(name + " 跟你和好了！體力 +5");
      }
    } else if (e.kind === "push" && me) {
      if (e.step === "ask" && !match) {
        talking = { peer: id };
        show(
          name,
          name +
            " 想跟你比推擠角力！四秒內一直按「推！」，輸的人會被推開、體力 -8。",
          [
            ["接受", () => accept(id)],
            ["拒絕", () => refuse(id)],
          ],
        );
      } else if (e.step === "yes" && pending === id) {
        pending = null;
        startPush({ type: "peer", id });
      } else if (e.step === "no" && pending === id) {
        pending = null;
        tell(name + " 拒絕了推擠角力。");
      } else if (e.step === "done" && match?.id === id) {
        match.foe = pushPower(e.taps, e.st);
        finish();
      }
    }
    return true;
  }
  function backtalk(id) {
    const line = pick(BACKTALK);
    if (!publish({ kind: "backtalk", id, line })) return;
    selfSay(BACKTALK[line]);
    close();
  }
  function makeup(id) {
    if (!publish({ kind: "makeup", id })) return;
    takeHelp(state(), "cheer");
    selfSay("🤝 和好啦！");
    tell("你和" + nameOf(id) + "和好了！體力 +5");
    close();
  }
  function accept(id) {
    if (!publish({ kind: "push", id, step: "yes" })) return;
    startPush({ type: "peer", id });
  }
  function refuse(id) {
    publish({ kind: "push", id, step: "no" });
    close();
  }

  // ----- shoving matches -----
  function startPush(foe) {
    close();
    stop();
    const now = performance.now();
    match = {
      ...foe,
      start: now + 1000,
      end: now + 1000 + PUSH_TIME,
      taps: 0,
      st: state().st,
      roll: Math.random(),
      mine: null,
      foe: null,
    };
    meterName.textContent =
      "推擠角力 vs " + (foe.type === "peer" ? nameOf(foe.id) : foe.s.info.who);
    meter.hidden = false;
    sound.cue("throw");
  }
  function tap() {
    if (!match || match.mine !== null) return;
    const now = performance.now();
    if (now < match.start || now > match.end) return;
    match.taps++;
    meterBtn.classList.remove("hit");
    void meterBtn.offsetWidth;
    meterBtn.classList.add("hit");
  }
  function finish() {
    if (!match || match.mine === null || match.foe === null) return;
    const m = match,
      result = pushResult(m.mine, m.foe),
      foeName = m.type === "peer" ? nameOf(m.id) : m.s.info.who;
    match = null;
    meter.hidden = true;
    if (result > 0) {
      earn("push", "win");
      popup("角力獲勝 +30 分", "gain");
      sound.cue("summit");
      if (m.type === "stranger") {
        settle(m.s, "won");
        const prize = scarcest(state());
        takeGift(state(), { [prize]: 1 });
        speak(m.s, "可惡……我讓路就是了！");
        m.s.leave = performance.now();
        tell(
          "你贏了！" + foeName + "認輸，留下" + WILD_NAMES[prize] + "走掉了。",
        );
      } else tell("你贏了推擠角力！" + foeName + " 被推開了。");
    } else if (result < 0) {
      const loss = pushLoss(state());
      shove();
      if (loss) popup("體力 -" + loss, "loss");
      tell("你輸了，被" + foeName + "推開！" + (loss ? "體力 -" + loss : ""));
      if (m.type === "stranger") {
        m.s.mood = 0;
        speak(m.s, "哈！路是我的！");
      }
    } else tell("不分上下！你和" + foeName + "握手言和。");
    save();
  }

  function frame(now, dt) {
    const me = player().position;
    for (const s of strangers) {
      const { root } = s;
      if (root.userData.gone) continue;
      const d = Math.hypot(s.x - me.x, s.z - me.z),
        done = outcome(s);
      // Someone who lost a shoving match walks off the trail and away.
      if (done === "won") {
        const age = s.leave ? (now - s.leave) / 1000 : 9;
        if (age > 2.2) {
          root.userData.gone = true;
          root.visible = false;
          s.bubble.hidden = true;
          continue;
        }
        root.position.x += Math.sign(s.side) * dt * 3;
        root.rotation.y = s.side > 0 ? Math.PI / 2 : -Math.PI / 2;
        root.userData.animate(dt, 1, 0);
      } else if (d < 60) {
        root.visible = true;
        const facing = Math.atan2(me.x - root.position.x, me.z - s.z);
        if (d < 9) root.rotation.y = facing;
        root.userData.animate(dt, 0, 0, (s.wave - now) / 1000);
        if (!done && !s.grump && s.kind !== "thirst")
          root.userData.strike(4, now / 1000);
        else if (!done && s.grump) root.userData.strike(2, now / 1000);
        else if (done && now < s.wave) root.userData.strike(1, now / 1000);
      } else root.visible = false;
      // A bubble while speaking, else a small sign of who needs what.
      const words =
        now < s.sayUntil
          ? "💬 " + s.say
          : !done && d < 16
            ? (s.grump ? "💢 " : "🆘 ") + s.info.who
            : "";
      if (words && root.visible) mark(s.bubble, root, 2.55, words);
      else s.bubble.hidden = true;
      s.bubble.className = "talk" + (s.grump && !done ? " grump" : "");
    }
    if (now < mine.until) mark(mine.el, player(), 2.55, "💬 " + mine.say);
    else mine.el.hidden = true;
    mine.el.className = "talk own";
    for (const [id, b] of remoteBubbles) {
      const m = team.remote.get(id);
      if (!m || now > b.until || !m.model.visible) b.el.hidden = true;
      else mark(b.el, m.model, 2.55, "💬 " + b.say);
      b.el.className = "talk";
    }
    if (pending && now > waitAnswer) {
      pending = null;
      tell("對方沒有回應推擠角力。");
    }
    if (talking && !sheet.hidden) {
      const n = near();
      // Walking away from a hiker on the trail ends the talk.
      if (talking.s && n?.s !== talking.s) close();
    }
    if (!match) return;
    const left = match.end - now,
      foeNow =
        match.type === "stranger"
          ? strangerTaps(match.roll) *
            Math.min(1, Math.max(0, (now - match.start) / PUSH_TIME))
          : null;
    if (now < match.start) meterNote.textContent = "準備……";
    else if (left > 0)
      meterNote.textContent =
        "一直按！剩 " +
        Math.ceil(left / 1000) +
        " 秒 · 你按了 " +
        match.taps +
        " 下";
    if (foeNow !== null) {
      const mineP = pushPower(match.taps, match.st),
        foeP = pushPower(foeNow, 80),
        lean = Math.max(-1, Math.min(1, (mineP - foeP) / 12));
      meterBar.style.left = 50 + lean * 45 + "%";
    } else meterBar.style.left = 50 + Math.min(45, match.taps * 1.5) + "%";
    if (left <= 0 && match.mine === null) {
      match.mine = pushPower(match.taps, match.st);
      if (match.type === "stranger") {
        match.foe = pushPower(strangerTaps(match.roll), 80);
        finish();
      } else {
        publish({
          kind: "push",
          id: match.id,
          step: "done",
          taps: Math.min(60, match.taps),
          st: Math.round(match.st),
        });
        meterNote.textContent = "等對方結果……";
        match.wait = now + 6000;
      }
    } else if (match.wait && now > match.wait) {
      match = null;
      meter.hidden = true;
      tell("對方斷線了，角力取消。");
    }
  }
  function reset() {
    close();
    match = null;
    pending = null;
    meter.hidden = true;
    for (const s of strangers) {
      s.mood = 0;
      s.say = "";
      s.leave = 0;
      s.root.userData.gone = outcome(s) === "won";
      s.root.visible = !s.root.userData.gone;
      s.root.position.x = s.x;
    }
  }
  return {
    strangers,
    near,
    hint,
    open,
    receive,
    frame,
    reset,
    busy: () => !!match,
    handleKey(e) {
      if (!match) return false;
      if (e.code === "Space" || e.code === "KeyE") {
        e.preventDefault();
        if (!e.repeat) tap();
        return true;
      }
      return false;
    },
    close,
    canAct,
    // Lets the game show its own small menus in the same sheet.
    sheet: (name, words, buttons) => {
      talking = null;
      show(name, words, buttons);
    },
  };
}
