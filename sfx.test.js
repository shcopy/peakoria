import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sfx, steps, voiceOf, pitchOf } from "./sfx.js";
import { kinds } from "./hazards.js";
import { encounters } from "./events.js";

test("action sounds are short, safe in level and playable", () => {
  for (const [name, layers] of Object.entries(sfx)) {
    let loud = 0;
    for (const [wave, from, to, delay, length, level] of layers) {
      assert.ok(
        ["noise", "sine", "triangle", "square", "sawtooth"].includes(wave),
      );
      assert.ok(from > 30 && to > 30 && from < 8000 && to < 8000, name);
      assert.ok(delay >= 0 && length > 0 && delay + length < 1, name);
      assert.ok(level > 0 && level <= 0.5, name);
      loud += delay < 0.02 ? level : 0;
    }
    assert.ok(loud <= 0.7, name + " " + loud);
  }
});
test("each hazard and animal has a sound, and every cue in the code exists", () => {
  for (const kind of Object.keys(kinds)) assert.ok(sfx[kind], kind);
  for (const [name] of encounters) {
    assert.ok(sfx[voiceOf(name)], name);
    assert.ok(pitchOf(name) > 0.2 && pitchOf(name) < 2);
  }
  for (const s of Object.values(steps)) assert.equal(s.length, 3);
  const melodies = ["summit", "pickup", "rest"];
  for (const file of ["src.js", "forest.js", "battle.js", "team-ui.js"])
    for (const [, name] of readFileSync(
      new URL(file, import.meta.url),
      "utf8",
    ).matchAll(/\bcue\("(\w+)"/g))
      assert.ok(sfx[name] || melodies.includes(name), file + " " + name);
});
