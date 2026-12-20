import test from "node:test";
import assert from "node:assert/strict";
import {
  achievements,
  cleanBook,
  clock,
  createBook,
  sortLog,
  titleName,
  unlocked,
  FAST,
} from "./book.js";
import { encounters, zodiac } from "./events.js";
import { validPose } from "./online.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};
const ids = (list) => list.map((a) => a.id);

test("a corrupted handbook falls back to safe values", () => {
  const empty = cleanBook();
  assert.deepEqual(
    cleanBook({
      summits: -2,
      best: "fast",
      top: 1.5,
      shares: null,
      fed: "猴子",
      shots: ["恐龍", 3],
      flags: ["bogus"],
      title: "summit",
    }),
    empty,
  );
  assert.deepEqual(cleanBook([]), empty);
  assert.deepEqual(cleanBook({ fed: ["馬", "馬"] }).fed, ["馬"]);
  const storage = memory();
  storage.setItem("peakoria-book-v1", "{oops");
  assert.deepEqual(createBook(storage).data, empty);
});
test("the handbook persists, and works when storage is blocked", () => {
  const storage = memory();
  createBook(storage).summit({ elapsed: 90 });
  assert.equal(createBook(storage).data.summits, 1);
  const blocked = {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  };
  for (const s of [null, blocked]) {
    const book = createBook(s);
    book.shared();
    book.shared();
    assert.equal(book.data.shares, 2);
  }
});
test("two tabs add to the same handbook", () => {
  const storage = memory(),
    a = createBook(storage),
    b = createBook(storage);
  a.fed("馬");
  b.fed("猴子");
  a.shared();
  assert.deepEqual(new Set(a.data.fed), new Set(["馬", "猴子"]));
});
test("summit records keep the fastest time and announce only real improvements", () => {
  const book = createBook(memory());
  const first = book.summit({ elapsed: FAST + 20 });
  assert.deepEqual(ids(first.fresh), ["summit"]);
  assert.equal(first.record, false);
  assert.deepEqual(book.summit({ elapsed: FAST + 40 }), {
    fresh: [],
    record: false,
  });
  const fast = book.summit({ elapsed: FAST, party: true });
  assert.equal(fast.record, true);
  assert.deepEqual(ids(fast.fresh), ["fast", "party"]);
  assert.equal(book.data.best, FAST);
  assert.equal(book.data.summits, 3);
});
test("feeding across journeys and photographs unlock once", () => {
  const seen = [],
    book = createBook(memory(), (list) => seen.push(...ids(list)));
  for (const name of [...zodiac, ...zodiac]) book.fed(name);
  assert.deepEqual(seen, ["zodiac"]);
  assert.deepEqual(book.photographed(["馬", "猴子"]), ["馬", "猴子"]);
  assert.deepEqual(book.photographed(["馬"]), []);
  const all = [...new Set(encounters.map(([n]) => n))];
  for (const name of all) book.fed(name);
  book.photographed(all);
  assert.deepEqual(seen, ["zodiac", "friends", "photo", "album"]);
});
test("a 2.3 save is imported once without false records", () => {
  const book = createBook(memory());
  const save = {
    fed: ["馬", "猴子"],
    task: 6,
    coins: 8,
    win: true,
    elapsed: 5,
  };
  book.absorb(save);
  book.absorb(save);
  book.absorb(null);
  assert.equal(book.data.summits, 1);
  assert.equal(book.data.best, null);
  assert.deepEqual(ids(unlocked(book.data)), ["summit", "patrol", "badges"]);
});
test("only earned titles can be worn, and unknown future titles keep the hiker visible", () => {
  const book = createBook(memory());
  book.setTitle("summit");
  assert.equal(book.titleIndex(), undefined);
  book.summit({ elapsed: 80 });
  book.setTitle("summit");
  assert.equal(titleName(book.titleIndex()), "雲海旅人");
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
  for (const title of [undefined, 0, achievements.length, 63])
    assert.ok(validPose({ ...pose, title }));
  for (const title of [-1, 64, 1.5, "summit", null])
    assert.equal(validPose({ ...pose, title }), false);
  assert.equal(titleName(63), "");
  book.setTitle("summit");
  assert.equal(book.titleIndex(), undefined);
});
test("times read as minutes and seconds", () => {
  assert.equal(clock(59.6), "1:00");
  assert.equal(clock(125), "2:05");
});

test("climb records survive bad data, skip a rejoining friend and sort three ways", () => {
  const storage = memory(),
    book = createBook(storage);
  const friend = {
    name: "小山",
    hero: 2,
    time: 150.2,
    score: 90,
    at: 2,
    own: false,
    party: true,
  };
  assert.ok(book.log(friend));
  assert.equal(book.log({ ...friend, at: 9 }), false);
  book.log({ ...friend, name: "我", time: 120, score: 30, at: 3, own: true });
  book.log({ ...friend, name: "<b>雲</b>", time: 200, score: 300, at: 1 });
  book.log({ ...friend, name: "", time: 1 });
  book.log({ ...friend, time: NaN });
  const log = createBook(storage).data.log;
  assert.equal(log.length, 3);
  assert.deepEqual(
    sortLog(log, "time").map((e) => e.time),
    [120, 150.2, 200],
  );
  assert.deepEqual(
    sortLog(log, "score").map((e) => e.score),
    [300, 90, 30],
  );
  assert.deepEqual(
    sortLog(log, "at").map((e) => e.at),
    [3, 2, 1],
  );
  assert.ok(log.every((e) => !/[<>]/.test(e.name)));
  for (let i = 0; i < 80; i++) book.log({ ...friend, time: i, at: i });
  assert.equal(book.data.log.length, 60);
});
