import test from "node:test";
import assert from "node:assert/strict";
import {
  START,
  SUMMIT,
  ROUTE,
  CAMPS,
  stages,
  encounters,
  badges,
  rivalSpots,
  hazardSpots,
  taskSpots,
  vents,
  bridges,
  iceSheets,
  zoneAt,
  pathX,
  carryZ,
  carrySave,
} from "./route.js";
import { weathers, entryWeather, nextWeather, terrainSpeed } from "./world.js";
import { kinds } from "./hazards.js";
import { cleanBook } from "./book.js";

test("every stage has room, sights and something to do", () => {
  for (let i = 1; i < stages.length; i++) {
    const [from, to] = [stages[i - 1].z, stages[i].z];
    assert.ok(from - to >= 75, stages[i - 1].name);
    const inside = (z) => z <= from && z > to;
    const things =
      encounters.filter(([, z]) => inside(z)).length +
      hazardSpots.filter((h) => inside(h.z)).length +
      vents.filter((v) => inside(v.z)).length;
    assert.ok(things >= 4, stages[i - 1].name + " " + things);
  }
});
test("nothing is left out or stacked on the trail", () => {
  const all = [...encounters.map(([, z]) => z), ...badges, ...rivalSpots];
  assert.ok(all.every((z) => Number.isFinite(z) && z < START && z > SUMMIT));
  assert.equal(new Set(badges).size, 12);
  for (const [a, b] of [...bridges, ...iceSheets]) assert.ok(a > b);
  for (const h of hazardSpots)
    for (const z of all) assert.ok(Math.abs(h.z - z) > h.r, h.kind + h.z);
  const density = (from, to) =>
    hazardSpots.filter((h) => h.z <= from && h.z > to).length / (from - to);
  for (let z = START; z > -560; z -= 120)
    assert.ok(density(z, z - 120) < 0.085);
});
test("camps are never far apart", () => {
  const points = [START, ...CAMPS.map((c) => c.z), SUMMIT];
  for (let i = 1; i < points.length; i++)
    assert.ok(points[i - 1] - points[i] < 420);
});
// Walks the whole trail with the game's own speeds and drains.
function hike({ run, rest = 0 }) {
  let z = START,
    st = 100,
    water = 100,
    t = 0,
    weather = "clear",
    since = 0,
    zone = "forest",
    seed = 7,
    low = 100,
    meals = 3,
    bottles = 3,
    idle = 0;
  const camps = CAMPS.map((c) => c.z),
    hits = hazardSpots.map((h) => h);
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (z > SUMMIT + 3 && t < 3000) {
    const dt = 0.05;
    t += dt;
    if (zoneAt(z) !== zone) {
      zone = zoneAt(z);
      weather = entryWeather(z);
      since = t;
    } else if (t - since > 30) {
      weather = nextWeather(z, weather, roll());
      since = t;
    }
    if (z < camps[0]) {
      camps.shift();
      st = water = 100;
      meals += 2;
      bottles += 2;
      idle = rest;
    }
    if (idle > 0) {
      idle -= dt;
      continue;
    }
    if (st < 12 && meals) {
      meals--;
      st += 38;
      idle = 3.65;
    }
    if (water < 12 && bottles) {
      bottles--;
      water += 42;
      idle = 3.45;
    }
    const fast = run && st > 8;
    const speed = st < 5 || water < 5 ? 2 : fast ? 8.5 : 4.5;
    const along = Math.hypot(1, (pathX(z) - pathX(z - 0.5)) / 0.5);
    z -= (speed * weathers[weather].speed * terrainSpeed(z, 0) * dt) / along;
    st = Math.max(0, st - (fast ? 4.2 : 0.22) * dt);
    water = Math.max(
      0,
      water - (fast ? 0.5 : 0.14) * weathers[weather].water * dt,
    );
    while (hits.length && hits[0].z > z) {
      // A careless walker steps in every third hazard.
      const h = hits.shift();
      if (h.id % 3 === 0)
        st = Math.max(
          5,
          st - kinds[h.kind].loss - (kinds[h.kind].drain ?? 0) * 1.5,
        );
    }
    low = Math.min(low, st);
  }
  return { t, low, meals };
}
test("a nonstop walk takes over six minutes without collapsing", (t) => {
  const { t: time, low } = hike({ run: false });
  t.diagnostic(
    "walk " + Math.round(time) + " s, lowest stamina " + Math.round(low),
  );
  assert.ok(time > 360 && time < 480, String(time));
  assert.ok(low > 10, String(low));
});
test("a runner can earn the fast medal, with a little to spare", (t) => {
  const { t: time } = hike({ run: true });
  t.diagnostic("run " + Math.round(time) + " s");
  assert.ok(time < 345 && time > 230, String(time));
});
test("old journeys land on the matching stage and keep their supplies", () => {
  assert.equal(carryZ(160), START);
  assert.equal(carryZ(-80), -375);
  assert.equal(carryZ(-385), SUMMIT);
  let last = Infinity;
  for (let z = 160; z >= -385; z--) {
    assert.ok(carryZ(z) <= last);
    last = carryZ(z);
  }
  const old = {
    x: 3,
    z: -80,
    best: -90,
    st: 60,
    water: 50,
    bottles: 1,
    meals: 1,
    task: 4,
    coins: 2,
    collected: [132, 17],
    stage: 4,
    elapsed: 100,
    camp: true,
    win: false,
    fed: ["馬"],
  };
  const now = carrySave(old);
  assert.equal(now.route, ROUTE);
  assert.equal(stages[now.stage].name, "高山營地");
  assert.equal(now.x, pathX(now.z));
  assert.deepEqual(now.camps, [1]);
  assert.deepEqual(now.collected, [badges[0], badges[2]]);
  assert.equal(now.coins, 2);
  assert.deepEqual([now.meals, now.bottles, now.st], [3, 3, 60]);
  assert.deepEqual(now.fed, ["馬"]);
  assert.equal(carrySave(now), now, "moved once only");
  assert.equal(carrySave(null), null);
  assert.equal(carrySave({ ...old, task: 6 }).task, taskSpots.length);
  assert.ok(Number.isFinite(carrySave({}).z));
});
test("times from the short route are kept apart", () => {
  const old = cleanBook({
    best: 95,
    summits: 3,
    log: [{ name: "小山", time: 95, score: 5, at: 1 }],
  });
  assert.equal(old.best, null);
  assert.equal(old.oldBest, 95);
  assert.equal(old.summits, 3);
  assert.ok(old.flags.includes("fast"), "an earned medal stays");
  assert.equal(old.log[0].route, 1);
  const again = cleanBook(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(again, old);
  assert.ok(!cleanBook({ best: 200 }).flags.includes("fast"));
});
