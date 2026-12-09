# Neonstead

A warm 2D pixel-art frontier colony RPG for PC browsers. Play **Chapter 1: A Light in the Dust**: recruit four survivors, bring the first three buildings online, and find out who is calling in from beyond the ridge.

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

## Develop

```sh
npm test
npm run build
npm run preview
```

Vite builds a static site into `dist/`. The Phaser world, sprites and props are drawn in code; no external art or network services are required. Game data is in `src/data`, simulation and saves in `src/systems`, presentation in `src/scenes`, `src/entities`, and `src/ui`.

See [the game design](docs/GAME_DESIGN.md) for the crew, world and five-chapter outline.
