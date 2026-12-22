// Triathlon rules: legs, speeds, the computer racers and placings.
// No scene and no page, so tests can run it directly.

// Metres per second, cruising and sprinting, and stamina used per second.
export const LEG_RULES = {
  swim: { cruise: 1.7, sprint: 2.5, drain: 0.3, sprintDrain: 2.6 },
  bike: { cruise: 6.6, sprint: 9.2, drain: 0.05, sprintDrain: 2 },
  run: { cruise: 4.5, sprint: 7.2, drain: 0.18, sprintDrain: 3 },
};
export const CHANGE_TIME = 4; // seconds in a transition with no help
export const CHANGE_TAP = 0.35; // seconds saved by each press of E
export const GUN = 3; // the countdown before the start
// Room messages for the shared start: who is ready, and the host's starting gun.
export const START_STEPS = ["ready", "unready", "go"];
export const validStart = (e) => START_STEPS.includes(e.step);
// Everyone in the room must be ready before the host can start.
export const allReady = (ids, ready) =>
  ids.length >= 1 && ids.every((id) => ready.get(id) === true);

// Which leg a point on the course belongs to.
export function legAt(z, legs) {
  if (z > legs.swim) return "swim";
  if (z > legs.t1) return "t1";
  if (z > legs.bike) return "bike";
  if (z > legs.t2) return "t2";
  return "run";
}
export const LEG_NAMES = {
  swim: "游泳",
  t1: "第一轉換區",
  bike: "自行車",
  t2: "第二轉換區",
  run: "路跑",
};

// Computer racers: each is a little faster or slower than the cruise pace per leg.
export const RACERS = [
  { name: "海豚阿凱", swim: 1.22, bike: 0.95, run: 0.97, change: 5 },
  { name: "單車小鋒", swim: 0.92, bike: 1.2, run: 0.96, change: 4 },
  { name: "馬拉松姐", swim: 0.95, bike: 0.97, run: 1.22, change: 4.5 },
  { name: "全能老周", swim: 1.06, bike: 1.06, run: 1.05, change: 3 },
  { name: "新手小米", swim: 0.88, bike: 0.9, run: 0.92, change: 7 },
].map((r, id) => ({ id, ...r }));

// Where a computer racer is at race time t (seconds after the gun), as z.
export function racerZ(racer, t, course) {
  const { start, finish, legs } = course;
  const spans = [
    ["swim", start - legs.swim],
    ["t1", legs.swim - legs.t1],
    ["bike", legs.t1 - legs.bike],
    ["t2", legs.bike - legs.t2],
    ["run", legs.t2 - finish],
  ];
  let z = start,
    left = Math.max(0, t);
  for (const [leg, length] of spans) {
    const time =
      leg === "t1" || leg === "t2"
        ? racer.change
        : length / (LEG_RULES[leg].cruise * racer[leg]);
    if (left < time) return z - (length * left) / time;
    left -= time;
    z -= length;
  }
  return finish;
}
// The finishing time of a computer racer.
export function racerTime(racer, course) {
  const { start, finish, legs } = course;
  return (
    (start - legs.swim) / (LEG_RULES.swim.cruise * racer.swim) +
    racer.change +
    (legs.t1 - legs.bike) / (LEG_RULES.bike.cruise * racer.bike) +
    racer.change +
    (legs.t2 - finish) / (LEG_RULES.run.cruise * racer.run)
  );
}
// Place 1 is the furthest along; finished racers rank by time.
export function placing(me, others) {
  return (
    1 +
    others.filter((o) =>
      o.time !== undefined && me.time !== undefined
        ? o.time < me.time
        : o.time !== undefined
          ? true
          : me.time !== undefined
            ? false
            : o.z < me.z,
    ).length
  );
}
// Split times for each leg, from the moments each leg ended.
export function splits(marks) {
  const at = (k) => marks[k];
  return {
    swim: at("swim"),
    t1: at("t1") !== undefined ? at("t1") - at("swim") : undefined,
    bike: at("bike") !== undefined ? at("bike") - at("t1") : undefined,
    t2: at("t2") !== undefined ? at("t2") - at("bike") : undefined,
    run: at("run") !== undefined ? at("run") - at("t2") : undefined,
  };
}

// The lake: the swim leg runs through water about two metres deep.
export const WATER_DROP = 2.2;
export function lakeDepth(x, z, centre, legs, start) {
  if (z > start - 6 || z < legs.swim - 4) return 0;
  // Shallow at the beach and at the far shore, deep in between.
  const along = Math.min(1, (start - 6 - z) / 8, (z - (legs.swim - 4)) / 8);
  const across = Math.max(0, 1 - Math.max(0, Math.abs(x - centre) - 30) / 15);
  return WATER_DROP * Math.max(0, along) * across;
}
// Deep enough to swim: on the beach and in the shallows the racer still runs.
export const SWIM_DEPTH = 1;
export const inLake = (x, z, centre, legs, start) =>
  lakeDepth(x, z, centre, legs, start) >= SWIM_DEPTH;
// The dive into the lake: how long it lasts, and where the body is along it.
export const DIVE_TIME = 0.75;
// From standing on the shore (0) to flat in the water (1), with a little flight.
export function divePose(k) {
  const e = Math.min(1, Math.max(0, k));
  return { tilt: e * e * (3 - 2 * e), lift: Math.sin(Math.PI * e) * 0.6 };
}
// Aid stations: two on the bike leg, two on the run.
export const aidStations = (legs, finish) => [
  legs.t1 - (legs.t1 - legs.bike) * 0.35,
  legs.t1 - (legs.t1 - legs.bike) * 0.72,
  legs.t2 - (legs.t2 - finish) * 0.33,
  legs.t2 - (legs.t2 - finish) * 0.7,
];

// Things in the lake. Same for everyone, so they line up in a room.
// Logs float across part of the lane; jellyfish drift and sting; fish are company.
export const STING = { loss: 8, slow: 0.5, time: 1.4, again: 6, reach: 0.95 };
export function swimObjects(start, swimEnd) {
  const span = start - 14 - (swimEnd + 16),
    at = (f) => start - 14 - span * f;
  return {
    logs: [0.1, 0.27, 0.44, 0.6, 0.76, 0.92].map((f, i) => ({
      id: i,
      z: at(f),
      side: [2.4, -3, 0.6, -1.8, 3.2, -0.4][i],
      length: [3.2, 2.6, 3.6, 2.8, 3, 3.4][i],
      turn: [0.35, -0.5, 0.1, 0.6, -0.25, 0.45][i],
    })),
    jellies: [0.06, 0.18, 0.33, 0.39, 0.52, 0.67, 0.71, 0.84, 0.88, 0.97].map(
      (f, i) => ({
        id: i,
        z: at(f),
        side: [-1.5, 3.5, -4, 1.8, -0.5, 4.2, -2.6, 0.8, -3.6, 2.2][i],
        drift: 0.6 + (i % 3) * 0.35,
        phase: i * 1.7,
      }),
    ),
    fish: [0.12, 0.3, 0.5, 0.7, 0.86].map((f, i) => ({
      id: i,
      z: at(f),
      side: i % 2 ? 4 : -4,
      count: 6 + (i % 3),
    })),
  };
}
// Where a jellyfish is at time t: a slow loop around its spot.
export function jellyAt(j, t) {
  return {
    side: j.side + Math.sin(t * 0.35 * j.drift + j.phase) * 1.6,
    z: j.z + Math.cos(t * 0.27 * j.drift + j.phase) * 1.2,
  };
}
