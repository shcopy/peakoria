import test from "node:test";
import assert from "node:assert/strict";
import { createRaids, raiders, LIMIT } from "./raids.js";
import { createSolids } from "./solids.js";
import { encounters } from "./events.js";
const path = () => 0;
// Runs one raid against a scripted hiker.
function play({
  name = "猴子",
  stock,
  move = () => {},
  jump = () => 0,
  act = () => {},
  eating = false,
  seconds = 40,
}) {
  const a = {
    id: 1,
    name,
    x: 2,
    z: 4,
    until: 0,
    girth: 0.45,
    root: { position: { x: 2, y: 0, z: 4 } },
  };
  const log = [],
    me = { x: 0, z: 0, jump: 0, eating, busy: false };
  const raids = createRaids({
    animals: [a],
    pathX: path,
    solids: createSolids(() => -50),
    random: () => 0,
    emit: (type) => {
      log.push(type);
      if (type === "steal") stock[raids.current.food]--;
      if (type === "recover") stock[raids.current.food]++;
    },
  });
  let closest = Infinity;
  for (let t = 1; t < seconds * 60; t++) {
    const now = (t * 1000) / 60;
    me.jump = jump(now, raids.current);
    move(me, raids.current, now);
    act(raids, a, now);
    raids.step(me, stock, now, 1 / 60);
    if (a.raid)
      closest = Math.min(closest, Math.hypot(a.raid.x - me.x, a.raid.z - me.z));
    if (log.length && !raids.current) break;
  }
  return { log, stock, raids, a, closest };
}
test("a hiker who stands still loses one item, and only one", () => {
  const { log, stock, a, closest } = play({ stock: { berries: 5, meals: 2 } });
  assert.deepEqual(log, ["notice", "steal", "eaten"]);
  assert.deepEqual(stock, { berries: 4, meals: 2 });
  assert.equal(a.raid, null);
  assert.ok(closest >= 0.8, "bodies never overlap: " + closest);
});
test("running away shakes off every raider", () => {
  for (const name of Object.keys(raiders)) {
    const { log, stock } = play({
      name,
      stock: { berries: 3, meals: 3 },
      move: (me, raid) => raid && (me.z -= 8.5 / 60),
    });
    assert.deepEqual(log, ["notice", "shake"], name);
    assert.deepEqual(stock, { berries: 3, meals: 3 });
  }
});
test("a runner can catch every thief and gets the food back", () => {
  for (const name of Object.keys(raiders)) {
    const { log, stock } = play({
      name,
      stock: { berries: 3, meals: 3 },
      move: (me, raid) => {
        if (raid?.phase !== "flee") return;
        const p = raid.a.raid,
          d = Math.hypot(p.x - me.x, p.z - me.z);
        const go = Math.min(8.5 / 60, Math.max(0, d - 0.85));
        me.x += ((p.x - me.x) / d) * go;
        me.z += ((p.z - me.z) / d) * go;
      },
    });
    assert.deepEqual(log, ["notice", "steal", "recover"], name);
    assert.deepEqual(stock, { berries: 3, meals: 3 });
  }
});
test("a jump makes the pounce miss, and pinecones work before and after a theft", () => {
  const hop = play({
    stock: { berries: 1, meals: 0 },
    jump: (_, raid) => (raid?.phase === "chase" ? 0.9 : 0),
  });
  assert.ok(hop.log.includes("miss") && !hop.log.includes("steal"));
  const early = play({
    stock: { berries: 2, meals: 0 },
    act: (raids, a, now) =>
      raids.current?.phase === "chase" && raids.hit(a, now),
  });
  assert.deepEqual(early.log, ["notice", "scare"]);
  const late = play({
    stock: { berries: 2, meals: 0 },
    act: (raids, a, now) =>
      raids.current?.phase === "flee" && raids.hit(a, now),
  });
  assert.deepEqual(late.log, ["notice", "steal", "recover"]);
  assert.equal(late.stock.berries, 2);
});
test("eating tempts fruit lovers too, and empty pockets are left alone", () => {
  const { log, stock } = play({
    eating: true,
    stock: { berries: 4, meals: 2 },
  });
  assert.equal(log[1], "steal");
  assert.deepEqual(stock, { berries: 4, meals: 1 });
  assert.deepEqual(play({ stock: { berries: 0, meals: 3 } }).log, []);
});
test("raids rest between attacks and after a new start", () => {
  const { raids, a } = play({ stock: { berries: 5, meals: 0 } });
  const me = { x: 0, z: 0, jump: 0 };
  a.until = 0;
  const now = 40000;
  raids.step(me, { berries: 5, meals: 0 }, 22000, 0.1);
  assert.equal(raids.current, null);
  raids.reset(now);
  raids.step(me, { berries: 5 }, now + 20000, 0.1);
  assert.equal(raids.current, null);
  raids.step(me, { berries: 5 }, now + 26000, 0.1);
  assert.equal(raids.current.phase, "notice");
  raids.reset(now);
  assert.equal(a.raid, null);
  assert.ok(LIMIT.notice >= 1000);
  const names = new Set(encounters.map(([n]) => n));
  assert.ok(Object.keys(raiders).every((n) => names.has(n)));
});
