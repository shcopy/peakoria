import { SUMMIT } from "./world.js";

// Animals that chase hikers for food. Rules only: the caller draws and plays sounds.
// wants: berries (fruit basket) or meals (rice balls)
export const raiders = {
  猴子: { wants: "berries", speed: 6 },
  赤腹松鼠: { wants: "berries", speed: 5.7 },
  野豬: { wants: "berries", speed: 6.3 },
  公雞: { wants: "berries", speed: 5.4 },
  狐狸: { wants: "meals", speed: 6.2 },
  山犬: { wants: "meals", speed: 6.5 },
  老鼠: { wants: "meals", speed: 5.5 },
  熊貓: { wants: "meals", speed: 5.2 },
  企鵝: { wants: "meals", speed: 5 },
  無尾熊: { wants: "berries", speed: 5 },
  貓頭鷹: { wants: "berries", speed: 5.8 },
};
export const foodName = { berries: "水果", meals: "飯糰" };
export const LIMIT = { notice: 1200, chase: 7500, flee: 8500, home: 6000 };
const SPOT = 11,
  REACH = 0.4,
  HIKER = 0.36,
  GIVE_UP = 17;

export function createRaids({
  animals,
  pathX,
  solids,
  emit,
  random = Math.random,
}) {
  let raid = null,
    quiet = 0;
  const rested = new Map();
  const gap = (p, me) => Math.hypot(p.x - me.x, p.z - me.z);
  function phase(name, now) {
    raid.phase = name;
    raid.since = now;
  }
  function begin(a, food, now) {
    raid = { a, food, carrying: false, speed: raiders[a.name].speed };
    phase("notice", now);
    a.raid = {
      x: a.root.position.x,
      z: a.root.position.z,
      heading: 0,
      moving: 0,
    };
    emit("notice", raid);
  }
  function leave(now, calm = 24000) {
    rested.set(raid.a.id, now + 70000);
    quiet = now + calm;
    phase("home", now);
  }
  function drop() {
    if (raid) raid.a.raid = null;
    raid = null;
  }
  function run(tx, tz, speed, me, dt) {
    const p = raid.a.raid,
      dx = tx - p.x,
      dz = tz - p.z,
      d = Math.hypot(dx, dz);
    p.moving = 0;
    if (d < 0.02) return d;
    const go = Math.min(d, speed * dt);
    solids.move(p, (dx / d) * go, (dz / d) * go, 0, me ? [me] : [], dt);
    p.x = Math.min(pathX(p.z) + 24, Math.max(pathX(p.z) - 24, p.x));
    p.z = Math.min(174, Math.max(SUMMIT - 6, p.z));
    p.heading = Math.atan2(dx, dz);
    p.moving = speed;
    return d;
  }
  // me: { x, z, jump, eating, busy } and stock: { berries, meals }
  function look(me, stock, now, dt) {
    if (me.busy || now < quiet) return;
    // Eating in front of a hungry animal nearly always draws it in.
    const chance = (me.eating ? 1.6 : 0.22) * dt;
    if (random() > chance) return;
    const near = animals
      .filter((a) => {
        const r = raiders[a.name];
        return (
          r &&
          (stock[r.wants] > 0 || (me.eating && stock.meals > 0)) &&
          !a.rush &&
          !a.gone &&
          a.until <= now &&
          (rested.get(a.id) ?? 0) <= now &&
          gap(a.root.position, me) < SPOT
        );
      })
      .sort((a, b) => gap(a.root.position, me) - gap(b.root.position, me))[0];
    if (!near) return;
    const wants = raiders[near.name].wants;
    begin(near, me.eating || !stock[wants] ? "meals" : wants, now);
  }
  return {
    get current() {
      return raid;
    },
    reset(now = 0) {
      drop();
      rested.clear();
      quiet = now + 25000;
    },
    // A pinecone or fruit hit. Returns what happened, or null if unrelated.
    hit(animal, now) {
      if (!raid || raid.a !== animal || raid.phase === "home") return null;
      const won = raid.carrying;
      raid.carrying = false;
      emit(won ? "recover" : "scare", raid);
      leave(now);
      return won ? "recover" : "scare";
    },
    // Fruit given by hand settles the animal. It keeps nothing it has not taken.
    feed(animal, now) {
      if (!raid || raid.a !== animal || raid.phase === "home") return false;
      const back = raid.carrying;
      raid.carrying = false;
      emit("trade", raid, back);
      leave(now);
      return true;
    },
    step(me, stock, now, dt) {
      if (!raid) return look(me, stock, now, dt);
      const { a } = raid,
        p = a.raid;
      if (a.rush || !p) return drop();
      const age = now - raid.since,
        d = gap(p, me),
        touch = a.girth + HIKER + REACH,
        wall = { x: me.x, z: me.z, r: a.girth };
      if (raid.phase === "notice") {
        p.heading = Math.atan2(me.x - p.x, me.z - p.z);
        p.moving = 0;
        if (age > LIMIT.notice) phase("chase", now);
      } else if (raid.phase === "chase") {
        if (!stock[raid.food]) {
          emit("empty", raid);
          return leave(now);
        }
        if (d > GIVE_UP || age > LIMIT.chase) {
          emit("shake", raid);
          return leave(now);
        }
        // After a missed pounce the animal needs a moment to turn around.
        if (now < (raid.dazed ?? 0)) return void (p.moving = 0);
        run(me.x, me.z, raid.speed, wall, dt);
        if (gap(p, me) > touch) return;
        if (me.jump > 0.45) {
          raid.dazed = now + 1300;
          return emit("miss", raid);
        }
        raid.carrying = true;
        // Run off to the side of the trail, away from the hiker.
        const side = p.x - me.x || (random() < 0.5 ? -1 : 1);
        raid.side = Math.sign(side);
        raid.ahead = p.z <= me.z ? -1 : 1;
        emit("steal", raid);
        phase("flee", now);
      } else if (raid.phase === "flee") {
        // The first moment is a head start, so the grab is not undone at once.
        if (age > 900 && d < touch + 0.15) {
          raid.carrying = false;
          emit("recover", raid);
          return leave(now);
        }
        if (age > LIMIT.flee || d > GIVE_UP + 4) {
          raid.carrying = false;
          emit("eaten", raid);
          return leave(now);
        }
        const tz = p.z + raid.ahead * 4,
          weave = Math.sin(age * 0.0022) * 2.2;
        run(
          pathX(tz) + raid.side * (2.5 + weave),
          tz,
          raid.speed * (age < 900 ? 1.15 : 0.92),
          wall,
          dt,
        );
        if (p.z <= SUMMIT - 5 || p.z >= 172) raid.ahead *= -1;
      } else if (
        run(a.x, a.z, 7, wall, dt) < 0.4 ||
        age > LIMIT.home ||
        gap(p, me) > 32
      )
        drop();
    },
  };
}
