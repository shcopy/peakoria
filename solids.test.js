import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { createSolids, BODY } from "./solids.js";
import { createWildlife } from "./wildlife.js";
import { hiker } from "./hiker.js";
import { heroes, heroName, sexes, sexMark, validSex } from "./heroes.js";
import { validPose } from "./online.js";
const flat = () => -50;
const gap = (b, o) => Math.hypot(b.x - o.x, b.z - o.z) - (o.r + BODY);

test("a hiker walks up to a body but never through it, even on a slow frame", () => {
  const other = { x: 0, z: 0, r: 0.3 };
  for (const speed of [0.05, 0.5, 2, 6]) {
    const solids = createSolids(flat),
      me = { x: 0.01, z: 4 };
    for (let i = 0; i < 400; i++) {
      solids.move(me, 0, -speed, 0, [other], 0.05);
      assert.ok(gap(me, other) > -1e-3, "speed " + speed);
      if (me.z < -3) break;
    }
  }
});
test("glancing contact slides along the obstacle", () => {
  const solids = createSolids(flat),
    me = { x: 0.3, z: 2 };
  solids.add(0, 0, 0.5);
  for (let i = 0; i < 80; i++) solids.move(me, 0, -0.1, 0, [], 0.02);
  assert.ok(me.z < -2 && me.x > 0.75);
});
test("hikers who start on one spot part smoothly in opposite directions", () => {
  const solids = createSolids(flat),
    a = { x: 0, z: 0 },
    b = { x: 0, z: 0 };
  for (let i = 0; i < 60; i++) {
    const ax = a.x;
    const A = { ...a, r: 0.3, nudge: 1 },
      B = { ...b, r: 0.3, nudge: -1 };
    solids.move(a, 0, 0, 0, [B], 0.016);
    solids.move(b, 0, 0, 0, [A], 0.016);
    assert.ok(Math.abs(a.x - ax) < 0.08, "no snapping");
  }
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.59);
});
test("cabins block on every side, low rocks can be jumped, used crates vanish", () => {
  const solids = createSolids(flat);
  solids.box(0, 0, 3, 2.5);
  for (const [x, z, dx, dz] of [
    [0, 6, 0, -0.2],
    [0, -6, 0, 0.2],
    [6, 0, -0.2, 0],
    [-6, 0, 0.2, 0],
  ]) {
    const me = { x, z };
    for (let i = 0; i < 100; i++) solids.move(me, dx, dz, 0, [], 0.05);
    assert.ok(Math.abs(me.x) >= 3 + BODY || Math.abs(me.z) >= 2.5 + BODY);
  }
  let there = true;
  solids.add(0, 30, 0.5, { top: 0.5 });
  solids.add(0, 40, 0.5, { when: () => there });
  const over = { x: 0, z: 31.5 };
  solids.move(over, 0, -3, 0.8, [], 0.2);
  assert.ok(over.z < 29);
  assert.ok(solids.overlaps(0, 40));
  there = false;
  assert.equal(solids.overlaps(0, 40), false);
});
test("scenery always leaves the middle of the trail open", () => {
  const solids = createSolids(() => 0);
  for (let z = 0; z < 60; z++) {
    solids.add(1.8 + (z % 4), z, 3);
    solids.add(-1.6 - (z % 3), z, 3);
  }
  const me = { x: 0, z: 59 };
  for (let i = 0; i < 700; i++) solids.move(me, 0, -0.1, 0, [], 0.02);
  assert.ok(me.z < 0);
});
test("every animal has a sensible body and keeps the trail passable", () => {
  const path = (z) =>
    17 * Math.sin((160 - z) * 0.028) + 5 * Math.sin((160 - z) * 0.061);
  const wild = createWildlife(new Scene(), path, () => 0);
  for (const a of wild.animals) {
    assert.ok(a.girth >= 0.28 && a.girth <= 0.75, a.name);
    assert.ok(
      Math.abs(a.x - path(a.z)) + 2.9 - a.girth - 0.24 > 2 * BODY,
      a.name,
    );
  }
});
test("gender changes the build, not the rules, and old hikers stay valid", () => {
  const shape = (sex, hero) => {
    const list = [];
    hiker(0, hero, sex).traverse(
      (o) => o.isMesh && list.push(o.geometry.uuid, ...o.position, ...o.scale),
    );
    return list.join();
  };
  heroes.forEach((h, i) => {
    assert.notEqual(shape(0, i), shape(1, i), h.name);
    for (const sex of [0, 1, 2]) assert.ok(heroName(i, sex));
  });
  assert.equal(heroName(2, 0), "斗笠阿伯");
  assert.equal(heroName(2, 1), "斗笠阿嬤");
  assert.equal(heroName(2, 2), "斗笠旅人");
  assert.deepEqual(
    sexes.map((_, i) => sexMark(i)),
    [" ♂", " ♀", ""],
  );
  assert.equal(sexMark(undefined), "");
  for (const v of [undefined, 0, 1, 2]) assert.ok(validSex(v));
  for (const v of [-1, 3, "0", null]) assert.equal(validSex(v), false);
  const pose = {
    name: "小山",
    x: 2,
    z: 85,
    a: 0,
    j: 0,
    gait: 0,
    color: 1,
    win: false,
    wave: 0,
    seq: 1,
  };
  assert.ok(validPose(pose) && validPose({ ...pose, sex: 1 }));
  assert.equal(validPose({ ...pose, sex: 9 }), false);
});
