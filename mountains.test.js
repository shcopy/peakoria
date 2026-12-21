import test from "node:test";
import assert from "node:assert/strict";

// Each mountain is built the way the page builds it, from the saved choice.
async function load(key) {
  globalThis.localStorage = {
    getItem: (k) => (k === "peakoria-mountain" ? key : null),
    setItem() {},
  };
  try {
    return await import("./route.js?" + key);
  } finally {
    delete globalThis.localStorage;
  }
}
for (const key of ["main", "south", "kili"])
  test(key + ": stages, camps and the fork all fit on the trail", async () => {
    const r = await load(key);
    assert.equal(r.MOUNTAIN.key, key);
    assert.equal(r.stages.length, 11);
    for (let i = 1; i < r.stages.length; i++) {
      const [from, to] = [r.stages[i - 1].z, r.stages[i].z];
      assert.ok(from - to >= 50, r.stages[i - 1].name);
      const inside = (z) => z <= from && z > to;
      const things =
        r.encounters.filter(([, z]) => inside(z)).length +
        r.hazardSpots.filter((h) => inside(h.z)).length +
        r.vents.filter((v) => inside(v.z)).length;
      assert.ok(things >= 3, r.stages[i - 1].name + " " + things);
    }
    const points = [r.START, ...r.CAMPS.map((c) => c.z), r.SUMMIT];
    for (let i = 1; i < points.length; i++)
      assert.ok(points[i - 1] - points[i] < 420);
    const all = [
      ...r.encounters.map(([, z]) => z),
      ...r.badges,
      ...r.rivalSpots,
    ];
    // Rescued animals live in the pen beside the trailhead.
    const pen = r.encounters.filter((e) => e.length === 3);
    assert.deepEqual(
      pen.map(([n]) => n),
      r.PEN,
    );
    assert.ok(pen.every(([, z, side]) => z < r.START && side >= 10));
    assert.ok(r.encounters.length >= 30);
    assert.ok(
      all.every((z) => Number.isFinite(z) && z < r.START && z > r.SUMMIT),
    );
    assert.equal(new Set(r.badges).size, 12);
    assert.equal(r.taskSpots.length, 8);
    assert.equal(r.taskSpots[3].z, r.CAMPS[1].z);
    for (const [a, b] of [...r.bridges, ...r.iceSheets]) assert.ok(a > b);
    assert.ok(r.iceSheets.every(([a]) => r.zoneAt(a) === "snow"));
    assert.ok(r.vents.every((v) => r.zoneAt(v.z) === "lava"));
    if (key !== "kili") assert.equal(r.zoneAt(r.bridges[1][0] - 5), "bridge");
    // Every animal on the trail lives where its kind really lives.
    for (const [name, z, side] of r.encounters)
      if (side === undefined && z < r.START - 5)
        assert.ok(r.HABITATS[r.habitatAt(z)].includes(name), name + z);
    // The fork leaves and rejoins the trail and runs well apart in between.
    const { from, to } = r.FORK;
    assert.equal(r.forkOffset(from + 1), 0);
    assert.equal(r.forkOffset(to - 1), 0);
    assert.ok(Math.abs(r.forkOffset((from + to) / 2)) > 12);
    assert.ok(!r.CAMPS.some((c) => c.z < from + 3 && c.z > to - 3));
    assert.ok(!r.bridges.some(([a, b]) => a > to && b < from));
    for (const s of r.forkStops) {
      assert.ok(r.onBranch(r.branchX(s.z), s.z));
      assert.ok(!r.onBranch(r.pathX(s.z), s.z));
      assert.ok(r.trackGap(s.x, s.z) < 3);
    }
  });

test("Kilimanjaro has savanna animals below and no animals on the glacier", async () => {
  const k = await load("kili");
  assert.equal(k.MOUNTAIN.name, "吉力馬札羅山");
  const low = k.encounters.filter(
    ([, z, s]) => s === undefined && z > k.MOUNTAIN.savanna,
  );
  for (const n of ["獅子", "長頸鹿", "大象"])
    assert.ok(
      low.some(([m]) => m === n),
      n,
    );
  assert.ok(!k.encounters.some(([, z]) => k.zoneAt(z) === "snow"));
  assert.deepEqual(k.PEN, ["無尾熊"]);
  assert.equal(k.vents.length, 0);
  assert.equal(k.storeKey("peakoria-v1"), "peakoria-kili");
});
test("each mountain keeps its own saves and leaderboard", async () => {
  const main = await load("main"),
    south = await load("south");
  assert.equal(main.storeKey("peakoria-v1"), "peakoria-v1");
  assert.equal(south.storeKey("peakoria-v1"), "peakoria-south");
  assert.equal(south.storeKey("peakoria-book-v1"), "peakoria-book-south");
  assert.notEqual(main.ROUTE, south.ROUTE);
  // A south save is never treated as an old main-peak save.
  assert.equal(south.carrySave({ route: 1, z: 20 }), null);
  const { cleanEntry, boardKey } = await import("./board.js");
  const raw = {
    token: "a".repeat(32),
    name: "小山",
    time: 400,
    score: 10,
    hero: 0,
    sex: 0,
    route: south.ROUTE,
  };
  assert.equal(cleanEntry(raw).route, south.ROUTE);
  assert.equal(cleanEntry({ ...raw, route: 9 }), null);
  assert.notEqual(boardKey(main.ROUTE), boardKey(south.ROUTE));
});
