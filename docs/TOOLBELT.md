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

## Ember Flats opening artwork

The 640×360 title plate is original geometry and palette work created for Neonstead. The ten named layers, including the ring system, viaduct, relay and habitat, are defined in [the Blender generator](../tools/bake-ember-flats.py). No downloaded models, textures or third-party image service are involved. The Warden comes from the existing in-game sprite set; Phaser adds the relay and firelight at runtime.

The baked [PNG](../src/ui/art/ember-flats.png) is tracked. Playing, testing and packaging require **no Blender installation**. To rebuild the plate with Blender 4.3.2 from the repository root:

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/bake-ember-flats.py
```

Append `-- /path/to/Ember-Flats.blend` with a fresh destination to keep an editable scene. The generator strips machine-specific PNG metadata. If you move the tower or cooking fire, adjust the light anchors in `src/ui/titleLayout.ts` and `src/ui/HudScene.ts` and check both portrait and landscape framing.

## In-game Signal Relay

The built relay uses a 64×84 transparent, orthographic Blender bake with a lattice mast, segmented reflector and status lights. Its ground point stays at `(32, 74)` and the beacon sits near `(32, 17)`, so the existing selection, shadow and light positions still line up. Phaser keeps the procedural sprite as a fallback if the image cannot load. The same Canvas texture dimensions and tier overlays are used in each case.

```sh
blender -b --factory-startup --threads 2 --python-exit-code 1 \
  -P tools/bake-signal-relay.py -- --scene /tmp/neonstead-relay.blend
```

With no extra arguments the generator rebuilds the committed PNG. Use `--output /tmp/relay.png` for a bake without changing the checkout. The optional `.blend` is editable and not part of the player download; choose a fresh path. Blender 4.3.2 produces a byte-identical result across two cloud CPU runs. No Blender executable is needed to play or build the web game.

## Dependency posture

`phaser3-rex-plugins` and `rot.js` were evaluated and then removed because the current game does not use them; keeping unused runtime libraries would only increase bundle and audit surface. Adopt individual focused modules only when a concrete feature needs them.

Production `npm audit --omit=dev` is clean. Electron-builder still has moderate development-only transitive advisories in the latest upstream release; they affect local packaging, not the shipped game runtime.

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
