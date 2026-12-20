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
} from "./online.js";
import { hiker, colors } from "./hiker.js";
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
  exitParty,
  openBook,
}) {
  let nickname = "山友" + (Math.floor(Math.random() * 900) + 100),
    color = 0,
    waveEnd = 0,
    liveStatus = "",
    remote = new Map();
  try {
    nickname = cleanName(localStorage.getItem("peakoria-nick")) || nickname;
  } catch {}
  const party = new Party({
    read: () => ({ ...getPose(), name: nickname, color }),
    arrive(id, p, wave) {
      let member = remote.get(id);
      if (!member) {
        const label = document.createElement("span");
        label.className = "nameplate";
        $("labels").appendChild(label);
        const model = hiker(p.color);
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
        tell(p.name + " 向大家揮手！");
      }
      if (!member.win && p.win) tell(p.name + " 已登頂！");
      member.win = p.win;
      member.label.textContent =
        (p.win ? "⚑ " : wave || member.wave > performance.now() ? "👋 " : "") +
        p.name +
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
  });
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
          color,
          score: own.score,
          win: own.win,
          title: own.title,
        },
        ...[...party.peers].map(([id, p]) => ({ ...p, id })),
      ]);
      for (const { name, color: k, win, score, rank, title } of rows) {
        const row = document.createElement("div");
        const label = document.createElement("span"),
          value = document.createElement("b");
        label.textContent =
          (rank ? "#" + rank + "  " : "") + name + (win ? " ⚑" : "");
        if (titleName(title)) {
          const tag = document.createElement("small");
          tag.textContent = titleName(title);
          label.append(" ", tag);
        }
        value.textContent = rank ? score + " 分" : "舊版";
        row.style.borderLeft = "4px solid " + colors[k];
        row.append(label, value);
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
        '</span><button id="shareLink" class="secondary">複製邀請連結</button><input id="manualLink" aria-label="邀請連結" readonly hidden><h3 class="rankTitle">房內互動排行</h3><div id="members"></div><button class="primary" id="teamBack">回到山徑</button><button class="plain" id="leaveRoom">離開隊伍</button>';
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
      ' 人同遊。建立房間後分享連結，或輸入好友的 12 碼房號加入。</p><form id="teamForm"><label>暱稱<input required maxlength="12" autocomplete="off" id="nick"></label><fieldset><legend>外套顏色</legend><div class="swatches">' +
      colors
        .map(
          (v, i) =>
            '<button type="button" aria-label="' +
            ["琥珀橘", "湖水藍", "楓葉紅", "紫羅蘭", "苔蘚綠"][i] +
            '" data-color="' +
            i +
            '" style="background:' +
            v +
            '"></button>',
        )
        .join("") +
      '</div></fieldset><label>好友房號<input id="roomInput" maxlength="16" placeholder="輸入 12 碼，或建立新房間" autocomplete="off" autocapitalize="characters" spellcheck="false"></label><div id="teamError" role="alert"></div><button class="primary" id="joinParty" type="submit">加入房間</button><button class="secondary" id="newParty" type="button">建立新房間</button></form><p class="notice">使用公開 Nostr 中繼站協助配對。WebRTC 直連時隊友可能得知你的 IP，請只邀請信任的朋友。</p><button class="plain" id="teamBack">返回</button>';
    $("nick").value = nickname;
    if (validCode(invited())) $("roomInput").value = displayCode(invited());
    const swatches = [...c.querySelectorAll("[data-color]")];
    let choice = color;
    const pick = (i) => {
      choice = i;
      swatches.forEach((el, k) =>
        el.setAttribute("aria-pressed", String(k === i)),
      );
    };
    swatches.forEach((el, k) => (el.onclick = () => pick(k)));
    pick(choice);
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
    $("newParty").onclick = () => connect(makeCode());
    $("teamForm").onsubmit = (e) => {
      e.preventDefault();
      connect(cleanCode($("roomInput").value));
    };
    async function connect(code) {
      const name = cleanName($("nick").value);
      if (!name || !validCode(code)) {
        $("teamError").textContent = !name
          ? "請輸入暱稱"
          : "請確認 12 碼房號，不含 I、O、0 或 1";
        return;
      }
      nickname = name;
      color = choice;
      setPlayer(color);
      try {
        localStorage.setItem("peakoria-nick", nickname);
      } catch {}
      play();
      liveStatus = "連線中…";
      party.join(code).catch(() => {
        leave();
        exitParty();
        showParty();
        $("teamError").textContent = "連線失敗，請使用支援 WebRTC 的瀏覽器重試";
      });
      history.replaceState(null, "", niceLink(code));
      refresh();
      showParty();
    }
  }
  function leave() {
    waveEnd = 0;
    party.leave();
    liveStatus = "";
    refresh();
    if (location.hash.startsWith("#room="))
      history.replaceState(null, "", location.pathname);
  }
  function startMenu(c) {
    c.innerHTML =
      '<div class="wordmark"><i></i> P E A K O R I A <i></i></div><h1>峰境物語</h1><p>穿過霧林，完成巡山任務，和夥伴一起登頂。</p><div class="startActions"><button class="primary" id="multiStart">多人登山</button><button class="secondary" id="begin">單人登山</button></div>' +
      (hasSave()
        ? '<button class="plain" id="resumeSaved">繼續上次旅程</button>'
        : "") +
      '<button class="plain" id="startBook">登山手冊</button>';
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
    const sorted = [...remote.keys(), party.id].sort();
    for (const [id, m] of remote) {
      const p = party.peers.get(id);
      if (!p) continue;
      const near = Math.hypot(own.x - p.x, own.z - p.z) < 1.1;
      const slot = sorted.indexOf(id),
        ownSlot = sorted.indexOf(party.id);
      const offset = near ? ((slot % 3) - (ownSlot % 3)) * 0.83 : 0;
      const depth = near
        ? (Math.floor(slot / 3) - Math.floor(ownSlot / 3)) * 1.05
        : 0;
      const k = 1 - Math.exp(-dt * 12);
      m.x += (p.x + offset - m.x) * k;
      m.z += (p.z + depth - m.z) * k;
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
