import { poses } from "./poses.js";
const $ = (id) => document.getElementById(id);
// Photo panel: choose a pose, turn the camera around, then shoot or count down.
export function createPhotoMode({ canOpen, closeOthers, shoot, beep, pose }) {
  let open = false,
    stance = 0,
    front = true,
    orbit = 0,
    left = 0,
    blend = 0;
  const buttons = poses.map((p, i) => {
    const b = document.createElement("button");
    b.textContent = p.icon + " " + p.name;
    b.onclick = () => {
      pick(stance === i + 1 ? 0 : i + 1);
      pose();
    };
    $("poses").append(b);
    return b;
  });
  function pick(id) {
    stance = id;
    buttons.forEach((b, i) =>
      b.setAttribute("aria-pressed", String(i + 1 === id)),
    );
    $("poseName").textContent = id ? poses[id - 1].name : "選一個姿勢";
  }
  function close() {
    open = false;
    left = 0;
    $("countdown").hidden = true;
    $("posePanel").hidden = true;
    $("photoBtn").classList.remove("active");
    pick(0);
  }
  function toggle() {
    if (open) return close();
    if (!canOpen()) return;
    closeOthers();
    open = true;
    orbit = 0;
    pick(1);
    $("posePanel").hidden = false;
    $("photoBtn").classList.add("active");
  }
  $("photoBtn").onclick = toggle;
  $("poseClose").onclick = close;
  $("shutter").onclick = shoot;
  $("flip").onclick = () => {
    front = !front;
    orbit = 0;
    $("flip").textContent = front ? "轉到背面" : "轉到正面";
  };
  $("timer").onclick = () => (left = 3);
  return {
    close,
    drag: (dx) => (orbit -= dx * 0.008),
    get open() {
      return open;
    },
    get stance() {
      return stance;
    },
    // Camera angle for the current blend between follow and portrait views.
    angle(yaw, facing) {
      const want = (front ? facing + Math.PI : facing) + orbit,
        d = want - yaw;
      return yaw + Math.atan2(Math.sin(d), Math.cos(d)) * blend;
    },
    frame(dt) {
      blend += ((open ? 1 : 0) - blend) * Math.min(1, dt * 6);
      if (blend < 0.001) blend = 0;
      if (left > 0) {
        const before = Math.ceil(left);
        left -= dt;
        if (left <= 0) {
          $("countdown").hidden = true;
          shoot();
        } else {
          $("countdown").hidden = false;
          $("countdown").textContent = Math.ceil(left);
          if (Math.ceil(left) !== before) beep();
        }
      }
      return blend;
    },
  };
}
