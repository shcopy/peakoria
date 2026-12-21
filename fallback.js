import { SUMMIT, onBridge, forkAt, forkOffset, branchX } from "./route.js";
import * as T from "three";
export function createCanvasRenderer(read) {
  const canvas = document.createElement("canvas"),
    g = canvas.getContext("2d"),
    v = new T.Vector3(),
    vp = new T.Matrix4();
  let w = 0,
    h = 0,
    f = 0,
    ratio = 1;
  function project(x, y, z) {
    const m = vp.elements,
      d = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (d < 0.15) return null;
    return [
      (w / 2) * (1 + (m[0] * x + m[4] * y + m[8] * z + m[12]) / d),
      (h / 2) * (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / d),
      d,
    ];
  }
  const shade = (c, b) => "#" + new T.Color(c).multiplyScalar(b).getHexString();
  function face(pts, c, shadow = false) {
    if (!pts.length || pts.some((p) => !p)) return;
    g.fillStyle = c;
    g.beginPath();
    for (const p of pts) g.lineTo(p[0], p[1]);
    g.closePath();
    g.fill();
    if (!shadow) {
      g.lineWidth = 0.65;
      g.strokeStyle = c;
      g.stroke();
    }
  }
  const cross = (a, b, c) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = (pts) => {
    const ret = [];
    for (const p of pts) {
      while (ret.length > 1 && cross(ret.at(-2), ret.at(-1), p) <= 0) ret.pop();
      ret.push(p);
    }
    ret.pop();
    return ret;
  };
  const geoCache = new WeakMap();
  function solid(o, list) {
    const a = o.geometry.attributes.position;
    let verts = geoCache.get(a);
    if (!verts) {
      const seen = new Set();
      verts = [];
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i),
          y = a.getY(i),
          z = a.getZ(i),
          key = x + "," + y + "," + z;
        if (!seen.has(key)) {
          seen.add(key);
          verts.push(new T.Vector3(x, y, z));
        }
      }
      geoCache.set(a, verts);
    }
    const pts = [];
    for (const p of verts) {
      v.copy(p).applyMatrix4(o.matrixWorld);
      const xy = project(v.x, v.y, v.z);
      if (xy) pts.push(xy);
    }
    if (pts.length < 3) return;
    pts.sort((a, b) => a[0] - b[0]);
    const x = pts[0][0],
      end = pts.at(-1)[0];
    if (end < 0 || x > w || end - x < 0.45) return;
    const hull = half(pts).concat(half(pts.reverse()));
    const grad = g.createLinearGradient(x, 0, end, 0),
      color = o.material.color;
    grad.addColorStop(0, shade(color, 0.52));
    grad.addColorStop(0.57, shade(color, 1.08));
    grad.addColorStop(1, shade(color, 0.74));
    const depth = pts.reduce((sum, p) => sum + p[2], 0) / pts.length;
    list.push([
      depth - (o.userData.cap ? 0.12 : 0),
      () => face(hull, grad, true),
    ]);
  }
  function render(scene, camera) {
    const {
      height,
      pathX,
      state,
      weatherEvent,
      t,
      trunks,
      images,
      rocks,
      grasses,
      stages,
      player,
      team,
      pickups,
      zoneAt,
      zones,
    } = read();
    const zone = zoneAt(state.z),
      dark = zone === "star";
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    f = h / 2 / Math.tan((camera.fov * Math.PI) / 360);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, h * 0.65);
    const tones = {
      snow: ["#9cc7e0", "#f4fbff"],
      lava: ["#5c3a3a", "#f0a263"],
      bridge: ["#86a9d8", "#eef3ff"],
      star: ["#0d1236", "#4a4a8c"],
    }[zone] ?? ["#6eaccc", "#fff3c9"];
    sky.addColorStop(0, tones[0]);
    sky.addColorStop(0.65, tones[1]);
    sky.addColorStop(1, "#a1b69a");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const view = camera.getWorldDirection(v),
      yaw = Math.atan2(view.x, -view.z),
      horizon = h * 0.5 + view.y * f;
    for (let k = 0; k < 4; k++) {
      const coords = [];
      for (let i = -2; i < w + 6; i += 4) {
        const a = i / f + yaw + k * 13;
        coords.push([
          i,
          horizon +
            f *
              (0.04 * k -
                0.14 +
                0.055 * Math.sin(a * 8) +
                0.023 * Math.sin(a * 20) +
                0.011 * Math.sin(a * 62) +
                0.006 * Math.cos(a * 173)),
        ]);
      }
      face(
        [...coords, [w, h], [0, h]],
        (dark
          ? ["#2c3163", "#262a56", "#1f2349", "#191c3c"]
          : ["#9ab1b6", "#80999b", "#607e77", "#486550"])[k],
      );
    }
    const { x: cx, z: cz } = state,
      step = 2;
    const patches = [],
      items = [],
      path = [];
    for (let z = Math.floor(cz / step) * step - 72; z < cz + 72; z += step) {
      for (let x = Math.floor(cx / step) * step - 48; x < cx + 48; x += step) {
        const p = project(x, height(x, z), z);
        if (!p || p[0] < -1200 || p[0] > w + 1200) continue;
        const corners = [
          [x, z],
          [x + step, z],
          [x + step, z + step],
          [x, z + step],
        ].map(([x, z]) => project(x, height(x, z), z));
        const light = Math.floor(
          34 +
            3 * Math.sin(x * 0.35 + z * 0.19) +
            3 * Math.cos(z * 0.33) +
            1.5 * Math.sin(x * 19 + z * 39),
        );
        const ground = zones[zoneAt(z)].hsl;
        patches.push([
          p[2],
          () =>
            face(
              corners,
              ground
                ? `hsl(${ground[0]} ${ground[1]}% ${ground[2] + (light - 34) * 0.6}%)`
                : "hsl(" +
                    (82 + Math.floor(6 * Math.sin(z))) +
                    " 31% " +
                    light +
                    "%)",
            ),
        ]);
      }
    }
    const flush = (items) => {
      items.sort((a, b) => b[0] - a[0]);
      for (const [d, draw] of items) {
        g.globalAlpha = Math.max(0.08, Math.min(1, (78 - d) / 41));
        draw();
      }
      g.globalAlpha = 1;
    };
    flush(patches);
    for (
      let z = Math.max(SUMMIT - 7, Math.floor(cz) - 64);
      z <= Math.min(179, cz + 64);
      z++
    ) {
      const strip = (x, z) => project(x, height(x, z) + 0.08, z);
      for (const centre of forkAt(z) && Math.abs(forkOffset(z)) > 1.5
        ? [pathX, branchX]
        : [pathX]) {
        const x = centre(z),
          nx = centre(z + 1);
        const pts = [
          strip(x - 2.3, z),
          strip(x + 2.3, z),
          strip(nx + 2.3, z + 1),
          strip(nx - 2.3, z + 1),
        ];
        if (pts.some((p) => !p)) continue;
        const bridge = onBridge(z);
        const tone =
          { snow: "#cfe0ea", lava: "#5b4743", star: "#7a78b4" }[zoneAt(z)] ??
          "#b69c74";
        path.push([
          pts[0][2],
          () => {
            face(pts, bridge ? (z % 2 ? "#976d4b" : "#745337") : tone);
            for (let i = 0; i < 18; i++) {
              const p = strip(
                x + Math.sin(i * 193 + z * 13) * 2.2,
                z + 0.5 + Math.cos(i * 341) * 0.4,
              );
              if (!p) continue;
              g.fillStyle = i % 2 ? "#8e795877" : "#ead6a28a";
              g.beginPath();
              g.ellipse(
                p[0],
                p[1],
                (f * 0.027) / p[2],
                (f * 0.011) / p[2],
                0.21,
                0,
                7,
              );
              g.fill();
            }
          },
        ]);
      }
    }
    flush(path);
    for (let i = 0; i < trunks.length; i++) {
      const [x, y, z, , s] = trunks[i],
        p = project(x, y - s * 0.5, z);
      if (!p || p[2] < 1 || p[2] > 75) continue;
      const size = (f * 2.85 * s) / p[2];
      if (p[0] < -size * 0.26 || p[0] > w + size * 0.26) continue;
      items.push([
        p[2],
        () =>
          g.drawImage(
            images[i % images.length],
            p[0] - size * 0.26,
            p[1] - size,
            size * 0.52,
            size,
          ),
      ]);
    }
    for (const [x, y, z] of grasses) {
      const p = project(x, y - 0.27, z);
      if (!p || p[2] < 1 || p[2] > 27 || p[0] < -200 || p[0] > w + 200)
        continue;
      items.push([
        p[2] + 0.03,
        () => {
          const u = f / p[2];
          for (let i = -4; i <= 4; i++) {
            const left = p[0] + u * i * 0.115,
              Y = p[1] + u * Math.cos(i * 7 + x) * 0.07,
              high = u * (0.15 + 0.12 * Math.sin(z * 13 + i));
            face(
              [
                [left, Y],
                [left + u * 0.034, Y],
                [left + u * 0.1 * Math.sin(x + i), Y - high],
              ],
              i % 2 ? "#8f9d55" : "#547533",
              true,
            );
          }
        },
      ]);
    }
    for (const [x, y, z, r, b] of rocks) {
      const p = project(x, y, z);
      if (!p || p[2] < 1 || p[2] > 38) continue;
      items.push([
        p[2],
        () => {
          const a = (f * r) / p[2],
            v = (f * b) / p[2],
            X = p[0],
            Y = p[1];
          face(
            [
              [X - a, Y],
              [X - a * 0.5, Y - v],
              [X + a * 0.47, Y - v * 0.9],
              [X + a, Y],
              [X + a * 0.45, Y + v * 0.6],
              [X - a * 0.7, Y + v * 0.4],
            ],
            "#66705d",
          );
          face(
            [
              [X - a, Y],
              [X - a * 0.5, Y - v],
              [X + a * 0.47, Y - v * 0.9],
              [X + a * 0.2, Y - v * 0.28],
            ],
            "#a4a58d",
          );
        },
      ]);
    }
    scene.traverseVisible((o) => {
      if (
        !o.isMesh ||
        o.isInstancedMesh ||
        o.geometry.attributes.position.count > 1500 ||
        o.material.transparent ||
        o.material.map ||
        o.userData.hikerPart
      )
        return;
      v.setFromMatrixPosition(o.matrixWorld);
      if (v.distanceTo(camera.position) > 36) return;
      solid(o, items);
    });
    for (const stage of stages) {
      const z = stage.z,
        x = pathX(z) + 3.1,
        p = project(x, height(x, z) + 1.85, z);
      if (!p || p[2] < 1 || p[2] > 31) continue;
      items.push([
        p[2] - 0.15,
        () => {
          g.font = "bold " + Math.max(8, (f * 0.245) / p[2]) + "px sans-serif";
          g.fillStyle = "#fff0c4";
          g.textAlign = "center";
          g.fillText(stage.name, p[0], p[1] + 3);
        },
      ]);
    }
    for (const model of [player, ...team.models()]) {
      if (!model.visible) continue;
      const p = project(...model.position.toArray());
      if (!p || p[2] < 1 || p[2] > 42) continue;
      const parts = [];
      model.traverseVisible((o) => {
        if (o.isMesh) solid(o, parts);
      });
      items.push([
        p[2],
        () => {
          g.fillStyle = "#29362565";
          g.beginPath();
          g.ellipse(p[0], p[1], (f * 0.35) / p[2], (f * 0.11) / p[2], 0, 0, 7);
          g.fill();
          flush(parts);
        },
      ]);
    }
    flush(items);
    const streak = {
      rain: [21, 230, -3, 12],
      snow: [12, 40, 2, 2],
      storm: [260, 110, 5, 2],
      ash: [8, 25, 2, 2],
      wind: [420, 8, 16, 1],
      tail: [160, 5, 12, 1],
    }[weatherEvent];
    if (streak) {
      g.strokeStyle = weatherEvent === "ash" ? "#ffab6ccc" : "#f2faffaa";
      g.beginPath();
      for (let i = 0; i < 150; i++) {
        let x = (i * 91.7 + t * streak[0]) % w,
          y = (i * 43.1 + t * streak[1]) % h;
        g.moveTo(x, y);
        g.lineTo(x + streak[2], y + streak[3]);
      }
      g.stroke();
    } else if (weatherEvent === "fog") {
      g.fillStyle = "#e3eee550";
      g.fillRect(0, 0, w, h);
    }
  }
  return {
    // The field guide uses the same meshes even on devices without WebGL.
    portrait(root) {
      const bounds = new T.Box3().setFromObject(root, true);
      const center = bounds.getCenter(new T.Vector3());
      const size = bounds.getSize(new T.Vector3());
      const camera = new T.PerspectiveCamera(22, w / h, 0.01, 50);
      const distance =
        Math.max(size.y, size.z / camera.aspect, size.x / camera.aspect) * 3.19;
      camera.position
        .copy(center)
        .addScaledVector(new T.Vector3(-0.82, 0.2, 0.61).normalize(), distance);
      camera.lookAt(center);
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      root.updateMatrixWorld(true);
      const items = [];
      root.traverseVisible((o) => {
        if (o.isMesh) solid(o, items);
      });
      for (const [, draw] of items.sort((a, b) => b[0] - a[0])) draw();
      return canvas;
    },
    domElement: canvas,
    shadowMap: {},
    isSoftware: true,
    render,
    setPixelRatio(r) {
      ratio = Math.min(r, 1.35);
    },
    setSize(x, y) {
      w = x;
      h = y;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
    },
  };
}
