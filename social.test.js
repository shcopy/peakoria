import test from "node:test";
import assert from "node:assert/strict";
import {
  HELPS,
  TAUNTS,
  canGive,
  payHelp,
  takeHelp,
  calmChance,
  pushPower,
  pushResult,
  pushLoss,
  strangerTaps,
  validSocial,
  FLOOR,
} from "./social.js";
import { validEvent, acceptEvent } from "./events.js";
import { strangerSpots, START, SUMMIT, hazardSpots } from "./route.js";
import { rules, validScore, score } from "./scoring.js";

test("helping a teammate costs the giver and helps the other", () => {
  const giver = { st: 50, bottles: 1, meals: 0 },
    taker = { st: 40, bottles: 0, meals: 0 };
  assert.ok(canGive(giver, "lift"));
  assert.ok(canGive(giver, "water"));
  assert.ok(!canGive(giver, "meal"));
  payHelp(giver, "lift");
  takeHelp(taker, "lift");
  assert.deepEqual([giver.st, taker.st], [42, 55]);
  payHelp(giver, "water");
  takeHelp(taker, "water");
  assert.deepEqual([giver.bottles, taker.bottles], [0, 1]);
  // Lifting someone never drops the giver under the floor.
  assert.ok(!canGive({ st: FLOOR + 7 }, "lift"));
  assert.ok(canGive({ st: 5 }, "cheer"));
  takeHelp(taker, "cheer");
  assert.equal(taker.st, 60);
  takeHelp({ st: 99 }, "lift");
});

test("shoving matches weigh taps by stamina and never end a climb", () => {
  assert.ok(pushPower(30, 100) > pushPower(30, 20));
  assert.equal(pushPower(500, 100), pushPower(60, 100));
  assert.equal(pushPower(-3, 100), 0);
  assert.equal(pushResult(20, 10), 1);
  assert.equal(pushResult(10, 20), -1);
  assert.equal(pushResult(10, 10.5), 0);
  const s = { st: 14 };
  assert.equal(pushLoss(s), 4);
  assert.equal(s.st, FLOOR);
  assert.equal(pushLoss(s), 0);
  assert.ok(strangerTaps(0) >= 16 && strangerTaps(1) <= 26);
  assert.equal(calmChance(0), 0.5);
  assert.equal(calmChance(9), 0.9);
});

test("only well-formed social events pass, and they are rate limited", () => {
  const ok = [
    { kind: "help", id: "m2", what: "lift" },
    { kind: "taunt", id: "m2", line: TAUNTS.length - 1 },
    { kind: "backtalk", id: "m2", line: 0 },
    { kind: "makeup", id: "m2" },
    { kind: "push", id: "m2", step: "ask" },
    { kind: "push", id: "m2", step: "done", taps: 40, st: 77 },
  ];
  const bad = [
    { kind: "help", id: "m2", what: "money" },
    { kind: "help", id: "", what: "lift" },
    { kind: "taunt", id: "m2", line: 99 },
    { kind: "taunt", id: "m2", line: "你好" },
    { kind: "push", id: "m2", step: "done", taps: 61, st: 50 },
    { kind: "push", id: "m2", step: "win" },
  ];
  ok.forEach((e, i) => assert.ok(validEvent({ ...e, seq: i + 1 }), e.kind));
  bad.forEach((e, i) => assert.ok(!validEvent({ ...e, seq: i + 1 }), e.kind));
  for (const what of Object.keys(HELPS))
    assert.ok(validSocial({ kind: "help", id: "a", what }));
  const cache = new Map();
  assert.ok(acceptEvent(cache, "a", { ...ok[0], seq: 1 }, 0));
  assert.ok(!acceptEvent(cache, "a", { ...ok[0], seq: 2 }, 100));
  assert.ok(acceptEvent(cache, "a", { ...ok[0], seq: 3 }, 1000));
});

test("hikers on the trail stand apart from hazards and earn points", () => {
  assert.equal(strangerSpots.length, 9);
  for (const s of strangerSpots) {
    assert.ok(s.z < START && s.z > SUMMIT);
    for (const h of hazardSpots) assert.ok(Math.abs(h.z - s.z) > h.r);
  }
  const counts = rules.map((r) =>
    ["help", "calm", "push"].includes(r.kind) ? 1 : 0,
  );
  assert.equal(score(counts), 20 + 20 + 25 + 30);
  assert.ok(validScore(score(counts)));
});
