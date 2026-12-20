import test from "node:test";
import assert from "node:assert/strict";
import { pick, describe, hazardText, taskUse } from "./inspect.js";
import { encounters } from "./events.js";
import { kinds } from "./hazards.js";
import { stops } from "./adventure.js";
import { stages } from "./world.js";
import { raiders } from "./raids.js";

// A simple camera at z = 10 looking towards -z, 100 px per metre at 1 m.
const project = (x, y, z) => {
  const depth = 10 - z;
  if (depth <= 0.1) return null;
  const scale = 600 / depth;
  return { x: 200 + x * scale, y: 300 - y * scale, depth, scale };
};
const item = (key, x, z, extra = {}) => ({
  key,
  x,
  y: 0,
  z,
  r: 0.5,
  h: 1,
  ...extra,
});
const tapOn = (o) => {
  const p = project(o.x, o.y + o.h / 2, o.z);
  return { x: p.x, y: p.y };
};
test("a tap finds the object under it and empty ground finds nothing", () => {
  const a = item("a", 0, 0),
    b = item("b", 3, 0);
  assert.equal(pick([a, b], tapOn(b), project), b);
  assert.equal(pick([a, b], { x: 10, y: 20 }, project), null);
  assert.equal(pick([], tapOn(a), project), null);
  assert.equal(
    pick([item("behind", 0, 20)], { x: 200, y: 300 }, project),
    null,
  );
});
test("nearer objects win, usable things beat scenery, hidden ones are skipped", () => {
  const near = item("near", 0, 2),
    far = item("far", 0, -4, { r: 2, h: 3 });
  assert.equal(pick([far, near], tapOn(near), project), near);
  const tree = item("tree", 0, 3, { plain: true }),
    deer = item("deer", 0, 1);
  assert.equal(pick([tree, deer], tapOn(deer), project), deer);
  assert.equal(
    pick([near, far], tapOn(near), project, (o) => o === near),
    far,
  );
});
test("small distant objects keep a finger-sized target", () => {
  const tiny = item("tiny", 0, -50, { r: 0.1, h: 0.2 }),
    p = tapOn(tiny);
  assert.equal(pick([tiny], { x: p.x + 16, y: p.y + 12 }, project), tiny);
});
test("every object on the mountain explains itself", () => {
  const ok = (d, tag) => {
    assert.ok(d?.icon && d.title && d.text.length > 8, tag);
    assert.ok(!/undefined|NaN|null/.test(d.title + d.text), tag + d.text);
  };
  for (const [name] of encounters) {
    const d = describe("animal", { name, fed: true });
    ok(d, name);
    assert.equal(d.text.includes("會搶你的"), !!raiders[name], name);
  }
  for (const kind of Object.keys(kinds)) {
    ok(describe("hazard", { kind }), kind);
    assert.ok(hazardText(kind).includes("扣 " + kinds[kind].loss + " 點"));
  }
  assert.equal(taskUse.length, stops.length);
  stops.forEach((_, index) => {
    for (const task of [0, index, 6])
      ok(describe("task", { index, task }), "task " + index);
  });
  for (const s of stages) ok(describe("sign", s), s.name);
  for (const type of [
    "vent",
    "badge",
    "cabin",
    "summit",
    "waterfall",
    "tree",
    "rock",
    "ice",
    "bush",
  ])
    ok(describe(type), type);
  ok(describe("rival", { name: "阿岳" }), "rival");
  ok(describe("peer", { name: "小山", win: true }), "peer");
  ok(describe("camp", { name: "高山營地" }), "camp");
  ok(
    describe("self", { name: "登山客", st: 50, water: 40, pace: 0.8 }),
    "self",
  );
  assert.equal(describe("nothing"), null);
});
