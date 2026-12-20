import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { contest, dodged, splash, rivalList } from "./battle.js";
import { createWildlife, distance } from "./wildlife.js";
import { validEvent, acceptEvent } from "./events.js";
import { counters, earn, score, rules } from "./scoring.js";
import { heroes } from "./heroes.js";
import { poses, strike } from "./poses.js";
import { hiker } from "./hiker.js";
import {
  stages,
  START,
  SUMMIT,
  zoneAt,
  weathers,
  entryWeather,
  nextWeather,
  vents,
  ventAt,
  VENT_RADIUS,
  glide,
  terrainSpeed,
  ventAhead,
  onSheet,
  gust,
} from "./world.js";
const path = (z) =>
  17 * Math.sin((160 - z) * 0.028) + 5 * Math.sin((160 - z) * 0.061);
const world = () => createWildlife(new Scene(), path, () => 0);

test("all clients agree on three runners and one winner, and every runner can win", () => {
  const a = world().animals,
    b = world().animals.reverse(),
    spot = { x: path(40), z: 40 },
    wins = new Map();
  for (let seed = 0; seed < 600; seed++) {
    const one = contest(a, spot, seed),
      two = contest(b, spot, seed);
    assert.equal(one.winner.id, two.winner.id);
    assert.deepEqual(
      one.runners.map((r) => r.id),
      two.runners.map((r) => r.id),
    );
    wins.set(one.winner.id, (wins.get(one.winner.id) ?? 0) + 1);
  }
  assert.equal(wins.size, 3);
  for (const n of wins.values()) assert.ok(n > 140, "fair " + n);
});
test("a scramble can be held anywhere on the trail", () => {
  const a = world().animals;
  for (let z = START; z >= SUMMIT; z -= 5)
    assert.ok(contest(a, { x: path(z), z }, 1).runners.length >= 2, String(z));
});
test("animals run to the fruit, jostle and return home", () => {
  const wild = world(),
    a = wild.animals[3],
    me = { x: path(140), z: 140 };
  a.rush = { x: 4, z: 138, cx: 5, cz: 138, start: 0, stay: 4300 };
  wild.frame(2500, me);
  assert.ok(Math.hypot(a.root.position.x - 4, a.root.position.z - 138) < 0.6);
  wild.frame(6000, me);
  assert.equal(a.rush, null);
  wild.frame(6100, me);
  assert.ok(distance(a, a.root.position) < 0.6);
});
test("fruit hits cost stamina but never knock a hiker out", () => {
  const s = { st: 50 };
  assert.equal(splash(s), 6);
  s.st = 12;
  splash(s);
  splash(s);
  assert.equal(s.st, 10);
  s.st = 4;
  assert.equal(splash(s), 0);
  assert.equal(s.st, 4);
  const spot = { x: 0, z: 0 };
  assert.equal(dodged({ x: 0.4, z: 0.2 }, 0, spot), false);
  assert.ok(dodged({ x: 1.3, z: 0 }, 0, spot));
  assert.ok(dodged({ x: 0, z: 0 }, 0.8, spot));
});
test("battle events are validated and throttled with other throws", () => {
  assert.ok(validEvent({ kind: "smash", seq: 1, target: "peer", id: "a" }));
  assert.ok(validEvent({ kind: "smash", seq: 1, target: "animal", id: 3 }));
  assert.equal(
    validEvent({ kind: "smash", seq: 1, target: "rival", id: 0 }),
    false,
  );
  const e = { kind: "scatter", seq: 1, x: 2, z: -300, seed: 5 };
  assert.ok(validEvent(e));
  for (const bad of [
    { x: NaN },
    { x: 99 },
    { z: -1900 },
    { seed: -1 },
    { seed: 1.5 },
    { seed: 1e6 },
  ])
    assert.equal(validEvent({ ...e, ...bad }), false);
  const cache = new Map();
  assert.ok(acceptEvent(cache, "a", e, 0));
  assert.equal(
    acceptEvent(
      cache,
      "a",
      { kind: "smash", seq: 2, target: "peer", id: "b" },
      500,
    ),
    false,
  );
});
test("new rules pay once per call and keep the old four in place", () => {
  const s = { interactions: counters([1, 1, 1, 1]) };
  assert.equal(score(s.interactions), 50);
  assert.equal(earn(s, "duel", "win"), 40);
  assert.equal(earn(s, "scatter", "win"), 30);
  assert.equal(earn(s, "nothing", "win"), 0);
  assert.equal(score(s.interactions), 120);
  assert.equal(new Set(rules.map((r) => r.kind + r.target)).size, rules.length);
});
test("eleven stages run in order and every upper zone has its own weather", () => {
  assert.equal(stages.length, 11);
  assert.ok(stages.every((s, i) => !i || s.z < stages[i - 1].z));
  assert.deepEqual([0, -520, -650, -800, -1000, SUMMIT].map(zoneAt), [
    "forest",
    "forest",
    "snow",
    "lava",
    "bridge",
    "star",
  ]);
  for (const { z } of stages)
    for (let roll = 0; roll <= 1; roll += 0.05)
      assert.ok(weathers[nextWeather(z, entryWeather(z), roll)]);
  assert.equal(nextWeather(-800, "ash", 0.5), "ash");
});
test("weather changes climbing speed in both directions", () => {
  assert.equal(weathers.clear.speed, 1);
  assert.ok(weathers.tail.speed > 1);
  for (const id of ["hot", "fog", "rain", "snow", "storm", "ash", "wind"])
    assert.ok(weathers[id].speed < 1 && weathers[id].speed >= 0.5, id);
  assert.ok(weathers.storm.speed < weathers.snow.speed);
});
test("vents warn before erupting and always leave a way past", () => {
  for (const v of vents) {
    let last = "idle";
    for (let t = 0; t < 8; t += 0.05) {
      const { state, k } = ventAt(v, t);
      assert.ok(k >= 0 && k <= 1.0001);
      if (state === "erupt") assert.notEqual(last, t ? "idle" : "");
      last = state;
    }
    assert.ok(Math.abs(v.side) + VENT_RADIUS < 23);
    assert.ok(zoneAt(v.z) === "lava");
  }
  // Someone walking along is told to wait, but never for long.
  for (const v of vents.filter((v) => Math.abs(v.side) < 0.5)) {
    let wait = 0,
      longest = 0;
    for (let t = 0; t < 12; t += 0.05) {
      wait = ventAhead(path(v.z) + v.side, v.z + 2, t) ? wait + 0.05 : 0;
      longest = Math.max(longest, wait);
    }
    assert.ok(longest > 0.8 && longest < 2.2, String(longest));
  }
});
test("ice keeps hikers gliding, rock stops them, and the bridge rewards staying on it", () => {
  const on = glide({ x: 0, z: -5 }, { x: 0, z: 0 }, -640, 0.05),
    off = glide({ x: 0, z: -5 }, { x: 0, z: 0 }, 0, 0.05);
  assert.ok(on.z < -4);
  assert.equal(Math.abs(off.z), 0);
  assert.equal(terrainSpeed(-1000, 3.2), 0.5);
  assert.equal(terrainSpeed(-1000, 1), 1);
  assert.equal(terrainSpeed(0, 9), 1);
  for (let t = 0; t < 60; t++) assert.ok(Math.abs(gust(t)) <= 3.8);
});
test("every character and pose stays finite, and walking clears the pose", () => {
  assert.ok(heroes.length >= 8 && poses.length >= 8);
  assert.ok(rivalList.every(([, z, hero]) => z > SUMMIT && heroes[hero]));
  heroes.forEach((_, i) => {
    const m = hiker(0, i);
    m.userData.animate(0.02, 0, 0);
    const before = m.userData.palm.getWorldPosition(m.position.clone());
    poses.forEach((_, k) => {
      m.userData.strike(k + 1, 1);
      const p = m.userData.palm.getWorldPosition(m.position.clone());
      assert.ok(p.toArray().every(Number.isFinite));
      m.userData.animate(0.02, 0, 0);
    });
    const after = m.userData.palm.getWorldPosition(m.position.clone());
    assert.ok(before.distanceTo(after) < 1e-5, String(i));
  });
  assert.equal(typeof strike, "function");
});
