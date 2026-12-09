# Neonstead game-development toolbelt

Curated from current web and GitHub tooling for a Phaser/TypeScript pixel-art colony RPG. The rule is: install broadly, but only wire tools into the game where they do not compromise security, determinism, or the existing procedural-art direction.

## Integrated in the game

| Tool | Source | How Neonstead uses it |
| --- | --- | --- |
| Phaser 3 | [photonstorm/phaser](https://github.com/phaserjs/phaser) | Core renderer, input, camera, animation and texture pipeline. |
| pixelfx | [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) | 244 code-driven pixel effects plus an agent skill. Four looping effects are rendered at 12 fps and committed in `public/assets/fx`: campfire, plasma ball, hologram, and energy core. They animate the camp, Scrap Foundry, Signal Relay, and Sky Scanner. |
| Electron | [electron/electron](https://github.com/electron/electron) | Runs the game as a direct fullscreen PC application rather than only a browser page. |
| jsfxr | [chr15m/jsfxr](https://github.com/chr15m/jsfxr) | Sound-design utility for rendering retro reference effects with `npm run assets:sfx`. Runtime music and interaction cues remain hand-tuned Web Audio in `src/systems/audio.ts`, so jsfxr does not duplicate them in the shipped game. |
| EasyStar.js | [prettymuchbryce/easystarjs](https://github.com/prettymuchbryce/easystarjs) | A* pathfinding over the 112 × 80 world. `src/systems/pathfinding.ts` is the reusable runtime wrapper and its test verifies every interaction target is reachable. |
| rot.js | [ondras/rot.js](https://github.com/ondras/rot.js) | Seeded simplex-noise motion for drifting ash/firefly particles; the toolkit is also available for future procedural generation, field-of-view, scheduling, and lighting. |
| Phaser Inspector | [samme/phaser-plugin-inspector](https://github.com/samme/phaser-plugin-inspector) | Development-only Tweakpane inspector for live game/scene/camera/object tuning. It is dynamically imported only when Vite runs in dev mode, so production and desktop builds do not pay for it. |

## Asset and agent pipeline

```sh
npm run assets:fx       # regenerate pixelfx Phaser sprite sheets deterministically
npm run assets:atlas    # pack art-src/sprites/*.png into a Phaser 3 atlas when hand-drawn art exists
npm run assets:sfx      # render jsfxr reference WAVs into art-src/audio
npm run tools:skills    # install the pixelfx Claude/agent skill into ~/.claude/skills
```

`free-tex-packer-core` backs `assets:atlas` and exports the Phaser 3 format. The pixelfx effect sheets are deterministic (`--fps 12 --seed 7`); change the list in `tools/render-pixel-effects.mjs` when more effects are needed.

The pixelfx repository also ships a Claude Code plugin. Outside this repository it can be installed with:

```text
/plugin marketplace add patch-gg/pixelfx
/plugin install pixelfx@pixelfx
```

## Desktop editors installed by script

```sh
npm run tools:desktop
```

This downloads pinned Linux builds into `~/.local/share/neonstead-tools` and links launchers into `~/.local/bin`:

| Command | Tool | Best use here |
| --- | --- | --- |
| `neonstead-tiled` | Tiled 1.12.2 | Hand-authored large tile maps, object layers, collision shapes and TMX/JSON export. |
| `neonstead-ldtk` | LDtk 1.5.3 | Fast iterative level/world layout with auto-layers and entity metadata. |
| `neonstead-pixelorama` | Pixelorama 1.2.4 | Free pixel-art sprites, tilesets, animation, palettes and tilemap art. |

Tiled and LDtk overlap; both are installed because Tiled is the interoperability standard while LDtk is faster for dense world building. The current map remains procedural so existing gameplay is not blocked on either format.

## Optional plugin collection

`phaser3-rex-plugins` is installed as the broad Phaser plugin toolbox: UI dialogs/buttons/scrolling panels, quest state, board/grid helpers, input helpers, particles, transitions and many smaller utilities. It is intentionally not imported yet because the new in-game HUD is already custom canvas UI; importing the whole collection would increase the game bundle without improving it. Adopt individual rex modules when the floating cards need richer scrollable panels, dialogs or board helpers.

The vulnerable transitive `i18next` packages used by rex are overridden to current secure versions. Production `npm audit --omit=dev` is clean. Electron-builder still has moderate development-only transitive advisories in the latest upstream release; they affect local packaging, not the shipped game runtime.

## Desktop application commands

```sh
npm run desktop          # production build opened fullscreen in Electron
npm run desktop:dev      # Vite hot-reload inside Electron
npm run desktop:package  # platform installer/AppImage in release/
```

The Electron shell starts fullscreen, hides the menu bar, disables Node integration in the renderer, blocks navigation and new windows, and serves the production bundle through the locked-down `neonstead://game` origin. The hot-reload path is opt-in through the explicit local `NEONSTEAD_DEV_URL` used by `desktop:dev`.

## Evaluated but not installed

| Tool | Decision |
| --- | --- |
| Aseprite | Excellent industry standard, but paid prebuilt binaries and a restrictive source license make it a poor automatic project dependency. Pixelorama covers the free/open-source workflow. |
| LibreSprite / Piskel | Useful pixel editors, but Pixelorama is the more active and complete open-source editor for this project. |
| Kaplay / PixiJS / 1681 Engine | Alternative or younger 2D engines; replacing Phaser now would discard working systems without a benefit. |
| Tauri | Smaller native bundles than Electron, but requires a Rust/WebView platform toolchain and is a larger migration. Electron is the shortest reliable path to the requested fullscreen PC build. |
| Spine/DragonBones tooling | Skeletal animation is mismatched with the current low-resolution handcrafted pixel-art style. |
