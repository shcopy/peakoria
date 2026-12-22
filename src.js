import { rules, score, earn } from "./scoring.js";
import { createBook, clock, BADGES } from "./book.js";
import { sendResult } from "./cloud-board.js";
import { ROUTE as ROUTE_ID } from "./route.js";
import { renderBook } from "./book-ui.js";
import { heroPicker } from "./hero-ui.js";
import { heroes, heroName } from "./heroes.js";
import { createPhotoMode } from "./camera-mode.js";
import { show as reveal } from "./cull.js";
import { crystals } from "./environs.js";
import { createEnvirons } from "./environs.js";
import { createSolids } from "./solids.js";
import { createInspector, describe, pick } from "./inspect.js";
import { vents } from "./world.js";
import { createHazardWalk, kinds } from "./hazards.js";
import { createHazardView } from "./hazard-view.js";
import {
  stages,
  zones,
  zoneAt,
  tintAt,
  weathers,
  entryWeather,
  nextWeather,
  terrainSpeed,
  glide,
  gust,
  CAMPS,
  SUMMIT,
  START,
  ROUTE,
  edges,
  pathX,
  bridges,
  onBridge,
  badges as badgeSpots,
  carrySave,
  ventAhead,
  passedLava,
  FORK,
  forkAt,
  forkOffset,
  branchX,
  trackGap,
  onBranch,
  trackX,
  forkStops,
  storeKey,
  MOUNTAIN,
  forageSpots,
  PEN,
  PEN_SPOT,
  FOREST_END,
} from "./world.js";
import { createForest } from "./forest.js";
import { createSocial } from "./social-ui.js";
import { createRace, clockText } from "./race-ui.js";
import { lakeDepth } from "./race.js";
import { scarcest, WILD_NAMES } from "./social.js";
import {
  SUPPLIES,
  replenish,
  tryTask,
  completed,
  QUESTS,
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
    zoneAt,
    zones,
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
const SLOPE = MOUNTAIN.slope ?? 0.19,
  RACE = !!MOUNTAIN.race;
const base = (z) =>
  Math.max(0, (160 - z) * SLOPE) +
  (RACE ? 0.6 : 2) * Math.sin((160 - z) * 0.033);
function height(x, z) {
  if (RACE) {
    const lake = lakeDepth(x, z, pathX(z), MOUNTAIN.legs, START);
    if (lake) return dry(x, z) - lake;
  }
  return dry(x, z);
}
function dry(x, z) {
  let d = trackGap(x, z);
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
moss.repeat.set(45, 334);
const soil = mat(0x527b54, {
  vertexColors: true,
  map: moss,
  flatShading: false,
});
// The plane reaches past both ends, so the ridges always stand on it.
const LOW = 230,
  HIGH = SUMMIT - 90,
  ROWS = 840,
  COLS = 140;
const ground = new THREE.PlaneGeometry(230, LOW - HIGH, COLS, ROWS);
ground.rotateX(-Math.PI / 2);
ground.translate(0, 0, (LOW + HIGH) / 2);
const pos = ground.attributes.position;
const colors = [];
// Dry golden grass on the savanna, fading into green toward the rainforest.
function savannaGrass(z, grass) {
  const k = Math.min(1, (z - (MOUNTAIN.savanna - 10)) / 20);
  return grass.map((c, i) => c * (1 - k) + c * [1.55, 1.25, 0.6][i] * k);
}
const green = new THREE.Color(),
  palette = ["#507c4c", "#5a8851", "#648e56", "#72965a", "#47764f"];
for (let i = 0; i < pos.count; i++) {
  let x = pos.getX(i),
    z = pos.getZ(i);
  pos.setY(i, height(x, z));
  green.set(palette[Math.floor(rand() * palette.length)]);
  const grass = [0.74 + green.r, 0.52 + green.g, 0.48 + green.b];
  const shade = 0.92 + rand() * 0.16;
  colors.push(
    ...(MOUNTAIN.savanna !== undefined && z > MOUNTAIN.savanna - 10
      ? savannaGrass(z, grass)
      : z > FOREST_END + 8
        ? grass
        : tintAt(z, grass).map((c) => c * shade)),
  );
}
ground.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
ground.computeVertexNormals();
soil.color.set(0xffffff);
// Only the stretch around the hiker is drawn. Normals come from the whole slope.
const stretches = [];
const keep = (object, from, to) => stretches.push({ object, from, to });
const BAND = 42;
const band = [];
for (let r = 0; r < BAND; r++)
  for (let c = 0; c < COLS; c++) {
    const a = r * (COLS + 1) + c,
      b = a + COLS + 1;
    band.push(a, b, a + 1, b, b + 1, a + 1);
  }
for (let r = 0; r < ROWS; r += BAND) {
  const part = new THREE.BufferGeometry(),
    first = r * (COLS + 1),
    count = (BAND + 1) * (COLS + 1);
  for (const name of ["position", "normal", "uv", "color"]) {
    const { array, itemSize } = ground.attributes[name];
    part.setAttribute(
      name,
      new THREE.BufferAttribute(
        array.slice(first * itemSize, (first + count) * itemSize),
        itemSize,
      ),
    );
  }
  part.setIndex(band);
  const step = (LOW - HIGH) / ROWS;
  // Row zero of a rotated plane is its far, uphill end.
  keep(
    mesh(part, soil, 0, 0, 0, scene, false),
    HIGH + (r + BAND) * step,
    HIGH + r * step,
  );
}
const ROUTE_STEPS = (180 - SUMMIT + 10) * 2,
  TREES = 2500;
const pathTint = {
  snow: [1.5, 1.9, 3.4],
  lava: [0.5, 0.4, 0.5],
  star: [0.8, 0.85, 2.2],
};
// Lays a strip of trail from z0 down to z1 along the given centre line.
function ribbon(centre, z0, z1) {
  const routeC = [],
    routeV = [],
    routeI = [],
    coordinates = [],
    steps = Math.round((z0 - z1) * 2);
  for (let i = 0; i <= steps; i++) {
    const z = z0 - i * 0.5,
      x = centre(z),
      w = 2.3 + Math.sin(z * 0.1) * 0.25;
    for (let side of [-1, 1]) {
      routeC.push(...(pathTint[zoneAt(z)] ?? [1, 1, 1]));
      routeV.push(x + side * w, height(x + side * w, z) + 0.07, z);
    }
    if (i < steps) {
      const a = i * 2;
      routeI.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    coordinates.push(0, i / 9, 1, i / 9);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.Float32BufferAttribute(routeV, 3));
  pg.setAttribute("color", new THREE.Float32BufferAttribute(routeC, 3));
  pg.setIndex(routeI);
  pg.setAttribute("uv", new THREE.Float32BufferAttribute(coordinates, 2));
  pg.computeVertexNormals();
  return mesh(
    pg,
    mat(0xffffff, {
      map: texture(true),
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
    0,
    0,
    0,
    scene,
    false,
  );
}
ribbon(pathX, 180, 180 - ROUTE_STEPS * 0.5);
// The side track sits a touch higher where it meets the trail, so the two never flicker.
if (!FORK.none)
  ribbon((z) => branchX(z), FORK.from - 4, FORK.to + 4).position.y = 0.012;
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
  return im;
}
// Splits scattered things into stretches of trail, so distant ones are skipped.
const REACH = 85;
function scatter(data, build) {
  const groups = new Map();
  for (const v of data) {
    const k = Math.floor(v[2] / REACH);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(v);
  }
  for (const [k, list] of groups)
    for (const object of [build(list)].flat()) {
      scene.add(object);
      keep(object, (k + 1) * REACH, k * REACH);
    }
}
function showStretches(z) {
  // Further ahead than behind, where the camera rarely looks.
  for (const { object, from, to } of stretches)
    reveal(object, from > z - 190 && to < z + 120);
}
const solids = createSolids(trackGap);
const inPen = (x, z) =>
  Math.abs(z - PEN_SPOT.z) < 11 &&
  x > pathX(PEN_SPOT.z) + PEN_SPOT.side - 4 &&
  x < pathX(PEN_SPOT.z) + PEN_SPOT.side + 8;
const trunks = [],
  rocks = [],
  grasses = [],
  flowers = [];
for (let i = 0; i < TREES; i++) {
  const z = START + 17 - rand() * (START + 12 - FOREST_END),
    x = (rand() - 0.5) * 186;
  let d = trackGap(x, z);
  // Open savanna and the rescue paddock have no pines.
  if (inPen(x, z) || (MOUNTAIN.savanna !== undefined && z > MOUNTAIN.savanna))
    continue;
  if (d < 5 || (CAMPS.some((c) => Math.abs(z - c.z) < 7) && d < 14)) continue;
  let y = height(x, z),
    s = 0.55 + rand() * 1.65;
  trunks.push([x, y + s * 1.25, z, 0.22 * s, 2.5 * s, 0.22 * s, 0]);
  solids.add(x, z, 0.1 + 0.28 * s);
  rand();
  rand();
}
for (let i = 0; i < 1300; i++) {
  let z = START + 15 - rand() * (START + 5 - FOREST_END),
    x = pathX(z) + (rand() < 0.5 ? -1 : 1) * (2.85 + rand() * 25),
    y = height(x, z),
    s = 0.13 + rand() * 0.85;
  if (trackGap(x, z) < 2.8 || inPen(x, z)) continue;
  if (s > 0.38) solids.add(x, z, s * 1.1, { top: s * 0.95 });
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
for (let i = 0; i < 1500; i++) {
  const z = FOREST_END + 8 - rand() * (FOREST_END + 60 - SUMMIT),
    x = pathX(z) + (rand() - 0.5) * 120,
    d = trackGap(x, z),
    s = 0.5 + rand() * 1.2,
    zone = zoneAt(z);
  if (d < 6 || zone === "lava" || zone === "bridge") continue;
  if (MOUNTAIN.bareSnow && zone === "snow") continue;
  if (zone === "star" && (d < 14 || i % 3)) continue;
  trunks.push([x, height(x, z) + s * 1.25, z, 0.22 * s, 2.5 * s, 0.22 * s, 0]);
  solids.add(x, z, 0.1 + 0.28 * s);
}
// Flat-topped acacias dot the savanna.
if (MOUNTAIN.savanna !== undefined) {
  const bark = mat(0x5a4330),
    leaves = mat(0x6f7f3a);
  for (let i = 0; i < 40; i++) {
    const z = START + 15 - rand() * (START + 15 - MOUNTAIN.savanna),
      side = rand() < 0.5 ? -1 : 1,
      x = pathX(z) + side * (7 + rand() * 40);
    if (trackGap(x, z) < 6 || inPen(x, z)) continue;
    const y = height(x, z),
      s = 0.8 + rand() * 0.7;
    const trunk = mesh(
      new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 2.6 * s, 6),
      bark,
      x,
      y + 1.3 * s,
      z,
    );
    trunk.rotation.z = (rand() - 0.5) * 0.3;
    const crown = mesh(
      new THREE.SphereGeometry(1.8 * s, 10, 6),
      leaves,
      x,
      y + 2.8 * s,
      z,
    );
    crown.scale.y = 0.28;
    solids.add(x, z, 0.25 * s);
  }
}
const stone = {
  snow: "#dfeaf0",
  lava: "#3a2f31",
  bridge: "#8b93a3",
  star: "#5a6094",
};
for (let i = 0; i < 1250; i++) {
  const z = FOREST_END + 14 - rand() * (FOREST_END + 65 - SUMMIT),
    x = pathX(z) + (rand() < 0.5 ? -1 : 1) * (2.95 + rand() * 25),
    s = 0.15 + rand() * 1.1;
  if (trackGap(x, z) < 2.9) continue;
  if (s > 0.38) solids.add(x, z, s * 1.1, { top: s * 0.95 });
  rocks.push([
    x,
    height(x, z) + s * 0.25,
    z,
    s * 1.5,
    s,
    s * 1.2,
    rand() * 6.28,
    stone[zoneAt(z)] ?? "#819087",
  ]);
}
const images = [fir(0), fir(1), fir(2)];
let mountains = null;
if (!renderer.isSoftware) {
  scatter(trunks, woodland(images));
  mountains = ridges(scene);
  const bark = new THREE.CylinderGeometry(0.57, 0.88, 1, 7),
    brown = mat(0x634833);
  scatter(trunks, (list) => instances(bark, brown, list));
}
for (const [geo, material, data] of [
  [new THREE.DodecahedronGeometry(1, 0), mat(0xffffff), rocks],
  [new THREE.ConeGeometry(1, 1, 4), mat(0x7a9d59), grasses],
  [new THREE.IcosahedronGeometry(1, 0), mat(0xffffff), flowers],
])
  scatter(data, (list) => instances(geo, material, list));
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
  solids.add(x, z, 0.15);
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
stages.forEach((s) => sign(s.z, s.name));
for (let z = 150; z > SUMMIT; z -= 16) {
  let x = pathX(z) + 2.65,
    y = height(x, z);
  cube(0.13, 1.1, 0.13, darkWood, x, y + 0.55, z);
  cube(0.25, 0.3, 0.25, gold, x, y + 1.15, z);
  solids.add(x, z, 0.12);
}
function cabin(z, x) {
  solids.box(x, z, 3, 2.5);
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
// Every camp has a cabin, two tents and a fire.
const fires = [];
CAMPS.forEach(({ z, color }) => {
  cabin(z - 3, pathX(z - 3) - 7);
  const x = pathX(z) + 5,
    y = height(x, z);
  solids.add(x, z, 1.45);
  solids.add(x, z + 3, 0.95);
  solids.add(x + 3.4, z - 1.5, 1.25);
  mesh(new THREE.ConeGeometry(1.9, 2.5, 3), mat(color), x, y + 1.2, z);
  mesh(
    new THREE.ConeGeometry(1.6, 2.1, 4),
    white,
    x + 3.4,
    height(x + 3.4, z - 1.5) + 1,
    z - 1.5,
  );
  for (let a = 0; a < 6.28; a += 0.78)
    mesh(
      new THREE.DodecahedronGeometry(0.25, 0),
      mat(0x8a8c7f),
      x + Math.cos(a) * 0.8,
      y + 0.2,
      z + 3 + Math.sin(a) * 0.8,
    );
  fires.push(
    mesh(
      new THREE.ConeGeometry(0.52, 1.1, 6),
      mat(0xffa338, { emissive: 0xff761d, emissiveIntensity: 1 }),
      x,
      y + 0.65,
      z + 3,
    ),
  );
});
for (let z = bridges[0][0]; z >= bridges[0][1]; z -= 0.55) {
  const x = pathX(z),
    y = height(x, z) + 0.24;
  cube(4.65, 0.16, 0.51, wood, x, y, z);
  if (Math.round((bridges[0][0] - z) / 0.55) % 4 === 0) {
    for (let side of [-1, 1]) {
      cube(0.16, 1.1, 0.16, darkWood, x + side * 2.25, y + 0.6, z);
      solids.add(x + side * 2.25, z, 0.1);
    }
  }
}
const wz = (bridges[0][0] + bridges[0][1]) / 2,
  wx = pathX(wz) - 8,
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
// The rescue station: a fenced paddock beside the trailhead for animals far from home.
if (PEN.length) {
  const zc = PEN_SPOT.z,
    x0 = pathX(zc) + PEN_SPOT.side - 2,
    x1 = x0 + 8.5,
    z0 = zc - 9,
    z1 = zc + 9;
  const post = (x, z) => {
    cube(0.16, 1.3, 0.16, darkWood, x, height(x, z) + 0.65, z);
  };
  for (let z = z0; z <= z1 + 0.01; z += 2) {
    post(x0, z);
    post(x1, z);
  }
  for (let x = x0; x <= x1 + 0.01; x += 2.125) {
    post(x, z0);
    post(x, z1);
  }
  for (const y of [0.55, 1.05]) {
    for (const x of [x0, x1])
      cube(0.08, 0.08, z1 - z0, wood, x, height(x, zc) + y, zc);
    for (const z of [z0, z1])
      cube(x1 - x0, 0.08, 0.08, wood, (x0 + x1) / 2, height(x0, z) + y, z);
  }
  // The fence keeps hikers out; they feed over the rail.
  solids.box(x0, zc, 0.12, 9);
  solids.box(x1, zc, 0.12, 9);
  solids.box((x0 + x1) / 2, z0, 4.25, 0.12);
  solids.box((x0 + x1) / 2, z1, 4.25, 0.12);
  // A shelter roof and a water trough.
  const sx = x1 - 1.6,
    sy = height(sx, z0 + 2);
  for (const [dx, dz] of [
    [-1, -1.2],
    [1, -1.2],
    [-1, 1.2],
    [1, 1.2],
  ])
    cube(0.14, 2.2, 0.14, darkWood, sx + dx, sy + 1.1, z0 + 2 + dz);
  cube(2.6, 0.14, 3, roof, sx, sy + 2.25, z0 + 2);
  cube(
    0.7,
    0.35,
    2.2,
    darkWood,
    x0 + 1.2,
    height(x0 + 1.2, z1 - 2) + 0.2,
    z1 - 2,
  );
  mesh(
    new THREE.BoxGeometry(0.55, 0.05, 2),
    mat(0x5bb6d6, { roughness: 0.2 }),
    x0 + 1.2,
    height(x0 + 1.2, z1 - 2) + 0.38,
    z1 - 2,
    scene,
    false,
  );
  // The sign faces the trail.
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 96;
  const g = c.getContext("2d");
  g.fillStyle = "#3f6b45";
  g.fillRect(0, 0, 320, 96);
  g.font = "bold 34px sans-serif";
  g.fillStyle = "#fff4c9";
  g.textAlign = "center";
  g.fillText("野生動物救援站", 160, 44);
  g.font = "20px sans-serif";
  g.fillText(
    PEN.length > 1 ? "遠方來的動物暫住這裡" : "無尾熊暫住這裡",
    160,
    78,
  );
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sxn = x0 - 0.6,
    syn = height(sxn, z1 + 1);
  cube(0.14, 1.9, 0.14, darkWood, sxn, syn + 0.95, z1 + 1);
  const board = mesh(
    new THREE.BoxGeometry(2.2, 0.66, 0.08),
    new THREE.MeshStandardMaterial({ map: tex }),
    sxn,
    syn + 1.75,
    z1 + 1,
  );
  board.rotation.y = -Math.PI / 2 + 0.35;
  solids.add(sxn, z1 + 1, 0.12);
}
// The fork: a post at each end, a spring and a lookout along the side track.
const forkSide = FORK.side < 0 ? "左" : "右",
  otherSide = FORK.side < 0 ? "右" : "左";
function forkPost(z, lines) {
  const x = pathX(z) - FORK.side * 3.2,
    y = height(x, z);
  cube(0.2, 2.4, 0.2, darkWood, x, y + 1.2, z);
  solids.add(x, z, 0.15);
  lines.forEach((text, i) => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = i ? "#5c7a52" : "#8b633f";
    ctx.fillRect(0, 0, 256, 64);
    ctx.font = "bold 30px sans-serif";
    ctx.fillStyle = "#fff4c9";
    ctx.textAlign = "center";
    ctx.fillText(text, 128, 43);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = mesh(
      new THREE.BoxGeometry(1.9, 0.48, 0.08),
      new THREE.MeshStandardMaterial({ map: tex }),
      x,
      y + 2.05 - i * 0.58,
      z,
    );
    board.rotation.y = (i ? 1 : -1) * FORK.side * 0.25;
  });
}
if (!FORK.none)
  forkPost(FORK.from + 3, [
    otherSide + "：" + FORK.main,
    forkSide + "：" + FORK.branch,
  ]);
const forkSpots = (FORK.none ? [] : forkStops).map(({ kind, x, z }) => {
  const y = height(x, z);
  if (kind === "spring") {
    // A stone basin fed by a bamboo spout.
    const bx = x + 1 * 0.9;
    const rim = mesh(
      new THREE.TorusGeometry(1.15, 0.28, 8, 20),
      mat(0x8d978c),
      bx,
      y + 0.32,
      z,
    );
    rim.rotation.x = Math.PI / 2;
    mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 0.1, 20),
      mat(0x57c6ea, {
        roughness: 0.1,
        emissive: 0x2a86a8,
        emissiveIntensity: 0.5,
      }),
      bx,
      y + 0.42,
      z,
      scene,
      false,
    );
    const spout = mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 1.4, 8),
      mat(0x8fae4e),
      bx + 1 * 1.3,
      y + 1.05,
      z,
    );
    spout.rotation.z = 1 * 1.1;
    mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6),
      mat(0xa6e4f5, { transparent: true, opacity: 0.8 }),
      bx + 1 * 0.65,
      y + 0.72,
      z,
      scene,
      false,
    );
    mesh(
      new THREE.DodecahedronGeometry(0.75),
      mat(0x7c8a80),
      bx + 1 * 2,
      y + 0.4,
      z - 0.3,
    );
    solids.add(bx, z, 1.2);
  } else {
    // A raised deck with a rail and a telescope facing the sea of clouds.
    const cx = x + 1.6;
    cube(2.8, 0.2, 2.8, wood, cx, y + 0.9, z);
    for (const [ox, oz] of [
      [-1.3, -1.3],
      [1.3, -1.3],
      [-1.3, 1.3],
      [1.3, 1.3],
    ])
      cube(0.18, 1.9, 0.18, darkWood, cx + ox, y + 0.95, z + oz);
    for (const oz of [-1.3, 1.3])
      cube(2.8, 0.12, 0.12, darkWood, cx, y + 1.75, z + oz);
    cube(0.12, 0.12, 2.8, darkWood, cx + 1.3, y + 1.75, z);
    cube(0.14, 0.9, 0.14, darkWood, cx + 0.6, y + 1.45, z - 0.4);
    const scope = mesh(
      new THREE.CylinderGeometry(0.12, 0.17, 0.7, 10),
      gold,
      cx + 0.6,
      y + 1.95,
      z - 0.4,
    );
    scope.rotation.x = 1.2;
    solids.box(cx, z, 1.4, 1.4);
  }
  return { kind, x, z };
});
// The sign at the far end shows where the two tracks meet again.
if (!FORK.none)
  forkPost(FORK.to - 3, [
    "山徑會合點",
    "繼續往" + stages.find((s) => s.z < FORK.to)?.name,
  ]);
const FORK_TEXT = {
  spring: ["E · 山泉取水", "裝滿山泉！水分補滿並多一瓶水"],
  lookout: ["E · 觀景台遠眺", "眼前一片雲海，心情大好！體力 +30"],
};
const forkSpot = () =>
  forkSpots.find(
    (f) =>
      Math.hypot(state.x - f.x, state.z - f.z) < 3.4 &&
      !state.forkUsed?.includes(f.kind),
  );
function useForkSpot(f) {
  state.forkUsed = [...(state.forkUsed ?? []), f.kind];
  if (f.kind === "spring") {
    state.water = 100;
    state.bottles += 1;
  } else state.st = Math.min(100, state.st + 30);
  sound.cue("rest");
  tell(FORK_TEXT[f.kind][1]);
  save();
}
const forkCard = document.createElement("div");
forkCard.id = "forkPick";
forkCard.hidden = true;
forkCard.innerHTML =
  "<b>前方岔路</b><button data-b='0'><span></span><small></small></button><button data-b='1'><span></span><small></small></button>";
document.body.append(forkCard);
const [mainBtn, branchBtn] = forkCard.querySelectorAll("button");
mainBtn.querySelector("span").textContent = otherSide + "・" + FORK.main;
mainBtn.querySelector("small").textContent = FORK.mainNote;
branchBtn.querySelector("span").textContent = forkSide + "・" + FORK.branch;
branchBtn.querySelector("small").textContent = FORK.branchNote;
// The button for the left-hand track sits on the left.
if (FORK.side < 0) forkCard.insertBefore(branchBtn, mainBtn);
forkCard.onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  state.branch = b.dataset.b === "1";
  state.forkPicked = true;
  forkCard.hidden = true;
  tell(
    "走" +
      (state.branch
        ? forkSide + "邊的" + FORK.branch
        : otherSide + "邊的" + FORK.main) +
      (auto ? "，沿路走會帶你過去" : ""),
  );
};
// Shows the choice before the fork, and follows the hiker's own feet inside it.
function forkStep() {
  if (FORK.none) return;
  const ahead = state.z < FORK.from + 32 && state.z > FORK.from - 3;
  forkCard.hidden = !(playing && ahead && !state.forkPicked && !modal);
  if (forkAt(state.z) && Math.abs(forkOffset(state.z)) > 6)
    state.branch = onBranch(state.x, state.z);
}
// Wild food for meat eaters: fishing spots, insect logs and frog ponds.
const FORAGE = {
  fish: {
    verb: "釣魚",
    icon: "🎣",
    got: "釣到兩條小魚！",
    item: "小魚",
    tool: "rod",
  },
  bugs: {
    verb: "翻倒木找昆蟲",
    icon: "🪲",
    got: "找到兩份昆蟲！",
    item: "昆蟲",
    tool: "box",
  },
  frogs: {
    verb: "撈青蛙",
    icon: "🐸",
    got: "撈到兩隻青蛙！",
    item: "青蛙",
    tool: "net",
  },
};
// Tools for wild food, bought with badges or given by hikers you help.
const TOOLS = {
  rod: { name: "釣竿", icon: "🎣", price: 2 },
  box: { name: "捕蟲盒", icon: "🫙", price: 1 },
  net: { name: "撈網", icon: "🥅", price: 1 },
};
const hasTool = (k) => !!state.tools?.[k];
function giveTool(k) {
  state.tools = { ...(state.tools ?? {}), [k]: true };
}
const REGROW = 45;
const forage = forageSpots.map((f) => {
  const x = pathX(f.z) + f.side,
    y = height(x, f.z),
    g = new THREE.Group(),
    out = Math.sign(f.side);
  g.position.set(x + out * 1.2, y, f.z);
  scene.add(g);
  const ready = new THREE.Group();
  g.add(ready);
  if (f.kind === "bugs") {
    const log = mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 2.6, 9),
      mat(0x6a4a2c),
      0,
      0.3,
      0,
      g,
    );
    log.rotation.z = Math.PI / 2;
    log.rotation.y = 0.5;
    for (const [dx, h] of [
      [-0.6, 0.22],
      [0.4, 0.16],
    ])
      mesh(
        new THREE.ConeGeometry(0.16, h, 7),
        mat(0xd9a070),
        dx,
        0.62 + h / 2,
        0.15,
        g,
      );
    for (let i = 0; i < 3; i++)
      mesh(
        new THREE.SphereGeometry(0.06, 6, 4),
        mat(0x2c1c10),
        -0.5 + i * 0.45,
        0.08,
        0.4,
        ready,
      );
  } else {
    const ice = f.place === "冰洞",
      pool = mesh(
        new THREE.CylinderGeometry(
          ice ? 0.75 : 1.2,
          ice ? 0.75 : 1.2,
          0.08,
          18,
        ),
        mat(ice ? 0x1f5f86 : 0x4b9ab0, { roughness: 0.15 }),
        0,
        0.06,
        0,
        g,
        false,
      );
    pool.scale.z = 0.8;
    if (ice) {
      const rim = mesh(
        new THREE.TorusGeometry(0.8, 0.12, 6, 16),
        mat(0xeaf4fa),
        0,
        0.08,
        0,
        g,
      );
      rim.rotation.x = Math.PI / 2;
    }
    if (f.kind === "fish") {
      // A rod on a stick, ready for anyone who passes.
      cube(0.07, 1.1, 0.07, darkWood, -out * 0.9, 0.55, 0.6, g);
      const rod = cube(0.04, 0.04, 1.6, darkWood, -out * 0.5, 1.05, 0.1, g);
      rod.rotation.x = -0.4;
      mesh(
        new THREE.SphereGeometry(0.07, 6, 4),
        mat(0xe24a3a),
        0,
        0.12,
        -0.2,
        ready,
      );
    } else {
      mesh(
        new THREE.CylinderGeometry(0.3, 0.3, 0.03, 10),
        mat(0x3f8f3a),
        0.4,
        0.11,
        0.2,
        g,
      );
      const frog = new THREE.Group();
      frog.position.set(0.4, 0.16, 0.2);
      ready.add(frog);
      mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0x5fae3c), 0, 0, 0, frog);
      for (const z of [-0.05, 0.05])
        mesh(
          new THREE.SphereGeometry(0.035, 6, 4),
          mat(0xf4f4e8),
          0.07,
          0.07,
          z,
          frog,
        );
    }
  }
  solids.add(x + out * 1.2, f.z, f.kind === "bugs" ? 0.5 : 0.3);
  return { ...f, x, ready, label: null };
});
const forageNear = () =>
  forage.find((f) => Math.hypot(state.x - f.x, state.z - f.z) < 3.4);
const forageWait = (f) =>
  Math.max(
    0,
    Math.ceil((state.forage?.[f.id] ?? -1e9) + REGROW - state.elapsed),
  );
let catching = null;
function gatherWild(f) {
  const need = FORAGE[f.kind].tool,
    tool = TOOLS[need];
  if (!hasTool(need))
    return tell(
      "需要" +
        tool.icon +
        tool.name +
        "才能" +
        FORAGE[f.kind].verb +
        "。到營地或登山口山屋的小賣部用徽章換，幫助山友也可能拿到",
    );
  const wait = forageWait(f);
  if (wait > 0)
    return tell(FORAGE[f.kind].icon + " 還要等 " + wait + " 秒才會再有");
  if (catching) return;
  // Face the water or the log and go through the motions before the catch lands.
  stopAuto();
  player.rotation.y = Math.atan2(state.x - f.x, state.z - f.z);
  catching = { f, t: 0 };
  sound.cue(f.kind === "fish" ? "throw" : "gather");
}
function catchStep(dt) {
  if (!catching) return player.userData.catchWild(null, 0);
  catching.t = Math.min(1, catching.t + dt / 2.4);
  player.userData.catchWild(catching.f.kind, catching.t);
  if (catching.t < 1) return;
  const f = catching.f;
  catching = null;
  player.userData.catchWild(null, 0);
  state.forage = { ...(state.forage ?? {}), [f.id]: state.elapsed };
  state[f.kind] = (state[f.kind] ?? 0) + 2;
  sound.cue("pickup");
  forest.popup(FORAGE[f.kind].item + " +2", "gain");
  tell(FORAGE[f.kind].icon + " " + FORAGE[f.kind].got + "可以餵給肉食動物");
  save();
}
// Shows what each nearby spot offers, like the fruit bushes do.
function forageFrame() {
  for (const f of forage) {
    const d = Math.hypot(state.x - f.x, state.z - f.z),
      wait = forageWait(f);
    f.ready.visible = wait <= 0;
    f.label ??= forest.label();
    if (!playing || d > 14) {
      f.label.hidden = true;
      continue;
    }
    f.label.className = wait > 0 ? "" : "ripe";
    forest.mark(
      f.label,
      { position: new THREE.Vector3(f.x, height(f.x, f.z), f.z) },
      1.2,
      wait > 0
        ? "⏳ " + f.place + " " + wait + " 秒"
        : FORAGE[f.kind].icon +
            " 可" +
            FORAGE[f.kind].verb +
            (d > 4 ? " · " + Math.ceil(d) + " m" : "！"),
    );
  }
}
// The furthest stage reached on this mountain, for picking where to start.
const REACH_KEY = storeKey("peakoria-reach-v1");
function reached() {
  try {
    return Math.max(0, Number(localStorage.getItem(REACH_KEY)) || 0);
  } catch {
    return 0;
  }
}
function reachStage(i) {
  if (i <= reached()) return;
  try {
    localStorage.setItem(REACH_KEY, String(i));
  } catch {}
}
const summitZ = SUMMIT,
  summitX = pathX(summitZ),
  summitY = height(summitX, summitZ),
  // The peak stays at about 2,186 m, however long the trail is.
  GATE = MOUNTAIN.gate ?? 320,
  climbScale = ((MOUNTAIN.top ?? 2186) - GATE) / summitY;
// The summit stone; the race has a finish arch instead.
if (!RACE) {
  solids.box(summitX, summitZ, 1.2, 1.2);
  solids.add(summitX + 2, summitZ, 0.08);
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
}
let look = { color: 0, hero: 0, sex: 2 };
try {
  const kept = JSON.parse(localStorage.getItem("peakoria-look"));
  if (heroes[kept?.hero]) look.hero = kept.hero;
  if ([0, 1, 2].includes(kept?.sex)) look.sex = kept.sex;
  if (Number.isInteger(kept?.color) && kept.color >= 0 && kept.color < 5)
    look.color = kept.color;
} catch {}
let player = hiker(look.color, look.hero, look.sex);
scene.add(player);
function setPlayer() {
  try {
    localStorage.setItem("peakoria-look", JSON.stringify(look));
  } catch {}
  const next = hiker(look.color, look.hero, look.sex);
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
for (const z of badgeSpots) {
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
trail.points.forEach(({ x, z }, i) =>
  solids.add(
    x,
    z + (i === 1 ? 0.35 : 0),
    [0.12, 0.75, 0.55, 0.08, 0.3, 0.6, 0.2, 0.6][i],
    i === 2 ? { when: () => state.task < 3 } : {},
  ),
);
const environs = createEnvirons(scene, pathX, height, cube, mat, solids);
const slide = { x: 0, z: 0 };
// Sweat drops and breath puffs around the hiker's head.
const drops = [],
  sweatMat = new THREE.MeshBasicMaterial({
    color: 0x9fe3ff,
    transparent: true,
    opacity: 0.9,
  }),
  breathMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  }),
  dropGeo = new THREE.SphereGeometry(0.075, 6, 5),
  puffGeo = new THREE.SphereGeometry(0.17, 8, 6);
let sweatT = 0,
  breathT = 0,
  panted = false;
function effort(dt, level, zone) {
  const head = player.position.clone();
  head.y += 1.95 * player.scale.y;
  const ahead = new THREE.Vector3(
    -Math.sin(player.rotation.y),
    0,
    -Math.cos(player.rotation.y),
  );
  sweatT -= dt;
  if (level > 0.15 && sweatT <= 0 && playing) {
    sweatT = 0.5 - 0.38 * level;
    const side = Math.random() < 0.5 ? -1 : 1,
      m = new THREE.Mesh(dropGeo, sweatMat.clone());
    m.scale.set(1, 1.5, 1);
    m.position
      .copy(head)
      .add(
        new THREE.Vector3(
          Math.cos(player.rotation.y) * 0.17 * side,
          0.05,
          -Math.sin(player.rotation.y) * 0.17 * side,
        ),
      );
    scene.add(m);
    drops.push({
      m,
      v: new THREE.Vector3(side * 0.3, 0.6, 0),
      age: 0,
      life: 0.9,
    });
  }
  breathT -= dt;
  const cold = zone === "snow" || zone === "star" || weatherEvent === "snow";
  if (level > 0 && cold && breathT <= 0 && playing) {
    breathT = 0.75 - 0.45 * level;
    const m = new THREE.Mesh(puffGeo, breathMat.clone());
    m.position.copy(head).addScaledVector(ahead, 0.35).y -= 0.1;
    scene.add(m);
    drops.push({
      m,
      v: ahead.clone().multiplyScalar(0.5),
      age: 0,
      life: 1.1,
      puff: true,
    });
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    if (d.puff) {
      d.m.scale.setScalar(1 + d.age * 2.4);
      d.v.y = 0.25;
    } else d.v.y -= 6 * dt;
    d.m.position.addScaledVector(d.v, dt);
    d.m.material.opacity = (d.puff ? 0.55 : 0.9) * (1 - d.age / d.life);
    if (d.age >= d.life) {
      scene.remove(d.m);
      d.m.material.dispose();
      drops.splice(i, 1);
    }
  }
  // A word the first time the hiker runs short of breath.
  if (state.st < 25 && !panted && playing) {
    panted = true;
    forest.popup("😮‍💨 喘不過氣了！快吃飯糰或休息", "loss");
  } else if (state.st > 40) panted = false;
}
const trailTop = (x, z) => height(x, z) + 0.08;
const hazardWalk = createHazardWalk(pathX);
const hazardView = createHazardView(scene, hazardWalk, trailTop, mat);
let touching = false,
  bumpAt = 0,
  blockedFor = 0,
  side = 1,
  stumble = -Infinity,
  footing = 1,
  splashAt = 0;
let burnt = 0,
  scorched = false,
  pace = 1;
let action = null;
let state = {
  x: pathX(START),
  z: START,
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
  best: START,
  elapsed: 0,
  camps: [],
  route: ROUTE,
  win: false,
};
let saved = null;
try {
  saved = JSON.parse(localStorage.getItem(storeKey("peakoria-v1")));
} catch {}
const earlier = saved;
let carried = !!saved && saved.route !== ROUTE && !saved.win;
saved = saved?.win ? { ...saved, win: true } : carrySave(saved);
reachStage(Math.min(stages.length - 1, saved?.stage ?? 0));
let storage = null;
try {
  storage = localStorage;
} catch {}
const medals = [];
let medalEnd = 0;
const book = createBook(storage, (list) => medals.push(...list));
book.absorb(earlier);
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
  weatherEvent = "clear",
  lastEvent = 0,
  modal = "start",
  viewInit = false;
function save() {
  if (team.party.code) return;
  try {
    saved = structuredClone(state);
    localStorage.setItem(storeKey("peakoria-v1"), JSON.stringify(saved));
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
  height(x, z) + (onBridge(z) && Math.abs(x - pathX(z)) < 2.4 ? 0.32 : 0.08);
const team = createTeam({
  scene,
  camera,
  height: surfaceY,
  setPlayer,
  tell,
  exitParty: () => {
    begun = false;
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
    hero: look.hero,
    sex: look.sex,
    stance: photoMode.stance || undefined,
    time: state.win ? state.time : undefined,
    gait: playing ? gait : 0,
    action: action && { type: action.type, progress: action.progress },
    cargo: state.task === 3,
  }),
  openModal: () => {
    show("team");
    return $("modalContent");
  },
  back: () => (begun ? resume() : show("start")),
  play: (use, from = 0) => {
    if (!begun) start(!!use, from);
    else {
      save();
      resume();
    }
  },
  hasSave: () => saved && !saved.win,
  reached: () => reached(),
  openBook: () => show("book"),
  openHero: () => show("hero"),
  look,
  cue: (name) => sound.cue(name),
  onSummit(p) {
    if (!Number.isFinite(p.time)) return;
    book.log({
      name: p.name,
      hero: p.hero,
      sex: p.sex,
      time: p.time,
      score: p.score,
      at: Date.now(),
      own: false,
      party: true,
    });
    if (modal === "book") renderBook($("book"), book, back);
  },
});
const forest = createForest({
  scene,
  team,
  camera,
  height,
  hazards: hazardView,
  pathX,
  player: () => player,
  state: () => state,
  tell,
  save,
  canAct: () => playing && !action,
  awake: () => playing,
  eating: () => action?.type === "eat" && !action.applied,
  interrupt: () => action && finishAction(),
  stop: () => {
    stopAuto();
    photoMode.close();
    keys.clear();
    joy = { x: 0, y: 0 };
    $("stick").style.transform = "";
  },
  shots: () => book.data.shots,
  onImpact(event, name) {
    if (event.kind === "feed") name ? book.fed(name) : book.shared();
    book.scored(score(state.interactions));
  },
  onReward(type, name) {
    if (type === "duel") book.duel();
    if (type === "guess") book.guess();
    if (type === "guard") book.guard();
    if (name) book.fed(name);
  },
  jump: () => jump,
  sound,
  solids,
  earn: (kind, target) => earn(state, kind, target),
});
// The triathlon: course, computer racers and the race panel.
const race = RACE
  ? createRace({
      scene,
      course: { start: START, finish: SUMMIT, legs: MOUNTAIN.legs },
      height,
      base,
      pathX,
      mesh,
      mat,
      cube,
      solids,
      label: forest.label,
      mark: forest.mark,
      state: () => state,
      player: () => player,
      team,
      tell,
      sound,
      onFinish: finishRace,
    })
  : null;
function finishRace({ time, rank, of, splits }) {
  state.win = true;
  state.stage = stages.length - 1;
  state.time = time;
  climb = {
    ...book.summit({
      elapsed: time,
      party: team.party.peers.size > 0,
      points: score(state.interactions),
    }),
    time,
    race: { rank, of, splits },
  };
  book.log({
    name: team.nickname(),
    hero: look.hero,
    sex: look.sex,
    time,
    score: score(state.interactions),
    at: Date.now(),
    own: true,
    party: team.party.peers.size > 0,
  });
  sendResult({
    name: team.nickname(),
    hero: look.hero,
    sex: look.sex,
    time,
    score: score(state.interactions),
    route: ROUTE_ID,
  }).then((ok) => ok && tell("🏆 成績已上傳雲端排行榜"));
  stopAuto();
  save();
  show("win");
}
const social = createSocial({
  scene,
  height,
  pathX,
  solids,
  team,
  player: () => player,
  state: () => state,
  tell,
  save,
  label: forest.label,
  mark: forest.mark,
  popup: forest.popup,
  sound,
  earn: (kind, target) => {
    earn(state, kind, target);
    book.scored(score(state.interactions));
  },
  stop: () => {
    stopAuto();
    photoMode.close();
    forest.close();
    keys.clear();
    joy = { x: 0, y: 0 };
    $("stick").style.transform = "";
  },
  canAct: () => playing && !action,
  // A tool the hiker still lacks, given by someone who carries a spare.
  spareTool: () => {
    const k = Object.keys(TOOLS).find((k) => !hasTool(k));
    if (!k) return "";
    giveTool(k);
    return TOOLS[k].icon + TOOLS[k].name;
  },
  // Losing a shoving match pushes the hiker a few steps back down the trail.
  shove: () => {
    state.z = Math.min(START + 10, state.z + 2.6);
  },
});
{
  const forestEvents = team.party.onEvent;
  team.party.onEvent = (event, id, p) =>
    race?.receive(event, id) ||
    social.receive(event, id, p) ||
    forestEvents?.(event, id, p);
}
const photoMode = createPhotoMode({
  canOpen: () => playing && !action,
  closeOthers: () => {
    inspector.close();
    forest.close();
    stopAuto();
    keys.clear();
  },
  shoot: photo,
  beep: () => sound.cue("countdown"),
  pose: () => sound.cue("pose"),
});
const back = () => (begun ? resume() : show("start"));
function scoreDetails() {
  const total = score(state.interactions);
  const rows = rules
    .map(({ label, points }, i) => {
      const count = state.interactions[i];
      if (!count) return "";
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
  inspector.close();
  forest.close();
  photoMode.close();
  $("overlay").classList.toggle("welcome", kind === "start");
  modal = kind;
  playing = false;
  keys.clear();
  joy = { x: 0, y: 0 };
  $("stick").style.transform = "";
  $("overlay").classList.remove("hidden");
  document.querySelector(".modal").scrollTop = 0;
  const c = $("modalContent");
  if (kind === "start") team.startMenu(c);
  else if (kind === "team") {
    c.replaceChildren();
  } else if (kind === "hero") {
    c.innerHTML =
      '<h2>選擇角色</h2><p>性別與外型不影響能力，組隊時山友看得到。</p><div id="heroes"></div><button class="primary" id="closeModal">就決定是你了</button>';
    heroPicker($("heroes"), look, setPlayer);
    $("closeModal").onclick = back;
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
      " / " +
      QUESTS +
      "</strong></div><div>✦ 山徑徽章<br><strong>" +
      state.coins +
      " / " +
      BADGES +
      "</strong></div><div>⚡ 體力<br><strong>" +
      Math.round(state.st) +
      "%</strong></div><div>△ 目前地點<br><strong>" +
      stages[state.stage].name +
      "</strong></div><div>🐟 小魚・🪲 昆蟲・🐸 青蛙<br><strong>" +
      (state.fish ?? 0) +
      "・" +
      (state.bugs ?? 0) +
      "・" +
      (state.frogs ?? 0) +
      "</strong></div><div>採集工具<br><strong>" +
      (Object.entries(TOOLS)
        .filter(([k]) => hasTool(k))
        .map(([, t]) => t.icon + t.name)
        .join(" ") || "還沒有") +
      '</strong></div></div><button class="primary" id="closeModal">繼續登山</button><button class="secondary" id="openHero">更換角色</button><button class="secondary" id="openBook">登山手冊</button>';
    $("closeModal").onclick = resume;
    $("openHero").onclick = () => show("hero");
    $("openBook").onclick = () => show("book");
  } else if (kind === "win") {
    if (climb.race) {
      const { rank, of, splits: sp } = climb.race;
      c.innerHTML =
        "<h2>🏁 完賽！第 " +
        rank +
        " / " +
        of +
        " 名</h2><p>總時間 " +
        clock(climb.time) +
        (climb.record
          ? "<br><strong>★ 個人最快紀錄！</strong>"
          : "<br>個人最快 " + clock(book.data.best)) +
        "</p><div class='inventory'>" +
        [
          ["🏊 游泳", sp.swim],
          ["🔄 T1", sp.t1],
          ["🚴 自行車", sp.bike],
          ["🔄 T2", sp.t2],
          ["🏃 路跑", sp.run],
        ]
          .map(
            ([k, v]) =>
              "<div>" + k + "<br><strong>" + clockText(v) + "</strong></div>",
          )
          .join("") +
        "</div>" +
        '<button class="primary" id="closeModal">在終點休息</button><button class="secondary" id="restart">再比一場</button><button class="plain" id="openBook">登山手冊</button>';
      $("closeModal").onclick = resume;
      $("openBook").onclick = () => show("book");
      $("restart").onclick = () => start(false);
      return;
    }
    c.innerHTML =
      "<h2>登頂" +
      MOUNTAIN.name +
      "！</h2><p>巡山任務 " +
      completed(state) +
      " / " +
      QUESTS +
      (state.task === stops.length ? " · 解鎖山林守護者" : "") +
      "<br>一路收集 " +
      state.coins +
      " 枚山徑徽章，花費 " +
      clock(climb.time) +
      "。" +
      (climb.practice
        ? "<br>從" + stages[state.from].name + "出發的練習登頂，不列入成績。"
        : climb.record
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
let lastZone = "forest";
function setWeather(id) {
  weatherEvent = id;
  lastEvent = state.elapsed;
  const { icon, label, speed, tip } = weathers[id];
  tell(
    icon +
      " " +
      label +
      "：" +
      tip +
      (speed === 1 ? "" : "（速度 " + Math.round(speed * 100) + "%）"),
  );
}
let climb = { fresh: [], record: false, time: 0 };
function resume() {
  sound.unlock();
  playing = true;
  $("overlay").classList.add("hidden");
  modal = "";
}
function start(use, from = 0) {
  begun = true;
  state =
    use && saved
      ? { ...state, ...structuredClone(saved) }
      : {
          x: pathX(START),
          z: START,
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
          best: START,
          elapsed: 0,
          camps: [],
          route: ROUTE,
          win: false,
        };
  if (!use && from > 0) {
    // Starts at a stage reached before: a practice climb, with fresh supplies.
    const z = stages[from].z - 2;
    Object.assign(state, {
      x: pathX(z),
      z,
      best: z,
      stage: from,
      from,
      task: stops.findIndex((t) => t.z < z + 1),
      camps: CAMPS.flatMap((c, i) => (c.z > z ? [i] : [])),
      collected: badgeSpots.filter((b) => b > z),
    });
    if (state.task < 0) state.task = stops.length;
    state.coins = state.collected.length;
  }
  inspector.close();
  forest.reset(use ? saved : null);
  state.strangers = use ? (saved?.strangers ?? {}) : {};
  state.marks = use ? (saved?.marks ?? {}) : {};
  // The gun: alone it fires after the countdown; in a room it waits for everyone.
  state.gun = use && Number.isFinite(saved?.gun) ? saved.gun : RACE ? null : 0;
  state.aid = use ? (saved?.aid ?? []) : [];
  race?.reset();
  for (const k of ["fish", "bugs", "frogs"])
    state[k] = use ? (saved?.[k] ?? 0) : 0;
  state.forage = use ? (saved?.forage ?? {}) : {};
  state.spent = use ? (saved?.spent ?? 0) : 0;
  state.tools = use ? (saved?.tools ?? {}) : {};
  catching = null;
  taskSeen = state.task;
  social.reset();
  medals.length = 0;
  state.meals = use ? (saved?.meals ?? 3) : 3;
  if (use) state.task = saved?.task ?? 0;
  state.fill = 0;
  state.filling = false;
  finishAction();
  pickups.forEach((p, i) => {
    p.got = Array.isArray(state.collected) && state.collected.includes(p.z);
    p.g.visible = !p.got;
  });
  yaw = 0;
  pitch = 0.21;
  jump = jumpVel = 0;
  viewInit = false;
  player.rotation.y = 0;
  if (!Array.isArray(state.camps)) state.camps = [];
  slide.x = slide.z = 0;
  hazardWalk.reset();
  blockedFor = 0;
  bumpAt = 0;
  footing = 1;
  splashAt = 0;
  scorched = (use || from > 0) && state.best < edges.lava;
  if (use) {
    state.branch = !!saved?.branch;
    state.forkPicked = !!saved?.forkPicked;
    state.forkUsed = saved?.forkUsed ?? [];
    state.from = saved?.from ?? 0;
  }
  const moved = use && carried;
  carried = false;
  weatherEvent = entryWeather(state.z);
  lastZone = zoneAt(state.z);
  lastEvent = state.elapsed;
  stopAuto();
  resume();
  hud();
  tell(
    moved
      ? "山徑加長了！已移到對應的關卡，並補給飲水和飯糰"
      : use
        ? "歡迎回到山徑！"
        : from > 0
          ? "從" + stages[from].name + "出發！練習登頂不列入成績"
          : "點「山林」採集水果，餵猴子和小鹿！",
  );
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
  photoMode.close();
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
let taskSeen = 0;
function taskMessage(msg) {
  if (!msg) return;
  // Each finished patrol task also brings some wild food.
  if (state.task > taskSeen) {
    if (!msg.includes("已背起")) {
      const k = scarcest(state);
      state[k] = (state[k] ?? 0) + 1;
      msg += "・" + WILD_NAMES[k] + " × 1";
    }
    taskSeen = state.task;
  }
  tell(msg);
  if (msg.includes("！") || msg.includes("已背起")) sound.cue("pickup");
  if (state.task === stops.length) book.flag("patrol");
  hud();
  save();
}
function groundSound() {
  const under = hazardWalk.under(),
    off = trackGap(state.x, state.z);
  if (under === "puddle") return "water";
  if (under === "mud" || under === "sand") return under;
  if (off < 2.4 && onBridge(state.z)) return "wood";
  return (
    { snow: "snow", lava: "stone", bridge: "stone", star: "stone" }[
      zoneAt(state.z)
    ] ?? "soil"
  );
}
// Every button gives a soft tap, unless its action has a sound of its own.
const voiced = new Set([
  "jumpBtn",
  "shutter",
  "timer",
  "waveBtn",
  "gather",
  "toss",
  "feed",
  "smash",
  "duelThrow",
  "raidThrow",
  "scatter",
  "waterBtn",
  "foodBtn",
]);
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("button");
  if (b && !b.disabled && !voiced.has(b.id) && !b.closest("#poses"))
    sound.cue("tap");
});
const campNear = () =>
  CAMPS.findIndex(
    ({ z }) => Math.abs(state.z - z) < 9 && Math.abs(state.x - pathX(z)) < 12,
  );
function doJump() {
  if (race && race.mode() !== "race") return;
  if (playing && !action && jump <= 0.001 && state.st > 4) {
    jumpVel = 5.5;
    sound.cue("jump");
    state.st -= 4;
  }
}
// The shop at every camp and at the trailhead cabin: badges buy wild food.
const nearCabin = () =>
  Math.hypot(state.x - (pathX(164) - 7), state.z - 164) < 6.5;
const spare = () => Math.max(0, state.coins - (state.spent ?? 0));
function shop(place, camp) {
  const buy = (k) => () => {
    if (!spare()) return;
    state.spent = (state.spent ?? 0) + 1;
    state[k] = (state[k] ?? 0) + 1;
    sound.cue("pickup");
    save();
    tell("換到" + WILD_NAMES[k] + "！");
    shop(place, camp);
  };
  social.sheet(
    place + "・小賣部",
    "用沿路收集的山徑徽章換採集工具，或直接換肉食動物的食物（1 枚 1 份）。可用徽章 " +
      spare() +
      " 枚。換掉的徽章仍算在收藏成就裡。",
    [
      ...Object.entries(TOOLS).map(([k, t]) => [
        hasTool(k)
          ? t.icon + t.name + "（已有）"
          : t.icon + t.name + "・" + t.price + " 枚",
        () => {
          if (hasTool(k) || spare() < t.price) return;
          state.spent = (state.spent ?? 0) + t.price;
          giveTool(k);
          sound.cue("pickup");
          save();
          tell("買到" + t.name + "！");
          shop(place, camp);
        },
        hasTool(k) || spare() < t.price,
      ]),
      ["換小魚（剩 " + (state.fish ?? 0) + "）", buy("fish"), !spare()],
      ["換昆蟲（剩 " + (state.bugs ?? 0) + "）", buy("bugs"), !spare()],
      ["換青蛙（剩 " + (state.frogs ?? 0) + "）", buy("frogs"), !spare()],
      ...(camp >= 0
        ? [
            [
              "再休息一次",
              () => {
                social.close();
                restAt(camp);
              },
            ],
          ]
        : [["離開", () => social.close()]]),
    ],
  );
}
function restAt(camp) {
  const first = !state.camps.includes(camp);
  if (first) {
    state.camps.push(camp);
    state.bottles += 2;
    state.meals += 2;
    for (const k of ["fish", "bugs", "frogs"]) state[k] = (state[k] ?? 0) + 1;
  }
  state.st = 100;
  state.water = 100;
  sound.cue("rest");
  tell(
    CAMPS[camp].name +
      "休息完成，體力與水分全滿" +
      (first ? "，飲水與飯糰各 +2，小魚、昆蟲、青蛙各 +1" : "") +
      (team.party.code ? "" : "。已存檔"),
  );
  hud();
  save();
}
function interact() {
  if (!playing || action) return;
  if (race?.hurry()) return;
  if (trail.near(state)) {
    stopAuto();
    taskMessage(tryTask(state, true, 0, true));
    return;
  }
  const spot = forkSpot();
  if (spot) return useForkSpot(spot);
  const wildSpot = forageNear();
  if (wildSpot) return gatherWild(wildSpot);
  if (social.open()) return;
  const camp = campNear();
  if (camp >= 0 && state.camps.includes(camp)) {
    stopAuto();
    shop(CAMPS[camp].name, camp);
  } else if (camp >= 0) {
    restAt(camp);
  } else if (nearCabin()) {
    stopAuto();
    shop("登山口山屋", -1);
  } else if (Math.hypot(state.x - summitX, state.z - summitZ) < 7) {
    if (forest.busy()) return tell("等投擲完成再登頂！");
    if (!state.win && state.from > 0) {
      // A climb that skipped stages does not count for records.
      sound.cue("summit");
      state.win = true;
      state.stage = stages.length - 1;
      state.time = state.elapsed;
      climb = { fresh: [], record: false, time: state.elapsed, practice: true };
      save();
      show("win");
    } else if (!state.win) {
      sound.cue("summit");
      state.win = true;
      state.stage = stages.length - 1;
      state.time = state.elapsed;
      climb = {
        ...book.summit({
          elapsed: state.elapsed,
          party: team.party.peers.size > 0,
          points: score(state.interactions),
        }),
        time: state.elapsed,
      };
      book.log({
        name: team.nickname(),
        hero: look.hero,
        sex: look.sex,
        time: state.elapsed,
        score: score(state.interactions),
        at: Date.now(),
        own: true,
        party: team.party.peers.size > 0,
      });
      sendResult({
        name: team.nickname(),
        hero: look.hero,
        sex: look.sex,
        time: state.elapsed,
        score: score(state.interactions),
        route: ROUTE_ID,
      }).then((ok) => ok && tell("🏆 成績已上傳雲端排行榜"));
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
function photo() {
  if (!playing) return;
  if (photoMode.stance) book.posed(photoMode.stance);
  camera.clearViewOffset();
  renderer.render(scene, camera);
  const a = document.createElement("a");
  a.download = "Peakoria-" + Date.now() + ".png";
  a.href = renderer.domElement.toDataURL("image/png");
  a.click();
  sound.cue("shutter");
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
  if (playing && social.handleKey(e)) return;
  if (playing && forest.handleKey(e)) return;
  if (["INPUT", "SELECT"].includes(e.target.tagName) && e.code !== "Escape")
    return;
  if (e.code === "Escape" && ["team", "book", "hero"].includes(modal)) {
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
    if (playing && inspector.open) inspector.close();
    else if (playing && photoMode.open) photoMode.close();
    else if (playing) {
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
let tap = null;
cv.addEventListener("pointerdown", (e) => {
  if (!playing || action) return;
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  tap = { x: e.clientX, y: e.clientY, at: performance.now() };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (photoMode.open) photoMode.drag(e.clientX - drag.x);
  else yaw -= (e.clientX - drag.x) * 0.008;
  pitch = clamp(pitch + (e.clientY - drag.y) * 0.005, -0.1, 0.8);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
// A short press without dragging asks what is under the finger.
cv.addEventListener("pointerup", (e) => {
  const quick =
    drag?.id === e.pointerId &&
    tap &&
    performance.now() - tap.at < 450 &&
    Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10;
  drag = tap = null;
  if (quick && playing && !photoMode.open) inspectAt(e.clientX, e.clientY);
});
cv.addEventListener("pointercancel", () => (drag = null));
const inspector = createInspector({
  box: $("info"),
  distance: (o) => Math.hypot(o.x - state.x, o.z - state.z),
  mark: (item) => forest.point(item),
  onOpen: () => {
    forest.close();
    sound.cue("pose");
  },
});
const seen3 = new THREE.Vector3();
function projectTap(x, y, z) {
  seen3.set(x, y, z);
  const depth = seen3.distanceTo(camera.position);
  seen3.project(camera);
  if (seen3.z < -1 || seen3.z > 1) return null;
  return {
    x: ((seen3.x + 1) / 2) * innerWidth,
    y: ((1 - seen3.y) / 2) * innerHeight,
    depth,
    scale: innerHeight / 2 / Math.tan((camera.fov * Math.PI) / 360) / depth,
  };
}
// True when a hillside stands between the camera and the object.
function behindHill(o) {
  const c = camera.position,
    top = o.y + o.h * 0.8;
  for (let i = 1; i < 14; i++) {
    const k = i / 14,
      x = c.x + (o.x - c.x) * k,
      z = c.z + (o.z - c.z) * k;
    if (height(x, z) > c.y + (top - c.y) * k + 0.2) return true;
  }
  return false;
}
function tappable() {
  const list = forest.inspectables();
  const near = (z, range = 34) => Math.abs(z - state.z) < range;
  const put = (type, key, x, z, r, h, info, extra = {}) =>
    near(z) &&
    list.push({ type, key, x, y: height(x, z), z, r, h, info, ...extra });
  const go = (label, ok, run = interact) => [
    { label: ok ? label : label + "（再靠近）", off: !ok || !!action, run },
  ];
  hazardWalk.spots.forEach((h) =>
    put("hazard", "h" + h.id, h.x, h.z, h.r, 0.5, () => describe("hazard", h)),
  );
  vents.forEach((v, i) =>
    put("vent", "v" + i, pathX(v.z) + v.side, v.z, 1.4, 0.8, () =>
      describe("vent"),
    ),
  );
  trail.points.forEach((p, i) =>
    put(
      "task",
      "t" + i,
      p.x,
      p.z,
      0.75,
      2.3,
      () => describe("task", { index: i, task: state.task }),
      {
        actions: () =>
          state.task === i ? go(stops[i].verb, trail.near(state)) : [],
      },
    ),
  );
  for (const p of pickups)
    if (!p.got)
      put("badge", "c" + p.z, p.x, p.z, 0.5, 1.4, () =>
        p.got ? null : describe("badge"),
      );
  CAMPS.forEach(({ z, name }, i) => {
    const info = () =>
      describe("camp", {
        name,
        used: state.camps.includes(i),
      });
    const actions = () =>
      go("休息補給", campNear() === i && !trail.near(state));
    for (const [n, dx, dz, r, h] of [
      [0, 5, 0, 1.7, 2.5],
      [1, 5, 3, 0.9, 1.2],
      [2, -7, -3, 3.2, 4.5],
      [3, 8.4, -1.5, 1.5, 2.1],
    ])
      put(
        "camp",
        "k" + i + n,
        pathX(z + (n === 2 ? dz : 0)) + dx,
        z + dz,
        r,
        h,
        info,
        { actions },
      );
  });
  put("cabin", "cabin", pathX(164) - 7, 164, 3.2, 4.5, () => describe("cabin"));
  for (const s of stages)
    put("sign", "s" + s.z, pathX(s.z) + 3.1, s.z, 0.95, 2.3, () =>
      describe("sign", s),
    );
  put(
    "summit",
    "summit",
    summitX,
    summitZ,
    1.5,
    2.2,
    () => describe("summit", state),
    {
      actions: () =>
        state.win
          ? []
          : go("登頂", Math.hypot(state.x - summitX, state.z - summitZ) < 7),
    },
  );
  put("waterfall", "fall", wx, wz, 2, 9, () => describe("waterfall"));
  for (const [i, { z, side }] of crystals.entries()) {
    put("ice", "i" + i, pathX(z) + side, z, 0.8, 2.2, () => describe("ice"), {
      plain: true,
    });
  }
  trunks.forEach(([x, , z, , tall], i) => {
    if (near(z, 24) && Math.abs(x - state.x) < 24)
      put(
        "tree",
        "w" + i,
        x,
        z,
        0.16 * tall,
        tall * 1.6,
        () => describe("tree"),
        { plain: true },
      );
  });
  rocks.forEach(([x, , z, r, h], i) => {
    if (r > 0.6 && near(z, 24) && Math.abs(x - state.x) < 24)
      put(
        "rock",
        "o" + i,
        x,
        z,
        r,
        h * 1.3,
        () => describe("rock", { low: h < 1 }),
        { plain: true },
      );
  });
  list.push({
    type: "self",
    key: "self",
    r: 0.4,
    h: 1.9,
    get x() {
      return player.position.x;
    },
    get y() {
      return player.position.y;
    },
    get z() {
      return player.position.z;
    },
    info: () =>
      describe("self", {
        name: heroName(look.hero, look.sex),
        st: state.st,
        water: state.water,
        pace,
      }),
    actions: () => [
      {
        label: "喝水 " + state.bottles,
        off: !state.bottles || !!action,
        run: () => useSupply("drink"),
      },
      {
        label: "吃飯糰 " + state.meals,
        off: !state.meals || !!action,
        run: () => useSupply("eat"),
      },
    ],
  });
  return list;
}
function inspectAt(x, y) {
  camera.updateMatrixWorld();
  inspector.show(pick(tappable(), { x, y }, projectTap, behindHill));
}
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
    py = (z) => 12 + ((z - SUMMIT + 5) / (170 - SUMMIT)) * 145;
  c.strokeStyle = "#e6c48a";
  c.lineWidth = 2.5;
  c.setLineDash([4, 3]);
  c.beginPath();
  for (let z = SUMMIT; z <= START; z += 5) {
    const x = px(pathX(z)),
      y = py(z);
    if (z === SUMMIT) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  c.beginPath();
  for (let z = FORK.from; !FORK.none && z >= FORK.to; z -= 4) {
    const x = px(branchX(z)),
      y = py(z);
    if (z === FORK.from) c.moveTo(x, y);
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
    Math.round(GATE + height(state.x, state.z) * climbScale) +
    "<span> m</span>";
  $("distance").innerHTML =
    Math.max(0, Math.round(state.z - SUMMIT)) + "<span> m</span>";
  $("paceText").textContent = Math.round(pace * 100) + "%";
  $("paceText").className = pace < 1 ? "slow" : pace > 1 ? "fast" : "";
  $("bottles").textContent = state.bottles;
  $("meals").textContent = state.meals;
  const goal = stops[state.task];
  $("quest").hidden = RACE;
  $("questCount").textContent = completed(state) + " / " + QUESTS;
  $("questName").textContent = goal ? goal.name : "✓ 山林守護者";
  $("questDetail").textContent = goal
    ? trail.near(state)
      ? goal.goal
      : (goal.z > state.z + 2 ? "回頭 " : "前方 ") +
        Math.ceil(trail.distance(state)) +
        " m · 找金色菱形"
    : "巡山任務全數完成";

  $("stageNum").textContent =
    String(state.stage + 1).padStart(2, "0") + " / " + stages.length;
  $("objective").textContent = stages[state.stage].next;
  $("description").textContent = stages[state.stage].desc;
  $("mapstage").textContent = stages[state.stage].name;
  $("progressBar").style.width =
    clamp(((START - state.best) / (START - SUMMIT)) * 100, 0, 100) + "%";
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
// fall speed, sideways drift, streak length, colour, opacity
const falling = {
  rain: [11, 0, 0.7, 0xbad6eb, 0.48],
  snow: [1.6, 0.8, 0.09, 0xffffff, 0.95],
  storm: [4.5, 11, 0.12, 0xffffff, 0.95],
  ash: [0.9, 0.5, 0.08, 0xffa25c, 0.75],
  wind: [0.4, 17, 0.02, 0xffffff, 0.4],
  tail: [0.3, 5, 0.02, 0xd8f5cf, 0.35],
};
let light = 1;
const tone = new THREE.Color();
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
    // Walking along still stops in at each new camp.
    if (auto && !action && campNear() >= 0) {
      const camp = campNear();
      if (
        !state.camps.includes(camp) &&
        Math.abs(CAMPS[camp].z - state.z) < 2 &&
        !(state.task < stops.length && stops[state.task].z === CAMPS[camp].z)
      )
        restAt(camp);
    }
    if (auto && !action) {
      let targetX =
        trackX(state.z - 1.7, state.branch) +
        (state.branch && forkAt(state.z) ? 0 : hazardWalk.detour(state.z));
      dx = clamp((targetX - state.x) * 0.9, -1.4, 1.4);
      dy = -1;
      yaw = 0;
      if (blockedFor > 0.35) dx = side * 1.2;
      // Let an eruption die down instead of walking into it.
      if (ventAhead(state.x, state.z, state.elapsed)) dx = dy = 0;
      if (!RACE && state.z <= summitZ + 2.4) {
        stopAuto();
        interact();
      }
    }
    let mag =
      action || social.busy() || catching || race?.blocked()
        ? 0
        : Math.hypot(dx, dy);
    const zone = zoneAt(state.z),
      air = weathers[weatherEvent],
      want = { x: 0, z: 0 };
    pace =
      air.speed *
      terrainSpeed(
        state.z,
        state.x - trackX(state.z, onBranch(state.x, state.z)),
      ) *
      footing;
    if (mag > 0.12) {
      if (photoMode.open) photoMode.close();
      moving = true;
      run =
        (keys.has("ShiftLeft") || keys.has("ShiftRight") || runToggle) &&
        state.st > 8 &&
        state.water > 4;
      const leg = race?.pace(run);
      let speed = leg ? leg.speed : run ? 8.5 : 4.5;
      if (state.st < 5 || state.water < 5) speed = leg ? leg.speed * 0.6 : 2;
      speed *= pace;
      dx /= Math.max(1, mag);
      dy /= Math.max(1, mag);
      let vx = dx * Math.cos(yaw) + dy * Math.sin(yaw),
        vz = -dx * Math.sin(yaw) + dy * Math.cos(yaw);
      want.x = vx * speed;
      want.z = vz * speed;
      let goal = Math.atan2(-vx, -vz);
      let diff = Math.atan2(
        Math.sin(goal - player.rotation.y),
        Math.cos(goal - player.rotation.y),
      );
      player.rotation.y += diff * Math.min(1, dt * 13);
      state.st = clamp(
        state.st - (leg ? leg.drain : run ? 4.2 : 0.22) * dt,
        0,
        100,
      );
      state.water = clamp(
        state.water - (run ? 0.5 : 0.14) * air.water * dt,
        0,
        100,
      );
    } else if (!action && hazardWalk.canRest(state.elapsed))
      state.st = clamp(state.st + 8 * dt, 0, 100);
    glide(slide, want, state.z, dt);
    const push =
      zone === "bridge" && !action && !photoMode.open ? gust(state.elapsed) : 0;
    const from = { x: state.x, z: state.z };
    const hit = solids.move(
      state,
      (slide.x + push * 0.55) * dt,
      slide.z * dt,
      jump,
      forest.bodies().concat(team.bodies()),
      dt,
    );
    if (
      hit &&
      !touching &&
      Math.hypot(slide.x, slide.z) > 2 &&
      state.elapsed > bumpAt
    ) {
      bumpAt = state.elapsed + 0.5;
      sound.cue("bump");
    }
    touching = hit;
    if (hit && dt) {
      // Lose the speed that went into the obstacle and keep sliding along it.
      slide.x = clamp((state.x - from.x) / dt, -9, 9);
      slide.z = clamp((state.z - from.z) / dt, -9, 9);
    }
    const stuck = auto && hit && from.z - state.z < 1.2 * dt;
    if (stuck && blockedFor <= 0)
      side = state.x >= trackX(state.z, state.branch) ? -1 : 1;
    blockedFor = stuck
      ? blockedFor + dt
      : Math.max(0, Math.min(0.7, blockedFor) - dt);
    state.z = clamp(state.z, SUMMIT - 7, 174);
    state.x = clamp(state.x, pathX(state.z) - 23, pathX(state.z) + 23);
    const step = hazardWalk.step(state, jump, state.elapsed, dt);
    footing = step.speed;
    if (step.entered) {
      const { name, icon, loss, drain, hold } = kinds[step.entered.kind];
      if (hold) slide.x = slide.z = 0;
      sound.cue(step.entered.kind);
      stumble = performance.now();
      tell(
        icon +
          " 踩到" +
          name +
          "！體力 -" +
          loss +
          (drain ? "，停留會持續流失，快離開！" : ""),
      );
      forest.popup(icon + " " + name + "　體力 -" + Math.round(step.loss));
      const pacing = kinds[step.entered.kind].slow;
      forest.popup(
        pacing ? "速度 " + pacing * 100 + "%" : "困住 " + hold + " 秒",
        "slow",
      );
    } else if (step.draining && state.elapsed > splashAt) {
      const drained = Math.round(step.drained());
      if (drained) forest.popup("體力 -" + drained);
      splashAt = state.elapsed + 0.8;
      sound.cue(hazardWalk.under());
    }
    if (step.cleared) {
      forest.popup("✓ 跳過" + kinds[step.cleared.kind].name, "gain");
      sound.cue("pose");
    }
    if (state.elapsed > burnt && jump < 0.9) {
      const vent = environs.burning(state, state.elapsed);
      if (vent) {
        burnt = state.elapsed + 1.6;
        scorched = true;
        const scald = Math.max(0, Math.min(14, state.st - 5));
        state.st -= scald;
        forest.popup("🌋 火口噴發　體力 -" + Math.round(scald));
        slide.x = (state.x >= vent.x ? 1 : -1) * 4;
        state.x += (state.x >= vent.x ? 1 : -1) * 1.2;
        jumpVel = 4;
        sound.cue("burn");
        tell("燙！火口噴發，體力 -14");
      }
    }
    if (!scorched && passedLava(state.z)) {
      scorched = true;
      book.flag("lava");
    }
    if (state.filling) taskMessage(tryTask(state, trail.near(state), dt));
    state.best = Math.min(state.best, state.z);
    forkStep();
    race?.step(dt);
    let next = stages.findLastIndex((s) => state.best <= s.z + 2);
    if (next > state.stage) {
      state.stage = next;
      reachStage(next);
      tell("抵達 " + stages[next].name);
      // The mountains greet each stage with set weather; race day stays fair.
      if (!RACE) {
        if (next === 1) setWeather("fog");
        else if (next === 2) setWeather("rain");
        else if (next === 4) setWeather("clear");
      }
    }
    if (zone !== lastZone) {
      lastZone = zone;
      if (zone !== "forest") setWeather(entryWeather(state.z));
    } else if (state.stage > 0 && state.elapsed - lastEvent > 30) {
      const pick = nextWeather(state.z, weatherEvent, rand());
      if (pick !== weatherEvent) setWeather(pick);
      else lastEvent = state.elapsed;
    }
    for (const p of pickups) {
      if (!p.got && Math.hypot(p.x - state.x, p.z - state.z) < 1.7) {
        p.got = true;
        p.g.visible = false;
        sound.cue("pickup");
        state.coins++;
        state.collected ??= [];
        state.collected.push(p.z);
        tell("取得山徑徽章 " + state.coins + "/" + BADGES);
        if (state.coins >= BADGES) book.flag("badges");
      }
    }
    jumpVel -= 13 * dt;
    const falling = jump > 0 && jumpVel < -1;
    jump = Math.max(0, jump + jumpVel * dt);
    if (falling && jump === 0) sound.cue("land");
    if (jump === 0) jumpVel = 0;
    saveT += dt;
    if (saveT > 5) {
      save();
      saveT = 0;
    }
  }
  let y = surfaceY(state.x, state.z);
  if (race) y = race.body(y, state.z);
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
  // Low stamina shows: panting, hunched shoulders, sweat and, in the cold, breath.
  const tired = clamp((60 - state.st) / 50, 0, 1);
  if (!action && !(photoMode.stance && !moving)) player.userData.tire(t, tired);
  catchStep(dt);
  if (race)
    player.userData.leg(
      race.mode(),
      dt,
      Math.hypot(slide.x, slide.z),
      race.dive(),
    );
  effort(dt, tired, zoneAt(state.z));
  const trip = (now - stumble) / 520;
  if (trip >= 0 && trip < 1 && !action) player.userData.flinch(trip);
  hazardView.update(state.z, state.elapsed, t);
  if (photoMode.stance && !action && !moving)
    player.userData.strike(photoMode.stance, t);
  const portrait = photoMode.frame(dt);
  showStretches(state.z);
  environs.update(state.z, y, state.x, state.elapsed, t, dt);
  if (mountains) {
    // Keep the ridge ring on the ground plane, far from both trail ends.
    mountains.position.z = clamp(state.z, HIGH + 182, 53) + 30;
    mountains.position.y = Math.max(0, height(state.x, state.z) - 50);
  }
  // Lift the hiker above the pose panel. The exported photo is centred.
  if (portrait)
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      0,
      innerHeight * 0.19 * portrait,
      innerWidth,
      innerHeight,
    );
  else if (camera.view) camera.clearViewOffset();
  trail.update(state, t);
  for (const p of pickups) {
    p.g.rotation.y = t * 1.9;
    p.g.position.y = p.y + 0.68 + Math.sin(t * 3 + p.z) * 0.14;
  }
  const focus = action
    ? THREE.MathUtils.smoothstep(action.progress, 0, 0.32) *
      (1 - THREE.MathUtils.smoothstep(action.progress, 0.72, 1))
    : 0;
  const angle =
    photoMode.angle(yaw, player.rotation.y) + (action?.angle ?? 0) * focus;
  const camDist = lerp(
      lerp(innerWidth < 750 ? 5.7 : 6.1, 4.9, portrait),
      innerWidth < 750 ? 2.42 : 2.05,
      focus,
    ),
    offset = new THREE.Vector3(
      Math.sin(angle) * camDist,
      lerp(lerp(1.8, 0.9, portrait) + pitch * camDist, 1.64, focus),
      Math.cos(angle) * camDist,
    );
  let target = player.position.clone().add(offset);
  target.y = Math.max(target.y, height(target.x, target.z) + 1.5);
  if (!viewInit) {
    camera.position.copy(target);
    viewInit = true;
  } else camera.position.lerp(target, 1 - Math.pow(0.0003, dt));
  camera.lookAt(
    player.position.x - Math.sin(angle) * 3.5 * (1 - focus) * (1 - portrait),
    player.position.y + lerp(lerp(2.05, 1.05, portrait), 1.48, focus),
    player.position.z - Math.cos(angle) * 3.5 * (1 - focus) * (1 - portrait),
  );
  sun.position.set(state.x - 25, y + 45, state.z + 26);
  sun.target.position.set(state.x, y, state.z);
  let fogTarget =
    { fog: 0.019, rain: 0.009, snow: 0.011, storm: 0.026, ash: 0.012 }[
      weatherEvent
    ] ?? 0.0048;
  scene.fog.density = lerp(scene.fog.density, fogTarget, 0.02);
  const fall = falling[weatherEvent];
  rain.visible = !!fall;
  if (fall) {
    const [speed, drift, length, color, opacity] = fall;
    rain.material.color.set(color);
    rain.material.opacity = opacity;
    for (let i = 0; i < rainN; i++) {
      const j = i * 6,
        rx =
          state.x +
          ((((Math.sin(i * 23.41) * 20 + t * drift) % 40) + 60) % 40) -
          20,
        rz = state.z + Math.cos(i * 51.3) * 20,
        ry = y + ((((i * 0.139 - t * speed) % 18) + 18) % 18);
      rainArr.set([rx, ry, rz, rx - 0.13 - drift * 0.05, ry - length, rz], j);
    }
    rainGeom.attributes.position.needsUpdate = true;
  }
  let evening = clamp(state.elapsed / 900, 0, 0.7);
  const scenery = zones[zoneAt(state.z)],
    ease = Math.min(1, dt * 1.6);
  light = lerp(light, scenery.light, ease);
  hemi.intensity = (2 - evening * 0.6) * light;
  sun.intensity =
    (["rain", "storm"].includes(weatherEvent)
      ? 1.25
      : weatherEvent === "hot"
        ? 3.4
        : 2.6 - evening) * light;
  tone.set(
    { rain: 0x90a8b0, fog: 0xb9d6cf, hot: 0xb5dcea }[weatherEvent] ??
      scenery.sky,
  );
  if (scenery === zones.star) tone.set(scenery.sky);
  scene.background.lerp(tone, ease);
  scene.fog.color.lerp(
    scenery === zones.forest ? tone.set(0xb9d8d4) : tone,
    ease,
  );
  const { icon, label } = weathers[weatherEvent];
  $("weather").textContent =
    icon +
    " " +
    (weatherEvent === "clear" && scenery === zones.star
      ? "星夜"
      : weatherEvent === "clear" && evening > 0.5
        ? "黃昏"
        : label);
  for (const fire of fires) fire.scale.y = 1 + Math.sin(t * 17) * 0.15;
  let hint =
    campNear() >= 0
      ? state.camps.includes(campNear())
        ? "E · 小賣部・再休息"
        : "E · 營地休息"
      : nearCabin()
        ? "E · 山屋小賣部"
        : !RACE && Math.hypot(state.x - summitX, state.z - summitZ) < 7
          ? "E · 登頂紀念"
          : (FORK_TEXT[forkSpot()?.kind]?.[0] ??
            (forageNear()
              ? "E · " +
                FORAGE[forageNear().kind].verb +
                (hasTool(FORAGE[forageNear().kind].tool)
                  ? ""
                  : "（需要" +
                    TOOLS[FORAGE[forageNear().kind].tool].name +
                    "）")
              : social.hint()));
  const near = trail.near(state);
  if (near)
    hint = state.filling
      ? stops[state.task].working +
        " " +
        Math.min(100, Math.floor(state.fill * 50)) +
        "%"
      : "E · " + stops[state.task].verb;
  if (action || social.busy() || catching) hint = "";
  if (race?.hasChange()) hint = "E · 連按加快換裝";
  if (RACE && nearCabin()) hint = "";
  $("timing").hidden = !(
    playing &&
    near &&
    stops[state.task].timing &&
    !action
  );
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
    if ($("duel").hidden) inspector.refresh();
    else inspector.close();
    hudTimer = 0;
  }
  camera.updateMatrixWorld();
  team.frame(dt);
  forest.frame(now, dt);
  social.frame(now, dt);
  race?.frame(now, dt, begun && playing);
  forageFrame();
  inspector.frame();
  showMedal(now);
  sound.frame(dt, {
    playing,
    stage: state.stage,
    weather: weatherEvent,
    moving: moving && jump === 0,
    run,
    ground: groundSound(),
  });
  renderer.render(scene, camera);
}
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
scene.background = new THREE.Color(0xa8d8e0);
show("start");
if (team.invited()) team.showParty();
hud();
requestAnimationFrame(loop);
