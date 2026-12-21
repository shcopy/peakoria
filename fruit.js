import * as T from "three";
import { oval } from "./fauna.js";
import { moreFruit } from "./fauna-more.js";

// What each animal eats in real life, as close as the fruit basket allows.
// Both clients derive the fruit from the same animal ID.
export const favorites = Object.freeze({
  猴子: "香蕉", // macaques eat ripe bananas and figs
  馬: "蘋果",
  梅花鹿: "蘋果",
  赤腹松鼠: "野莓", // forest berries and seeds
  野兔: "草莓",
  老鼠: "葡萄",
  水牛: "西瓜", // farm buffalo get melon rinds
  綿羊: "水梨",
  公雞: "葡萄",
  野豬: "水蜜桃", // boars forage fallen fruit
  熊貓: "蘋果", // bamboo first, apples as a treat
  狐狸: "藍莓", // foxes eat berries in summer
  北極熊: "藍莓", // crowberries and bilberries on the tundra
  陸龜: "百香果", // Galápagos tortoises eat passion fruit
  東方神龍: "火龍果", // legend, guards the star temple
  獨角獸: "楊桃", // legend, guards the star temple
  // Animals no longer on either trail keep their entry for old handbooks.
  獅子: "芒果",
  無尾熊: "檸檬",
  大象: "椰子",
  長頸鹿: "橘子",
});
// Meat eaters turn fruit down. Their food comes from the wild, close to what they hunt.
export const PREY = Object.freeze({
  老虎: "鹿、野豬，也會下河抓魚",
  山犬: "小型獵物，也吃魚",
  青蛇: "青蛙和老鼠",
  貓頭鷹: "老鼠和昆蟲",
  企鵝: "魚和磷蝦",
});
export const MEAT = Object.freeze({
  老虎: "小魚",
  山犬: "小魚",
  青蛇: "青蛙",
  貓頭鷹: "昆蟲",
  企鵝: "小魚",
});
// Wild food and the backpack slot that holds it.
export const WILD_FOOD = Object.freeze({
  小魚: "fish",
  昆蟲: "bugs",
  青蛙: "frogs",
});
// What to feed an animal: its fruit, or food caught in the wild.
export const foodFor = (name) => favorites[name] ?? MEAT[name];
export const slotFor = (name) => WILD_FOOD[MEAT[name]] ?? "berries";
export const eatsFruit = (name) => Object.hasOwn(favorites, name);
const EXTRA = new Set([
  "哈密瓜",
  "藍莓",
  "荔枝",
  "櫻桃",
  "檸檬",
  "鳳梨",
  "椰子",
  "橘子",
  "百香果",
  "楊桃",
]);
// Juice colours for splats.
export const juice = {
  香蕉: 0xffe06b,
  蘋果: 0xfff0b8,
  西瓜: 0xf2444f,
  芒果: 0xffab2e,
  葡萄: 0x9552c4,
  水梨: 0xf0f3b0,
  草莓: 0xf04058,
  火龍果: 0xf3287a,
  奇異果: 0x9ccc38,
  水蜜桃: 0xffb19c,
  野莓: 0xe12242,
  哈密瓜: 0xffb765,
  藍莓: 0x4f5fc0,
  荔枝: 0xfff6f2,
  櫻桃: 0xc9102f,
  檸檬: 0xffec52,
  鳳梨: 0xffd23f,
  椰子: 0xffffff,
  橘子: 0xff9526,
  百香果: 0xf6b62a,
  楊桃: 0xf6e24a,
  小魚: 0xb9c9d3,
  昆蟲: 0x6b4a2a,
  青蛙: 0x5fae3c,
};
export function makeFruit(name) {
  const g = new T.Group();
  g.name = name;
  const leaf = 0x71b63a,
    stem = 0x633c1c;
  const part = (...args) => oval(g, ...args);
  if (EXTRA.has(name)) moreFruit(name, part);
  else if (name === "小魚") {
    part(0xb9c9d3, 0, 0, 0, 0.24, 0.08, 0.06);
    part(0x8fa3ae, -0.21, 0, 0, 0.07, 0.1, 0.02);
    part(0x222222, 0.16, 0.02, 0.045, 0.02, 0.02, 0.02);
  } else if (name === "昆蟲") {
    part(0x6b4a2a, 0, 0, 0, 0.1, 0.06, 0.07);
    part(0x3b2a1a, 0.09, 0.01, 0, 0.05, 0.04, 0.05);
    for (const z of [-0.06, 0.06])
      part(0x2a1d12, 0, -0.03, z, 0.09, 0.01, 0.01);
  } else if (name === "青蛙") {
    part(0x5fae3c, 0, 0, 0, 0.13, 0.07, 0.11);
    for (const z of [-0.05, 0.05]) {
      part(0xf4f4e8, 0.07, 0.06, z, 0.03, 0.03, 0.03);
      part(0x4c9a2e, -0.06, -0.03, z * 2, 0.07, 0.03, 0.04);
    }
  } else if (name === "香蕉") {
    for (let i = -3; i <= 3; i++) {
      const u = i / 3;
      part(
        0xffd12c,
        u * 0.202,
        0.117 * u * u - 0.06,
        0,
        0.087,
        0.073 - 0.021 * u * u,
        0.065,
      ).rotation.z = 0.87 * u;
    }
    part(stem, -0.243, 0.111, 0, 0.022, 0.062, 0.022).rotation.z = 0.62;
    part(0x75521d, 0.244, 0.087, 0, 0.029, 0.022, 0.025);
  } else if (name === "西瓜") {
    part(0x3a962f, 0, 0, 0, 0.173, 0.16, 0.19);
    for (let i = 0; i < 7; i++) {
      const a = (i * Math.PI * 2) / 7;
      part(
        0x19532e,
        0.134 * Math.cos(a),
        0,
        0.148 * Math.sin(a),
        0.043,
        0.139,
        0.047,
      );
    }
  } else if (name === "葡萄") {
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 4 - k; i++) {
        const a = (i * 2 * Math.PI) / (4 - k) + k * 0.81;
        part(
          k % 2 ? 0x793999 : 0xa468d4,
          (0.087 - 0.025 * k) * Math.sin(a),
          0.071 - k * 0.085,
          (0.087 - 0.025 * k) * Math.cos(a),
          0.069,
          0.073,
          0.069,
        );
      }
    part(leaf, 0.045, 0.161, 0, 0.107, 0.032, 0.059).rotation.z = 0.26;
  } else if (name === "火龍果") {
    part(0xf0266d, 0, 0, 0, 0.136, 0.187, 0.132);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const scale = part(
        i % 2 ? 0xa1ce31 : 0x74ae26,
        0.115 * Math.cos(a),
        0.124 - (i % 3) * 0.092,
        0.115 * Math.sin(a),
        0.029,
        0.092,
        0.037,
      );
      scale.rotation.set(0.51 * Math.sin(a), 0, -0.51 * Math.cos(a));
    }
  } else if (name === "奇異果") {
    part(0x975423, 0, 0, 0, 0.153, 0.159, 0.084);
    for (const s of [-1, 1]) {
      part(0xb3da39, 0, 0, s * 0.067, 0.137, 0.14, 0.027);
      part(0xfff2c5, 0, 0, s * 0.092, 0.039, 0.065, 0.009);
      for (let k = 0; k < 8; k++)
        part(
          0x26190f,
          0.067 * Math.cos(k * 0.785),
          0.082 * Math.sin(k * 0.785),
          0.09 * s,
          0.011,
          0.014,
          0.01,
        );
    }
  } else if (name === "草莓") {
    part(0xef2039, 0, 0.023, 0, 0.131, 0.11, 0.131);
    part(0xe41837, 0, -0.054, 0, 0.094, 0.102, 0.095);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257;
      part(
        leaf,
        0.061 * Math.cos(a),
        0.124,
        0.061 * Math.sin(a),
        0.071,
        0.018,
        0.05,
      );
      part(
        0xffdc7a,
        0.126 * Math.cos(a),
        0.021,
        0.126 * Math.sin(a),
        0.011,
        0.018,
        0.011,
      );
    }
  } else {
    if (name === "水梨") {
      part(0xd2d735, 0, -0.043, 0, 0.141, 0.127, 0.138);
      part(0xd4d643, 0, 0.05, 0, 0.093, 0.124, 0.091);
    } else if (name === "芒果") {
      part(0xffad1c, 0, 0, 0, 0.138, 0.197, 0.123).rotation.z = -0.53;
      part(0xf86b26, 0.063, 0.107, 0, 0.103, 0.082, 0.094);
    } else if (name === "蘋果" || name === "水蜜桃") {
      for (const s of [-1, 1])
        part(
          name === "蘋果" ? 0xe82b23 : 0xff9885,
          s * 0.049,
          0.005,
          0,
          0.112,
          0.148,
          0.14,
        ).rotation.z = -s * 0.23;
    } else part(0xe12242, 0, 0, 0, 0.128, 0.13, 0.128);
    part(stem, 0, 0.149, 0, 0.014, 0.057, 0.015).rotation.z = -0.14;
    part(leaf, -0.071, 0.164, 0, 0.094, 0.028, 0.059).rotation.z = -0.34;
  }
  return g;
}
