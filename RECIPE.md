# İstanbul Lo-fi

A cozy lo-fi workroom above your terminals: a wide, painted panorama of rainy Istanbul at night (the Golden Horn, Galata Tower, mosque domes, ferries) seen through a long window, with a girl in a mustard sweater typing at a lamp-lit desk. The scene follows your agents: she types while any agent works, turns to you when one is waiting, stretches when one finishes, sips tea when they're idle and falls asleep after ten quiet minutes. While an agent works, an orange tabby cat walks along the window sill, stops, sits, and wanders off the other way. Rain runs down the glass, tea steams, the lamp breathes and the city lights twinkle. All of it is native Herdr motion; nothing redraws on a fast timer.

![İstanbul Lo-fi](preview.png)

## What you see

Left to right, top to bottom (sizes at zoom 1):

- **Sidebar** (239px): the shipped `workspace-chrome` brand row (46px), `spaces` and `agents` lists (equal weight), `workspace-chrome` footer (69px).
- **Tab bar** (42px, `istanbul-lofi-tabs`): tab pills, `+`, a **Lo-fi** button (moon icon, selected while the strip shows) and the shipped Files / Changes panel buttons; Windows window buttons on the right. Title bar is hidden (`"titlebar": "none"`).
- **Scene strip** (`lofi-stage`, 340px, resizable 200–520): the panorama fills the width (cover fit, anchored right so the girl is always visible; on a short strip it crops from the top so the sill and desk stay in view). Top left, a translucent card (`#1a1020cc`, radius 8): the scene name ("Yağmurlu İstanbul", "Akşam Galata", "Karlı İstanbul", "Seni bekliyor", "İş bitti", "Çay molası", "Uyuklama vakti"), a status dot + label + the lead agent's icon and name (click to focus it), and the **Gece / Akşam / Kar** scene buttons and **Yağmur** (rain sound).
- **Terminals** (`main`, the active tab): panes as cards with a 30px `istanbul-lofi-pane` header (program icon, name, folder, status). Files / Changes panel on the right (368px, hidden by default).
- **Status bar** (28px): shipped `workspace-status` and a compact `istanbul-lofi` copy (status text, moon = show/hide strip, Yağmur).
- **Theme** `istanbul-lofi` (`themes/istanbul-lofi.json`): plum background `#211521`, cream text `#f1e0cb`, warm accents.

## How it behaves

- **Lead agent**: the most urgent agent wins (blocked > working > done > idle), ties broken by closeness to focus (same pane > tab > space). Works with any agent that reports status: Claude Code, Codex, anything.
- **working** → the chosen work scene (Gece = rainy night, Akşam = sunset with dry glass, Kar = snowy night) in its cat-less version, plus the walking cat. **blocked** → she turns to you with a raised hand; the status dot and lamp pulse faster. **done** (or an agent that just went from working to idle) → she stretches, for 8s. **idle** → tea break, the cat is awake on the desk. **idle for 10 minutes** → she sleeps on her arms, lamp and city lights dimmer.
- Pose changes cross-fade (`transition("opacity", 450ms)`); all poses are pixel-aligned so nothing jumps.
- Clicking Gece / Akşam / Kar picks the work scene (remembered) and previews it for 8s even when idle.
- **Cat**: while a work scene shows, a 500ms data timer moves the cat between random spots on the sill (x 230–960 in image space, feet at y 452): it sits 2–5s, then walks (~70 image px/s) via `transition("left")`, facing its direction; legs alternate with two opposite-phase opacity loops (450ms), plus a small hop loop; sitting it breathes. The timer only notifies when the cat's state changes and idles when the window isn't visible.
- **Ambient layers** (`.loop` only): about two dozen rain streaks falling on the glass (snowflakes drifting on Kar, nothing on Akşam), steam wisps over the tea glass, a warm lamp glow breathing 0.15↔0.35, twinkling city lights.
- **Yağmur** (Windows only): toggles a looping rain-noise sound, played by a small PowerShell helper that stops when its lease (renewed every 4s while the strip shows) expires, after 9 minutes, or when the button is pressed again.
- Palette: "Lo-fi sahne şeridini aç veya kapat" (`istanbul-lofi.visual`), "Lo-fi yağmur sesini aç veya kapat" (`istanbul-lofi.rain`).

## Built from

- `layouts/istanbul-lofi.json`: root `row` (theme `istanbul-lofi`, `terminal_padding` [14,12], `preview`), `sidebar` column, `work` column → `tabs` block, `work-content` column (`lofi-stage` block `{mod: "istanbul-lofi", props: {view: "stage"}}` above `work-body` row: `main` tab block + `panel` column with `panel-body` stack of `files` / `changes`), `status` row (`workspace-status` + `lofi-controls` `{mod: "istanbul-lofi"}`).
- `mods/istanbul-lofi/`: `main.js` (one mod, two roles by `props().view`: `"stage"` = the scene, none = status-bar controls), `rain.js` + `rain.ps1` + `rain.wav` (rain sound; the WAV is synthesized noise), `moon.svg`.
  Art: `pano/*.jpg`, seven 1536×600 poses (`calisma-gece`, `calisma-gunbatimi`, `calisma-kar`, `bekliyor`, `bitti`, `mola-cay`, `mola-uyku`) plus `calisma-*-kedisiz.jpg` (work poses without the desk cat); `kedi/*.png` transparent cat sprites (`yuru-a`, `yuru-b`, `otur`, each `-sag` right-facing and `-sol` mirrored). The art was generated with an image model from one approved panorama and its edits, then aligned to it.
- `mods/istanbul-lofi-pane/`: pane header. `mods/istanbul-lofi-tabs/`: a clone of the shipped `tabs` with the Lo-fi button.
- Shipped mods used: `workspace-chrome`, `spaces`, `agents`, `files`, `changes`, `workspace-status`, `new-menu`.
- `herdr` functions: `agents`, `focused`, `layout`, `theme`, `window`, `props`, `nextCommand`, `run` (`agent.focus`, `layout.toggle`), `appHome`, `exec`, `readTextFile`, `writeTextFile` (rain lease in `data/istanbul-lofi/`).

## Watch out

- **Runs a program**: the Yağmur button runs `powershell.exe -File mods/istanbul-lofi/rain.ps1` (Windows only; the button is hidden elsewhere). It reads and writes only `data/istanbul-lofi/rain.lease`. No network access.
- Layout `background: {image}` is always drawn still in Herdr, and GIFs only play in a mod `image()` with an id; don't try to animate behind the terminals by swapping layout frames (it rewrites the layout file several times a second). The scene lives in its own block for that reason.
- `.loop` swings back and forth, so a sprite can't walk one way with it; the cat's travel uses a slow timer + `transition("left")`, and the element ids must stay stable for the transition to run.
- Overlay coordinates are in the 1536×600 image space and scaled with the same cover transform as the picture; new art must keep the window (x 200–1460, y 40–440), lamp (~1380,325), tea glass (~1320,490) and sill (y 452) where they are, or the layers drift.
- If you rename the mod folder, update `mods/<name>/` asset paths, the palette commands and `data/<name>/` in `rain.ps1`.
- The strip remembers a dragged height in Herdr's layout state; on a very short strip the top of the sky is cropped first.

## Done when

- `herdr-app check` passes for `mods/istanbul-lofi`, `mods/istanbul-lofi-pane` and `mods/istanbul-lofi-tabs`; `herdr-app status` shows `"errors": []` after `layout.switch {name: "istanbul-lofi"}`.
- With an agent working, two `herdr-app shot`s a second apart differ inside the strip (rain, steam, lamp), and over a few seconds the cat changes place on the sill; there is no second cat on the desk.
- Making an agent wait for input switches to the "Seni bekliyor" pose; when it finishes, "İş bitti" shows for ~8s, then the tea break.
- The Lo-fi button and the moon hide and show the strip; Gece / Akşam / Kar switch the work scene with a cross-fade.
- On Windows, Yağmur starts and stops the rain sound.
