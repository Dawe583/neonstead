# Neonstead

A 2.5D frontier colony RPG for desktop PCs and the browser. Recruit four survivors, rebuild a settlement, shelter a stranded caravan and wake the Ark across five playable chapters. After the finale, the colony stays alive with settler requests, routines, restoration projects, farming, weather preparation and upgradeable buildings.

Current version: **0.4.0**. See [CHANGELOG.md](CHANGELOG.md) and [docs/RELEASE.md](docs/RELEASE.md) for release notes and verification status.

## Play locally

With Node.js 22.12+:

```sh
npm ci
npm run desktop
```

Neonstead opens fullscreen in its own window, with the mission log, map, inventory and crew panels drawn over the world. Choose **Start expedition**. The game saves automatically on this PC; choose **Continue expedition** on return. For development with hot reloading, use `npm run desktop:dev`.

To play the browser build, run `npm run dev` and open the local Vite URL. Browser and desktop saves are separate.

| Default control | Action |
| --- | --- |
| **WASD** or **arrow keys** | Walk |
| **Space** | Jump |
| **Touch and drag on open ground** | Walk in that direction; release to stop |
| **Tap or click the named action** | Use the nearby person, item, doorway or station |
| **E** | Use the closest point of interest |
| **4** | Eat a harvested Lumenleaf to restore energy |
| **5** | Share an Emberroot meal with the expedition crew |
| **Esc** | Close an open dossier or menu, dismiss the field message, or open the pause menu when the log is clear |
| **M** | Toggle ambient music (also available in settings; this device remembers the setting) |
| **H** | Hide or show the compact interface panels |
| **F11** or **Alt+Enter** | Toggle fullscreen and windowed mode |
| **Tab**, **Enter** | Select and activate in-game buttons |

Movement, interaction, quick-use and menu bindings can be remapped in **PC settings**. Settings include HUD scale, reduced motion and independent music/effects mixing. The launch interface is English-only.

For a first walk on a touchscreen, close the journal with **×**, then drag left on the open field. Release when **Recruit Kael Vance** appears and tap that button. Start a new drag after a menu, room transition or rotation. The mouse operates buttons; it does not steer the Warden.

Follow the mission log and the gold objective marker. An arrow inside the clear play area points toward objectives outside it. Rest at the lantern camp for energy. After building the Water Condenser, till, plant, and water the hydroponic bed southeast of camp, then rest and harvest. The four regions beyond Ember Flats are explorable before or after the ending.

Open **Crew skills** after recruiting a survivor to see their two training branches and spend their own skill points. After answering the first transmission, open **Colony plans** and visit the marked pads to construct new facilities and upgrade any building through Tier III. Start with a Scrap Foundry and a Sky Scanner for renewable alloy and circuits at dawn; resting at camp also advances to dawn.

Look for the outlined squares on the sector map to find five frontier landmarks. Use the field record at each site, then follow its directions to find a one-time supply cache. Opened caches and charted landmarks carry over when you continue your expedition.

## Develop

```sh
npm test
npm run build
npm run perf:smoke
npm run preview
```

Vite builds a static site into `dist/`. The main entry and /3d.html use Three.js and React. The classic Phaser client remains at /classic.html and is selected automatically without WebGL 2. Both clients use the same local autosave for the same origin. Rendering quality is chosen when entering the 3D world. Players do not need Blender, external art, or network services. Game data is in `src/data`, simulation and saves in `src/systems`, 3D presentation in `src/render3d` and `src/ui2`, and classic presentation in `src/scenes`, `src/entities`, and `src/ui`.

Run `npm run desktop:package` on the target host to build the configured desktop package (AppImage on Linux, NSIS on Windows, DMG/ZIP on macOS). Packages are written to `release/`; the **Package Neonstead desktop** GitHub Actions workflow also uploads Linux and Windows artifacts. Check [docs/RELEASE.md](docs/RELEASE.md) before claiming platform support for a release.

## Game-development toolbelt

```sh
npm run assets:fx      # regenerate pixelfx sprite atlases
npm run assets:atlas   # pack art-src/sprites into a Phaser atlas when hand-drawn sprites exist
npm run assets:sfx     # render jsfxr reference sounds for sound-design comparison
npm run tools:desktop  # install Tiled, LDtk and Pixelorama locally
npm run tools:skills   # install the pixelfx agent skill locally
```

The development server also loads the Phaser Inspector panel for live game/scene tuning. See [the toolbelt reference](docs/TOOLBELT.md) for every integrated or evaluated tool.

See [the game design](docs/GAME_DESIGN.md) for the crew, world and five-chapter outline, and [the production roadmap](docs/ROADMAP.md) for the complete development plan.
