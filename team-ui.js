import { standings } from "./scoring.js";
import { titleName } from "./book.js";
import {
  Party,
  CAPACITY,
  makeCode,
  cleanCode,
  displayCode,
  validCode,
  cleanName,
  listRooms,
  reasons,
  predict,
} from "./online.js";
import { stages, MOUNTAINS, MOUNTAIN, chooseMountain, pathX } from "./world.js";
import { legAt, inLake } from "./race.js";
import { hiker, colors } from "./hiker.js";
import { heroPicker } from "./hero-ui.js";
import { sexMark } from "./heroes.js";
import * as T from "three";
const $ = (id) => document.getElementById(id);
const invited = () =>
  cleanCode(new URLSearchParams(location.hash.slice(1)).get("room") || "");
const niceLink = (code) =>
  location.origin + location.pathname + "#room=" + code;
export function createTeam({
  scene,
  camera,
  height,
  getPose,
  setPlayer,
  tell,
  openModal,
  back,
  play,
  hasSave,
  reached = () => 0,
  exitParty,
  openBook,
  openHero,
  look,
  onSummit,
  cue,
}) {
  let nickname = "山友" + (Math.floor(Math.random() * 900) + 100),
    waveEnd = 0,
    liveStatus = "",
    remote = new Map();
  try {
    nickname = cleanName(localStorage.getItem("peakoria-nick")) || nickname;
  } catch {}
  const party = new Party({
    read: () => ({ ...getPose(), name: nickname, ...look }),
    arrive(id, p, wave) {
      let member = remote.get(id);
      if (!member) {
        const label = document.createElement("span");
        label.className = "nameplate";
        $("labels").appendChild(label);
        const model = hiker(p.color, p.hero, p.sex);
        scene.add(model);
        member = {
          model,
          label,
          x: p.x,
          z: p.z,
          j: p.j,
          wave: 0,
          win: false,
          angle: p.a,
        };
        remote.set(id, member);
        tell(p.name + " 加入隊伍");
      }
      if (wave) {
        member.wave = performance.now() + 1900;
        cue("wave");
        tell(p.name + " 向大家揮手！");
      }
      if (!member.win && p.win) {
        tell(p.name + " 已登頂！");
        onSummit(p);
      }
      member.win = p.win;
      member.label.textContent =
        (p.win ? "⚑ " : wave || member.wave > performance.now() ? "👋 " : "") +
        p.name +
        sexMark(p.sex) +
        (titleName(p.title) ? "\n" + titleName(p.title) : "");
      member.label.style.borderColor = colors[p.color];
    },
    depart(id) {
      const m = remote.get(id);
      if (m) {
        scene.remove(m.model);
        m.label.remove();
        remote.delete(id);
      }
    },
    status(text) {
      liveStatus = text;
      refresh();
    },
    room: () => {
      if ($("visibility")) showVisibility();
      refresh();
    },
    lost: (message) => failed(message),
  });
  let asking = "";
  function failed(message) {
    liveStatus = "";
    refresh();
    // Keep the invitation only when trying again later could work.
    if (message !== reasons.offline && location.hash.startsWith("#room="))
      history.replaceState(null, "", location.pathname);
    exitParty();
    showParty();
    $("teamError").textContent = message;
    $("teamError").scrollIntoView({ block: "center" });
  }
  // Only the host can list a room at the entrance or take it off again.
  function showVisibility() {
    const box = $("visibility"),
      on = party.isPublic;
    box.replaceChildren();
    const text = document.createElement("p");
    text.textContent = on
      ? "🌐 公開房間：任何人都能從入口看到並加入。"
      : "🔒 私人房間：只有拿到連結或房號的人能加入。";
    box.append(text);
    if (!party.hosting) return;
    const b = document.createElement("button");
    b.className = "plain";
    b.textContent = on ? "改為私人" : "改為公開";
    b.onclick = () => party.setPublic(!on);
    box.append(b);
  }
  // The second press confirms, so a slip of the finger removes nobody.
  function memberActions(id, name) {
    const box = document.createElement("div");
    box.className = "memberActions";
    const add = (kind, label, run) => {
      const b = document.createElement("button"),
        key = kind + id;
      b.textContent = asking === key ? "確定" + label + "？" : label;
      b.setAttribute("aria-label", label + " " + name);
      b.onclick = () => {
        if (asking !== key) asking = key;
        else {
          asking = "";
          run();
        }
        refreshRanks();
      };
      box.append(b);
    };
    add("block", "封鎖", () => {
      party.block(id);
      tell("已封鎖 " + name + "，你們不會再看到彼此");
    });
    if (party.hosting)
      add("kick", "踢出", () => {
        party.kick(id);
        tell("已將 " + name + " 移出房間");
      });
    return box;
  }
  let polling = 0;
  async function loadRooms() {
    const box = $("publicRooms");
    if (!box) return clearInterval(polling);
    const rooms = await listRooms();
    if (!box.isConnected) return;
    box.replaceChildren();
    const note = (text) => {
      const p = document.createElement("p");
      p.textContent = text;
      box.append(p);
    };
    if (!rooms) return note("目前連不上多人伺服器，稍後會自動再試。");
    if (!rooms.length)
      return note("現在沒有公開房間。開一間公開房間，讓大家找到你！");
    for (const { code, host, count, stage, route } of rooms) {
      const b = document.createElement("button"),
        who = document.createElement("span"),
        name = document.createElement("b"),
        where = document.createElement("small"),
        size = document.createElement("em");
      b.type = "button";
      name.textContent = host + " 的隊伍";
      const peak = MOUNTAINS.find((m) => m.route === route) ?? MOUNTAINS[0],
        here = peak === MOUNTAIN;
      where.textContent =
        (here ? "" : peak.name + " · ") +
        "目前在 " +
        (peak.stages[stage] ?? peak.stages[0])[0];
      size.textContent =
        count >= CAPACITY ? "已滿" : count + " / " + CAPACITY + "  加入";
      b.disabled = count >= CAPACITY;
      if (!here) size.textContent = "另一座山";
      b.onclick = () =>
        $("teamForm").dispatchEvent(new CustomEvent("pick", { detail: code }));
      who.append(name, where);
      b.append(who, size);
      box.append(b);
    }
  }
  function refresh() {
    $("teamBtn").textContent = party.code
      ? "隊伍 " + (1 + remote.size) + "/" + CAPACITY
      : "揪團";
    $("teamBtn").classList.toggle("active", !!party.code);
    $("waveBtn").hidden = $("chatBtn").hidden = !party.code;
    $("roomstrip").hidden = !party.code;
    $("roomstrip").textContent = liveStatus;
    if ($("peerStatus")) $("peerStatus").textContent = liveStatus;
    refreshRanks();
  }
  function refreshRanks() {
    if ($("members")) {
      const list = $("members");
      list.replaceChildren();
      const own = getPose();
      const rows = standings([
        {
          id: party.id,
          name: nickname + "（你）",
          color: look.color,
          sex: look.sex,
          score: own.score,
          win: own.win,
          title: own.title,
        },
        ...[...party.peers].map(([id, p]) => ({ ...p, id })),
      ]);
      for (const { id, sex, name, color: k, win, score, rank, title } of rows) {
        const row = document.createElement("div");
        const label = document.createElement("span"),
          value = document.createElement("b");
        label.textContent =
          (rank ? "#" + rank + "  " : "") +
          name +
          sexMark(sex) +
          (win ? " ⚑" : "");
        if (titleName(title)) {
          const tag = document.createElement("small");
          tag.textContent = titleName(title);
          label.append(" ", tag);
        }
        value.textContent = rank ? score + " 分" : "舊版";
        row.style.borderLeft = "4px solid " + colors[k];
        if (id === party.host) label.prepend("👑 ");
        row.append(label, value);
        if (id !== party.id) row.append(memberActions(id, name));
        list.appendChild(row);
      }
    }
  }
  function showParty() {
    const c = openModal();
    if (party.code) {
      c.innerHTML =
        '<h2>登山小隊</h2><div id="peerStatus"></div><span class="roomCode">' +
        displayCode(party.code) +
        '</span><div id="visibility"></div><button id="shareLink" class="secondary">複製邀請連結</button><input id="manualLink" aria-label="邀請連結" readonly hidden><h3 class="rankTitle">房內互動排行</h3><div id="members"></div><button class="primary" id="teamBack">回到山徑</button><button class="plain" id="leaveRoom">離開隊伍</button>';
      showVisibility();
      $("teamBack").onclick = back;
      $("leaveRoom").onclick = () => {
        leave();
        exitParty();
      };
      $("shareLink").onclick = async (e) => {
        const url = niceLink(party.code),
          button = e.currentTarget;
        try {
          await navigator.clipboard.writeText(url);
          button.textContent = "邀請連結已複製";
        } catch {
          const input = $("manualLink");
          if (input) {
            input.hidden = false;
            input.value = url;
            input.select();
          }
        }
      };
      refresh();
      return;
    }
    c.innerHTML =
      "<h2>多人登山</h2><p>最多 " +
      CAPACITY +
      ' 人同遊。從公開房間挑一隊，或輸入好友的 12 碼房號。</p><form id="teamForm"><label>暱稱<input required maxlength="12" autocomplete="off" id="nick"></label><h3 class="rankTitle">公開房間</h3><div id="publicRooms" aria-live="polite"><p>正在尋找房間…</p></div><label>好友房號<input id="roomInput" maxlength="16" placeholder="輸入 12 碼" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><div id="teamError" role="alert"></div><button class="primary" id="joinParty" type="submit">加入房間</button><h3 class="rankTitle">自己開一間</h3><div class="tabs" role="group" aria-label="房間類型"><button type="button" data-open="0" aria-pressed="true">🔒 私人</button><button type="button" data-open="1" aria-pressed="false">🌐 公開</button></div><p class="notice" id="openNote"></p><button class="secondary" id="newParty" type="button">建立新房間</button><details id="looks"><summary>更換性別、角色與外套</summary><div id="teamHero"></div></details></form><p class="notice">訊息由 Peakoria 伺服器轉送，山友看不到你的 IP 位址。聊天不會保存。</p><button class="plain" id="teamBack">返回</button>';
    $("nick").value = nickname;
    if (validCode(invited())) $("roomInput").value = displayCode(invited());
    const choice = { ...look };
    heroPicker($("teamHero"), choice, () => {});
    let isPublic = false;
    const kinds = [...c.querySelectorAll("[data-open]")];
    const choose = (on) => {
      isPublic = on;
      for (const b of kinds)
        b.setAttribute("aria-pressed", String((b.dataset.open === "1") === on));
      $("openNote").textContent = on
        ? "任何人都能加入並在房內聊天。請勿透露真名、電話或地址，遇到不友善的人可以封鎖或踢出。"
        : "只有拿到邀請連結或房號的人能加入。";
      $("newParty").textContent = on ? "建立公開房間" : "建立私人房間";
    };
    for (const b of kinds) b.onclick = () => choose(b.dataset.open === "1");
    choose(false);
    clearInterval(polling);
    loadRooms();
    polling = setInterval(loadRooms, 10000);
    $("teamForm").addEventListener("pick", (e) => connect(e.detail));
    const enable = () => {
      const yes = !!$("roomInput").value.trim();
      $("joinParty").disabled = !yes;
      $("newParty").className = yes ? "secondary" : "primary";
      $("joinParty").className = yes ? "primary" : "secondary";
    };
    $("roomInput").oninput = enable;
    enable();
    $("teamBack").onclick = () => {
      if (!party.code && location.hash.startsWith("#room="))
        history.replaceState(null, "", location.pathname);
      back();
    };
    $("newParty").onclick = () => connect(makeCode(), true);
    $("teamForm").onsubmit = (e) => {
      e.preventDefault();
      connect(cleanCode($("roomInput").value));
    };
    async function connect(code, create = false) {
      const name = cleanName($("nick").value);
      if (!name || !validCode(code)) {
        $("teamError").textContent = !name
          ? "請輸入暱稱"
          : "請確認 12 碼房號，不含 I、O、0 或 1";
        return;
      }
      nickname = name;
      Object.assign(look, choice);
      setPlayer();
      try {
        localStorage.setItem("peakoria-nick", nickname);
      } catch {}
      play();
      liveStatus = "連線中…";
      party.join(code, { create, isPublic: create && isPublic }).catch((e) => {
        // Leaving or switching rooms while connecting is not a failure.
        if (e.message !== "closed") failed(e.message);
      });
      history.replaceState(null, "", niceLink(code));
      refresh();
      showParty();
    }
  }
  function leave() {
    waveEnd = 0;
    asking = "";
    party.leave();
    liveStatus = "";
    refresh();
    if (location.hash.startsWith("#room="))
      history.replaceState(null, "", location.pathname);
  }
  // Lists the stages reached before, to start a practice climb from one.
  function stageMenu(c) {
    c.innerHTML =
      "<div class='stagePick'><h2>選擇起點 · " +
      MOUNTAIN.name +
      "</h2><p>可從走到過的關卡出發，補給全滿。從登山口以外出發是練習登頂，不列入成績與排行榜。</p><div class='stageList'></div><button class='plain' id='stageBack'>返回</button></div>";
    const list = c.querySelector(".stageList");
    stages
      .slice(0, Math.min(reached(), stages.length - 2) + 1)
      .forEach((s, i) => {
        const b = document.createElement("button");
        b.className = i ? "secondary" : "primary";
        b.textContent = String(i + 1).padStart(2, "0") + " " + s.name;
        b.onclick = () => play(false, i);
        list.append(b);
      });
    $("stageBack").onclick = () => startMenu(c);
  }
  function startMenu(c) {
    const length = (m) => (m.start - m.summit).toLocaleString("en-US") + " m";
    c.innerHTML =
      '<div class="wordmark"><i></i> P E A K O R I A <i></i></div><h1>峰境物語</h1><p>穿過霧林，完成巡山任務，和夥伴一起登頂。</p><div class="peaks">' +
      MOUNTAINS.map(
        (m) =>
          "<button data-m='" +
          m.key +
          "'" +
          (m === MOUNTAIN ? " class='on'" : "") +
          "><b>" +
          m.name +
          "</b><small>" +
          m.line +
          " · " +
          length(m) +
          "</small></button>",
      ).join("") +
      '</div><div class="startActions"><button class="primary" id="multiStart">多人登山</button><button class="secondary" id="begin">單人登山</button></div>' +
      (hasSave()
        ? '<button class="plain" id="resumeSaved">繼續上次旅程</button>'
        : "") +
      '<div class="startLinks">' +
      (reached() > 0 && !MOUNTAIN.race
        ? '<button class="plain" id="pickStage">選擇起點</button>'
        : "") +
      '<button class="plain" id="startHero">選擇角色</button><button class="plain" id="startBook">登山手冊</button></div><button class="plain" id="openRooms" hidden></button>';
    const link = $("openRooms");
    link.onclick = showParty;
    listRooms().then((rooms) => {
      const free = rooms?.filter((r) => r.count < CAPACITY).length;
      if (!free || !link.isConnected) return;
      link.textContent = "🌐 現在有 " + free + " 間公開房間可以加入 ›";
      link.hidden = false;
    });
    $("startHero").onclick = openHero;
    if ($("pickStage")) $("pickStage").onclick = () => stageMenu(c);
    for (const b of c.querySelectorAll(".peaks button"))
      b.onclick = () => {
        if (b.dataset.m === MOUNTAIN.key) return;
        chooseMountain(b.dataset.m);
        location.reload();
      };
    $("startBook").onclick = openBook;
    $("begin").onclick = () => play(false);
    $("multiStart").onclick = showParty;
    if ($("resumeSaved")) $("resumeSaved").onclick = () => play(true);
  }
  const head = new T.Vector3();
  function frame(dt) {
    if (!party.code) return;
    const own = getPose(),
      now = performance.now();
    for (const [id, m] of remote) {
      const p = party.peers.get(id);
      if (!p) continue;
      // Aim for where the hiker is now, not where the last message said.
      const goal = predict(p, now),
        k = 1 - Math.exp(-dt * 18);
      if (Math.hypot(goal.x - m.x, goal.z - m.z) > 6) {
        m.x = goal.x;
        m.z = goal.z;
      } else {
        m.x += (goal.x - m.x) * k;
        m.z += (goal.z - m.z) * k;
      }
      m.j += (p.j - m.j) * k;
      m.angle +=
        Math.atan2(Math.sin(p.a - m.angle), Math.cos(p.a - m.angle)) * k;
      m.model.rotation.y = m.angle;
      m.model.position.set(m.x, height(m.x, m.z) + m.j, m.z);
      const range = Math.hypot(m.x - own.x, m.z - own.z);
      m.model.visible = range < 48 && !(own.action && range < 3.5);
      if (!m.model.visible) {
        m.label.hidden = true;
        continue;
      }
      if (p.action) {
        const previous =
          m.action?.type === p.action.type &&
          m.action.progress <= p.action.progress
            ? m.action.progress
            : p.action.progress;
        m.action = {
          type: p.action.type,
          progress: previous + (p.action.progress - previous) * k,
        };
      } else m.action = null;
      m.model.userData.animate(
        dt,
        p.gait,
        m.j,
        (m.wave - now) / 1000,
        m.action,
        p.cargo === true,
      );
      // In the triathlon, teammates swim, cycle or run like the hiker does.
      if (MOUNTAIN.race) {
        const leg = legAt(m.z, MOUNTAIN.legs),
          swim = inLake(m.x, m.z, pathX(m.z), MOUNTAIN.legs, MOUNTAIN.start);
        m.model.userData.leg(
          swim ? "swim" : leg === "bike" ? "bike" : "race",
          dt,
          p.gait ? 6 : 0,
        );
        if (swim) m.model.position.y = height(m.x, m.z) + 1.25;
      }
      if (p.stance && !m.action) m.model.userData.strike(p.stance, now / 1000);
      head.copy(m.model.position);
      head.y += 2.25;
      head.project(camera);
      m.label.hidden =
        head.z < 0 ||
        head.z > 1 ||
        Math.abs(head.x) > 1 ||
        Math.abs(head.y) > 1 ||
        Math.hypot(m.x - own.x, m.z - own.z) > 42;
      m.label.style.left = (head.x + 1) * 50 + "%";
      m.label.style.top = (1 - head.y) * 50 + "%";
    }
  }
  $("teamBtn").onclick = showParty;
  $("waveBtn").onclick = () => {
    waveEnd = performance.now() + 1900;
    party.signal();
    cue("wave");
    tell("已向隊友揮手");
  };
  window.addEventListener("pagehide", () => {
    if (party.code) {
      party.leave();
      refresh();
      exitParty();
    }
  });
  return {
    remote,
    bodies: () => {
      const own = getPose();
      return [...remote]
        .filter(([, m]) => Math.abs(m.z - own.z) < 6)
        .map(([id, m]) => ({
          x: m.x,
          z: m.z,
          r: 0.36,
          nudge: party.id < id ? -1 : 1,
        }));
    },
    nickname: () => nickname,
    refreshRanks,
    models: () => [...remote.values()].map((m) => m.model),
    frame,
    showParty,
    startMenu,
    party,
    leave,
    invited: () => validCode(invited()),
    wave: () => Math.max(0, (waveEnd - performance.now()) / 1000),
    draw(c, px, py) {
      for (const p of party.peers.values()) {
        c.beginPath();
        c.fillStyle = colors[p.color];
        c.arc(px(p.x), py(p.z), 4.5, 0, Math.PI * 2);
        c.fill();
        c.lineWidth = 1.4;
        c.strokeStyle = "#fff";
        c.stroke();
      }
    },
  };
}
