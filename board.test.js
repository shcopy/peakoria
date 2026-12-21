import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addEntry,
  cleanEntry,
  publicBoard,
  tokenId,
  BOARD_SIZE,
  MIN_TIME,
} from "./board.js";
import { ROUTE } from "./route.js";

const token = (n) => n.toString(16).padStart(32, "0");
const raw = (n, time, score = 50) => ({
  token: token(n),
  name: "山友" + n,
  time,
  score,
  route: ROUTE,
});

test("results that cannot be real are refused", () => {
  assert.ok(cleanEntry(raw(1, 400)));
  assert.equal(cleanEntry(raw(1, MIN_TIME - 1)), null);
  assert.equal(cleanEntry({ ...raw(1, 400), route: 1 }), null);
  assert.equal(cleanEntry({ ...raw(1, 400), token: "abc" }), null);
  assert.equal(cleanEntry({ ...raw(1, 400), name: "  " }), null);
  assert.equal(cleanEntry({ ...raw(1, 400), score: 7 }), null);
  assert.equal(cleanEntry(raw(1, 400)).name, "山友1");
  assert.equal(
    cleanEntry({ ...raw(1, 400), name: "<b>阿明</b>" }).name,
    "b阿明/b",
  );
});

test("each device keeps only its fastest time and its best score", () => {
  let b = addEntry(null, cleanEntry(raw(1, 500, 20)), 1);
  b = addEntry(b, cleanEntry(raw(1, 450, 10)), 2);
  b = addEntry(b, cleanEntry(raw(1, 600, 90)), 3);
  b = addEntry(b, cleanEntry(raw(2, 420, 5)), 4);
  assert.deepEqual(
    b.fast.map((e) => [e.name, e.time]),
    [
      ["山友2", 420],
      ["山友1", 450],
    ],
  );
  assert.deepEqual(
    b.high.map((e) => [e.name, e.score]),
    [
      ["山友1", 90],
      ["山友2", 5],
    ],
  );
});

test("the board holds a limited number of rows and never shows tokens", async () => {
  let b = null;
  for (let i = 1; i <= BOARD_SIZE + 9; i++)
    b = addEntry(
      b,
      { ...cleanEntry(raw(i, 300 + i)), id: await tokenId(token(i)) },
      i,
    );
  assert.equal(b.fast.length, BOARD_SIZE);
  assert.equal(b.fast.at(-1).time, 300 + BOARD_SIZE);
  const seen = publicBoard(b);
  assert.ok(
    seen.fast.every((e) => !("token" in e) && /^[0-9a-f]{12}$/.test(e.id)),
  );
  assert.equal(seen.fast[0].id, await tokenId(token(1)));
});
