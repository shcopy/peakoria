import test from "node:test";
import assert from "node:assert/strict";
import { Box3 } from "three";
import {
  makeCode,
  displayCode,
  cleanCode,
  validCode,
  cleanName,
  validPose,
  Party,
} from "./online.js";
import { hiker, colors } from "./hiker.js";

test("invites round-trip in mixed case and reject ambiguous or malformed codes", () => {
  for (let i = 0; i < 128; i++) {
    const code = makeCode();
    assert.ok(validCode(code));
    assert.equal(cleanCode(" " + displayCode(code).toLowerCase() + " "), code);
  }
  for (const code of [
    "",
    "AAAAAAAAAAA1",
    "AAAAAAAAAAAI",
    "000000000000",
    "ABCD2345EFGHX",
  ])
    assert.equal(validCode(code), false);
});
test("invalid room leaves current session intact", async () => {
  const party = new Party({});
  party.code = "ABCD2345EFGH";
  await assert.rejects(party.join("oops"));
  assert.equal(party.code, "ABCD2345EFGH");
});
test("do not render control characters or invalid coordinates", () => {
  assert.equal(cleanName("  雲\u202e杉<>  "), "雲杉");
  const pose = {
    x: 0,
    z: 160,
    j: 0,
    a: 0,
    gait: 0,
    color: 1,
    name: "雲杉",
    seq: 1,
    wave: 0,
    win: false,
  };
  assert.ok(validPose(pose));
  for (const patch of [
    { x: NaN },
    { z: -155 },
    { a: Infinity },
    { gait: 3 },
    { win: "yes" },
    { j: -1 },
    { seq: -1 },
    { color: colors.length },
    { name: "   " },
    { wave: null },
  ]) {
    assert.equal(validPose({ ...pose, ...patch }), false);
  }
});
test("all jackets have independently animated joints and feet at ground level", () => {
  const still = hiker();
  const bounds = () => new Box3().setFromObject(still, true);
  const before = bounds();
  assert.ok(Math.abs(before.min.y) < 0.04);
  assert.ok(before.max.y > 1.8 && before.max.y < 2.1);
  for (const i of colors.keys()) {
    const moving = hiker(i);
    moving.userData.animate(0.04, 2, 0.5, 1);
    const box = new Box3().setFromObject(moving, true);
    assert.ok(Number.isFinite(box.max.y));
    assert.notDeepEqual(box, before);
    assert.deepEqual(bounds(), before);
  }
});
