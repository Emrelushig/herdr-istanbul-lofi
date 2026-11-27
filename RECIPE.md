# İstanbul Lo-fi

A cozy lo-fi workroom above your terminals. It's a wide, painted panorama of Istanbul seen through a long window: the Golden Horn, Galata Tower, mosque domes and ferries. A girl sits at a lamp-lit desk on the right.

The scene follows your agents:

- While any agent works, she types, her hands moving, and now and then she sips her tea.
- When an agent is waiting on you, she turns to you.
- When an agent finishes, she stretches.
- When everything is idle, she gets up and looks out of the window, then takes a tea break.
- After ten quiet minutes she falls asleep at the desk.

While an agent works, an orange tabby cat walks along the window sill.

You choose the **time of day** (Oto / Gece / Akşam / Sabah / Öğlen) and the **weather** (Yağmur / Kar / Normal) from the status bar. Her clothes change with the weather: a mustard sweater in the rain, a cream cable-knit with a plaid scarf in snow, a lavender blouse on clear days. Rain or snow falls only on the glass, tea steams, the lamp breathes, city lights twinkle at night, and seagulls cross clear daytime skies. All of it is native Herdr motion; nothing redraws on a fast timer.

![İstanbul Lo-fi](preview.png)

## What you see

Left to right, top to bottom (sizes at zoom 1):

- **Sidebar** (239px):
  - the shipped `workspace-chrome` brand row (46px);
  - the `spaces` and `agents` lists, equal weight;
  - the `workspace-chrome` footer (69px).
- **Tab bar** (42px, `istanbul-lofi-tabs`):
  - tab pills and `+`;
  - a **Lo-fi** button (moon icon, selected while the strip shows);
  - the shipped Files / Changes panel buttons;
  - Windows window buttons on the right.

  The title bar is hidden (`"titlebar": "none"`).
- **Scene strip** (`lofi-stage`, 340px, resizable 200–520): a pure scene with no cards, text or buttons. The 2872×600 panorama is scaled to cover the strip, anchored right so the girl is always visible. The scale keeps the band from Galata's tip to the desk (y 140–490) in view, so even a 200px strip shows both the tower and the desk, with no empty side.
- **Terminals** (`main`, the active tab): panes as cards with a 30px `istanbul-lofi-pane` header (program icon, name, folder, status). The Files / Changes panel sits on the right (368px, hidden by default).
- **Status bar** (28px):
  - the shipped `workspace-status`;
  - the `istanbul-lofi` controls copy (580px): `● Çalışıyor · <agent>  │  Oto Gece Akşam Sabah Öğlen  │  Yağmur Kar Normal  ☾`.

  The selected item is underlined in the foreground colour, the others are muted. The moon shows or hides the strip, and clicking the agent name focuses it.
- **Theme** `istanbul-lofi` (`themes/istanbul-lofi.json`): plum background `#211521`, cream text `#f1e0cb`, warm accents.

## How it behaves

- **Lead agent**: the most urgent agent wins (blocked > working > done > idle). Ties go to the agent closest to focus (same pane > tab > space). It works with any agent that reports status: Claude Code, Codex, anything.
- **Poses** (`sahneler/<zaman>-<hava>-<poz>.jpg`):
  - **working** → `calisma`. A second hand position (`eller/<zaman>-<hava>.png`, placed by `eller/kutular.json`) blinks on a stepped opacity `.loop`, so her hands move between keys. Every 35–70s she switches to `calisma-cay` (a sip of tea) for about 5s.
  - **blocked** → `bekliyor`, a raised hand.
  - **done** → `bitti`, a stretch, for 8s.
  - **idle** → `pencere` (standing at the window). This alternates with `mola-cay` (tea break, cat awake on the desk) every 2 minutes.
  - **idle for 10 minutes** → `mola-uyku`, asleep on her arms.
- **Cross-fades**: pose, time and weather changes cross-fade (`transition("opacity", 450ms)`). All seven poses of the current scene stay mounted (one opaque) so a pose change never waits for an image to load; when the time or weather changes, the previous scene stays underneath for a few seconds while the new images load.
- **Oto time** follows the local clock: 06–11 sabah, 11–17 öğle, 17–20 akşam, 20–06 gece. It is checked once a minute.
- **Cat**: it shows only in the working poses. A slow data timer moves it between random spots on the sill (x 380–2296 in image space, feet at y 452). It sits for a few seconds, then walks with `transition("left")`, playing an 8-frame animated WebP that faces its direction. The timer only notifies when the cat's state changes, and idles while the window or strip is hidden.
- **Ambient layers** (`.loop` only, each clipped to its window pane):
  - **Rain** (two depths) and drops on the glass, or **snow**; nothing on Normal.
  - **Water**: warm light reflections at night and dusk, sun glints by day.
  - **Steam** over the tea glass.
  - **Lamp glow** and **city lights**: at night and dusk only.
  - **Seagulls**: daytime with Normal weather.
- **Palette commands**: `istanbul-lofi.visual` (show or hide the strip), `istanbul-lofi.oto / gece / aksam / sabah / ogle` and `istanbul-lofi.yagmur / kar / normal`.

## Built from

- **`layouts/istanbul-lofi.json`**:
  - The root `row` sets theme `istanbul-lofi` and `terminal_padding` [14,12].
  - The `sidebar` column.
  - The `work` column holds the `tabs` block and the `work-content` column.
  - `work-content` holds the `lofi-stage` block (`{mod: "istanbul-lofi", props: {view: "stage"}}`) above the `work-body` row. That row is the `main` tab block plus a `panel` column with a `panel-body` stack of `files` / `changes`.
  - The `status` row holds `workspace-status` and `lofi-controls` (`{mod: "istanbul-lofi"}`).
- **`mods/istanbul-lofi/`**: `main.js` is one mod with two roles chosen by `props().view`: `"stage"` is the scene, no props is the status-bar controls. The two copies share the time and weather through `shared("istanbul-lofi.zaman" / ".hava")`, also kept in `localStorage`.
- **Art**:
  - `sahneler/`: 84 JPEGs, 2872×600, pixel-aligned. That's 4 times × 3 weathers × 7 poses.
  - `eller/`: transparent hand crops plus `kutular.json` (their boxes in image space).
  - `kedi/`: `yuru-sag/sol.webp` (animated walk) and `otur-sag/sol.png` (sitting).
  - `marti.svg`, `moon.svg`.

  The art was generated with an image model from one approved panorama and its edits. Each weather's poses were made against a pose reference, then composited with a difference mask so the room stays identical.
- **`mods/istanbul-lofi-pane/`**: the pane header.
- **`mods/istanbul-lofi-tabs/`**: a clone of the shipped `tabs` with the Lo-fi button.
- **Shipped mods used**: `workspace-chrome`, `spaces`, `agents`, `files`, `changes`, `workspace-status`, `new-menu`.
- **`herdr` functions used**: `agents`, `focused`, `layout`, `theme`, `window`, `props`, `shared`, `setShared`, `nextCommand`, `run` (`agent.focus`, `layout.toggle`), `appHome`, `readTextFile`.

## Watch out

- **No programs, no network.** The mod only reads its own `eller/kutular.json`.
- **Layout backgrounds stay still.** A layout `background: {image}` is always drawn still in Herdr, and animated images only play in a mod `image()` with an id. That's why the scene lives in its own block.
- **The cat needs a timer.** `.loop` swings back and forth, so a sprite can't walk one way with it. The cat's travel uses a slow timer plus `transition("left")`, and element ids must stay stable for the transition to run.
- **New art must keep the same geometry.** Overlay coordinates are in the 2872×600 image space and scaled with the same cover transform as the picture. New art must keep these where they are, or the layers drift:
  - the window panes: eight panes between x 319 and 2796, y 35–446;
  - the lamp;
  - the tea glass;
  - the sill at y 452.
- **Images leave memory when unmounted.** Herdr drops an image once it leaves the element tree and reloading a 2872×600 JPEG takes a moment, which is why all poses of the shown scene stay mounted.
- **Renaming the mod folder**: update `ASSETS` in `main.js` and the palette commands in `mod.json`.
- **Strip height**: the strip remembers a dragged height in Herdr's layout state.

## Done when

- `herdr-app check` passes for `mods/istanbul-lofi`, `mods/istanbul-lofi-pane` and `mods/istanbul-lofi-tabs`.
- `herdr-app status` shows `"errors": []` after `layout.switch {name: "istanbul-lofi"}`.
- With an agent working, two `herdr-app shot`s a fraction of a second apart differ inside the strip: hands, rain, steam. Over a few seconds the cat changes place on the sill.
- Waiting for input switches to the raised-hand pose. When the agent finishes, she stretches for ~8s, then stands at the window.
- Each of `istanbul-lofi.gece/aksam/sabah/ogle` × `yagmur/kar/normal` shows its own scene and outfit, with a cross-fade.
- The Lo-fi button and the moon hide and show the strip.
