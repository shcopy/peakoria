import { rules, score } from "./scoring.js";
import { createBook, clock } from "./book.js";
import { renderBook } from "./book-ui.js";
import { createForest } from "./forest.js";
import {
  SUPPLIES,
  replenish,
  tryTask,
  completed,
  align,
  stops,
} from "./adventure.js";
import { createTrail } from "./trail.js";
import { hiker } from "./hiker.js";
import { createTeam } from "./team-ui.js";
import { fir, texture, woodland, ridges } from "./landscape.js";
import { createCanvasRenderer } from "./fallback.js";
import * as THREE from "three";
import "./style.css";
import { MountainSound } from "./sound.js";
const $ = (id) => document.getElementById(id),
  clamp = THREE.MathUtils.clamp,
  lerp = THREE.MathUtils.lerp;
let seed = 73;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const scene = new THREE.Scene(),
  sky = new THREE.Color("#a8d8e0");
scene.background = sky;
scene.fog = new THREE.FogExp2(0xb9d8d4, 0.0048);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
} catch (e) {
  renderer = createCanvasRenderer(() => ({
    height,
    pathX,
    state,
    weatherEvent,
    t,
    trunks,
    images,
    rocks,
    grasses,
    stages,
    player,
    team,
    pickups,
  }));
  console.info("WebGL unavailable: using projected 3D canvas renderer");
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
$("game").appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(
  58,
  innerWidth / innerHeight,
  0.1,
  1000,
);
const hemi = new THREE.HemisphereLight(0xdff5fa, 0x52644b, 2.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe5b4, 2.6);
sun.position.set(-65, 130, 60);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -32;
sun.shadow.camera.right = 32;
sun.shadow.camera.top = 32;
sun.shadow.camera.bottom = -32;
sun.shadow.camera.far = 240;
sun.shadow.bias = -0.0003;
scene.add(sun, sun.target);
const pathX = (z) =>
  Math.sin((160 - z) * 0.028) * 17 + Math.sin((160 - z) * 0.061) * 5;
const base = (z) =>
  Math.max(0, (160 - z) * 0.19) + 2 * Math.sin((160 - z) * 0.033);
function height(x, z) {
  let d = Math.abs(x - pathX(z));
  const hills =
    Math.sin(x * 0.072 + z * 0.026) * 6 +
    Math.cos(z * 0.043 - x * 0.038) * 5 +
    Math.sin(x * 0.14 + z * 0.12) * 1.1;
  return (
    base(z) +
    Math.min(1, Math.max(0, (d - 4) / 22)) * hills +
    Math.max(0, d - 28) * 0.12
  );
}
const mat = (c, opts = {}) =>
  new THREE.MeshStandardMaterial({
    color: c,
    roughness: 1,
    flatShading: true,
    ...opts,
  });
function mesh(g, m, x = 0, y = 0, z = 0, parent = scene, cast = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = cast;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
const moss = texture();
moss.repeat.set(45, 85);
const soil = mat(0x527b54, {
  vertexColors: true,
  map: moss,
  flatShading: false,
});
const ground = new THREE.PlaneGeometry(230, 420, 140, 240);
ground.rotateX(-Math.PI / 2);
ground.translate(0, 0, -20);
const pos = ground.attributes.position;
const colors = [];
const green = new THREE.Color(),
  palette = ["#507c4c", "#5a8851", "#648e56", "#72965a", "#47764f"];
for (let i = 0; i < pos.count; i++) {
  let x = pos.getX(i),
    z = pos.getZ(i);
  pos.setY(i, height(x, z));
  green.set(palette[Math.floor(rand() * palette.length)]);
  colors.push(0.74 + green.r, 0.52 + green.g, 0.48 + green.b);
}
ground.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
ground.computeVertexNormals();
soil.color.set(0xffffff);
mesh(ground, soil, 0, 0, 0, scene, false);
const routeV = [],
  routeI = [];
for (let i = 0; i <= 680; i++) {
  const z = 180 - i * 0.5,
    x = pathX(z),
    w = 2.3 + Math.sin(z * 0.1) * 0.25;
  for (let side of [-1, 1])
    routeV.push(x + side * w, height(x + side * w, z) + 0.07, z);
  if (i < 680) {
    const a = i * 2;
    routeI.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
}
const pg = new THREE.BufferGeometry();
pg.setAttribute("position", new THREE.Float32BufferAttribute(routeV, 3));
pg.setIndex(routeI);
const coordinates = [];
for (let i = 0; i <= 680; i++) coordinates.push(0, i / 9, 1, i / 9);
pg.setAttribute("uv", new THREE.Float32BufferAttribute(coordinates, 2));
pg.computeVertexNormals();
mesh(
  pg,
  mat(0xffffff, { map: texture(true), side: THREE.DoubleSide }),
  0,
  0,
  0,
  scene,
  false,
);
const tmp = new THREE.Object3D();
function instances(geo, material, data) {
  const im = new THREE.InstancedMesh(geo, material, data.length);
  data.forEach((v, i) => {
    tmp.position.set(v[0], v[1], v[2]);
    tmp.scale.set(v[3], v[4], v[5]);
    tmp.rotation.set(0, v[6] || 0, 0);
    tmp.updateMatrix();
    im.setMatrixAt(i, tmp.matrix);
    if (v[7]) im.setColorAt(i, new THREE.Color(v[7]));
  });
  im.castShadow = true;
  im.receiveShadow = true;
  scene.add(im);
  return im;
}
const trunks = [],
  rocks = [],
  grasses = [],
  flowers = [];
for (let i = 0; i < 1150; i++) {
  const z = 177 - rand() * 350,
    x = (rand() - 0.5) * 186;
  let d = Math.abs(x - pathX(z));
  if (d < 5 || (z < -139 && d < 14)) continue;
  let y = height(x, z),
    s = 0.55 + rand() * 1.65;
  trunks.push([x, y + s * 1.25, z, 0.22 * s, 2.5 * s, 0.22 * s, 0]);
  rand();
  rand();
}
for (let i = 0; i < 600; i++) {
  let z = 175 - rand() * 340,
    x = pathX(z) + (rand() < 0.5 ? -1 : 1) * (2.85 + rand() * 25),
    y = height(x, z),
    s = 0.13 + rand() * 0.85;
  rocks.push([
    x,
    y + s * 0.25,
    z,
    s * 1.6,
    s * 0.8,
    s * 1.15,
    rand() * 6.28,
    ["#819087", "#a2a59a", "#65796d"][i % 3],
  ]);
  if (i % 2 === 0)
    flowers.push([
      x,
      y + 0.2,
      z,
      0.16,
      0.34,
      0.16,
      0,
      ["#efe5af", "#d9a6bc", "#e9bb67"][i % 3],
    ]);
  grasses.push([x, y + 0.28, z, 0.24, 0.6, 0.24, rand() * 6.28]);
}
const images = [fir(0), fir(1), fir(2)];
if (!renderer.isSoftware) {
  woodland(scene, trunks, images);
  ridges(scene);
  instances(
    new THREE.CylinderGeometry(0.57, 0.88, 1, 7),
    mat(0x634833),
    trunks,
  );
}
instances(new THREE.DodecahedronGeometry(1, 0), mat(0xffffff), rocks);
instances(new THREE.ConeGeometry(1, 1, 4), mat(0x7a9d59), grasses);
instances(new THREE.IcosahedronGeometry(1, 0), mat(0xffffff), flowers);
const white = mat(0xefedda),
  wood = mat(0x9a673d),
  darkWood = mat(0x534631),
  gold = mat(0xe4b761),
  roof = mat(0x526d56);
const cube = (w, h, d, m, x, y, z, p = scene) =>
  mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
function sign(z, label) {
  const x = pathX(z) + 3.1,
    y = height(x, z);
  cube(0.22, 2.1, 0.22, darkWood, x, y + 1.05, z);
  cube(1.8, 0.65, 0.12, wood, x, y + 1.85, z);
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#8b633f";
  ctx.fillRect(0, 0, 256, 96);
  ctx.font = "bold 31px sans-serif";
  ctx.fillStyle = "#fff4c9";
  ctx.textAlign = "center";
  ctx.fillText(label, 128, 40);
  ctx.font = "bold 23px sans-serif";
  ctx.fillText("▲", 128, 75);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  mesh(
    new THREE.PlaneGeometry(1.7, 0.61),
    new THREE.MeshBasicMaterial({ map: tex }),
    x,
    y + 1.85,
    z + 0.071,
  );
}
const stages = [
  {
    z: 160,
    name: "登山口",
    next: "前往迷霧森林",
    desc: "沿著山徑與黃色路標前進。",
  },
  {
    z: 104,
    name: "迷霧森林",
    next: "穿越瀑布峽谷",
    desc: "注意視野，跟隨山徑。",
  },
  {
    z: 47,
    name: "瀑布峽谷",
    next: "挑戰絕壁山徑",
    desc: "穿越木橋，向前探索。",
  },
  {
    z: -12,
    name: "絕壁山徑",
    next: "前往高山營地",
    desc: "坡度提高，記得補充體力。",
  },
  {
    z: -80,
    name: "高山營地",
    next: "登上雲海之巔",
    desc: "按 E 使用營地補給。",
  },
  {
    z: -145,
    name: "雲海之巔",
    next: "抵達山頂！",
    desc: "與三角點互動完成登頂。",
  },
];
stages.forEach((s) => sign(s.z, s.name));
for (let z = 150; z > -145; z -= 16) {
  let x = pathX(z) + 2.65,
    y = height(x, z);
  cube(0.13, 1.1, 0.13, darkWood, x, y + 0.55, z);
  cube(0.25, 0.3, 0.25, gold, x, y + 1.15, z);
}
function cabin(z, x) {
  let y = height(x, z);
  cube(6, 3.1, 5, wood, x, y + 1.55, z);
  const r = mesh(new THREE.ConeGeometry(4.6, 2.1, 4), roof, x, y + 4, z);
  r.rotation.y = Math.PI / 4;
  cube(1.15, 2.1, 0.12, darkWood, x, y + 1.05, z + 2.56);
  for (let dx of [-1.9, 1.9])
    cube(
      1.1,
      1,
      0.15,
      mat(0xffe5a4, { emissive: 0xa6722f, emissiveIntensity: 0.3 }),
      x + dx,
      y + 1.7,
      z + 2.56,
    );
}
cabin(164, pathX(164) - 7);
cabin(-83, pathX(-83) - 7);
const campZ = -80,
  campX = pathX(campZ) + 5,
  campY = height(campX, campZ);
mesh(
  new THREE.ConeGeometry(1.9, 2.5, 3),
  mat(0xe1a74d),
  campX,
  campY + 1.2,
  campZ,
);
for (let a = 0; a < 6.28; a += 0.78)
  mesh(
    new THREE.DodecahedronGeometry(0.25, 0),
    mat(0x8a8c7f),
    campX + Math.cos(a) * 0.8,
    campY + 0.2,
    campZ + 3 + Math.sin(a) * 0.8,
  );
const fire = mesh(
  new THREE.ConeGeometry(0.52, 1.1, 6),
  mat(0xffa338, { emissive: 0xff761d, emissiveIntensity: 1 }),
  campX,
  campY + 0.65,
  campZ + 3,
);
for (let z = 54; z >= 39; z -= 0.55) {
  const x = pathX(z),
    y = height(x, z) + 0.24;
  cube(4.65, 0.16, 0.51, wood, x, y, z);
  if (Math.round((54 - z) / 0.55) % 4 === 0) {
    for (let side of [-1, 1])
      cube(0.16, 1.1, 0.16, darkWood, x + side * 2.25, y + 0.6, z);
  }
}
const wx = pathX(48) - 8,
  wz = 48,
  wy = height(wx, wz);
mesh(
  new THREE.BoxGeometry(3.2, 11, 0.55),
  mat(0x7ac9e5, {
    transparent: true,
    opacity: 0.75,
    emissive: 0x457d9b,
    emissiveIntensity: 0.18,
  }),
  wx,
  wy + 4,
  wz,
);
const pool = mesh(
  new THREE.CylinderGeometry(5.5, 5.5, 0.15, 24),
  mat(0x57a6bd, { roughness: 0.22 }),
  wx,
  wy + 0.4,
  wz + 2,
  scene,
  false,
);
pool.scale.z = 0.65;
const summitZ = -145,
  summitX = pathX(summitZ),
  summitY = height(summitX, summitZ);
mesh(
  new THREE.CylinderGeometry(1.3, 1.7, 0.45, 8),
  mat(0x9da9a1),
  summitX,
  summitY + 0.2,
  summitZ,
);
mesh(
  new THREE.ConeGeometry(0.7, 1.7, 4),
  white,
  summitX,
  summitY + 1.2,
  summitZ,
);
cube(0.1, 4, 0.1, darkWood, summitX + 2, summitY + 2, summitZ);
cube(1.65, 1, 0.08, mat(0xe0ac55), summitX + 2.8, summitY + 3.4, summitZ);
let player = hiker();
scene.add(player);
function setPlayer(k) {
  const next = hiker(k);
  next.position.copy(player.position);
  next.rotation.copy(player.rotation);
  scene.remove(player);
  player = next;
  scene.add(player);
}
const shadow = mesh(
  new THREE.CircleGeometry(0.6, 20),
  new THREE.MeshBasicMaterial({
    color: 0x283b26,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  }),
  0,
  0,
  0,
  scene,
  false,
);
shadow.rotation.x = -Math.PI / 2;
const pickups = [];
for (let z of [132, 81, 17, -49, -116]) {
  let x = pathX(z) - 1.6,
    y = height(x, z);
  const g = new THREE.Group();
  g.position.set(x, y + 0.65, z);
  mesh(
    new THREE.OctahedronGeometry(0.32),
    mat(0xf5d67c, { emissive: 0xe5ac33, emissiveIntensity: 0.6 }),
    0,
    0,
    0,
    g,
  );
  scene.add(g);
  pickups.push({ g, z, x, y, got: false });
}
const sound = new MountainSound($("soundBtn"));
const trail = createTrail(scene, pathX, height, cube, mat);
let action = null;
let state = {
  x: pathX(160),
  z: 160,
  st: 100,
  water: 100,
  bottles: 3,
  meals: 3,
  task: 0,
  fill: 0,
  filling: false,
  coins: 0,
  collected: [],
  stage: 0,
  best: 160,
  elapsed: 0,
  camp: false,
  win: false,
};
let saved = null;
try {
  saved = JSON.parse(localStorage.getItem("peakoria-v1"));
} catch {}
let storage = null;
try {
  storage = localStorage;
} catch {}
const medals = [];
let medalEnd = 0;
const book = createBook(storage, (list) => medals.push(...list));
book.absorb(saved);
function showMedal(now) {
  const el = $("medal");
  if (!el.hidden && now > medalEnd) el.hidden = true;
  if (!el.hidden || !playing || !medals.length) return;
  const a = medals.shift();
  el.textContent = a.icon + " 達成成就「" + a.name + "」";
  el.hidden = false;
  medalEnd = now + 3600;
  sound.cue("rest");
}
const keys = new Set();
let playing = false,
  auto = false,
  runToggle = false,
  yaw = 0,
  pitch = 0.21,
  jump = 0,
  jumpVel = 0,
  joy = { x: 0, y: 0 },
  drag = null,
  toastT = 0,
  saveT = 0,
  weatherEvent = "",
  lastEvent = 0,
  modal = "start",
  viewInit = false;
function save() {
  if (team.party.code) return;
  try {
    saved = structuredClone(state);
    localStorage.setItem("peakoria-v1", JSON.stringify(saved));
  } catch {}
}
function tell(t) {
  $("toast").textContent = t;
  $("toast").style.opacity = 1;
  toastT = 3.3;
}
function stopAuto() {
  auto = false;
  $("autoBtn").classList.remove("active");
}
let begun = false,
  gait = 0;
const surfaceY = (x, z) =>
  height(x, z) +
  (z >= 39 && z <= 54 && Math.abs(x - pathX(z)) < 2.32 ? 0.32 : 0.08);
const team = createTeam({
  scene,
  camera,
  height: surfaceY,
  setPlayer,
  tell,
  exitParty: () => {
    begun = false;
    setPlayer(0);
    stopAuto();
    sound.frame(0, { playing: false, stage: 0 });
    show("start");
  },
  getPose: () => ({
    x: state.x,
    z: state.z,
    j: jump,
    a: Math.atan2(Math.sin(player.rotation.y), Math.cos(player.rotation.y)),
    win: state.win,
    score: score(state.interactions),
    title: book.titleIndex(),
    gait: playing ? gait : 0,
    action: action && { type: action.type, progress: action.progress },
    cargo: state.task === 3,
  }),
  openModal: () => {
    show("team");
    return $("modalContent");
  },
  back: () => (begun ? resume() : show("start")),
  play: (use) => {
    if (!begun) start(!!use);
    else {
      save();
      resume();
    }
  },
  hasSave: () => saved && !saved.win,
  openBook: () => show("book"),
});
const forest = createForest({
  scene,
  team,
  camera,
  height,
  pathX,
  player: () => player,
  state: () => state,
  tell,
  save,
  canAct: () => playing && !action,
  stop: () => {
    stopAuto();
    keys.clear();
    joy = { x: 0, y: 0 };
    $("stick").style.transform = "";
  },
  shots: () => book.data.shots,
  onImpact(event, name) {
    if (event.kind === "feed") name ? book.fed(name) : book.shared();
    book.scored(score(state.interactions));
  },
});
const back = () => (begun ? resume() : show("start"));
function scoreDetails() {
  const total = score(state.interactions);
  const rows = rules
    .map(({ label, points }, i) => {
      const count = state.interactions[i];
      return `<div><span>${label}</span><span>${count} × ${points}</span><b>${count * points} 分</b></div>`;
    })
    .join("");
  return `<section class="scoreDetails" data-score="${total}"><div><strong>互動總分</strong><b>${total} 分</b></div>${rows}</section>`;
}
function updateScoreDetails() {
  const current = $("modalContent").querySelector(".scoreDetails");
  if (current && current.dataset.score !== String(score(state.interactions))) {
    current.outerHTML = scoreDetails();
    team.refreshRanks();
  }
}
function show(kind) {
  forest.close();
  $("overlay").classList.toggle("welcome", kind === "start");
  modal = kind;
  playing = false;
  keys.clear();
  joy = { x: 0, y: 0 };
  $("stick").style.transform = "";
  $("overlay").classList.remove("hidden");
  const c = $("modalContent");
  if (kind === "start") team.startMenu(c);
  else if (kind === "team") {
    c.replaceChildren();
  } else if (kind === "book") {
    c.innerHTML = '<section id="book"></section>';
    renderBook($("book"), book, back);
  } else if (kind === "guide") {
    c.innerHTML =
      '<section id="guide"><div class="guideTop"><h2>山林圖鑑</h2><button id="closeModal" aria-label="收起圖鑑">×</button></div><strong></strong><p>♥ 為遊戲設定的喜好，餵食後會打勾，拍到會標示 📷。</p><div class="animalGrid"></div></section>';
    forest.guide($("guide"));
    $("closeModal").onclick = resume;
  } else if (kind === "score") {
    c.innerHTML =
      "<h2>山林成績單</h2>" +
      scoreDetails() +
      (team.party.code
        ? '<h3 class="rankTitle">房內互動排行</h3><div id="members"></div><p>入房從零開始，同分並列。離隊後清除。</p>'
        : "<p>分數隨本次旅程儲存。揪團後可餵山友、互丟松果。</p>") +
      '<button class="primary" id="closeModal">回到山徑</button>';
    team.refreshRanks();
    $("closeModal").onclick = resume;
  } else if (kind === "bag") {
    c.innerHTML =
      '<h2>登山背包</h2><div class="inventory"><div>◈ 飲水<br><strong>' +
      state.bottles +
      " 瓶</strong></div><div>🍙 飯糰<br><strong>" +
      state.meals +
      " 個</strong></div><div>巡山任務<br><strong>" +
      completed(state) +
      " / 3</strong></div><div>✦ 山徑徽章<br><strong>" +
      state.coins +
      " / 5</strong></div><div>⚡ 體力<br><strong>" +
      Math.round(state.st) +
      "%</strong></div><div>△ 目前地點<br><strong>" +
      stages[state.stage].name +
      '</strong></div></div><button class="primary" id="closeModal">繼續登山</button><button class="secondary" id="openBook">登山手冊</button>';
    $("closeModal").onclick = resume;
    $("openBook").onclick = () => show("book");
  } else if (kind === "win") {
    c.innerHTML =
      "<h2>登頂成功！</h2><p>巡山任務 " +
      completed(state) +
      " / 3" +
      (state.task === 4 ? " · 解鎖山林守護者" : "") +
      "<br>一路收集 " +
      state.coins +
      " 枚山徑徽章，花費 " +
      clock(climb.time) +
      "。" +
      (climb.record
        ? "<br><strong>★ 個人最快紀錄！</strong>"
        : "<br>個人最快 " + clock(book.data.best)) +
      "</p>" +
      scoreDetails() +
      (climb.fresh.length
        ? '<h3 class="rankTitle">新達成的成就</h3><div class="pillrow">' +
          climb.fresh
            .map((a) => "<span>" + a.icon + " " + a.name + "</span>")
            .join("") +
          "</div>"
        : "") +
      '<button class="primary" id="closeModal">欣賞山頂風景</button><button class="secondary" id="restart">再挑戰一次</button><button class="plain" id="openBook">登山手冊</button>';
    $("closeModal").onclick = resume;
    $("openBook").onclick = () => show("book");
    $("restart").onclick = () => start(false);
  } else {
    c.innerHTML =
      "<h2>旅途暫停</h2><p>" +
      (team.party.code
        ? "隊友可以繼續攀登，組隊期間保留你的單人存檔。"
        : "你的進度已儲存在此瀏覽器。") +
      '</p><button class="primary" id="closeModal">繼續登山</button><button class="secondary" id="openBook">登山手冊</button><button class="secondary" id="restart">重新開始</button>';
    $("closeModal").onclick = resume;
    $("openBook").onclick = () => show("book");
    $("restart").onclick = () => {
      if (confirm("確定重新開始？目前旅程將被取代。")) start(false);
    };
  }
}
let climb = { fresh: [], record: false, time: 0 };
function resume() {
  sound.unlock();
  playing = true;
  $("overlay").classList.add("hidden");
  modal = "";
}
function start(use) {
  begun = true;
  state =
    use && saved
      ? { ...state, ...structuredClone(saved) }
      : {
          x: pathX(160),
          z: 160,
          st: 100,
          water: 100,
          bottles: 3,
          meals: 3,
          task: 0,
          fill: 0,
          filling: false,
          coins: 0,
          collected: [],
          stage: 0,
          best: 160,
          elapsed: 0,
          camp: false,
          win: false,
        };
  forest.reset(use ? saved : null);
  medals.length = 0;
  state.meals = use ? (saved?.meals ?? 3) : 3;
  state.task = use ? (saved?.task ?? 0) : 0;
  state.fill = 0;
  state.filling = false;
  finishAction();
  pickups.forEach((p, i) => {
    p.got =
      use && Array.isArray(state.collected) && state.collected.includes(p.z);
    p.g.visible = !p.got;
  });
  yaw = 0;
  pitch = 0.21;
  jump = jumpVel = 0;
  viewInit = false;
  player.rotation.y = 0;
  weatherEvent = "";
  lastEvent = state.elapsed;
  stopAuto();
  resume();
  hud();
  tell(use ? "歡迎回到山徑！" : "點「山林」採集水果，餵猴子和小鹿！");
}

function finishAction() {
  action = null;
  for (const id of ["waterBtn", "foodBtn", "waveBtn"]) $(id).disabled = false;
  for (const id of ["waterBtn", "foodBtn"]) $(id).classList.remove("active");
  $("supply").hidden = true;
}
function useSupply(type) {
  if (forest.busy()) return;
  forest.close();
  if (!playing || action) return;
  const { item, name } = SUPPLIES[type];
  if (!state[item]) return tell(name + "已用完，前往高山營地補給");
  if (jump > 0 || jumpVel > 0 || state.filling) return tell("請先站穩再補給");
  const angle = player.rotation.y - 2.24 - yaw;
  action = {
    type,
    progress: 0,
    applied: false,
    angle: Math.atan2(Math.sin(angle), Math.cos(angle)),
  };
  for (const id of ["waterBtn", "foodBtn", "waveBtn"]) $(id).disabled = true;
  $(type === "eat" ? "foodBtn" : "waterBtn").classList.add("active");
  $("supply").hidden = false;
  $("supplyText").textContent = type === "eat" ? "吃海苔飯糰" : "喝水";
  $("supplyMeter").style.width = "0%";
  $("toast").style.opacity = 0;
  drag = null;
}
function advanceAction(dt) {
  const { type } = action,
    def = SUPPLIES[type];
  action.progress = Math.min(1, action.progress + dt / def.duration);
  $("supplyMeter").style.width = action.progress * 100 + "%";
  if (!action.applied && action.progress >= 0.42) {
    action.applied = true;
    const gain = replenish(state, type);
    sound.consume(type);
    $("supplyText").textContent = gain
      ? def.label + " +" + Number(gain.toFixed(1))
      : def.label + "已滿，未消耗" + def.name;
    hud();
    save();
  }
  if (action.progress === 1) finishAction();
}
function taskMessage(msg) {
  if (!msg) return;
  tell(msg);
  if (msg.includes("！") || msg.includes("已背起")) sound.cue("pickup");
  if (state.task === stops.length) book.flag("patrol");
  hud();
  save();
}
function doJump() {
  if (playing && !action && jump <= 0.001 && state.st > 4) {
    jumpVel = 5.5;
    state.st -= 4;
  }
}
function interact() {
  if (!playing || action) return;
  if (trail.near(state)) {
    stopAuto();
    taskMessage(tryTask(state, true, 0, true));
    return;
  }
  if (Math.abs(state.z - campZ) < 9 && Math.abs(state.x - pathX(campZ)) < 12) {
    if (!state.camp) {
      state.camp = true;
      state.bottles += 2;
      state.meals += 2;
    }
    state.st = 100;
    state.water = 100;
    sound.cue("rest");
    tell("營地休息完成，體力與水分已恢復");
    hud();
    save();
  } else if (Math.hypot(state.x - summitX, state.z - summitZ) < 7) {
    if (forest.busy()) return tell("等投擲完成再登頂！");
    if (!state.win) {
      sound.cue("summit");
      state.win = true;
      state.stage = 5;
      climb = {
        ...book.summit({
          elapsed: state.elapsed,
          weather: weatherEvent,
          party: team.party.peers.size > 0,
        }),
        time: state.elapsed,
      };
      save();
      show("win");
    } else tell("已解鎖雲海旅人成就！");
  } else tell("靠近山屋或山頂三角點即可互動");
}
$("waterBtn").onclick = () => useSupply("drink");
$("foodBtn").onclick = () => useSupply("eat");
$("interactHint").onclick = interact;
$("jumpBtn").onclick = doJump;
$("useBtn").onclick = interact;
$("runBtn").onclick = () => {
  runToggle = !runToggle;
  $("runBtn").classList.toggle("active", runToggle);
};
$("pause").onclick = () => {
  save();
  show("pause");
};
$("guideBtn").onclick = () => show("guide");
$("scoreBtn").onclick = () => show("score");
$("bagBtn").onclick = () => show("bag");
$("autoBtn").onclick = () => {
  auto = !auto;
  $("autoBtn").classList.toggle("active", auto);
  if (auto) {
    yaw = 0;
    tell("沿山徑自動前進，可隨時手動接管");
  }
};
$("photoBtn").onclick = photo;
function photo() {
  if (!playing) return;
  renderer.render(scene, camera);
  const a = document.createElement("a");
  a.download = "Peakoria-" + Date.now() + ".png";
  a.href = renderer.domElement.toDataURL("image/png");
  a.click();
  const seen = forest.inFrame(),
    added = book.photographed(seen);
  tell(
    added.length
      ? "📷 圖鑑新增「" + added.join("、") + "」！照片已匯出"
      : seen.length
        ? "拍到" + seen.join("、") + "，照片已匯出"
        : "風景照片已匯出",
  );
  if (added.length) sound.cue("pickup");
}
document.addEventListener("keydown", (e) => {
  if (e.isComposing) return;
  if (playing && forest.handleKey(e)) return;
  if (["INPUT", "SELECT"].includes(e.target.tagName) && e.code !== "Escape")
    return;
  if (e.code === "Escape" && (modal === "team" || modal === "book")) {
    back();
    return;
  }
  if (!playing && e.code !== "Escape") return;
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      e.code,
    )
  )
    e.preventDefault();
  if (e.repeat) return;
  if (e.code === "Escape") {
    if (playing) {
      save();
      show("pause");
    } else if (modal !== "start") resume();
    return;
  }
  if (!playing) return;
  keys.add(e.code);
  if (
    [
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ].includes(e.code)
  )
    stopAuto();
  if (e.code === "Space") doJump();
  if (e.code === "KeyE") interact();
  if (e.code === "KeyB") show("bag");
  if (e.code === "KeyP") photo();
  if (e.code === "KeyR") useSupply("drink");
  if (e.code === "KeyF") useSupply("eat");
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => {
  keys.clear();
  joy = { x: 0, y: 0 };
});
const cv = renderer.domElement;
cv.addEventListener("pointerdown", (e) => {
  if (!playing || action) return;
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  yaw -= (e.clientX - drag.x) * 0.008;
  pitch = clamp(pitch + (e.clientY - drag.y) * 0.005, -0.1, 0.8);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
cv.addEventListener("pointerup", () => (drag = null));
cv.addEventListener("pointercancel", () => (drag = null));
const js = $("joystick");
let joyID = null;
function joystick(e) {
  let r = js.getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2,
    l = Math.hypot(x, y),
    max = r.width * 0.32;
  if (l > max) {
    x *= max / l;
    y *= max / l;
  }
  joy = { x: x / max, y: y / max };
  $("stick").style.transform = "translate(" + x + "px," + y + "px)";
}
js.addEventListener("pointerdown", (e) => {
  joyID = e.pointerId;
  js.setPointerCapture(joyID);
  stopAuto();
  joystick(e);
});
js.addEventListener("pointermove", (e) => {
  if (e.pointerId === joyID) joystick(e);
});
for (const evt of ["pointerup", "pointercancel"])
  js.addEventListener(evt, (e) => {
    if (e.pointerId === joyID) {
      joyID = null;
      joy = { x: 0, y: 0 };
      $("stick").style.transform = "";
    }
  });
const ctx = $("map").getContext("2d");
function drawMap() {
  let c = ctx,
    w = 160,
    h = 170;
  c.clearRect(0, 0, w, h);
  c.fillStyle = "#264637";
  c.beginPath();
  c.roundRect(8, 8, 144, 154, 12);
  c.fill();
  for (let i = 0; i < 5; i++) {
    c.strokeStyle = "#ffffff09";
    c.beginPath();
    c.ellipse(80, 85, 28 + i * 13, 27 + i * 15, 0.4, 0, 6.28);
    c.stroke();
  }
  const px = (x) => 80 + x * 1.55,
    py = (z) => 12 + ((z + 150) / 320) * 145;
  c.strokeStyle = "#e6c48a";
  c.lineWidth = 2.5;
  c.setLineDash([4, 3]);
  c.beginPath();
  for (let z = -145; z <= 160; z += 2) {
    const x = px(pathX(z)),
      y = py(z);
    if (z === -145) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.setLineDash([]);
  for (const s of stages) {
    c.beginPath();
    c.fillStyle = s.z >= state.best ? "#f0d391" : "#a2bcb0";
    c.arc(px(pathX(s.z)), py(s.z), 3.4, 0, 6.28);
    c.fill();
  }
  const target = trail.points[state.task];
  if (target) {
    c.fillStyle = "#ffb52e";
    c.strokeStyle = "#fff7ce";
    c.lineWidth = 1.5;
    c.beginPath();
    const X = px(target.x),
      Y = py(target.z);
    c.moveTo(X, Y - 6);
    c.lineTo(X + 5, Y);
    c.lineTo(X, Y + 6);
    c.lineTo(X - 5, Y);
    c.closePath();
    c.fill();
    c.stroke();
  }
  team.draw(c, px, py);
  c.beginPath();
  c.fillStyle = "#ffffff";
  c.arc(px(state.x), py(state.z), 5, 0, 6.28);
  c.fill();
  c.strokeStyle = "#89cfa1";
  c.lineWidth = 2;
  c.stroke();
}
function hud() {
  $("scoreValue").textContent = score(state.interactions) + " 分";
  if (modal === "score" || modal === "win") updateScoreDetails();

  $("stText").textContent = Math.round(state.st) + "%";
  $("waterText").textContent = Math.round(state.water) + "%";
  $("stBar").style.width = state.st + "%";
  $("waterBar").style.width = state.water + "%";
  $("altitude").innerHTML =
    Math.round(320 + height(state.x, state.z) * 18) + "<span> m</span>";
  $("distance").innerHTML =
    Math.max(0, Math.round(state.z + 145)) + "<span> m</span>";
  $("bottles").textContent = state.bottles;
  $("meals").textContent = state.meals;
  const goal = stops[state.task];
  $("questCount").textContent = completed(state) + " / 3";
  $("questName").textContent = goal ? goal.name : "✓ 山林守護者";
  $("questDetail").textContent = goal
    ? trail.near(state)
      ? goal.goal
      : (goal.z > state.z + 2 ? "回頭 " : "前方 ") +
        Math.ceil(trail.distance(state)) +
        " m · 找金色菱形"
    : "巡山任務全數完成";

  $("stageNum").textContent =
    String(state.stage + 1).padStart(2, "0") + " / 06";
  $("objective").textContent = stages[state.stage].next;
  $("description").textContent = stages[state.stage].desc;
  $("mapstage").textContent = stages[state.stage].name;
  $("progressBar").style.width =
    clamp(((160 - state.best) / 305) * 100, 0, 100) + "%";
  drawMap();
}
const rainN = 450,
  rainGeom = new THREE.BufferGeometry(),
  rainArr = new Float32Array(rainN * 6);
rainGeom.setAttribute("position", new THREE.BufferAttribute(rainArr, 3));
const rain = new THREE.LineSegments(
  rainGeom,
  new THREE.LineBasicMaterial({
    color: 0xbad6eb,
    transparent: true,
    opacity: 0.48,
  }),
);
scene.add(rain);
rain.visible = false;
rain.frustumCulled = false;
let prev = performance.now(),
  t = 0,
  hudTimer = 0;
const forward = new THREE.Vector3(),
  right = new THREE.Vector3();
function loop(now) {
  requestAnimationFrame(loop);
  if (!begun || document.hidden) {
    prev = now;
    return;
  }
  if (!playing && viewInit && now - prev < 100) return;
  let dt = Math.min(renderer.isSoftware ? 0.2 : 0.05, (now - prev) / 1000);
  prev = now;
  t += dt;
  let moving = false,
    run = false;
  if (playing) {
    state.elapsed += dt;
    if (action) advanceAction(dt);
    let dx =
        (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
        (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) +
        joy.x,
      dy =
        (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) -
        (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) +
        joy.y;
    if (
      auto &&
      trail.near(state) &&
      Math.abs(stops[state.task].z - state.z) < 1.65
    ) {
      stopAuto();
      tell("抵達任務點，按 E 或點擊互動");
    }
    if (auto && !action) {
      let targetX = pathX(state.z - 1.7);
      dx = clamp((targetX - state.x) * 0.7, -1, 1);
      dy = -1;
      yaw = 0;
      if (state.z <= summitZ + 1) {
        stopAuto();
        interact();
      }
    }
    let mag = action ? 0 : Math.hypot(dx, dy);
    if (mag > 0.12) {
      moving = true;
      run =
        (keys.has("ShiftLeft") || keys.has("ShiftRight") || runToggle) &&
        state.st > 8 &&
        state.water > 4;
      let speed = run ? 8.5 : 4.5;
      if (state.st < 5 || state.water < 5) speed = 2;
      dx /= Math.max(1, mag);
      dy /= Math.max(1, mag);
      let vx = dx * Math.cos(yaw) + dy * Math.sin(yaw),
        vz = -dx * Math.sin(yaw) + dy * Math.cos(yaw);
      state.z = clamp(state.z + vz * speed * dt, -152, 174);
      state.x = clamp(
        state.x + vx * speed * dt,
        pathX(state.z) - 23,
        pathX(state.z) + 23,
      );
      let goal = Math.atan2(-vx, -vz);
      let diff = Math.atan2(
        Math.sin(goal - player.rotation.y),
        Math.cos(goal - player.rotation.y),
      );
      player.rotation.y += diff * Math.min(1, dt * 13);
      state.st = clamp(state.st - (run ? 5.1 : 0.6) * dt, 0, 100);
      state.water = clamp(state.water - (run ? 0.65 : 0.23) * dt, 0, 100);
    } else if (!action) state.st = clamp(state.st + 7 * dt, 0, 100);
    if (state.filling) taskMessage(tryTask(state, trail.near(state), dt));
    state.best = Math.min(state.best, state.z);
    let next = stages.findLastIndex((s) => state.best <= s.z + 2);
    if (next > state.stage) {
      state.stage = next;
      tell("抵達 " + stages[next].name);
      if (next === 1) {
        weatherEvent = "fog";
        lastEvent = state.elapsed;
      } else if (next === 2) {
        weatherEvent = "rain";
        lastEvent = state.elapsed;
      } else if (next === 4) {
        weatherEvent = "";
        tell("高山營地：按 E 休息補給");
      }
    }
    if (weatherEvent && state.elapsed - lastEvent > 23) weatherEvent = "";
    if (state.stage > 0 && !weatherEvent && state.elapsed - lastEvent > 45) {
      weatherEvent = rand() < 0.55 ? "fog" : "rain";
      lastEvent = state.elapsed;
      tell(
        weatherEvent === "fog"
          ? "山區起霧，注意路標"
          : "山區陣雨，繼續留意山徑",
      );
    }
    for (const p of pickups) {
      if (!p.got && Math.hypot(p.x - state.x, p.z - state.z) < 1.7) {
        p.got = true;
        p.g.visible = false;
        sound.cue("pickup");
        state.coins++;
        state.collected ??= [];
        state.collected.push(p.z);
        tell("取得山徑徽章 " + state.coins + "/5");
        if (state.coins >= 5) book.flag("badges");
      }
    }
    jumpVel -= 13 * dt;
    jump = Math.max(0, jump + jumpVel * dt);
    if (jump === 0) jumpVel = 0;
    saveT += dt;
    if (saveT > 5) {
      save();
      saveT = 0;
    }
  }
  let y = surfaceY(state.x, state.z);
  player.position.set(state.x, y + jump, state.z);
  shadow.position.set(state.x, y + 0.11, state.z);
  gait = moving ? (run ? 2 : 1) : 0;
  player.userData.animate(
    dt,
    gait,
    jump,
    team.wave(),
    action,
    state.task === 3,
  );
  trail.update(state, t);
  for (const p of pickups) {
    p.g.rotation.y = t * 1.9;
    p.g.position.y = p.y + 0.68 + Math.sin(t * 3 + p.z) * 0.14;
  }
  const focus = action
    ? THREE.MathUtils.smoothstep(action.progress, 0, 0.32) *
      (1 - THREE.MathUtils.smoothstep(action.progress, 0.72, 1))
    : 0;
  const angle = yaw + (action?.angle ?? 0) * focus;
  const camDist = lerp(
      innerWidth < 750 ? 5.7 : 6.1,
      innerWidth < 750 ? 2.42 : 2.05,
      focus,
    ),
    offset = new THREE.Vector3(
      Math.sin(angle) * camDist,
      lerp(1.8 + pitch * camDist, 1.64, focus),
      Math.cos(angle) * camDist,
    );
  let target = player.position.clone().add(offset);
  target.y = Math.max(target.y, height(target.x, target.z) + 1.5);
  if (!viewInit) {
    camera.position.copy(target);
    viewInit = true;
  } else camera.position.lerp(target, 1 - Math.pow(0.0003, dt));
  camera.lookAt(
    player.position.x - Math.sin(angle) * 3.5 * (1 - focus),
    player.position.y + lerp(2.05, 1.48, focus),
    player.position.z - Math.cos(angle) * 3.5 * (1 - focus),
  );
  sun.position.set(state.x - 25, y + 45, state.z + 26);
  sun.target.position.set(state.x, y, state.z);
  let fogTarget =
    weatherEvent === "fog" ? 0.019 : weatherEvent === "rain" ? 0.009 : 0.0048;
  scene.fog.density = lerp(scene.fog.density, fogTarget, 0.02);
  rain.visible = weatherEvent === "rain";
  if (rain.visible) {
    for (let i = 0; i < rainN; i++) {
      const j = i * 6,
        rx = state.x + Math.sin(i * 23.41) * 20,
        rz = state.z + Math.cos(i * 51.3) * 20,
        ry = y + ((((i * 0.139 - t * 11) % 18) + 18) % 18);
      rainArr.set([rx, ry, rz, rx - 0.13, ry - 0.7, rz], j);
    }
    rainGeom.attributes.position.needsUpdate = true;
  }
  let evening = clamp(state.elapsed / 350, 0, 0.7);
  hemi.intensity = 2 - evening * 0.6;
  sun.intensity = weatherEvent === "rain" ? 1.25 : 2.6 - evening;
  scene.background.set(
    weatherEvent === "rain"
      ? 0x90a8b0
      : weatherEvent === "fog"
        ? 0xb9d6cf
        : 0xa8d8e0,
  );
  $("weather").textContent =
    weatherEvent === "fog"
      ? "迷霧"
      : weatherEvent === "rain"
        ? "陣雨"
        : evening > 0.5
          ? "黃昏"
          : "晴朗";
  fire.scale.y = 1 + Math.sin(t * 17) * 0.15;
  let hint =
    Math.abs(state.z - campZ) < 9 && Math.abs(state.x - pathX(campZ)) < 12
      ? "E · 營地休息"
      : Math.hypot(state.x - summitX, state.z - summitZ) < 7
        ? "E · 登頂紀念"
        : "";
  const near = trail.near(state);
  if (near)
    hint = state.filling
      ? "正在取水 " + Math.min(100, Math.floor(state.fill * 50)) + "%"
      : "E · " + stops[state.task].verb;
  if (action) hint = "";
  $("timing").hidden = !(playing && near && state.task === 0 && !action);
  if (!$("timing").hidden)
    $("needle").style.left = align(state.elapsed) * 100 + "%";
  $("interactHint").textContent = hint;
  $("interactHint").style.display = hint && playing ? "block" : "none";
  if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0) $("toast").style.opacity = 0;
  }
  hudTimer += dt;
  if (hudTimer > 0.12) {
    hud();
    hudTimer = 0;
  }
  camera.updateMatrixWorld();
  team.frame(dt);
  forest.frame(now);
  showMedal(now);
  sound.frame(dt, {
    playing,
    stage: state.stage,
    weather: weatherEvent,
    moving,
    run,
  });
  renderer.render(scene, camera);
}
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
show("start");
if (team.invited()) team.showParty();
hud();
requestAnimationFrame(loop);
