# İstanbul Lo-fi for Herdr

![Illustrated İstanbul Lo-fi cover with Galata Tower, a tea glass, and a cat in a warmly lit workroom](readme-cover.webp)

**Your agents change the room.** The character types while they work, raises a hand when they need you, and takes a break when things go quiet.

[Install with your agent](#quick-install) · [Download ZIP](https://github.com/Emrelushig/herdr-istanbul-lofi/releases/latest) · [Herdr Gallery](https://herdr.dev/gallery/)

![Nine-second scene preview showing the character typing, raising her hand, and looking out the window in snow](scene-demo.gif)

## Quick install

Paste this into your Herdr agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout:
https://github.com/Emrelushig/herdr-istanbul-lofi
```

## In Herdr

![Herdr screenshot showing the Istanbul scene above the terminal panes](herdr-screenshot.png)

The panorama sits above your terminal. The time and weather controls are in the lower-right status bar. Use the **Lo-fi** button to show or hide the room. Choose **Oto** to follow your local clock.

To use **Quota** alongside the scene, install [Herdr Quota](https://github.com/Emrelushig/herdr-quota) and copy the `quota` block from `layouts/quota.json` into `work-body.children` in your installed `layouts/istanbul-lofi.json`. The **Quota** button appears next to **Lo-fi** and toggles the panel.

## Scene gallery

The same room changes with the weather and your agents’ activity.

![Rainy night in Istanbul with the character typing at her desk](mods/istanbul-lofi/sahneler/gece-yagmur-calisma.jpg)

**Rainy night · Agents working.** The character types and occasionally sips tea. In Herdr, rain moves across the glass and a cat walks along the windowsill.

![Snowy Istanbul morning with the character in winter clothes](mods/istanbul-lofi/sahneler/sabah-kar-calisma.jpg)

**Snowy morning · Winter outfit.** Choose **Sabah** (morning) and **Kar** (snow) to see the winter view and the character’s sweater and scarf.

![Clear dusk over Istanbul as the character raises her hand at her desk](mods/istanbul-lofi/sahneler/aksam-normal-bekliyor.jpg)

**Clear dusk · An agent needs your input.** The character turns toward you and raises her hand. She stretches when work finishes.

## Manual install

1. Extract the release ZIP and copy `layouts/`, `mods/`, and `themes/` into `~/.config/herdr-app/`.
2. Run `herdr-app do layout.switch --name istanbul-lofi`.

[See how the layout and animations work](RECIPE.md).

## Tell me how it went

[Share setup feedback](https://github.com/Emrelushig/herdr-istanbul-lofi/issues/new?title=Istanbul%20Lo-fi%20setup%20feedback). Include your OS, Herdr version, and whether the layout switched successfully.
