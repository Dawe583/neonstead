# Neonstead

A warm 2D pixel-art frontier colony RPG for PC browsers. Recruit four survivors and bring the first three buildings online in **A Light in the Dust**. Then follow the signal to Glassline, make room for a stranded caravan, and find out why the Ark went silent in **Ghosts on the Maglev** and **The Vault That Grew Back**.

## Play locally

With Node.js 20.19+ or 22.12+:

```sh
npm ci
npm run dev
```

Open the localhost URL that Vite prints. Choose **Start expedition**. The game saves automatically in this browser; choose **Continue expedition** on return. Clearing site data removes the save.

| Control | Action |
| --- | --- |
| **WASD** or **arrow keys** | Walk |
| **E** | Use the closest point of interest (or click its action button below the map) |
| **4** | Eat a harvested Lumenleaf to restore energy |
| **Esc** | Dismiss the latest field message |

Follow the mission log and the gold objective marker. Rest at the lantern camp for energy. After building the Water Condenser, till, plant, and water the hydroponic bed southeast of camp, then rest and harvest. The four regions beyond Ember Flats are explorable before or after the ending.

Open **Crew skills** after recruiting a survivor to see their two training branches and spend their own skill points. After answering the first transmission, open **Colony plans** and visit the marked pads to construct new facilities and upgrade any building through Tier III. Start with a Scrap Foundry and a Sky Scanner for renewable alloy and circuits at dawn; resting at camp also advances to dawn.

Look for the outlined squares on the sector map to find five frontier landmarks. Use the field record at each site, then follow its directions to find a one-time supply cache. Opened caches and charted landmarks carry over when you continue your expedition.

## Play as a fullscreen PC app

```sh
npm run desktop
```

For development with hot reload inside the native window, use `npm run desktop:dev`. Package a Linux AppImage with `npm run dist:desktop:linux`.

## Develop

```sh
npm test
npm run build
npm run preview
```

Vite builds a static site into `dist/`. The Phaser world, sprites and props are drawn in code; no network services are required. Looping pixel effects are pre-rendered into `public/assets/fx` with pixelfx, and retro sound effects are generated with jsfxr. Game data is in `src/data`, simulation, saves, audio and pathfinding in `src/systems`, presentation in `src/scenes`, `src/entities`, and `src/ui`.

Useful asset commands:

```sh
npm run assets:fx      # regenerate the committed pixelfx sprite sheets
npm run assets:atlas   # pack hand-drawn sprites when art-src/sprites exists
npm run tools:desktop  # install Tiled, LDtk and Pixelorama
npm run tools:skills   # install the pixelfx agent skill
```

See [the game design](docs/GAME_DESIGN.md) for the crew, world and five-chapter outline, and [the toolbelt](docs/TOOLBELT.md) for the installed game-development tools, plugins and asset pipeline.
