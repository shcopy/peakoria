import test from "node:test";
import assert from "node:assert/strict";
import {
  LEG_RULES,
  RACERS,
  legAt,
  racerZ,
  racerTime,
  placing,
  splits,
  lakeDepth,
  aidStations,
} from "./race.js";
import { MOUNTAINS } from "./route.js";

const tri = MOUNTAINS.find((m) => m.race);
const course = { start: tri.start, finish: tri.summit, legs: tri.legs };

test("the course runs swim, bike and run in that order", () => {
  const { legs } = tri;
  assert.equal(legAt(150, legs), "swim");
  assert.equal(legAt(legs.swim - 1, legs), "t1");
  assert.equal(legAt(legs.t1 - 1, legs), "bike");
  assert.equal(legAt(legs.bike - 1, legs), "t2");
  assert.equal(legAt(legs.t2 - 1, legs), "run");
  assert.ok(LEG_RULES.bike.cruise > LEG_RULES.run.cruise);
  assert.ok(LEG_RULES.run.cruise > LEG_RULES.swim.cruise);
  // Cruising the whole way takes about ten minutes.
  const cruise = racerTime({ swim: 1, bike: 1, run: 1, change: 4 }, course);
  assert.ok(cruise > 480 && cruise < 640, String(cruise));
});

test("computer racers move steadily and finish at their own times", () => {
  for (const r of RACERS) {
    let last = course.start;
    for (
      let t = 0;
      t <= r.time + 30 || t <= racerTime(r, course) + 30;
      t += 5
    ) {
      const z = racerZ(r, t, course);
      assert.ok(z <= last + 1e-9);
      last = z;
    }
    assert.equal(racerZ(r, racerTime(r, course) + 1, course), course.finish);
  }
  const times = RACERS.map((r) => racerTime(r, course));
  assert.equal(new Set(times.map(Math.round)).size, RACERS.length);
  // The swimmer leads out of the water, the cyclist is fastest on the bike.
  const out = RACERS.map((r) => racerZ(r, 100, course));
  assert.equal(out.indexOf(Math.min(...out)), 0);
});

test("placings put finishers first by time, then the furthest along", () => {
  assert.equal(placing({ z: -500 }, [{ z: -400 }, { z: -600 }]), 2);
  assert.equal(
    placing({ z: course.finish, time: 500 }, [
      { z: -2000 },
      { z: course.finish, time: 480 },
    ]),
    2,
  );
  assert.equal(placing({ z: -100 }, [{ z: course.finish, time: 400 }]), 2);
  const s = splits({ swim: 150, t1: 156, bike: 350, t2: 354, run: 550 });
  assert.deepEqual(s, { swim: 150, t1: 6, bike: 194, t2: 4, run: 196 });
});

test("the lake is deep in the middle and dry at both shores", () => {
  const { legs } = tri;
  assert.equal(lakeDepth(0, course.start, 0, legs, course.start), 0);
  assert.ok(lakeDepth(0, 60, 0, legs, course.start) > 2);
  assert.equal(lakeDepth(0, legs.swim - 10, 0, legs, course.start), 0);
  assert.equal(lakeDepth(80, 60, 0, legs, course.start), 0);
  const aid = aidStations(legs, course.finish);
  assert.equal(aid.length, 4);
  assert.ok(aid.slice(0, 2).every((z) => legAt(z, legs) === "bike"));
  assert.ok(aid.slice(2).every((z) => legAt(z, legs) === "run"));
});

test("a room starts only when everyone in it is ready", async () => {
  const { allReady, validStart } = await import("./race.js");
  const ready = new Map([
    ["a", true],
    ["b", false],
  ]);
  assert.ok(!allReady(["a", "b"], ready));
  ready.set("b", true);
  assert.ok(allReady(["a", "b"], ready));
  assert.ok(!allReady(["a", "b", "c"], ready));
  assert.ok(allReady(["a"], ready));
  assert.ok(validStart({ step: "go" }));
  assert.ok(!validStart({ step: "win" }));
  const { validEvent } = await import("./events.js");
  assert.ok(validEvent({ kind: "race", step: "ready", seq: 1 }));
  assert.ok(!validEvent({ kind: "race", step: "cheat", seq: 2 }));
});

test("obstacles sit on the bike and run legs only", async () => {
  globalThis.localStorage = { getItem: () => "tri", setItem() {} };
  const r = await import("./route.js?tri-obstacles");
  delete globalThis.localStorage;
  const l = r.MOUNTAIN.legs;
  assert.ok(r.hazardSpots.length > 40);
  for (const h of r.hazardSpots) {
    assert.ok(h.z < l.t1 - 15, "none in the lake or first transition");
    assert.ok(
      !(h.z < l.bike + 5 && h.z > l.t2 - 10),
      "none in the second transition",
    );
    assert.ok(h.z > r.SUMMIT + 20, "the finish straight is clear");
  }
});

test("the lake has logs to swim round, jellyfish and fish, all inside the lane", async () => {
  const { swimObjects, jellyAt, STING } = await import("./race.js");
  const lake = swimObjects(course.start, tri.legs.swim);
  assert.equal(lake.logs.length, 6);
  assert.equal(lake.jellies.length, 10);
  assert.ok(lake.fish.length >= 4);
  for (const l of lake.logs) {
    assert.ok(l.z < course.start - 10 && l.z > tri.legs.swim + 10);
    // Each log leaves at least two metres of open water beside it in the 14 m lane.
    const half = (Math.abs(Math.cos(l.turn)) * l.length) / 2;
    const left = l.side - half + 7,
      right = 7 - (l.side + half);
    assert.ok(Math.max(left, right) > 2, "a way past log " + l.id);
  }
  for (const j of lake.jellies)
    for (const t of [0, 30, 90]) {
      const p = jellyAt(j, t);
      assert.ok(Math.abs(p.side) < 6.5);
      assert.ok(p.z < course.start - 5 && p.z > tri.legs.swim + 5);
    }
  // The same moment puts a jellyfish in the same place for everyone.
  assert.deepEqual(jellyAt(lake.jellies[3], 42), jellyAt(lake.jellies[3], 42));
  assert.ok(STING.loss > 0 && STING.slow < 1);
});

test("racers run across the beach and swim only where it is deep", async () => {
  const { inLake } = await import("./race.js");
  const { legs } = tri;
  assert.ok(!inLake(0, course.start, 0, legs, course.start));
  assert.ok(!inLake(0, course.start - 5, 0, legs, course.start));
  assert.ok(inLake(0, 80, 0, legs, course.start));
  assert.ok(!inLake(0, legs.swim - 2, 0, legs, course.start));
});

test("the dive goes from standing to flat in the water with a short flight", async () => {
  const { divePose, DIVE_TIME } = await import("./race.js");
  assert.ok(DIVE_TIME > 0.4 && DIVE_TIME < 1.2);
  assert.deepEqual(divePose(0), { tilt: 0, lift: 0 });
  assert.equal(divePose(1).tilt, 1);
  assert.ok(divePose(0.5).lift > 0.5);
  assert.ok(divePose(0.3).tilt < divePose(0.7).tilt);
});
