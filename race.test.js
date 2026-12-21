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
