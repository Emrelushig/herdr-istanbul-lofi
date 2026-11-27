import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import {
  agents, checking, focused, layout, nextCommand, props, run, setShared, settings, shared, theme,
  window as herdrWindow,
} from "herdr";
import { Rain } from "./rain.js";

const ASSETS = "mods/istanbul-lofi/";
const IMG_W = 1536;
const IMG_H = 600;
const STAGE_BG = "#140d18";
const CARD_BG = "#1a1020cc";
const SLEEP_AFTER = 10 * 60 * 1000;
const DONE_FOR = 8000;
const PREVIEW_FOR = 8000;

// Live cat on the window sill / bookshelf top in 1536x600 image space.
const CAT_FOOT_Y = 452;
const CAT_WALK_W = 100;
const CAT_H = CAT_WALK_W * (173 / 224);
const CAT_SIT_W = CAT_WALK_W * (123 / 224);
const CAT_CENTER_MIN = 230 + CAT_WALK_W / 2;
const CAT_CENTER_MAX = 960 - CAT_WALK_W / 2;
const CAT_MIN_STEP = 150;
const CAT_SPEED = 70; // image-space px/s
const CAT_SIT_MIN_MS = 2000;
const CAT_SIT_MAX_MS = 5000;

const WORK_SCENES = [
  ["gece", "Gece", "calisma-gece"],
  ["gunbatimi", "Akşam", "calisma-gunbatimi"],
  ["kar", "Kar", "calisma-kar"],
];

const PANO_SCENES = [
  "calisma-gece",
  "calisma-gunbatimi",
  "calisma-kar",
  "bekliyor",
  "bitti",
  "mola-cay",
  "mola-uyku",
];

const SCENE_TITLES = {
  "calisma-gece": "Yağmurlu İstanbul",
  "calisma-gunbatimi": "Akşam Galata",
  "calisma-kar": "Karlı İstanbul",
  bekliyor: "Seni bekliyor",
  bitti: "İş bitti",
  "mola-cay": "Çay molası",
  "mola-uyku": "Uyuklama vakti",
};

const STATES = {
  blocked: { priority: 4, label: "Yanıt bekliyor", file: "bekliyor" },
  working: { priority: 3, label: "Çalışıyor" },
  done: { priority: 2, label: "Tamamlandı", file: "bitti" },
  idle: { priority: 1, label: "Çay molası", file: "mola-cay" },
  sleepy: { priority: 0, label: "Dinleniyor", file: "mola-uyku" },
};

// 1536x600 panorama image-space coordinates (all 7 scenes are pixel-aligned).
// Galata Tower: 505..545, 170..250; City lights band: x 200..1460, y 250..330.
// Points skip x 1055..1225 so lights never overlap the character's head.
const PANO_CITY_LIGHTS = [
  { x: 525, y: 218, size: 6, color: "#ffd27d", period: 2600 }, // Galata Tower lantern
  { x: 268, y: 312, size: 4, color: "#ffb86c", period: 3700 }, // Left shore
  { x: 332, y: 288, size: 4, color: "#ffca7a", period: 2900 }, // Left hill
  { x: 396, y: 318, size: 5, color: "#ffd990", period: 3100 }, // Left ferry
  { x: 468, y: 298, size: 4, color: "#ffb86c", period: 4100 }, // Karakoy shore
  { x: 540, y: 316, size: 5, color: "#ffd990", period: 2400 }, // Below Galata
  { x: 602, y: 290, size: 4, color: "#ffe09a", period: 3300 }, // Tophane window
  { x: 668, y: 314, size: 5, color: "#ffd990", period: 2800 }, // Mid ferry
  { x: 742, y: 278, size: 4, color: "#ffca7a", period: 3900 }, // Mid hillside
  { x: 822, y: 306, size: 4, color: "#ffb86c", period: 2500 }, // Golden Horn shore
  { x: 896, y: 322, size: 5, color: "#ffd990", period: 3400 }, // Right-mid ferry
  { x: 968, y: 286, size: 4, color: "#ffe09a", period: 2200 }, // Distant shore
  { x: 1032, y: 304, size: 4, color: "#ffb86c", period: 3600 }, // Near shore left of desk
  { x: 1244, y: 264, size: 4, color: "#ffca7a", period: 3000 }, // Far minarets
  { x: 1322, y: 290, size: 4, color: "#ffd284", period: 2700 }, // Right shore
  { x: 1388, y: 256, size: 5, color: "#ffca7a", period: 3500 }, // Suleymaniye hill
];

const PANO_BASE = {
  weather: "rain",
  window: { x: 200, y: 40, w: 1260, h: 400 },
  tea: { x: 1305, y: 420, w: 35, h: 50 },
  lamp: { x: 1380, y: 325, r: 80 },
  lights: PANO_CITY_LIGHTS,
};

const SCENE_GEO = {
  "calisma-gece": PANO_BASE,
  bekliyor: PANO_BASE,
  bitti: PANO_BASE,
  "mola-uyku": PANO_BASE,
  // In mola-cay she holds the tea glass up in her hands (~1146..1178, rim y ~342).
  "mola-cay": {
    ...PANO_BASE,
    tea: { x: 1146, y: 292, w: 32, h: 50 },
  },
  "calisma-gunbatimi": {
    ...PANO_BASE,
    weather: "none",
  },
  "calisma-kar": {
    ...PANO_BASE,
    weather: "snow",
  },
};

// 24 rain streaks across the 1260px-wide panoramic window [0..1]
const RAIN_STREAKS = [
  { rx: 0.02, len: 26, y0: -30, y1: 390, period: 1180, color: "#d6eaff5e" },
  { rx: 0.06, len: 34, y0: -60, y1: 410, period: 1420, color: "#e4f2ff6c" },
  { rx: 0.10, len: 20, y0: 20, y1: 415, period: 1040, color: "#cfe6ff52" },
  { rx: 0.14, len: 36, y0: -75, y1: 385, period: 1640, color: "#e8f4ff6a" },
  { rx: 0.19, len: 24, y0: -10, y1: 405, period: 1290, color: "#d6eaff58" },
  { rx: 0.23, len: 30, y0: -45, y1: 395, period: 1510, color: "#e4f2ff66" },
  { rx: 0.27, len: 19, y0: 35, y1: 415, period: 1120, color: "#cfe6ff50" },
  { rx: 0.31, len: 35, y0: -70, y1: 400, period: 1730, color: "#e8f4ff68" },
  { rx: 0.36, len: 22, y0: -15, y1: 405, period: 1230, color: "#d6eaff5a" },
  { rx: 0.40, len: 32, y0: -55, y1: 390, period: 1470, color: "#e4f2ff6a" },
  { rx: 0.44, len: 28, y0: 10, y1: 415, period: 1340, color: "#cfe6ff54" },
  { rx: 0.49, len: 38, y0: -80, y1: 385, period: 1810, color: "#e8f4ff62" },
  { rx: 0.53, len: 21, y0: -25, y1: 400, period: 1090, color: "#d6eaff54" },
  { rx: 0.57, len: 35, y0: -50, y1: 410, period: 1580, color: "#e4f2ff6c" },
  { rx: 0.61, len: 25, y0: 15, y1: 415, period: 1270, color: "#cfe6ff58" },
  { rx: 0.66, len: 31, y0: -40, y1: 395, period: 1440, color: "#e8f4ff60" },
  { rx: 0.70, len: 23, y0: -20, y1: 405, period: 1190, color: "#d6eaff52" },
  { rx: 0.75, len: 33, y0: -65, y1: 390, period: 1550, color: "#e4f2ff5c" },
  { rx: 0.80, len: 21, y0: 25, y1: 410, period: 1110, color: "#cfe6ff4a" },
  { rx: 0.84, len: 34, y0: -55, y1: 395, period: 1620, color: "#e8f4ff54" },
  { rx: 0.88, len: 26, y0: -10, y1: 405, period: 1310, color: "#d6eaff56" },
  { rx: 0.92, len: 30, y0: -45, y1: 390, period: 1490, color: "#e4f2ff60" },
  { rx: 0.95, len: 22, y0: 15, y1: 410, period: 1210, color: "#cfe6ff52" },
  { rx: 0.98, len: 29, y0: -35, y1: 400, period: 1390, color: "#e8f4ff58" },
];

// 24 gentle snowflakes for calisma-kar across the panoramic window
const SNOW_FLAKES = [
  { rx: 0.03, size: 3.5, y0: -10, y1: 390, period: 4200, drift: 8, dPeriod: 2900, color: "#f4f7ff99" },
  { rx: 0.07, size: 2.5, y0: 25, y1: 405, period: 5100, drift: -6, dPeriod: 3300, color: "#eef4ff7a" },
  { rx: 0.11, size: 4.0, y0: -25, y1: 385, period: 3700, drift: 9, dPeriod: 2600, color: "#ffffffaa" },
  { rx: 0.15, size: 2.5, y0: 50, y1: 405, period: 5600, drift: -5, dPeriod: 3700, color: "#eef4ff75" },
  { rx: 0.20, size: 3.0, y0: -15, y1: 395, period: 4500, drift: 7, dPeriod: 3100, color: "#f4f7ff8c" },
  { rx: 0.24, size: 3.5, y0: 10, y1: 400, period: 4900, drift: -8, dPeriod: 2800, color: "#ffffff96" },
  { rx: 0.28, size: 2.5, y0: -30, y1: 380, period: 5900, drift: 6, dPeriod: 3500, color: "#eef4ff78" },
  { rx: 0.33, size: 4.0, y0: 35, y1: 405, period: 3900, drift: -7, dPeriod: 2500, color: "#ffffffa6" },
  { rx: 0.37, size: 3.0, y0: -20, y1: 390, period: 4700, drift: 6, dPeriod: 3200, color: "#f4f7ff8e" },
  { rx: 0.42, size: 2.5, y0: 60, y1: 405, period: 5400, drift: -6, dPeriod: 3600, color: "#eef4ff7c" },
  { rx: 0.46, size: 3.5, y0: -5, y1: 395, period: 4300, drift: 8, dPeriod: 2700, color: "#ffffff99" },
  { rx: 0.51, size: 2.5, y0: 20, y1: 400, period: 5200, drift: -5, dPeriod: 3400, color: "#f4f7ff82" },
  { rx: 0.55, size: 4.0, y0: -25, y1: 385, period: 4100, drift: 7, dPeriod: 3000, color: "#ffffffa2" },
  { rx: 0.60, size: 3.0, y0: 40, y1: 405, period: 4800, drift: -6, dPeriod: 2900, color: "#eef4ff85" },
  { rx: 0.64, size: 2.0, y0: 75, y1: 405, period: 6200, drift: 5, dPeriod: 3900, color: "#eef4ff6e" },
  { rx: 0.69, size: 3.5, y0: -15, y1: 390, period: 4400, drift: -8, dPeriod: 3100, color: "#f4f7ff90" },
  { rx: 0.73, size: 2.5, y0: 30, y1: 400, period: 5300, drift: 6, dPeriod: 3500, color: "#eef4ff7a" },
  { rx: 0.78, size: 3.5, y0: -20, y1: 385, period: 4000, drift: -7, dPeriod: 2800, color: "#ffffff92" },
  { rx: 0.82, size: 2.5, y0: 55, y1: 405, period: 5700, drift: 5, dPeriod: 3600, color: "#eef4ff74" },
  { rx: 0.86, size: 3.0, y0: -10, y1: 395, period: 4600, drift: -6, dPeriod: 3000, color: "#f4f7ff88" },
  { rx: 0.90, size: 3.5, y0: 15, y1: 400, period: 4300, drift: 8, dPeriod: 2700, color: "#ffffff96" },
  { rx: 0.94, size: 2.5, y0: -25, y1: 390, period: 5500, drift: -5, dPeriod: 3400, color: "#eef4ff7c" },
  { rx: 0.97, size: 3.0, y0: 45, y1: 405, period: 4900, drift: 6, dPeriod: 3200, color: "#f4f7ff86" },
  { rx: 0.48, size: 2.0, y0: 85, y1: 405, period: 5800, drift: -5, dPeriod: 3800, color: "#eef4ff6e" },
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

function isWorkFile(file) {
  return typeof file === "string" && file.startsWith("calisma-");
}

function panoFile(key) {
  return isWorkFile(key) ? key + "-kedisiz.jpg" : key + ".jpg";
}

function pickNextCatX(currentX) {
  const leftLen = Math.max(0, (currentX - CAT_MIN_STEP) - CAT_CENTER_MIN);
  const rightLen = Math.max(0, CAT_CENTER_MAX - (currentX + CAT_MIN_STEP));
  const total = leftLen + rightLen;
  if (total <= 0) return currentX < (CAT_CENTER_MIN + CAT_CENTER_MAX) / 2 ? CAT_CENTER_MAX : CAT_CENTER_MIN;
  const r = Math.random() * total;
  return Math.round(r < leftLen ? CAT_CENTER_MIN + r : currentX + CAT_MIN_STEP + (r - leftLen));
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

function button(t, id, label, selected, onClick, opts) {
  const idleBg = opts?.idleBg ?? t.chrome;
  const activeBg = opts?.activeBg ?? t.selected;
  return h_flex().id(id).h(22).px(7).gap(4).flex_none().items_center().justify_center().rounded(4)
    .bg(selected ? activeBg : idleBg).text_color(selected ? t.foreground : t.muted)
    .when(Boolean(selected && opts?.activeBorder), el => el.border(1).border_color(opts.activeBorder))
    .hover(style => style.bg(t.hover).text_color(t.foreground))
    .on_click(onClick).text_size(11).child(label);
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

export default class LofiScene extends View {
  init(_props, cx) {
    this.isStage = props()?.view === "stage";
    this.width = 960;
    this.height = 340;
    this.rain = new Rain();
    this.lastStatuses = new Map();
    this.lastStatus = "idle";
    this.idleSince = Date.now();
    this.deadline = Infinity;
    this.finishUntil = 0;
    this.finishAgent = null;
    this.lastHeartbeat = 0;
    this.catSceneActive = false;
    this.cat = this.newCat(Date.now());

    // Seed shared work-scene mode once from localStorage if absent.
    if (!checking() && !shared("lofi.mode")) {
      const saved = localStorage.getItem("work-scene");
      if (saved) setShared("lofi.mode", saved);
    }

    if (checking()) return;
    cx.timer.every(400, timer => this.tick(timer));
    if (this.isStage) cx.timer.every(500, timer => this.tickCat(timer));
    cx.spawn(async task => {
      for (;;) {
        const command = await nextCommand();
        // Only the always-shown status-bar copy owns Rain and layout-toggle commands
        // so commands never execute twice when both stage and controls are visible.
        if (this.isStage) continue;
        if (command === "rain") this.toggleRain(task);
        if (command === "visual") run("layout.toggle", { id: "lofi-stage" });
      }
    });
  }

  getMode() {
    const val = shared("lofi.mode");
    return typeof val === "string" ? val : (localStorage.getItem("work-scene") ?? "gece");
  }

  setMode(key) {
    localStorage.setItem("work-scene", key);
    setShared("lofi.mode", key);
    setShared("lofi.previewUntil", Date.now() + PREVIEW_FOR);
  }

  getRainState() {
    if (!this.isStage) {
      if (this.rain.enabled) return "on";
      return this.rain.failed ? "failed" : "off";
    }
    const val = shared("lofi.rain");
    return typeof val === "string" ? val : "off";
  }

  syncRainShared() {
    const next = this.rain.enabled ? "on" : this.rain.failed ? "failed" : "off";
    if (shared("lofi.rain") !== next) setShared("lofi.rain", next);
  }

  toggleRain(cx) {
    if (herdrWindow()?.platform !== "windows") return;
    this.lastHeartbeat = Date.now();
    this.rain.toggle(cx);
    this.syncRainShared();
    cx.notify();
  }

  newCat(now) {
    const x = Math.round(randBetween(CAT_CENTER_MIN, CAT_CENTER_MAX));
    const dir = x > (CAT_CENTER_MIN + CAT_CENTER_MAX) / 2 ? "sol" : "sag";
    return {
      mode: "sit",
      x,
      dir,
      walkMs: 200,
      until: now + Math.round(randBetween(CAT_SIT_MIN_MS, CAT_SIT_MAX_MS)),
    };
  }

  tickCat(cx) {
    if (!this.isStage || !this.catSceneActive || !herdrWindow()?.visible) return;
    const stageNode = find(layout(), "lofi-stage");
    if (stageNode?.hidden) return;

    const now = Date.now();
    if (now < this.cat.until) return;

    if (this.cat.mode === "sit") {
      const targetX = pickNextCatX(this.cat.x);
      const dist = Math.abs(targetX - this.cat.x);
      const walkMs = Math.max(500, Math.round((dist / CAT_SPEED) * 1000));
      this.cat = {
        mode: "walk",
        x: targetX,
        dir: targetX >= this.cat.x ? "sag" : "sol",
        walkMs,
        until: now + walkMs,
      };
    } else {
      this.cat = {
        ...this.cat,
        mode: "sit",
        walkMs: 200,
        until: now + Math.round(randBetween(CAT_SIT_MIN_MS, CAT_SIT_MAX_MS)),
      };
    }
    cx.notify();
  }

  tick(cx) {
    const now = Date.now();
    if (now >= this.deadline && herdrWindow()?.visible) cx.notify();
    if (this.isStage) return;

    this.syncRainShared();
    if (this.rain.enabled && now - this.lastHeartbeat >= 4000) {
      const hasControls = Boolean(find(layout(), "lofi-controls"));
      if (!hasControls) {
        this.rain.stop();
        this.syncRainShared();
        cx.notify();
      } else {
        this.lastHeartbeat = now;
        this.rain.renew();
      }
    }
  }

  async close() {
    if (!this.isStage) {
      await this.rain.stop();
      setShared("lofi.rain", "off");
    }
  }

  currentScene(now, workScene, list, focus) {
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
    this.deadline = Infinity;
    if (status === "idle") {
      if (now < this.finishUntil) {
        state = "done";
        agent = this.finishAgent;
        this.deadline = this.finishUntil;
      } else if (now >= this.idleSince + SLEEP_AFTER) {
        state = "sleepy";
      } else {
        this.deadline = this.idleSince + SLEEP_AFTER;
      }
    }

    const previewUntil = Number(shared("lofi.previewUntil") ?? 0);
    const preview = (state === "idle" || state === "sleepy") && now < previewUntil;
    if (preview) this.deadline = Math.min(this.deadline, previewUntil);
    const file = state === "working" || preview ? workScene[2] : STATES[state].file;
    return { state, agent, file };
  }

  renderWeather(geo, s, left, top, state) {
    if (geo.weather === "none") return null;

    const tempo = tempoMultiplier(state);
    const win = geo.window;
    const wx = Math.round(win.x * s + left);
    const wy = Math.round(win.y * s + top);
    const ww = Math.max(10, Math.round(win.w * s));
    const wh = Math.max(10, Math.round(win.h * s));

    let particles = [];
    if (geo.weather === "rain") {
      particles = RAIN_STREAKS.map((drop, i) => {
        const px = Math.round(drop.rx * ww);
        const h = Math.max(7, Math.round(drop.len * s));
        const from = Math.round(drop.y0 * s);
        const to = Math.round(drop.y1 * s);
        const period = Math.round(drop.period * tempo);
        return div()
          .id(`rain-${i}`)
          .absolute()
          .left(px)
          .top(from)
          .w(1)
          .h(h)
          .rounded_full()
          .bg(drop.color)
          .loop("top", { from, to, period, easing: "linear" });
      });
    } else if (geo.weather === "snow") {
      particles = SNOW_FLAKES.map((flake, i) => {
        const baseLeft = Math.round(flake.rx * ww);
        const sz = Math.max(2, Math.round(flake.size * s * 1.9));
        const from = Math.round(flake.y0 * s);
        const to = Math.round(flake.y1 * s);
        const drift = Math.round(flake.drift * s * 2);
        const period = Math.round(flake.period * tempo);
        const dPeriod = Math.round(flake.dPeriod * tempo);
        return div()
          .id(`snow-${i}`)
          .absolute()
          .left(baseLeft)
          .top(from)
          .w(sz)
          .h(sz)
          .loop("top", { from, to, period, easing: "linear" })
          .child(
            div()
              .id(`snow-d-${i}`)
              .relative()
              .w(sz)
              .h(sz)
              .rounded_full()
              .bg(flake.color)
              .loop("left", { from: 0, to: drift, period: dPeriod, easing: "ease-in-out" }),
          );
      });
    }

    return div()
      .id("stage-weather")
      .absolute()
      .left(wx)
      .top(wy)
      .w(ww)
      .h(wh)
      .overflow_hidden()
      .children(particles);
  }

  renderCityLights(geo, s, left, top, state) {
    const tempo = tempoMultiplier(state);
    const isSleepy = state === "sleepy";
    const list = isSleepy ? geo.lights.filter((_, i) => i % 2 === 0) : geo.lights;
    const maxOp = isSleepy ? 0.34 : 0.85;
    const minOp = isSleepy ? 0.06 : 0.18;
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

  renderSteam(geo, s, left, top, state) {
    const tempo = tempoMultiplier(state);
    const tea = geo.tea;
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

  renderLampAndScreen(geo, s, left, top, state) {
    const layers = [];
    const lamp = geo.lamp;
    const isBlocked = state === "blocked";
    const isSleepy = state === "sleepy";
    const isDone = state === "done";

    const lampPeriod = isBlocked ? 1150 : isDone ? 3200 : Math.round(3500 * tempoMultiplier(state));
    const lampFrom = isBlocked ? 0.20 : isSleepy ? 0.07 : isDone ? 0.26 : 0.16;
    const lampTo = isBlocked ? 0.46 : isSleepy ? 0.18 : isDone ? 0.48 : 0.35;

    layers.push(
      glowCircle(
        "stage-lamp",
        lamp.x * s + left,
        lamp.y * s + top,
        lamp.r * s,
        "#ffb34736",
        "#ffb3475c",
        "#ffd68a84",
        lampFrom,
        lampTo,
        lampPeriod,
      ),
    );


    return layers;
  }

  renderCat(s, left, top) {
    const walkW = Math.max(16, Math.round(CAT_WALK_W * s));
    const catH = Math.max(12, Math.round(CAT_H * s));
    const sitW = Math.max(10, Math.round(CAT_SIT_W * s));
    const catLeft = Math.round((this.cat.x - CAT_WALK_W / 2) * s + left);
    const catTop = Math.round(CAT_FOOT_Y * s + top - catH);
    const dir = this.cat.dir;

    let sprite;
    if (this.cat.mode === "walk") {
      const hop = Math.max(1, Math.min(2, Math.round(2 * s)));
      sprite = div()
        .id("stage-cat-walk")
        .absolute()
        .left(0)
        .top(0)
        .w(walkW)
        .h(catH)
        .loop("top", { from: 0, to: -hop, period: 450, easing: "ease-in-out" })
        .child(
          div()
            .id("stage-cat-frame-a")
            .absolute()
            .inset_0()
            .opacity(1)
            .loop("opacity", { from: -2, to: 3, period: 450, easing: "linear" })
            .child(image(ASSETS + "kedi/yuru-a-" + dir + ".png").w(walkW).h(catH)),
        )
        .child(
          div()
            .id("stage-cat-frame-b")
            .absolute()
            .inset_0()
            .opacity(0)
            .loop("opacity", { from: 3, to: -2, period: 450, easing: "linear" })
            .child(image(ASSETS + "kedi/yuru-b-" + dir + ".png").w(walkW).h(catH)),
        );
    } else {
      const sitOffset = Math.round((walkW - sitW) / 2);
      sprite = div()
        .id("stage-cat-sit")
        .absolute()
        .left(sitOffset)
        .top(0)
        .w(sitW)
        .h(catH)
        .loop("top", { from: 0, to: -1, period: 3600, easing: "ease-in-out" })
        .child(image(ASSETS + "kedi/otur-" + dir + ".png").w(sitW).h(catH));
    }

    return div()
      .id("stage-cat")
      .absolute()
      .left(catLeft)
      .top(catTop)
      .w(walkW)
      .h(catH)
      .transition("left", { duration: this.cat.walkMs, easing: "linear" })
      .child(sprite);
  }

  renderStage(t, state, agent, file, workScene, statusColor) {
    const W = Math.max(120, this.width || 960);
    const H = Math.max(120, this.height || 340);
    const s = Math.max(W / IMG_W, H / IMG_H);
    const imgW = Math.round(IMG_W * s);
    const imgH = Math.round(IMG_H * s);
    const left = W - IMG_W * s;
    // Keep the sill (cat path, y 452) and desk in view even on a short strip.
    const top = clamp(Math.min(H / 2 - 300 * s, H - 490 * s), H - IMG_H * s, 0);
    const imgLeft = Math.round(left);
    const imgTop = Math.round(top);
    const geo = SCENE_GEO[file] ?? PANO_BASE;

    const showCat = isWorkFile(file);
    if (showCat && !this.catSceneActive) {
      this.catSceneActive = true;
      this.cat = this.newCat(Date.now());
    } else if (!showCat && this.catSceneActive) {
      this.catSceneActive = false;
      this.cat = { ...this.cat, mode: "sit", walkMs: 200 };
    }

    const name = agent?.program?.name || agent?.app;
    const icon = agent?.program?.icon;
    const supportsRain = herdrWindow()?.platform === "windows";
    const rainState = this.getRainState();
    const isWorkingOrBlocked = state === "working" || state === "blocked";

    const weatherLayer = this.renderWeather(geo, s, left, top, state);
    const catLayer = showCat ? this.renderCat(s, left, top) : null;

    // Full-bleed cover panorama (right-anchored so the desk & character always stay visible)
    // with all animated layers positioned in the exact same (x*s + left, y*s + top) space.
    const artStage = div()
      .id("stage-art")
      .absolute()
      .inset_0()
      .overflow_hidden()
      .children(
        PANO_SCENES.map(key =>
          div()
            .id("pose-" + key)
            .absolute()
            .left(imgLeft)
            .top(imgTop)
            .w(imgW)
            .h(imgH)
            .opacity(key === file ? 1 : 0)
            .transition("opacity", { duration: 450, easing: "ease-in-out" })
            .child(image(ASSETS + "pano/" + panoFile(key)).w(imgW).h(imgH)),
        ),
      )
      .children(this.renderCityLights(geo, s, left, top, state))
      .when(Boolean(weatherLayer), el => el.child(weatherLayer))
      .children(this.renderLampAndScreen(geo, s, left, top, state))
      .children(this.renderSteam(geo, s, left, top, state))
      .when(Boolean(catLayer), el => el.child(catLayer));

    // Top-left semi-transparent dark card for scene title, status/agent and mode buttons.
    const statusDot = div()
      .id("stage-status-dot")
      .size(7)
      .flex_none()
      .rounded_full()
      .bg(statusColor)
      .when(isWorkingOrBlocked, el =>
        el.loop("opacity", { from: 0.4, to: 1, period: state === "blocked" ? 900 : 1600, easing: "ease-in-out" }));

    const agentPill = name
      ? h_flex()
          .id("stage-agent")
          .h(22)
          .px(7)
          .gap(5)
          .flex_none()
          .items_center()
          .rounded(5)
          .bg(t.surface + "d8")
          .border(1)
          .border_color(t.border)
          .cursor_pointer()
          .hover(style => style.bg(t.hover))
          .on_click(() => {
            if (agent?.address) run("agent.focus", { terminal: agent.address });
          })
          .when(Boolean(icon), el => el.child(agent.program.tint
            ? svg(icon).size(13).flex_none().text_color(t.foreground)
            : image(icon).size(13).flex_none()))
          .child(div().text_size(11.5).text_color(t.foreground).truncate().max_w(160).child(name))
      : null;

    const stageBtnOpts = {
      idleBg: t.surface + "cc",
      activeBg: t.hover,
      activeBorder: t.accent + "66",
    };

    const infoCard = v_flex()
      .id("stage-info")
      .absolute()
      .left(12)
      .top(12)
      .max_w(360)
      .p(10)
      .gap(7)
      .rounded(8)
      .bg(CARD_BG)
      .border(1)
      .border_color(t.border + "88")
      .child(
        v_flex().gap(5).min_w(0)
          .child(div().text_size(15).font_weight(600).text_color(t.foreground).truncate()
            .child(SCENE_TITLES[file] ?? "İstanbul Lo-fi"))
          .child(
            h_flex().gap(7).items_center().min_w(0)
              .child(statusDot)
              .child(div().text_size(12).font_weight(500).text_color(statusColor).flex_none().child(STATES[state].label))
              .when(Boolean(agentPill), el => el.child(agentPill)),
          ),
      )
      .child(
        h_flex().gap(4).items_center().flex_none()
          .children(WORK_SCENES.map(([key, label]) =>
            button(t, "stage-mode-" + key, label, key === workScene[0], (_event, cx) => {
              this.setMode(key);
              cx.notify();
            }, stageBtnOpts)))
          .when(supportsRain, el => el.child(
            div().w(1).h(14).mx(2).bg(t.border),
          ).child(
            button(t, "stage-rain", rainState === "failed" ? "Sesi dene" : "Yağmur", rainState === "on", () => {
              run("istanbul-lofi.rain");
            }, stageBtnOpts),
          )),
      );

    return div()
      .id("root")
      .relative()
      .size_full()
      .overflow_hidden()
      .bg(STAGE_BG)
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
      .child(artStage)
      .child(infoCard);
  }

  renderControls(t, state, agent, statusColor) {
    const name = agent?.program?.name || agent?.app;
    const supportsRain = herdrWindow()?.platform === "windows";
    const stageNode = find(layout(), "lofi-stage");
    const stageShown = Boolean(stageNode && !stageNode.hidden);
    const caption = name ? STATES[state].label + " · " + name : STATES[state].label;
    return h_flex().id("lofi-controls").size_full().min_w(0).items_center().gap(4).px(6)
      .bg(t.chrome).border_t(1).border_color(t.border)
      .child(div().size(6).flex_none().rounded_full().bg(statusColor))
      .child(div().flex_1().min_w(0).truncate().pr(2).text_size(11).text_color(statusColor).child(caption))
      .child(button(t, "visual", svg(ASSETS + "moon.svg").size(13), stageShown, () => {
        run("layout.toggle", { id: "lofi-stage" });
      }))
      .when(supportsRain, el => el.child(button(t, "rain", this.rain.failed ? "Sesi dene" : "Yağmur",
        this.rain.enabled, (_event, cx) => this.toggleRain(cx))));
  }

  render() {
    const t = theme();
    const mode = this.getMode();
    const workScene = WORK_SCENES.find(scene => scene[0] === mode) ?? WORK_SCENES[0];
    const { state, agent, file } = this.currentScene(Date.now(), workScene, agents(), focused());
    const statusColor = t[state === "sleepy" ? "idle" : state];
    if (this.isStage) return this.renderStage(t, state, agent, file, workScene, statusColor);
    return this.renderControls(t, state, agent, statusColor);
  }
}
