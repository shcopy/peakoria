// The index is the character ID on the network. Append only.
export const heroes = [
  { name: "登山客", hat: "explorer" },
  {
    name: "雙馬尾",
    names: ["雙馬尾少年", "雙馬尾少女"],
    hat: "twintails",
    hair: "#8f4a2b",
    pants: "#5b4a7c",
    skin: "#f0bd98",
    size: 0.94,
  },
  {
    name: "斗笠旅人",
    names: ["斗笠阿伯", "斗笠阿嬤"],
    hat: "bamboo",
    hair: "#e6e4dc",
    pants: "#5d5341",
  },
  {
    name: "熊熊裝",
    hat: "bear",
    hair: "#8a5a34",
    pants: "#8a5a34",
    size: 0.97,
  },
  { name: "忍者", hat: "ninja", hair: "#1e2433", pants: "#1e2433" },
  {
    name: "機器人",
    hat: "robot",
    hair: "#8fa3ad",
    pants: "#5f717c",
    skin: "#b7c7ce",
  },
  {
    name: "貓咪俠",
    hat: "cat",
    hair: "#f2a04a",
    pants: "#473c58",
    skin: "#f7c48a",
    size: 0.95,
  },
  { name: "太空人", hat: "space", hair: "#f3f6f7", pants: "#dfe6ea" },
];
// 0 male, 1 female, 2 not shown.
export const sexes = [
  { name: "男", mark: " ♂" },
  { name: "女", mark: " ♀" },
  { name: "不公開", mark: "" },
];
export const validSex = (v) => v === undefined || [0, 1, 2].includes(v);
export const sexMark = (v) => sexes[v]?.mark ?? "";
export const heroName = (i, sex) => heroAt(i).names?.[sex] ?? heroAt(i).name;
export const validHero = (v) =>
  v === undefined || (Number.isInteger(v) && v >= 0 && v < 64);
export const heroAt = (i) => heroes[i] ?? heroes[0];

const gold = "#e8b63f";
// Parts are drawn with the hiker's own helpers, in head space.
export function headgear(kind, head, { oval, box, tube }, coat, sex) {
  const cap = (m) => ((m.userData.cap = true), m);
  const both = [-1, 1];
  if (kind === "twintails") {
    for (const s of both) {
      oval(head, "#8f4a2b", s * 0.2, 0.12, 0.05, 0.06, 0.07, 0.06);
      oval(
        head,
        "#8f4a2b",
        s * 0.25,
        -0.05,
        0.07,
        0.058,
        0.18,
        0.058,
      ).rotation.z = s * 0.2;
      oval(head, coat, s * 0.175, 0.17, 0.04, 0.045, 0.045, 0.045);
    }
    cap(oval(head, "#8f4a2b", 0, 0.235, -0.07, 0.14, 0.06, 0.1));
  } else if (kind === "bamboo") {
    cap(tube(head, "#d9b673", 0, 0.28, -0.02, 0.02, 0.34, 0.19));
    cap(tube(head, "#a87f3d", 0, 0.185, -0.02, 0.345, 0.345, 0.014));
    if (sex !== 1) {
      oval(head, "#f1efe8", 0, -0.06, -0.13, 0.09, 0.11, 0.05);
      oval(head, "#f1efe8", 0, 0.035, -0.17, 0.07, 0.016, 0.02);
    }
  } else if (kind === "bear" || kind === "cat") {
    const fur = kind === "bear" ? "#8a5a34" : "#f2a04a";
    cap(oval(head, fur, 0, 0.17, 0.02, 0.185, 0.19, 0.175));
    for (const s of both) {
      if (kind === "bear") {
        cap(oval(head, fur, s * 0.14, 0.34, 0, 0.07, 0.07, 0.04));
        cap(oval(head, "#d9a878", s * 0.14, 0.34, -0.03, 0.04, 0.04, 0.02));
      } else {
        cap(oval(head, fur, s * 0.12, 0.36, 0, 0.055, 0.1, 0.035)).rotation.z =
          -s * 0.25;
        cap(
          oval(head, "#ffd9d2", s * 0.12, 0.355, -0.025, 0.03, 0.065, 0.02),
        ).rotation.z = -s * 0.25;
        for (let i = -1; i < 2; i++)
          oval(
            head,
            "#fff6e6",
            s * 0.15,
            0.04 + i * 0.022,
            -0.15,
            0.07,
            0.004,
            0.004,
          ).rotation.z = s * i * 0.2;
      }
    }
  } else if (kind === "ninja") {
    cap(oval(head, "#1e2433", 0, 0.17, 0.005, 0.166, 0.17, 0.165));
    oval(head, "#1e2433", 0, 0.0, -0.05, 0.145, 0.085, 0.14);
    cap(tube(head, coat, 0, 0.175, -0.01, 0.172, 0.17, 0.045));
    box(head, "#c9d2d8", 0, 0.175, -0.18, 0.12, 0.04, 0.012);
    for (const s of both)
      oval(head, coat, s * 0.06, 0.12, 0.23, 0.03, 0.1, 0.02).rotation.x = -0.6;
  } else if (kind === "robot") {
    box(head, "#8fa3ad", 0, 0.12, -0.01, 0.32, 0.32, 0.3, 0.05);
    box(head, "#14222c", 0, 0.11, -0.165, 0.25, 0.1, 0.02);
    for (const s of both) {
      box(head, "#5ff0e0", s * 0.06, 0.11, -0.178, 0.06, 0.04, 0.012);
      tube(head, coat, s * 0.175, 0.11, 0, 0.05, 0.05, 0.05).rotation.z =
        Math.PI / 2;
    }
    cap(tube(head, "#5f717c", 0, 0.34, 0, 0.012, 0.012, 0.13));
    cap(oval(head, "#ff5a4d", 0, 0.42, 0, 0.035, 0.035, 0.035));
  } else if (kind === "space") {
    cap(oval(head, "#f3f6f7", 0, 0.11, 0.035, 0.235, 0.245, 0.215));
    oval(head, "#26364f", 0, 0.11, -0.12, 0.17, 0.15, 0.08);
    oval(head, gold, -0.06, 0.17, -0.188, 0.045, 0.026, 0.012);
    for (const s of both)
      tube(head, coat, s * 0.225, 0.1, 0, 0.06, 0.06, 0.04).rotation.z =
        Math.PI / 2;
  }
}
