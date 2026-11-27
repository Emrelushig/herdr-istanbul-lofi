import { View, div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  agents, appHome, checking, focused, layout, nextCommand, props, readTextFile, run, setShared,
  settings, shared, theme, window as herdrWindow,
} from "herdr";

const ASSETS = "mods/istanbul-lofi/";
const IMG_W = 2872;
const IMG_H = 600;
const OLD_X = 1336;
const SLEEP_AFTER = 10 * 60 * 1000;
const IDLE_CYCLE_MS = 2 * 60 * 1000;
const DONE_FOR = 8000;
const SIP_MIN_MS = 35 * 1000;
const SIP_MAX_MS = 70 * 1000;
const SIP_DURATION_MS = 5 * 1000;
const HANDS_LOOP_PERIOD = 560;
const CLOCK_CHECK_MS = 60 * 1000;

const DEFAULT_HAND_BOXES = {
  "gece-yagmur": [2353, 293, 445, 262],
  "gece-kar": [2326, 299, 448, 271],
  "gece-normal": [2368, 292, 437, 277],
  "aksam-yagmur": [2433, 298, 340, 233],
  "sabah-yagmur": [2397, 297, 417, 258],
  "ogle-yagmur": [2331, 301, 472, 222],
};

const STAGE_BG_BY_ZAMAN = {
  gece: "#140d18",
  aksam: "#241620",
  sabah: "#2a2b36",
  ogle: "#26313d",
};

const ZAMAN_OPTIONS = [
  ["oto", "Oto"],
  ["gece", "Gece"],
  ["aksam", "Akşam"],
  ["sabah", "Sabah"],
  ["ogle", "Öğlen"],
];

const HAVA_OPTIONS = [
  ["yagmur", "Yağmur"],
  ["kar", "Kar"],
  ["normal", "Normal"],
];

const VALID_ZAMAN = new Set(ZAMAN_OPTIONS.map(([k]) => k));
const VALID_HAVA = new Set(HAVA_OPTIONS.map(([k]) => k));

const SCENE_BACKDROP_MS = 8000;
const POSES = ["calisma", "calisma-cay", "bekliyor", "bitti", "pencere", "mola-cay", "mola-uyku"];

const STATES = {
  blocked: { priority: 4, label: "Yanıt bekliyor", pose: "bekliyor" },
  working: { priority: 3, label: "Çalışıyor", pose: "calisma" },
  done: { priority: 2, label: "Tamamlandı", pose: "bitti" },
  idle: { priority: 1, label: "Pencerede", pose: "pencere" },
  sleepy: { priority: 0, label: "Dinleniyor", pose: "mola-uyku" },
};

// Live cat on the window sill / bookshelf top in 2872x600 image space.
const CAT_FOOT_Y = 452;
const CAT_WALK_W = 100;
const CAT_WALK_H = CAT_WALK_W * (180 / 224);
const CAT_SIT_W = CAT_WALK_W * (123 / 224);
const CAT_SIT_H = CAT_WALK_W * (173 / 224);
const CAT_EDGE_MIN = 380;
const CAT_EDGE_MAX = 2296;
const CAT_RANGE = {
  min: CAT_EDGE_MIN + CAT_WALK_W / 2,
  max: CAT_EDGE_MAX - CAT_WALK_W / 2,
};
const CAT_MIN_STEP = 150;
const CAT_MAX_STEP = 600;
const CAT_SPEED = 80; // image-space px/s
const CAT_SIT_MIN_MS = 2000;
const CAT_SIT_MAX_MS = 5000;
const CAT_TURN_MS = 300;
const CAT_WALK_EXT = "webp";

// Unified glass pane rectangles [x1, y1, x2, y2] in 2872x600 image space (all pano-zh scenes share this geometry).
const RAW_PANES = [
  [319, 68, 504, 446],
  [523, 61, 760, 446],
  [779, 78, 1090, 446],
  [1111, 69, 1414, 446],
  [1435, 64, 1733, 446],
  [1762, 56, 2056, 446],
  [2076, 47, 2315, 446],
  [2338, 35, 2796, 446],
];

// Build pane descriptors with 2px inset from mullions and keep the rightmost pane (x >= 2338)
// split around the chair (y > 388), girl (x 2410..2578, y > 230), laptop and lamp (x 2632+, y > 262).
function buildWindowPanes(rawRects, opts = {}) {
  const inset = 2;
  const panes = [];
  const lastIdx = rawRects.length - 1;
  const girlLeft = 1074 + OLD_X; // 2410
  const girlRight = 1242 + OLD_X; // 2578
  const lampLeft = 1296 + OLD_X; // 2632

  for (let i = 0; i < lastIdx; i++) {
    const [rx1, ry1, rx2, ry2] = rawRects[i];
    const x1 = rx1 + inset;
    const y1 = ry1 + inset;
    let x2 = rx2 - inset;
    const y2 = ry2 - inset;
    // In bitti her stretched arm crosses the right edge of the pane left of the desk.
    if (opts.bitti && i === lastIdx - 1) {
      x2 = Math.min(x2, 948 + OLD_X);
    }
    // In pencere her hand touches the right edge of the pane left of the desk.
    if (opts.pencere && i === lastIdx - 1) {
      x2 = Math.min(x2, 2300);
    }
    panes.push({ id: `p${i + 1}`, x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
  }

  const [rx1, ry1, rx2] = rawRects[lastIdx];
  const rLeft = rx1 + inset;
  const rTop = ry1 + inset;
  const rRight = rx2 - inset;
  if (opts.pencere) {
    const pGirlRight = 2520;
    panes.push(
      { id: "ra", x: rLeft, y: rTop, w: pGirlRight - rLeft, h: 136 - rTop },
      { id: "rb", x: pGirlRight, y: rTop, w: lampLeft - pGirlRight, h: 375 - rTop },
      { id: "rc", x: lampLeft, y: rTop, w: rRight - lampLeft, h: 262 - rTop },
    );
    return panes;
  }
  const raBottom = opts.bitti ? 128 : opts.cay ? 244 : 388;
  const rbBottom = opts.bitti ? 128 : 230;
  const rcBottom = 384;
  const rdBottom = 262;

  panes.push(
    { id: "ra", x: rLeft, y: rTop, w: girlLeft - rLeft, h: raBottom - rTop },
    { id: "rb", x: girlLeft, y: rTop, w: girlRight - girlLeft, h: rbBottom - rTop },
    { id: "rc", x: girlRight, y: rTop, w: lampLeft - girlRight, h: rcBottom - rTop },
    { id: "rd", x: lampLeft, y: rTop, w: rRight - lampLeft, h: rdBottom - rTop },
  );
  return panes;
}

const DEFAULT_PANES = buildWindowPanes(RAW_PANES);
const BITTI_PANES = buildWindowPanes(RAW_PANES, { bitti: true });
const CAY_PANES = buildWindowPanes(RAW_PANES, { cay: true });
const PENCERE_PANES = buildWindowPanes(RAW_PANES, { pencere: true });

// Rightmost upper-sky pane for seagulls so they glide smoothly above the girl and lamp.
function skyRightPane(bottom) {
  const [rx1, ry1, rx2] = RAW_PANES[RAW_PANES.length - 1];
  return { id: "sky-r", x: rx1 + 2, y: ry1 + 2, w: rx2 - rx1 - 4, h: bottom - (ry1 + 2) };
}
const SKY_RIGHT = skyRightPane(228);
const SKY_RIGHT_BITTI = skyRightPane(128);
const SKY_RIGHT_PENCERE = skyRightPane(136);

const TEA_DESK = { x: 1305 + OLD_X, y: 420, w: 35, h: 50 };
const TEA_CAY = { x: 1146 + OLD_X, y: 292, w: 32, h: 50 };
const TEA_CALISMA_CAY = { x: 2515, y: 295, w: 30, h: 48 };
const LAMP_POS = { x: 1380 + OLD_X, y: 325, r: 80 };

// 2872x600 panorama image-space coordinates (right 1536px shifted by OLD_X = 1336).
// Galata Tower: 1841..1881, 170..250; City lights band: x 1536..2796, y 250..350.
// Points skip x 2391..2561 so lights never overlap the character's head.
const PANO_CITY_LIGHTS = [
  { x: 525 + OLD_X, y: 218, size: 6, color: "#ffd27d", period: 2600 }, // Galata Tower lantern
  { x: 268 + OLD_X, y: 312, size: 4, color: "#ffb86c", period: 3700 }, // Left shore
  { x: 332 + OLD_X, y: 288, size: 4, color: "#ffca7a", period: 2900 }, // Left hill
  { x: 382 + OLD_X, y: 318, size: 5, color: "#ffd990", period: 3100 }, // Left waterfront
  { x: 468 + OLD_X, y: 298, size: 4, color: "#ffb86c", period: 4100 }, // Karaköy shore
  { x: 540 + OLD_X, y: 316, size: 5, color: "#ffd990", period: 2400 }, // Below Galata
  { x: 602 + OLD_X, y: 290, size: 4, color: "#ffe09a", period: 3300 }, // Tophane window
  { x: 668 + OLD_X, y: 314, size: 5, color: "#ffd990", period: 2800 }, // Mid waterfront
  { x: 770 + OLD_X, y: 278, size: 4, color: "#ffca7a", period: 3900 }, // Mid hillside
  { x: 822 + OLD_X, y: 306, size: 4, color: "#ffb86c", period: 2500 }, // Golden Horn shore
  { x: 896 + OLD_X, y: 322, size: 5, color: "#ffd990", period: 3400 }, // Right-mid waterfront
  { x: 964 + OLD_X, y: 286, size: 4, color: "#ffe09a", period: 2200 }, // Distant shore
  { x: 1032 + OLD_X, y: 304, size: 4, color: "#ffb86c", period: 3600 }, // Near shore left of desk
  { x: 1254 + OLD_X, y: 264, size: 4, color: "#ffca7a", period: 3000 }, // Far minarets
  { x: 1322 + OLD_X, y: 290, size: 4, color: "#ffd284", period: 2700 }, // Right shore
  { x: 1388 + OLD_X, y: 256, size: 5, color: "#ffca7a", period: 3500 }, // Süleymaniye hill
];

// Two-depth rain streaks distributed proportionally across all window panes [rx: 0..1]:
// 22 far streaks (1px, faint, fast, short) + 22 near streaks (1.5-2px, longer, slightly slower).
const RAIN_STREAKS = [
  // Far layer (22)
  { rx: 0.015, w: 1, len: 16, y0: -25, y1: 395, slant: -6, period: 960, color: "#cde4ff38" },
  { rx: 0.060, w: 1, len: 19, y0: -50, y1: 405, slant: -7, period: 1090, color: "#d6ebff40" },
  { rx: 0.105, w: 1, len: 15, y0: 10, y1: 410, slant: -5, period: 910, color: "#c8e0ff34" },
  { rx: 0.150, w: 1, len: 21, y0: -60, y1: 390, slant: -7, period: 1180, color: "#d6ebff42" },
  { rx: 0.195, w: 1, len: 17, y0: -15, y1: 400, slant: -6, period: 1020, color: "#cde4ff3a" },
  { rx: 0.240, w: 1, len: 14, y0: 25, y1: 412, slant: -5, period: 940, color: "#c8e0ff36" },
  { rx: 0.285, w: 1, len: 20, y0: -45, y1: 395, slant: -7, period: 1140, color: "#d6ebff3e" },
  { rx: 0.330, w: 1, len: 16, y0: -10, y1: 408, slant: -6, period: 990, color: "#cde4ff38" },
  { rx: 0.375, w: 1, len: 18, y0: -55, y1: 392, slant: -7, period: 1120, color: "#d6ebff40" },
  { rx: 0.420, w: 1, len: 15, y0: 20, y1: 410, slant: -5, period: 930, color: "#c8e0ff36" },
  { rx: 0.465, w: 1, len: 22, y0: -65, y1: 388, slant: -7, period: 1210, color: "#d6ebff42" },
  { rx: 0.510, w: 1, len: 17, y0: -20, y1: 404, slant: -6, period: 1050, color: "#cde4ff3a" },
  { rx: 0.555, w: 1, len: 15, y0: 15, y1: 412, slant: -5, period: 970, color: "#c8e0ff34" },
  { rx: 0.600, w: 1, len: 19, y0: -40, y1: 396, slant: -6, period: 1160, color: "#d6ebff3c" },
  { rx: 0.645, w: 1, len: 16, y0: -5, y1: 406, slant: -6, period: 1010, color: "#cde4ff34" },
  { rx: 0.690, w: 1, len: 20, y0: -50, y1: 394, slant: -7, period: 1190, color: "#d6ebff3a" },
  { rx: 0.735, w: 1, len: 15, y0: 12, y1: 408, slant: -5, period: 950, color: "#c8e0ff34" },
  { rx: 0.780, w: 1, len: 18, y0: -30, y1: 400, slant: -6, period: 1080, color: "#cde4ff38" },
  { rx: 0.825, w: 1, len: 20, y0: -48, y1: 394, slant: -7, period: 1150, color: "#d6ebff3e" },
  { rx: 0.870, w: 1, len: 16, y0: -8, y1: 406, slant: -6, period: 1000, color: "#cde4ff36" },
  { rx: 0.915, w: 1, len: 19, y0: -38, y1: 396, slant: -6, period: 1110, color: "#d6ebff3c" },
  { rx: 0.965, w: 1, len: 15, y0: 14, y1: 410, slant: -5, period: 940, color: "#c8e0ff34" },
  // Near layer (22)
  { rx: 0.035, w: 2, len: 34, y0: -55, y1: 405, slant: -11, period: 1460, color: "#e6f4ff64" },
  { rx: 0.080, w: 2, len: 40, y0: -80, y1: 392, slant: -13, period: 1680, color: "#eef8ff6e" },
  { rx: 0.125, w: 1.5, len: 30, y0: -20, y1: 412, slant: -10, period: 1380, color: "#e0f1ff5c" },
  { rx: 0.170, w: 2, len: 38, y0: -70, y1: 398, slant: -12, period: 1610, color: "#eef8ff6a" },
  { rx: 0.215, w: 1.5, len: 32, y0: -35, y1: 408, slant: -10, period: 1490, color: "#e4f3ff60" },
  { rx: 0.260, w: 2, len: 42, y0: -85, y1: 390, slant: -13, period: 1790, color: "#f0f9ff70" },
  { rx: 0.305, w: 1.5, len: 31, y0: -15, y1: 412, slant: -10, period: 1410, color: "#e2f2ff5e" },
  { rx: 0.350, w: 2, len: 36, y0: -60, y1: 400, slant: -12, period: 1580, color: "#eaf6ff68" },
  { rx: 0.395, w: 2, len: 39, y0: -75, y1: 394, slant: -12, period: 1720, color: "#eef8ff6c" },
  { rx: 0.440, w: 1.5, len: 29, y0: -25, y1: 410, slant: -9, period: 1360, color: "#e0f1ff5a" },
  { rx: 0.485, w: 2, len: 37, y0: -65, y1: 398, slant: -12, period: 1640, color: "#eaf6ff64" },
  { rx: 0.530, w: 1.5, len: 33, y0: -40, y1: 406, slant: -11, period: 1520, color: "#e4f3ff5c" },
  { rx: 0.575, w: 2, len: 35, y0: -55, y1: 400, slant: -11, period: 1590, color: "#e8f5ff58" },
  { rx: 0.620, w: 1.5, len: 30, y0: -20, y1: 410, slant: -10, period: 1440, color: "#e0f1ff52" },
  { rx: 0.665, w: 2, len: 38, y0: -70, y1: 395, slant: -12, period: 1690, color: "#eaf6ff5e" },
  { rx: 0.710, w: 1.5, len: 31, y0: -30, y1: 406, slant: -10, period: 1480, color: "#e2f2ff54" },
  { rx: 0.755, w: 2, len: 36, y0: -62, y1: 398, slant: -12, period: 1620, color: "#eaf6ff60" },
  { rx: 0.800, w: 1.5, len: 32, y0: -28, y1: 408, slant: -10, period: 1450, color: "#e4f3ff58" },
  { rx: 0.845, w: 2, len: 39, y0: -74, y1: 394, slant: -12, period: 1710, color: "#eef8ff62" },
  { rx: 0.890, w: 1.5, len: 30, y0: -18, y1: 410, slant: -10, period: 1400, color: "#e0f1ff54" },
  { rx: 0.935, w: 2, len: 37, y0: -66, y1: 396, slant: -12, period: 1650, color: "#eaf6ff5c" },
  { rx: 0.980, w: 1.5, len: 31, y0: -32, y1: 406, slant: -10, period: 1500, color: "#e2f2ff52" },
];

// 12 glass droplets sliding slowly down the window panes (6.5-11.5s); half leave a faint trail.
const GLASS_DROPS = [
  { rx: 0.04, size: 2.5, y0: 24, y1: 365, period: 7400, trail: 12, color: "#e9f3ffaa" },
  { rx: 0.12, size: 3.0, y0: 48, y1: 382, period: 9600, trail: 0, color: "#eef6ffbb" },
  { rx: 0.21, size: 2.5, y0: 18, y1: 352, period: 8200, trail: 14, color: "#e9f3ffaa" },
  { rx: 0.30, size: 2.0, y0: 66, y1: 376, period: 6800, trail: 0, color: "#e6f2ff9e" },
  { rx: 0.38, size: 3.0, y0: 30, y1: 386, period: 11200, trail: 15, color: "#f0f7ffbc" },
  { rx: 0.47, size: 2.5, y0: 54, y1: 368, period: 8900, trail: 0, color: "#e9f3ffaa" },
  { rx: 0.56, size: 2.5, y0: 22, y1: 358, period: 10400, trail: 11, color: "#e9f3ffa2" },
  { rx: 0.64, size: 2.0, y0: 42, y1: 360, period: 7600, trail: 0, color: "#e6f2ff9a" },
  { rx: 0.72, size: 3.0, y0: 28, y1: 374, period: 9800, trail: 13, color: "#eef6ffb6" },
  { rx: 0.80, size: 2.5, y0: 58, y1: 364, period: 8500, trail: 0, color: "#e9f3ffa8" },
  { rx: 0.88, size: 2.5, y0: 20, y1: 345, period: 10800, trail: 12, color: "#e9f3ffa2" },
  { rx: 0.96, size: 2.0, y0: 44, y1: 356, period: 7900, trail: 0, color: "#e6f2ff98" },
];

// 22 warm shimmering light reflections on the Haliç water band across all panes [rx: 0..1].
const WATER_REFLECTIONS = [
  { rx: 0.025, y: 392, w: 18, drift: 6, period: 2400, dPeriod: 3600, opFrom: 0.18, opTo: 0.60, color: "#ffcf7a" },
  { rx: 0.068, y: 414, w: 24, drift: -7, period: 3100, dPeriod: 4200, opFrom: 0.20, opTo: 0.64, color: "#ffd88e" },
  { rx: 0.115, y: 386, w: 15, drift: 5, period: 2200, dPeriod: 3200, opFrom: 0.16, opTo: 0.56, color: "#ffc770" },
  { rx: 0.160, y: 406, w: 22, drift: 7, period: 2700, dPeriod: 3900, opFrom: 0.22, opTo: 0.66, color: "#ffcf7a" },
  { rx: 0.205, y: 424, w: 26, drift: -6, period: 3300, dPeriod: 4400, opFrom: 0.20, opTo: 0.62, color: "#ffd98c" },
  { rx: 0.252, y: 390, w: 18, drift: 6, period: 2500, dPeriod: 3700, opFrom: 0.18, opTo: 0.58, color: "#ffc872" },
  { rx: 0.298, y: 416, w: 24, drift: -7, period: 2900, dPeriod: 4100, opFrom: 0.20, opTo: 0.66, color: "#ffcf7a" },
  { rx: 0.345, y: 396, w: 16, drift: 5, period: 2100, dPeriod: 3100, opFrom: 0.16, opTo: 0.54, color: "#ffd68a" },
  { rx: 0.392, y: 426, w: 22, drift: -6, period: 3400, dPeriod: 4600, opFrom: 0.18, opTo: 0.60, color: "#ffcf7a" },
  { rx: 0.438, y: 388, w: 20, drift: 6, period: 2600, dPeriod: 3800, opFrom: 0.22, opTo: 0.68, color: "#ffd98c" },
  { rx: 0.485, y: 412, w: 26, drift: -7, period: 3100, dPeriod: 4300, opFrom: 0.20, opTo: 0.64, color: "#ffcf7a" },
  { rx: 0.532, y: 394, w: 18, drift: 5, period: 2300, dPeriod: 3400, opFrom: 0.18, opTo: 0.58, color: "#ffc770" },
  { rx: 0.578, y: 420, w: 24, drift: 7, period: 3200, dPeriod: 4400, opFrom: 0.20, opTo: 0.66, color: "#ffd88e" },
  { rx: 0.625, y: 386, w: 16, drift: -5, period: 2400, dPeriod: 3500, opFrom: 0.16, opTo: 0.56, color: "#ffcf7a" },
  { rx: 0.672, y: 404, w: 28, drift: 6, period: 2700, dPeriod: 3900, opFrom: 0.24, opTo: 0.72, color: "#ffd98c" },
  { rx: 0.718, y: 428, w: 20, drift: -6, period: 3500, dPeriod: 4700, opFrom: 0.18, opTo: 0.60, color: "#ffc872" },
  { rx: 0.765, y: 392, w: 22, drift: 7, period: 2800, dPeriod: 4000, opFrom: 0.20, opTo: 0.64, color: "#ffcf7a" },
  { rx: 0.812, y: 416, w: 24, drift: -6, period: 2500, dPeriod: 3800, opFrom: 0.22, opTo: 0.66, color: "#ffd98c" },
  { rx: 0.858, y: 398, w: 18, drift: 6, period: 3000, dPeriod: 4100, opFrom: 0.18, opTo: 0.58, color: "#ffc974" },
  { rx: 0.905, y: 422, w: 20, drift: -5, period: 3400, dPeriod: 4500, opFrom: 0.18, opTo: 0.58, color: "#ffcf7a" },
  { rx: 0.948, y: 384, w: 16, drift: 5, period: 2600, dPeriod: 3700, opFrom: 0.16, opTo: 0.54, color: "#ffd68a" },
  { rx: 0.980, y: 380, w: 14, drift: -4, period: 2900, dPeriod: 4000, opFrom: 0.16, opTo: 0.52, color: "#ffcf7a" },
];

// 5 gliding seagulls in clear sky (2872x600 panorama coordinates, clipped per window pane).
const SEAGULLS = [
  { y: 90, w: 30, xFrom: 180, xTo: 2840, xPeriod: 92000, bob: 7, yPeriod: 4100, flapPeriod: 680 },
  { y: 128, w: 24, xFrom: 2845, xTo: 185, xPeriod: 110000, bob: 6, yPeriod: 4800, flapPeriod: 610 },
  { y: 82, w: 20, xFrom: 260, xTo: 2820, xPeriod: 124000, bob: 5, yPeriod: 5300, flapPeriod: 790 },
  { y: 158, w: 32, xFrom: 2825, xTo: 210, xPeriod: 80000, bob: 8, yPeriod: 3600, flapPeriod: 580 },
  { y: 112, w: 22, xFrom: 195, xTo: 2790, xPeriod: 116000, bob: 5, yPeriod: 4500, flapPeriod: 840 },
];

// 22 sun sparkles on the Haliç water band across all panes [rx: 0..1].
const SUN_GLINTS = [
  { rx: 0.025, y: 388, size: 3.0, period: 820, opFrom: 0.08, opTo: 0.86, color: "#fff2d0" },
  { rx: 0.070, y: 412, size: 3.5, period: 1140, opFrom: 0.10, opTo: 0.90, color: "#ffd288" },
  { rx: 0.115, y: 396, size: 2.5, period: 710, opFrom: 0.08, opTo: 0.84, color: "#fff6dc" },
  { rx: 0.160, y: 424, size: 4.0, period: 1360, opFrom: 0.12, opTo: 0.94, color: "#ffbe70" },
  { rx: 0.205, y: 384, size: 3.0, period: 930, opFrom: 0.10, opTo: 0.88, color: "#ffe4a8" },
  { rx: 0.250, y: 404, size: 3.5, period: 780, opFrom: 0.08, opTo: 0.92, color: "#fff3d4" },
  { rx: 0.295, y: 428, size: 3.0, period: 1240, opFrom: 0.10, opTo: 0.86, color: "#ffc97c" },
  { rx: 0.340, y: 392, size: 4.0, period: 890, opFrom: 0.12, opTo: 0.95, color: "#fff5da" },
  { rx: 0.385, y: 416, size: 2.5, period: 670, opFrom: 0.08, opTo: 0.84, color: "#ffd892" },
  { rx: 0.430, y: 386, size: 3.0, period: 1180, opFrom: 0.08, opTo: 0.86, color: "#ffc476" },
  { rx: 0.475, y: 408, size: 3.5, period: 1020, opFrom: 0.10, opTo: 0.90, color: "#ffe8b2" },
  { rx: 0.520, y: 394, size: 3.0, period: 760, opFrom: 0.08, opTo: 0.88, color: "#fff4d6" },
  { rx: 0.565, y: 422, size: 3.5, period: 1280, opFrom: 0.10, opTo: 0.90, color: "#ffd288" },
  { rx: 0.610, y: 386, size: 3.0, period: 840, opFrom: 0.08, opTo: 0.86, color: "#fff2d0" },
  { rx: 0.655, y: 410, size: 4.0, period: 1100, opFrom: 0.12, opTo: 0.94, color: "#ffbe70" },
  { rx: 0.700, y: 396, size: 2.5, period: 730, opFrom: 0.08, opTo: 0.84, color: "#fff6dc" },
  { rx: 0.745, y: 420, size: 3.5, period: 1200, opFrom: 0.10, opTo: 0.90, color: "#ffe4a8" },
  { rx: 0.790, y: 388, size: 3.0, period: 910, opFrom: 0.10, opTo: 0.88, color: "#fff3d4" },
  { rx: 0.835, y: 414, size: 4.0, period: 860, opFrom: 0.12, opTo: 0.95, color: "#fff5da" },
  { rx: 0.880, y: 398, size: 3.0, period: 1160, opFrom: 0.08, opTo: 0.86, color: "#ffc97c" },
  { rx: 0.935, y: 382, size: 3.5, period: 990, opFrom: 0.10, opTo: 0.90, color: "#ffe8b2" },
  { rx: 0.975, y: 380, size: 3.0, period: 750, opFrom: 0.08, opTo: 0.88, color: "#fff4d6" },
];

// 60 snowflakes in 3 depths distributed proportionally across all window panes [rx: 0..1]:
// 26 far (1.5px, slow, faint), 20 mid (2.5px), 14 near (3.5-4px, faster).
const SNOW_FLAKES = [
  // Far layer (26)
  { rx: 0.015, size: 1.5, y0: -12, y1: 400, period: 7600, drift: 7, dPeriod: 4200, color: "#e4efff4c" },
  { rx: 0.052, size: 1.5, y0: 35, y1: 405, period: 8400, drift: -6, dPeriod: 4600, color: "#dce8ff46" },
  { rx: 0.090, size: 1.5, y0: -24, y1: 392, period: 7100, drift: 8, dPeriod: 3900, color: "#e8f2ff52" },
  { rx: 0.128, size: 1.5, y0: 60, y1: 408, period: 8900, drift: -7, dPeriod: 4900, color: "#dce8ff48" },
  { rx: 0.166, size: 1.5, y0: -8, y1: 398, period: 7400, drift: 6, dPeriod: 4100, color: "#e4efff4e" },
  { rx: 0.204, size: 1.5, y0: 42, y1: 404, period: 8200, drift: -8, dPeriod: 4500, color: "#dce8ff46" },
  { rx: 0.242, size: 1.5, y0: -18, y1: 394, period: 6900, drift: 7, dPeriod: 3800, color: "#e8f2ff50" },
  { rx: 0.280, size: 1.5, y0: 74, y1: 410, period: 9200, drift: -6, dPeriod: 5100, color: "#dce8ff44" },
  { rx: 0.318, size: 1.5, y0: 12, y1: 400, period: 7800, drift: 8, dPeriod: 4300, color: "#e4efff4c" },
  { rx: 0.356, size: 1.5, y0: -28, y1: 390, period: 7300, drift: -7, dPeriod: 4000, color: "#e8f2ff50" },
  { rx: 0.394, size: 1.5, y0: 52, y1: 406, period: 8600, drift: 6, dPeriod: 4700, color: "#dce8ff46" },
  { rx: 0.432, size: 1.5, y0: -6, y1: 398, period: 7500, drift: -8, dPeriod: 4200, color: "#e4efff4e" },
  { rx: 0.470, size: 1.5, y0: 80, y1: 410, period: 9400, drift: 7, dPeriod: 5200, color: "#dce8ff44" },
  { rx: 0.508, size: 1.5, y0: -20, y1: 395, period: 7000, drift: -6, dPeriod: 3700, color: "#e8f2ff52" },
  { rx: 0.546, size: 1.5, y0: 28, y1: 402, period: 8100, drift: 8, dPeriod: 4400, color: "#e4efff4c" },
  { rx: 0.584, size: 1.5, y0: -14, y1: 396, period: 7700, drift: -7, dPeriod: 4100, color: "#dce8ff48" },
  { rx: 0.622, size: 1.5, y0: 64, y1: 408, period: 8800, drift: 6, dPeriod: 4800, color: "#dce8ff46" },
  { rx: 0.660, size: 1.5, y0: -22, y1: 392, period: 7200, drift: -8, dPeriod: 3900, color: "#e8f2ff4e" },
  { rx: 0.698, size: 1.5, y0: 38, y1: 404, period: 8300, drift: 7, dPeriod: 4500, color: "#e4efff48" },
  { rx: 0.736, size: 1.5, y0: -10, y1: 398, period: 7500, drift: -6, dPeriod: 4000, color: "#dce8ff44" },
  { rx: 0.774, size: 1.5, y0: 56, y1: 406, period: 8700, drift: 8, dPeriod: 4700, color: "#e4efff4a" },
  { rx: 0.812, size: 1.5, y0: -16, y1: 394, period: 7100, drift: -7, dPeriod: 3800, color: "#e8f2ff4c" },
  { rx: 0.850, size: 1.5, y0: 22, y1: 402, period: 8000, drift: 6, dPeriod: 4300, color: "#dce8ff46" },
  { rx: 0.888, size: 1.5, y0: 68, y1: 408, period: 9000, drift: -6, dPeriod: 4900, color: "#e4efff48" },
  { rx: 0.930, size: 1.5, y0: -18, y1: 396, period: 7400, drift: 7, dPeriod: 4100, color: "#e8f2ff4c" },
  { rx: 0.972, size: 1.5, y0: 34, y1: 404, period: 8500, drift: -7, dPeriod: 4600, color: "#dce8ff46" },
  // Mid layer (20)
  { rx: 0.032, size: 2.5, y0: -18, y1: 396, period: 5400, drift: 12, dPeriod: 3200, color: "#eef5ff84" },
  { rx: 0.080, size: 2.5, y0: 28, y1: 405, period: 6100, drift: -11, dPeriod: 3600, color: "#f4f8ff8c" },
  { rx: 0.130, size: 2.5, y0: -26, y1: 390, period: 5100, drift: 14, dPeriod: 2900, color: "#eef5ff88" },
  { rx: 0.180, size: 2.5, y0: 44, y1: 406, period: 6400, drift: -12, dPeriod: 3800, color: "#f4f8ff86" },
  { rx: 0.230, size: 2.5, y0: -10, y1: 398, period: 5600, drift: 11, dPeriod: 3300, color: "#eef5ff8a" },
  { rx: 0.280, size: 2.5, y0: 18, y1: 402, period: 5900, drift: -14, dPeriod: 3100, color: "#f6faff92" },
  { rx: 0.330, size: 2.5, y0: -22, y1: 392, period: 5200, drift: 13, dPeriod: 3400, color: "#eef5ff86" },
  { rx: 0.380, size: 2.5, y0: 54, y1: 408, period: 6500, drift: -10, dPeriod: 3900, color: "#f4f8ff84" },
  { rx: 0.430, size: 2.5, y0: -14, y1: 396, period: 5500, drift: 12, dPeriod: 3000, color: "#f6faff90" },
  { rx: 0.480, size: 2.5, y0: 32, y1: 404, period: 6000, drift: -13, dPeriod: 3500, color: "#eef5ff88" },
  { rx: 0.530, size: 2.5, y0: -28, y1: 388, period: 4900, drift: 14, dPeriod: 2800, color: "#f6faff92" },
  { rx: 0.580, size: 2.5, y0: 48, y1: 406, period: 6300, drift: -11, dPeriod: 3700, color: "#eef5ff84" },
  { rx: 0.630, size: 2.5, y0: -8, y1: 398, period: 5700, drift: 12, dPeriod: 3200, color: "#f4f8ff8a" },
  { rx: 0.680, size: 2.5, y0: 24, y1: 402, period: 5800, drift: -13, dPeriod: 3400, color: "#eef5ff82" },
  { rx: 0.730, size: 2.5, y0: -20, y1: 394, period: 5300, drift: 11, dPeriod: 2900, color: "#f4f8ff86" },
  { rx: 0.780, size: 2.5, y0: 38, y1: 405, period: 6200, drift: -12, dPeriod: 3600, color: "#eef5ff80" },
  { rx: 0.830, size: 2.5, y0: -12, y1: 396, period: 5500, drift: 13, dPeriod: 3100, color: "#f6faff88" },
  { rx: 0.880, size: 2.5, y0: 50, y1: 408, period: 6400, drift: -10, dPeriod: 3800, color: "#eef5ff82" },
  { rx: 0.930, size: 2.5, y0: -16, y1: 394, period: 5400, drift: 12, dPeriod: 3000, color: "#f4f8ff84" },
  { rx: 0.980, size: 2.5, y0: 26, y1: 402, period: 6000, drift: -11, dPeriod: 3500, color: "#eef5ff80" },
  // Near layer (14)
  { rx: 0.045, size: 3.8, y0: -25, y1: 394, period: 3700, drift: 18, dPeriod: 2400, color: "#ffffffc6" },
  { rx: 0.115, size: 3.5, y0: 15, y1: 404, period: 4200, drift: -16, dPeriod: 2700, color: "#f8fbffbc" },
  { rx: 0.185, size: 4.0, y0: -32, y1: 390, period: 3500, drift: 20, dPeriod: 2200, color: "#ffffffd0" },
  { rx: 0.255, size: 3.5, y0: 30, y1: 406, period: 4400, drift: -17, dPeriod: 2900, color: "#f8fbffb8" },
  { rx: 0.325, size: 4.0, y0: -18, y1: 396, period: 3800, drift: 19, dPeriod: 2500, color: "#ffffffcc" },
  { rx: 0.395, size: 3.5, y0: 8, y1: 402, period: 4100, drift: -18, dPeriod: 2600, color: "#f8fbffc0" },
  { rx: 0.465, size: 4.0, y0: -28, y1: 392, period: 3600, drift: 21, dPeriod: 2300, color: "#ffffffce" },
  { rx: 0.535, size: 3.5, y0: 20, y1: 404, period: 4300, drift: -16, dPeriod: 2800, color: "#f8fbffbc" },
  { rx: 0.605, size: 3.8, y0: -16, y1: 396, period: 3900, drift: 18, dPeriod: 2400, color: "#ffffffc6" },
  { rx: 0.675, size: 3.5, y0: 32, y1: 406, period: 4500, drift: -17, dPeriod: 2900, color: "#f8fbffb8" },
  { rx: 0.745, size: 4.0, y0: -22, y1: 394, period: 3700, drift: 19, dPeriod: 2300, color: "#ffffffca" },
  { rx: 0.815, size: 3.5, y0: 14, y1: 390, period: 4200, drift: -15, dPeriod: 2700, color: "#f8fbffa0" },
  { rx: 0.885, size: 3.8, y0: -14, y1: 240, period: 3900, drift: 17, dPeriod: 2400, color: "#ffffffa2" },
  { rx: 0.955, size: 3.5, y0: 30, y1: 250, period: 4400, drift: -16, dPeriod: 2900, color: "#f8fbff9a" },
];

const STEAM_WISPS = [
  { dx: 5, w: 6, h: 18, rise: 28, period: 2800 },
  { dx: 14, w: 8, h: 22, rise: 32, period: 3500 },
  { dx: 23, w: 6, h: 16, rise: 24, period: 4200 },
];

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function randBetween(min, max) {
  return min + Math.random() * (max - min);
}

function autoZaman(date = new Date()) {
  const h = date.getHours();
  if (h >= 6 && h < 11) return "sabah";
  if (h >= 11 && h < 17) return "ogle";
  if (h >= 17 && h < 20) return "aksam";
  return "gece";
}

function panesForPose(pose) {
  if (pose === "bitti") return BITTI_PANES;
  if (pose === "mola-cay") return CAY_PANES;
  if (pose === "pencere") return PENCERE_PANES;
  return DEFAULT_PANES;
}

function mapRxToPane(panes, totalW, rx) {
  let u = clamp(rx, 0, 0.9999) * totalW;
  for (const pane of panes) {
    if (u < pane.w) {
      return { pane, localX: clamp(u, 3, Math.max(3, pane.w - 3)) };
    }
    u -= pane.w;
  }
  const last = panes[panes.length - 1];
  return { pane: last, localX: Math.max(3, last.w - 3) };
}

function paneBounds(pane, s, left, top) {
  const x1 = Math.ceil(pane.x * s + left);
  const y1 = Math.ceil(pane.y * s + top);
  const x2 = Math.floor((pane.x + pane.w) * s + left);
  const y2 = Math.floor((pane.y + pane.h) * s + top);
  return { x: x1, y: y1, w: Math.max(2, x2 - x1), h: Math.max(2, y2 - y1) };
}

function pickNextCatX(currentX, minCenter, maxCenter) {
  const leftLow = Math.max(minCenter, currentX - CAT_MAX_STEP);
  const leftHigh = currentX - CAT_MIN_STEP;
  const leftLen = Math.max(0, leftHigh - leftLow);
  const rightLow = currentX + CAT_MIN_STEP;
  const rightHigh = Math.min(maxCenter, currentX + CAT_MAX_STEP);
  const rightLen = Math.max(0, rightHigh - rightLow);
  const total = leftLen + rightLen;
  if (total <= 0) return currentX < (minCenter + maxCenter) / 2 ? maxCenter : minCenter;
  const r = Math.random() * total;
  return Math.round(r < leftLen ? leftLow + r : rightLow + (r - leftLen));
}

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

function scope(agent, focus) {
  if (agent.pane === focus?.pane) return 3;
  if (agent.tab === focus?.tab) return 2;
  if (agent.space === focus?.space) return 1;
  return 0;
}

function leadAgent(list, focus) {
  let lead = null;
  let highest = 0;
  for (const agent of list) {
    const status = STATES[agent.status];
    if (!status) continue;
    const rank = status.priority * 4 + scope(agent, focus);
    if (rank > highest) {
      highest = rank;
      lead = agent;
    }
  }
  return lead;
}

function tempoMultiplier(state) {
  if (state === "sleepy") return 1.8;
  if (state === "idle") return 1.5;
  if (state === "done") return 1.35;
  return 1.0;
}

function glowCircle(id, cx, cy, radius, outerColor, midColor, coreColor, opacityFrom, opacityTo, period) {
  const d = Math.max(8, Math.round(radius * 2));
  const mid = Math.max(6, Math.round(d * 0.62));
  const core = Math.max(4, Math.round(d * 0.34));
  return div()
    .id(id)
    .absolute()
    .left(Math.round(cx - d / 2))
    .top(Math.round(cy - d / 2))
    .w(d)
    .h(d)
    .flex()
    .items_center()
    .justify_center()
    .rounded_full()
    .bg(outerColor)
    .loop("opacity", { from: opacityFrom, to: opacityTo, period, easing: "ease-in-out" })
    .child(
      div().w(mid).h(mid).flex().items_center().justify_center().rounded_full().bg(midColor)
        .child(div().w(core).h(core).rounded_full().bg(coreColor)),
    );
}

function textChoice(t, id, label, selected, onClick) {
  return h_flex()
    .id(id)
    .h(20)
    .px(3)
    .flex_none()
    .items_center()
    .justify_center()
    .cursor_pointer()
    .text_size(11)
    .text_color(selected ? t.foreground : t.muted)
    .when(selected, el => el.font_weight(500).border_b(1).border_color(t.accent))
    .hover(style => style.text_color(t.foreground))
    .on_click(onClick)
    .child(label);
}

export default class LofiScene extends View {
  init(_props, cx) {
    this.isStage = props()?.view === "stage";
    this.width = 960;
    this.height = 340;
    this.lastStatuses = new Map();
    this.lastStatus = "idle";
    this.idleSince = Date.now();
    this.deadline = Infinity;
    this.finishUntil = 0;
    this.finishAgent = null;
    this.nextSipAt = Infinity;
    this.sipUntil = 0;
    this.handBoxes = { ...DEFAULT_HAND_BOXES };
    this.lastAutoZaman = autoZaman();
    this.lastClockCheck = Date.now();
    this.catSceneActive = false;
    this.cat = this.newCat(Date.now());
    this.sceneBase = null;
    this.backdrop = null;
    this.backdropUntil = 0;

    // Seed shared zaman/hava once from localStorage if absent or invalid.
    if (!checking()) {
      const sharedZaman = shared("istanbul-lofi.zaman");
      if (!VALID_ZAMAN.has(sharedZaman)) {
        const savedZaman = localStorage.getItem("istanbul-lofi-zaman");
        setShared("istanbul-lofi.zaman", VALID_ZAMAN.has(savedZaman) ? savedZaman : "oto");
      }
      const sharedHava = shared("istanbul-lofi.hava");
      if (!VALID_HAVA.has(sharedHava)) {
        const savedHava = localStorage.getItem("istanbul-lofi-hava");
        setShared("istanbul-lofi.hava", VALID_HAVA.has(savedHava) ? savedHava : "yagmur");
      }
    }

    if (checking()) return;
    cx.timer.every(400, timer => this.tick(timer));
    if (this.isStage) {
      cx.timer.every(150, timer => this.tickCat(timer));
      cx.spawn(async task => {
        try {
          const raw = await readTextFile(`${appHome()}/${ASSETS}eller/kutular.json`);
          if (!raw) return;
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            this.handBoxes = parsed;
            task.notify();
          }
        } catch (_err) {
          // Keep DEFAULT_HAND_BOXES if reading fails.
        }
      });
    }
    // Only the always-shown status-bar copy owns mod commands
    // so commands never execute twice when both stage and controls are visible.
    if (!this.isStage) cx.spawn(async task => {
      for (;;) {
        const command = await nextCommand();
        if (command === "visual") {
          run("layout.toggle", { id: "lofi-stage" });
        } else if (VALID_ZAMAN.has(command)) {
          this.setZaman(command);
          task.notify();
        } else if (VALID_HAVA.has(command)) {
          this.setHava(command);
          task.notify();
        }
      }
    });
  }

  getZamanChoice() {
    const val = shared("istanbul-lofi.zaman");
    if (VALID_ZAMAN.has(val)) return val;
    const saved = localStorage.getItem("istanbul-lofi-zaman");
    return VALID_ZAMAN.has(saved) ? saved : "oto";
  }

  getHava() {
    const val = shared("istanbul-lofi.hava");
    if (VALID_HAVA.has(val)) return val;
    const saved = localStorage.getItem("istanbul-lofi-hava");
    return VALID_HAVA.has(saved) ? saved : "yagmur";
  }

  setZaman(key) {
    if (!VALID_ZAMAN.has(key)) return;
    localStorage.setItem("istanbul-lofi-zaman", key);
    setShared("istanbul-lofi.zaman", key);
  }

  setHava(key) {
    if (!VALID_HAVA.has(key)) return;
    localStorage.setItem("istanbul-lofi-hava", key);
    setShared("istanbul-lofi.hava", key);
  }

  newCat(now) {
    const startMin = Math.max(CAT_RANGE.min, 1550);
    const x = Math.round(randBetween(startMin, CAT_RANGE.max));
    const dir = x > (CAT_RANGE.min + CAT_RANGE.max) / 2 ? "sol" : "sag";
    return {
      mode: "sit",
      x,
      dir,
      pendingTargetX: null,
      walkMs: 200,
      until: now + Math.round(randBetween(CAT_SIT_MIN_MS, CAT_SIT_MAX_MS)),
    };
  }

  tickCat(cx) {
    // Cheap checks first: the cat sits or walks for 0.3-7s between state changes,
    // so most ticks end here without asking Herdr for the window or the layout tree.
    if (!this.catSceneActive) return;
    const now = Date.now();
    if (now < this.cat.until) return;
    if (!herdrWindow()?.visible) return;
    const stageNode = find(layout(), "lofi-stage");
    if (stageNode?.hidden) return;
    const { min, max } = CAT_RANGE;

    if (this.cat.mode === "sit") {
      const targetX = pickNextCatX(this.cat.x, min, max);
      const nextDir = targetX >= this.cat.x ? "sag" : "sol";
      if (nextDir !== this.cat.dir) {
        this.cat = {
          mode: "turn",
          x: this.cat.x,
          dir: nextDir,
          pendingTargetX: targetX,
          walkMs: 120,
          until: now + CAT_TURN_MS,
        };
      } else {
        const dist = Math.abs(targetX - this.cat.x);
        const walkMs = Math.max(500, Math.round((dist / CAT_SPEED) * 1000));
        this.cat = {
          mode: "walk",
          x: targetX,
          dir: nextDir,
          pendingTargetX: null,
          walkMs,
          until: now + walkMs,
        };
      }
    } else if (this.cat.mode === "turn") {
      const targetX = this.cat.pendingTargetX ?? pickNextCatX(this.cat.x, min, max);
      const dist = Math.abs(targetX - this.cat.x);
      const walkMs = Math.max(500, Math.round((dist / CAT_SPEED) * 1000));
      this.cat = {
        mode: "walk",
        x: targetX,
        dir: this.cat.dir,
        pendingTargetX: null,
        walkMs,
        until: now + walkMs,
      };
    } else {
      this.cat = {
        ...this.cat,
        mode: "sit",
        pendingTargetX: null,
        walkMs: 200,
        until: now + Math.round(randBetween(CAT_SIT_MIN_MS, CAT_SIT_MAX_MS)),
      };
    }
    cx.notify();
  }

  tick(cx) {
    const now = Date.now();
    let shouldNotify = now >= this.deadline;
    if (this.backdrop && now >= this.backdropUntil) {
      this.backdrop = null;
      shouldNotify = true;
    }

    if (now - this.lastClockCheck >= CLOCK_CHECK_MS) {
      this.lastClockCheck = now;
      const currentAuto = autoZaman();
      if (currentAuto !== this.lastAutoZaman) {
        this.lastAutoZaman = currentAuto;
        if (this.getZamanChoice() === "oto") shouldNotify = true;
      }
    }

    if (shouldNotify && herdrWindow()?.visible) cx.notify();
  }

  currentScene(now, list, focus) {
    const lead = leadAgent(list, focus);
    const status = lead?.status ?? "idle";
    const before = this.lastStatuses;
    this.lastStatuses = new Map(list.map(agent => [agent.address, agent.status]));
    if (status !== "idle" || this.lastStatus !== "idle") this.idleSince = now;
    this.lastStatus = status;

    // A status can land directly on idle when the person is already looking.
    if (status === "idle") {
      const finished = list.find(agent => agent.status === "idle"
        && (before.get(agent.address) === "working" || before.get(agent.address) === "done"));
      if (finished) {
        this.finishUntil = now + DONE_FOR;
        this.finishAgent = finished;
      }
    } else {
      this.finishUntil = 0;
      this.finishAgent = null;
    }

    let state = status;
    let agent = lead;
    let pose = STATES[state].pose;
    let label = STATES[state].label;
    this.deadline = Infinity;

    if (status === "idle") {
      this.nextSipAt = Infinity;
      this.sipUntil = 0;
      if (now < this.finishUntil) {
        state = "done";
        agent = this.finishAgent;
        pose = STATES.done.pose;
        label = STATES.done.label;
        this.deadline = this.finishUntil;
      } else if (now >= this.idleSince + SLEEP_AFTER) {
        state = "sleepy";
        pose = STATES.sleepy.pose;
        label = STATES.sleepy.label;
      } else {
        const idleBase = this.finishUntil > this.idleSince ? this.finishUntil : this.idleSince;
        const elapsed = Math.max(0, now - idleBase);
        const step = Math.floor(elapsed / IDLE_CYCLE_MS);
        const isWindow = step % 2 === 0;
        pose = isWindow ? "pencere" : "mola-cay";
        label = isWindow ? "Pencerede" : "Çay molası";
        const nextToggleAt = idleBase + (step + 1) * IDLE_CYCLE_MS;
        const sleepAt = this.idleSince + SLEEP_AFTER;
        this.deadline = Math.min(nextToggleAt, sleepAt);
      }
    } else if (status === "working") {
      if (this.isStage) {
        if (this.sipUntil > now) {
          pose = "calisma-cay";
          this.deadline = this.sipUntil;
        } else if (now >= this.nextSipAt) {
          this.sipUntil = now + SIP_DURATION_MS;
          this.nextSipAt = this.sipUntil + Math.round(randBetween(SIP_MIN_MS, SIP_MAX_MS));
          pose = "calisma-cay";
          this.deadline = this.sipUntil;
        } else {
          if (!Number.isFinite(this.nextSipAt)) {
            this.nextSipAt = now + Math.round(randBetween(SIP_MIN_MS, SIP_MAX_MS));
          }
          pose = "calisma";
          this.deadline = this.nextSipAt;
        }
      } else {
        this.nextSipAt = Infinity;
        this.sipUntil = 0;
        pose = "calisma";
      }
    } else {
      this.nextSipAt = Infinity;
      this.sipUntil = 0;
    }

    return { state, agent, pose, label };
  }

  renderWindowPanes(zaman, hava, pose, s, left, top, state, W, H) {
    const tempo = tempoMultiplier(state);
    const isSleepy = state === "sleepy";
    const panes = panesForPose(pose);
    // Panes that fall outside the strip (the panorama is right-anchored, so on most
    // screens the left part is cropped) get no particles and no container at all.
    const onScreen = b => b.x + b.w > 0 && b.x < W && b.y + b.h > 0 && b.y < H;
    const visible = new Set(panes.filter(p => onScreen(paneBounds(p, s, left, top))).map(p => p.id));
    const totalPaneW = panes.reduce((sum, p) => sum + p.w, 0);
    const waterPanes = panes.filter(p => p.y + p.h > 380);
    const totalWaterW = waterPanes.reduce((sum, p) => sum + p.w, 0);
    const byPane = new Map(panes.map(p => [p.id, []]));

    const showWarmReflections = zaman === "gece" || zaman === "aksam";
    const showAksamGlints = zaman === "aksam" && hava === "normal";
    const showDayGlints = (zaman === "sabah" || zaman === "ogle") && hava === "normal";
    const showGulls = (zaman === "sabah" || zaman === "ogle" || zaman === "aksam") && hava === "normal";

    if (showWarmReflections && totalWaterW > 0) {
      const zamanScale = zaman === "aksam" ? 0.72 : 1.0;
      const opScale = (isSleepy ? 0.55 : 1.0) * zamanScale;
      for (let i = 0; i < WATER_REFLECTIONS.length; i++) {
        const ref = WATER_REFLECTIONS[i];
        const { pane, localX } = mapRxToPane(waterPanes, totalWaterW, ref.rx);
        if (!visible.has(pane.id)) continue;
        const imgY = clamp(ref.y, Math.max(376, pane.y + 4), pane.y + pane.h - 4);
        const rx = Math.round(localX * s);
        const ry = Math.round((imgY - pane.y) * s);
        const rw = Math.max(5, Math.round(ref.w * s));
        const drift = Math.round(ref.drift * s);
        byPane.get(pane.id).push(
          div()
            .id(`wref-${i}`)
            .absolute()
            .left(rx)
            .top(ry)
            .w(rw)
            .h(1)
            .rounded_full()
            .bg(ref.color)
            .loop("opacity", {
              from: ref.opFrom * opScale,
              to: ref.opTo * opScale,
              period: Math.round(ref.period * tempo),
              easing: "ease-in-out",
            })
            .loop("left", {
              from: rx - drift,
              to: rx + drift,
              period: Math.round(ref.dPeriod * tempo),
              easing: "ease-in-out",
            }),
        );
      }
    }

    if ((showAksamGlints || showDayGlints) && totalWaterW > 0) {
      for (let i = 0; i < SUN_GLINTS.length; i++) {
        const g = SUN_GLINTS[i];
        const { pane, localX } = mapRxToPane(waterPanes, totalWaterW, g.rx);
        if (!visible.has(pane.id)) continue;
        const imgY = clamp(g.y, Math.max(376, pane.y + 4), pane.y + pane.h - 4);
        const sizeScale = showDayGlints ? 0.85 : 1.0;
        const sz = Math.max(2, Math.round(g.size * sizeScale * s));
        const glintColor = showDayGlints ? "#ffffff" : g.color;
        const opFrom = showDayGlints ? g.opFrom * 0.55 : g.opFrom;
        const opTo = showDayGlints ? g.opTo * 0.45 : g.opTo;
        byPane.get(pane.id).push(
          div()
            .id(`sglint-${i}`)
            .absolute()
            .left(Math.round(localX * s - sz / 2))
            .top(Math.round((imgY - pane.y) * s - sz / 2))
            .w(sz)
            .h(sz)
            .rounded_full()
            .bg(glintColor)
            .loop("opacity", {
              from: opFrom,
              to: opTo,
              period: Math.round(g.period * tempo),
              easing: "ease-in-out",
            }),
        );
      }
    }

    if (hava === "yagmur") {
      for (let i = 0; i < RAIN_STREAKS.length; i++) {
        const drop = RAIN_STREAKS[i];
        const { pane, localX } = mapRxToPane(panes, totalPaneW, drop.rx);
        if (!visible.has(pane.id)) continue;
        const scaleY = pane.h / 400;
        const startImgY = drop.y0 * scaleY;
        const endImgY = pane.h + 12;
        const distRatio = Math.max(0.35, (endImgY - startImgY) / (drop.y1 - drop.y0));
        const px = Math.round(localX * s);
        const w = drop.w > 1 ? Math.max(1.5, Math.round(drop.w * s)) : 1;
        const h = Math.max(6, Math.round(drop.len * s));
        const fromY = Math.round(startImgY * s);
        const toY = Math.round(endImgY * s);
        const dx = Math.round(drop.slant * distRatio * s);
        const period = Math.max(400, Math.round(drop.period * distRatio * tempo));
        byPane.get(pane.id).push(
          div()
            .id(`rain-${i}`)
            .absolute()
            .left(px)
            .top(fromY)
            .w(w)
            .h(h)
            .rounded_full()
            .bg(drop.color)
            .loop("top", { from: fromY, to: toY, period, easing: "linear" })
            .when(drop.w > 1, el => el.loop("left", { from: px, to: px + dx, period, easing: "linear" })),
        );
      }

      for (let i = 0; i < GLASS_DROPS.length; i++) {
        const drop = GLASS_DROPS[i];
        const { pane, localX } = mapRxToPane(panes, totalPaneW, drop.rx);
        if (!visible.has(pane.id)) continue;
        const scaleY = pane.h / 400;
        const px = Math.round(localX * s);
        const sz = Math.max(2, Math.round(drop.size * s * 1.15));
        const fromY = Math.round(drop.y0 * scaleY * s);
        const toY = Math.round(Math.min(pane.h - 4, drop.y1 * scaleY) * s);
        const period = Math.max(2400, Math.round(drop.period * scaleY * tempo));
        if (drop.trail > 0) {
          const trailH = Math.max(6, Math.round(drop.trail * s));
          byPane.get(pane.id).push(
            div()
              .id(`gdrop-${i}`)
              .absolute()
              .left(px)
              .top(fromY)
              .w(sz)
              .h(trailH + sz)
              .flex()
              .flex_col()
              .items_center()
              .loop("top", { from: fromY, to: toY, period, easing: "linear" })
              .child(div().w(1).h(trailH).rounded_full().bg("#dbeeff34"))
              .child(div().w(sz).h(sz).rounded_full().bg(drop.color)),
          );
        } else {
          byPane.get(pane.id).push(
            div()
              .id(`gdrop-${i}`)
              .absolute()
              .left(px)
              .top(fromY)
              .w(sz)
              .h(sz)
              .rounded_full()
              .bg(drop.color)
              .loop("top", { from: fromY, to: toY, period, easing: "linear" }),
          );
        }
      }
    } else if (hava === "kar") {
      for (let i = 0; i < SNOW_FLAKES.length; i++) {
        const flake = SNOW_FLAKES[i];
        const { pane, localX } = mapRxToPane(panes, totalPaneW, flake.rx);
        if (!visible.has(pane.id)) continue;
        const scaleY = pane.h / 400;
        const startImgY = flake.y0 * scaleY;
        const endImgY = pane.h + 8;
        const distRatio = Math.max(0.35, (endImgY - startImgY) / (flake.y1 - flake.y0));
        const baseLeft = Math.round(localX * s);
        const sz = Math.max(1.5, Math.round(flake.size * s * 1.15 * 2) / 2);
        const fromY = Math.round(startImgY * s);
        const toY = Math.round(endImgY * s);
        const drift = Math.round(flake.drift * s);
        const period = Math.max(1800, Math.round(flake.period * distRatio * tempo));
        const dPeriod = Math.round(flake.dPeriod * tempo);
        byPane.get(pane.id).push(
          div()
            .id(`snow-${i}`)
            .absolute()
            .left(baseLeft)
            .top(fromY)
            .w(sz)
            .h(sz)
            .rounded_full()
            .bg(flake.color)
            .loop("top", { from: fromY, to: toY, period, easing: "linear" })
            .when(flake.size > 1.5, el =>
              el.loop("left", { from: baseLeft - drift, to: baseLeft + drift, period: dPeriod, easing: "ease-in-out" }),
            ),
        );
      }

      if (panes.length > 0) {
        const frostSz = Math.max(24, Math.round(72 * s));
        const firstPane = panes[0];
        const lastPane = panes[panes.length - 1];
        const lastBounds = paneBounds(lastPane, s, left, top);
        if (visible.has(firstPane.id)) byPane.get(firstPane.id).push(
          div()
            .id("frost-tl")
            .absolute()
            .left(-Math.round(frostSz * 0.35))
            .top(-Math.round(frostSz * 0.35))
            .w(frostSz)
            .h(frostSz)
            .rounded_full()
            .bg("#dceaff18")
            .loop("opacity", { from: 0.25, to: 0.65, period: Math.round(6200 * tempo), easing: "ease-in-out" }),
        );
        if (visible.has(lastPane.id)) byPane.get(lastPane.id).push(
          div()
            .id("frost-tr")
            .absolute()
            .left(lastBounds.w - Math.round(frostSz * 0.65))
            .top(-Math.round(frostSz * 0.35))
            .w(frostSz)
            .h(frostSz)
            .rounded_full()
            .bg("#dceaff18")
            .loop("opacity", { from: 0.6, to: 0.22, period: Math.round(6800 * tempo), easing: "ease-in-out" }),
        );
      }
    }

    const pushGulls = (target, sky, count = SEAGULLS.length) => {
      for (let i = 0; i < count; i++) {
        const gull = SEAGULLS[i];
        const gw = Math.max(12, Math.round(gull.w * s));
        const gh = Math.max(5, Math.round((gull.w * (16 / 40)) * s));
        const flapMin = Math.max(3, Math.round(gh * 0.6));
        const baseY = Math.round((gull.y - sky.y) * s);
        const bob = Math.max(2, Math.round(gull.bob * s));
        const xFrom = Math.round((gull.xFrom - sky.x) * s);
        const xTo = Math.round((gull.xTo - sky.x) * s);
        target.push(
          div()
            .id(`gull-${sky.id}-${i}`)
            .absolute()
            .left(xFrom)
            .top(baseY)
            .w(gw)
            .h(gh)
            .flex()
            .items_center()
            .justify_center()
            .loop("left", { from: xFrom, to: xTo, period: Math.round(gull.xPeriod * tempo), easing: "linear" })
            .loop("top", { from: baseY - bob, to: baseY + bob, period: Math.round(gull.yPeriod * tempo), easing: "ease-in-out" })
            .child(
              image(ASSETS + "marti.svg")
                .id(`gull-img-${sky.id}-${i}`)
                .w(gw)
                .h(gh)
                .loop("height", { from: gh, to: flapMin, period: Math.round(gull.flapPeriod * tempo), easing: "ease-in-out" }),
            ),
        );
      }
    };

    if (showGulls) {
      for (const pane of panes) {
        if (!pane.id.startsWith("r") && visible.has(pane.id)) pushGulls(byPane.get(pane.id), pane, 3);
      }
    }

    const containers = [];
    for (const pane of panes) {
      const items = byPane.get(pane.id);
      if (!items || items.length === 0) continue;
      const b = paneBounds(pane, s, left, top);
      containers.push(
        div()
          .id("pane-" + pane.id)
          .absolute()
          .left(b.x)
          .top(b.y)
          .w(b.w)
          .h(b.h)
          .overflow_hidden()
          .children(items),
      );
    }

    const skyRight = pose === "bitti" ? SKY_RIGHT_BITTI : pose === "pencere" ? SKY_RIGHT_PENCERE : SKY_RIGHT;
    if (showGulls && onScreen(paneBounds(skyRight, s, left, top))) {
      const rightItems = [];
      pushGulls(rightItems, skyRight);
      const b = paneBounds(skyRight, s, left, top);
      containers.push(
        div()
          .id("pane-" + skyRight.id)
          .absolute()
          .left(b.x)
          .top(b.y)
          .w(b.w)
          .h(b.h)
          .overflow_hidden()
          .children(rightItems),
      );
    }

    return containers;
  }

  renderCityLights(zaman, pose, s, left, top, state, W = Infinity) {
    if (zaman !== "gece" && zaman !== "aksam") return [];
    const tempo = tempoMultiplier(state);
    const isSleepy = state === "sleepy";
    const isAksam = zaman === "aksam";
    const list = (isSleepy ? PANO_CITY_LIGHTS.filter((_, i) => i % 2 === 0) : PANO_CITY_LIGHTS)
      .filter(light => !(pose === "pencere" && light.x >= 2300 && light.x <= 2520 && light.y >= 136))
      .filter(light => light.x * s + left > -8 && light.x * s + left < W + 8);
    const scale = isAksam ? 0.45 : 1.0;
    const maxOp = (isSleepy ? 0.34 : 0.85) * scale;
    const minOp = (isSleepy ? 0.06 : 0.18) * scale;
    return list.map((light, i) => {
      const sz = Math.max(2, Math.round(light.size * s));
      const halo = Math.max(4, Math.round(sz * 2.1));
      const period = Math.round(light.period * tempo);
      return div()
        .id(`city-${i}`)
        .absolute()
        .left(Math.round(light.x * s + left - halo / 2))
        .top(Math.round(light.y * s + top - halo / 2))
        .w(halo)
        .h(halo)
        .flex()
        .items_center()
        .justify_center()
        .rounded_full()
        .bg(light.color + "22")
        .loop("opacity", { from: minOp, to: maxOp, period, easing: "ease-in-out" })
        .child(div().w(sz).h(sz).rounded_full().bg(light.color + "bb"));
    });
  }

  renderSteam(pose, s, left, top, state) {
    const tempo = tempoMultiplier(state);
    const tea = pose === "mola-cay" ? TEA_CAY : pose === "calisma-cay" ? TEA_CALISMA_CAY : TEA_DESK;
    const maxOp = state === "sleepy" ? 0.24 : 0.48;
    return STEAM_WISPS.map((wisp, i) => {
      const px = Math.round((tea.x + wisp.dx) * s + left);
      const from = Math.round((tea.y + tea.h - wisp.h) * s + top);
      const to = Math.round((tea.y + tea.h - wisp.h - wisp.rise) * s + top);
      const w = Math.max(4, Math.round(wisp.w * s * 1.35));
      const h = Math.max(8, Math.round(wisp.h * s * 1.25));
      const iw = Math.max(2, Math.round(w * 0.55));
      const ih = Math.max(4, Math.round(h * 0.65));
      const period = Math.round(wisp.period * tempo);
      return div()
        .id(`steam-${i}`)
        .absolute()
        .left(px)
        .top(from)
        .w(w)
        .h(h)
        .loop("top", { from, to, period, easing: "ease-in-out" })
        .child(
          div()
            .id(`steam-o-${i}`)
            .size_full()
            .flex()
            .items_center()
            .justify_center()
            .rounded_full()
            .bg("#f3e8f028")
            .loop("opacity", { from: 0, to: maxOp, period, easing: "ease-in-out" })
            .child(div().w(iw).h(ih).rounded_full().bg("#f6edf34e")),
        );
    });
  }

  renderLamp(zaman, s, left, top, state) {
    if (zaman !== "gece" && zaman !== "aksam") return [];
    const isBlocked = state === "blocked";
    const isSleepy = state === "sleepy";
    const isDone = state === "done";
    const zamanScale = zaman === "aksam" ? 0.8 : 1.0;

    const lampPeriod = isBlocked ? 1150 : isDone ? 3200 : Math.round(3500 * tempoMultiplier(state));
    const lampFrom = (isBlocked ? 0.20 : isSleepy ? 0.07 : isDone ? 0.26 : 0.16) * zamanScale;
    const lampTo = (isBlocked ? 0.46 : isSleepy ? 0.18 : isDone ? 0.48 : 0.35) * zamanScale;

    return [
      glowCircle(
        "stage-lamp",
        LAMP_POS.x * s + left,
        LAMP_POS.y * s + top,
        LAMP_POS.r * s,
        "#ffb34736",
        "#ffb3475c",
        "#ffd68a84",
        lampFrom,
        lampTo,
        lampPeriod,
      ),
    ];
  }

  renderCat(s, left, top) {
    const walkW = Math.max(16, Math.round(CAT_WALK_W * s));
    const walkH = Math.max(12, Math.round(CAT_WALK_H * s));
    const sitW = Math.max(10, Math.round(CAT_SIT_W * s));
    const sitH = Math.max(12, Math.round(CAT_SIT_H * s));
    const catLeft = Math.round((this.cat.x - CAT_WALK_W / 2) * s + left);
    const catTop = Math.round(CAT_FOOT_Y * s + top - walkH);
    const dir = this.cat.dir;

    let sprite;
    if (this.cat.mode === "walk") {
      sprite = image(ASSETS + "kedi/yuru-" + dir + "." + CAT_WALK_EXT)
        .id("stage-cat-walk-" + dir)
        .w(walkW)
        .h(walkH);
    } else {
      const sitOffset = Math.round((walkW - sitW) / 2);
      const sitTop = Math.max(0, walkH - sitH);
      sprite = div()
        .id("stage-cat-sit")
        .absolute()
        .left(sitOffset)
        .top(sitTop)
        .w(sitW)
        .h(sitH)
        .loop("top", { from: sitTop, to: sitTop - 1, period: 3600, easing: "ease-in-out" })
        .child(image(ASSETS + "kedi/otur-" + dir + ".png").w(sitW).h(sitH));
    }

    return div()
      .id("stage-cat")
      .absolute()
      .left(catLeft)
      .top(catTop)
      .w(walkW)
      .h(walkH)
      .transition("left", { duration: this.cat.walkMs, easing: "linear" })
      .child(sprite);
  }

  renderHands(pose, zaman, hava, imgLeft, imgTop, imgW, imgH) {
    if (pose !== "calisma") return null;
    const key = `${zaman}-${hava}`;
    const box = this.handBoxes[key];
    if (!Array.isArray(box) || box.length !== 4) return null;
    const [bx, by, bw, bh] = box;
    const sx = imgW / IMG_W;
    const sy = imgH / IMG_H;
    const hx = imgLeft + Math.round(bx * sx);
    const hy = imgTop + Math.round(by * sy);
    const hx2 = imgLeft + Math.round((bx + bw) * sx);
    const hy2 = imgTop + Math.round((by + bh) * sy);
    const hw = Math.max(1, hx2 - hx);
    const hh = Math.max(1, hy2 - hy);
    return div()
      .id("stage-hands")
      .absolute()
      .left(hx)
      .top(hy)
      .w(hw)
      .h(hh)
      .loop("opacity", { from: -3, to: 4, period: HANDS_LOOP_PERIOD, easing: "linear" })
      .child(image(`${ASSETS}eller/${key}.png`).w(hw).h(hh));
  }

  renderStage(state, pose, zaman, hava) {
    const W = Math.max(120, this.width || 960);
    const H = Math.max(120, this.height || 340);
    // Cover the whole strip (no empty side) while keeping the key band
    // (Galata's tip, y 140, to the desk, y 490) in view even on short strips.
    const KEY_TOP = 140;
    const KEY_BOTTOM = 490;
    const s = Math.max(W / IMG_W, H / IMG_H, H / (KEY_BOTTOM - KEY_TOP));
    const imgW = Math.round(IMG_W * s);
    const imgH = Math.round(IMG_H * s);
    const left = W - IMG_W * s;
    const top = clamp(H / 2 - ((KEY_TOP + KEY_BOTTOM) / 2) * s, H - IMG_H * s, 0);
    const imgLeft = Math.round(left);
    const imgTop = Math.round(top);

    const showCat = pose === "calisma" || pose === "calisma-cay";
    if (showCat && !this.catSceneActive) {
      this.catSceneActive = true;
      this.cat = this.newCat(Date.now());
    } else if (showCat) {
      const clampedX = clamp(this.cat.x, CAT_RANGE.min, CAT_RANGE.max);
      if (clampedX !== this.cat.x) this.cat = { ...this.cat, x: clampedX };
    } else if (!showCat && this.catSceneActive) {
      this.catSceneActive = false;
      this.cat = { ...this.cat, mode: "sit", pendingTargetX: null, walkMs: 200 };
    }

    const handsLayer = this.renderHands(pose, zaman, hava, imgLeft, imgTop, imgW, imgH);
    const windowPaneLayers = this.renderWindowPanes(zaman, hava, pose, s, left, top, state, W, H);
    const catLayer = showCat ? this.renderCat(s, left, top) : null;
    const stageBg = STAGE_BG_BY_ZAMAN[zaman] ?? "#140d18";

    // When the time or weather changes, the new scene's seven images load for a moment.
    // Keep the previous scene's current image underneath until then so the strip never goes blank.
    const base = `${zaman}-${hava}`;
    if (this.sceneBase && base !== this.sceneBase) {
      this.backdrop = `${this.sceneBase}-${this.lastPose ?? pose}`;
      this.backdropUntil = Date.now() + SCENE_BACKDROP_MS;
    }
    this.sceneBase = base;
    this.lastPose = pose;
    const backdropLayer = this.backdrop
      ? div()
          .id("scene-backdrop")
          .absolute()
          .left(imgLeft)
          .top(imgTop)
          .w(imgW)
          .h(imgH)
          .child(image(`${ASSETS}sahneler/${this.backdrop}.jpg`).w(imgW).h(imgH))
      : null;


    // Full-bleed cover panorama (right-anchored so the desk & character always stay visible)
    // with all animated layers positioned in the exact same (x*s + left, y*s + top) space.
    const artStage = div()
      .id("stage-art")
      .absolute()
      .inset_0()
      .overflow_hidden()
      .bg(stageBg)
      .children(
        // (backdrop first, so the new scene draws over it as soon as it has loaded)
        // All seven poses of the current scene stay mounted (only one is opaque): Herdr drops
        // an image from memory once it leaves the tree, and reloading a 2872x600 JPEG on the next
        // pose change (e.g. every tea sip) left the strip blank for seconds.
        [backdropLayer].filter(Boolean).concat(POSES.map(key =>
          div()
            .id("pose-" + key)
            .absolute()
            .left(imgLeft)
            .top(imgTop)
            .w(imgW)
            .h(imgH)
            .opacity(key === pose ? 1 : 0)
            .transition("opacity", { duration: 450, easing: "ease-in-out" })
            .child(image(`${ASSETS}sahneler/${zaman}-${hava}-${key}.jpg`).w(imgW).h(imgH)),
        )),
      )
      .when(Boolean(handsLayer), el => el.child(handsLayer))
      .children(this.renderCityLights(zaman, pose, s, left, top, state, W))
      .children(windowPaneLayers)
      .children(this.renderLamp(zaman, s, left, top, state))
      .children(this.renderSteam(pose, s, left, top, state))
      .when(Boolean(catLayer), el => el.child(catLayer));

    return div()
      .id("root")
      .relative()
      .size_full()
      .overflow_hidden()
      .bg(stageBg)
      .on_size_change((size, cx) => {
        const zoom = settings()?.zoom || 1;
        const w = Math.round(size.width / zoom);
        const nextH = Math.round(size.height / zoom);
        if (w > 0 && nextH > 0 && (w !== this.width || nextH !== this.height)) {
          this.width = w;
          this.height = nextH;
          cx.notify();
        }
      })
      .child(artStage);
  }

  renderControls(t, state, label, agent, statusColor, zamanChoice, hava) {
    const name = agent?.program?.name || agent?.app;
    const stageNode = find(layout(), "lofi-stage");
    const stageShown = Boolean(stageNode && !stageNode.hidden);
    const sep = () => div().w(1).h(12).flex_none().bg(t.border);

    return h_flex()
      .id("lofi-controls")
      .size_full()
      .min_w(0)
      .items_center()
      .gap(8)
      .px(8)
      .bg(t.chrome)
      .border_t(1)
      .border_color(t.border)
      .child(
        h_flex()
          .flex_1()
          .min_w(0)
          .items_center()
          .gap(5)
          .child(div().size(6).flex_none().rounded_full().bg(statusColor))
          .child(div().flex_none().text_size(11).text_color(statusColor).child(label))
          .when(Boolean(name), el =>
            el
              .child(div().flex_none().text_size(11).text_color(t.dim).child("·"))
              .child(
                div()
                  .id("ctrl-agent")
                  .min_w(0)
                  .truncate()
                  .text_size(11)
                  .text_color(t.muted)
                  .cursor_pointer()
                  .hover(s => s.text_color(t.foreground))
                  .on_click(() => {
                    if (agent?.address) run("agent.focus", { terminal: agent.address });
                  })
                  .child(name),
              ),
          ),
      )
      .child(sep())
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(4)
          .children(
            ZAMAN_OPTIONS.map(([key, label]) =>
              textChoice(t, "ctrl-zaman-" + key, label, key === zamanChoice, (_e, cx) => {
                this.setZaman(key);
                cx.notify();
              }),
            ),
          ),
      )
      .child(sep())
      .child(
        h_flex()
          .flex_none()
          .items_center()
          .gap(4)
          .children(
            HAVA_OPTIONS.map(([key, label]) =>
              textChoice(t, "ctrl-hava-" + key, label, key === hava, (_e, cx) => {
                this.setHava(key);
                cx.notify();
              }),
            ),
          ),
      )
      .child(
        h_flex()
          .id("visual")
          .size(20)
          .flex_none()
          .items_center()
          .justify_center()
          .rounded(4)
          .cursor_pointer()
          .text_color(stageShown ? t.foreground : t.muted)
          .when(stageShown, el => el.bg(t.selected))
          .hover(s => s.bg(t.hover).text_color(t.foreground))
          .on_click(() => run("layout.toggle", { id: "lofi-stage" }))
          .child(svg(ASSETS + "moon.svg").size(13)),
      );
  }

  render() {
    const zamanChoice = this.getZamanChoice();
    const zaman = zamanChoice === "oto" ? autoZaman() : zamanChoice;
    const hava = this.getHava();
    const { state, agent, pose, label } = this.currentScene(Date.now(), agents(), focused());
    if (this.isStage) return this.renderStage(state, pose, zaman, hava);
    const t = theme();
    const statusColor = t[state === "sleepy" ? "idle" : state];
    return this.renderControls(t, state, label, agent, statusColor, zamanChoice, hava);
  }
}
