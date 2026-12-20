import * as T from "three";
let seed = 2749;
const random = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const canvas = (w, h) =>
  Object.assign(document.createElement("canvas"), { width: w, height: h });
export function texture(trail = false) {
  const c = canvas(512, 512),
    g = c.getContext("2d");
  g.fillStyle = trail ? "#baa17e" : "#889754";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    let x = random() * 512,
      y = random() * 512,
      r = 0.25 + random() ** 4 * (trail ? 3.7 : 2.4);
    g.fillStyle =
      (random() < 0.45 ? "rgba(34,34,18," : "rgba(255,245,191,") +
      (0.07 + random() * 0.24) +
      ")";
    if (trail) {
      g.beginPath();
      g.ellipse(x, y, r * 1.3, r * 0.7, random(), 0, Math.PI * 2);
      g.fill();
    } else g.fillRect(x, y, r * 0.6, r * 2.5);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
// Layered alpine fir silhouettes, generated once and shared by the two renderers.
export function fir(i) {
  const c = canvas(320, 640),
    g = c.getContext("2d");
  const dark = ["#133e34", "#234732", "#1d443d"][i % 3],
    light = ["#66814a", "#708f56", "#4f7650"][i % 3];
  g.fillStyle = "#513c2c";
  g.beginPath();
  g.moveTo(151, 640);
  g.lineTo(160, 6);
  g.lineTo(169, 640);
  g.fill();
  for (let j = 0; j < 138; j++) {
    const k = (138 - j) / 138,
      h = k * 492 + 20,
      s = j % 2 ? 1 : -1,
      l = (0.35 + 0.65 * random()) * (16 + 128 * Math.pow(k, 0.73));
    g.save();
    g.translate(160, h);
    g.scale(s, 1);
    g.rotate((random() - 0.37) * 0.4);
    g.strokeStyle = dark;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(l * 0.55, 32, l, l * 0.28);
    g.stroke();
    for (let m = 0; m < 32; m++) {
      let u = random(),
        x = l * u,
        y = u * l * 0.3 + Math.sin(u * Math.PI) * 10,
        v = 3 + random() * (12 + 13 * k);
      g.fillStyle =
        m % 7 === 0
          ? s === 1
            ? light
            : "#416543"
          : m % 4 === 0
            ? "#31563a"
            : dark;
      g.beginPath();
      g.moveTo(x - 7, y + 7);
      g.lineTo(x + v * 0.63, y - v * 0.62);
      g.lineTo(x + v * 0.26, y);
      g.lineTo(x + v, y - 5);
      g.lineTo(x + 6, y + 8 + v * 0.68);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  return c;
}
export function woodland(images) {
  const materials = images.map((img) => {
    const tex = new T.CanvasTexture(img);
    tex.colorSpace = T.SRGBColorSpace;
    return new T.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.41,
      side: T.DoubleSide,
      roughness: 1,
    });
  });
  const leaf = new T.PlaneGeometry(1, 1),
    tmp = new T.Object3D();
  // Builds the crowns for one stretch of forest.
  return (trunks) =>
    materials.flatMap((m, i) => {
      const points = trunks.filter((t, k) => k % materials.length === i);
      if (!points.length) return [];
      const trees = new T.InstancedMesh(leaf, m, points.length * 3);
      points.forEach(([x, y, z, , s], j) => {
        const h = s * 2.85;
        tmp.position.set(x, y - s * 0.5 + h * 0.5, z);
        tmp.scale.set(h * 0.52, h, 1);
        for (let k = 0; k < 3; k++) {
          tmp.rotation.y = j * 2.72 + (k * Math.PI) / 3;
          tmp.updateMatrix();
          trees.setMatrixAt(j * 3 + k, tmp.matrix);
        }
      });
      trees.castShadow = trees.receiveShadow = true;
      return [trees];
    });
}
export function ridges(scene) {
  const geo = new T.PlaneGeometry(1, 1, 192, 32),
    pos = geo.attributes.position,
    cs = [];
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i) * Math.PI * 2,
      f = 0.5 + pos.getY(i);
    const h =
      112 +
      Math.sin(a * 6) * 18 +
      Math.sin(a * 13) * 17 +
      Math.sin(a * 33) * 6 +
      random() * 9;
    const radius = 172 + f * 84 + Math.sin(a * 9) * 17 + random() * 11;
    const y = -14 + h * f;
    pos.setXYZ(i, Math.sin(a) * radius, y, Math.cos(a) * radius - 30);
    const col = new T.Color(
      y > 100 + random() * 17 ? "#f4f1dc" : y > 77 ? "#869793" : "#53746d",
    );
    cs.push(col.r, col.g, col.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(cs, 3));
  geo.computeVertexNormals();
  const ring = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      flatShading: true,
    }),
  );
  scene.add(ring);
  return ring;
}
