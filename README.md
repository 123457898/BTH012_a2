# Emberfall: The Last Beacon

**BTH012 Assignment 2 - an interactive, DOM-driven adventure game.**

Emberfall is a turn-based exploration game built with vanilla JavaScript, HTML5 DOM APIs and external CSS. The player crosses a randomly generated valley, collects three Ember Shards, survives hazards and a wraith, and rekindles an ancient Beacon.

![Emberfall welcome screen](docs/screenshots/welcome.jpg)

## Quick start

Requirements: Node.js 22.13 or newer (or Node 24+) and npm. ESLint 10 requires a current Node 22 LTS or Node 24.

```bash
npm install
npm start
```

Open <http://127.0.0.1:4173> in a browser. The start script uses Node's built-in HTTP server to serve the game and the save/load API. Use `Ctrl+C` to stop it.

```bash
npm test        # 319 Vitest tests
npm run lint    # ESLint, zero errors and zero warnings
npm run build:pages  # build the static GitHub Pages site into dist/
```

Additional test commands:

| Command | Purpose |
| --- | --- |
| `npm test` | Run the entire suite once. |
| `npm run tests` | Alias of `npm test`, matching the course wording. |
| `npm run test:watch` | Watch mode while developing. |
| `npm run lint:fix` | Apply safe ESLint fixes. |
| `npm run build:pages` | Build the static site used by GitHub Pages into `dist/`. |

To test persistence locally, use **Save journey** in the HUD, reload the page, then choose **Continue a saved journey**. The snapshot is written to `saves/game-state.json`. The directory and file are created on first save and are ignored by git.

## Play and submission URLs

The public repository is intended to be named `BTH012_a2`. After it is pushed and GitHub Pages is enabled, the submissions are:

| Submission item | URL pattern |
| --- | --- |
| Playable game | `https://<github-username>.github.io/BTH012_a2/` |
| Source repository | `https://github.com/<github-username>/BTH012_a2` |
| Final commit | The commit URL copied from the repository's **Commits** page. |

The repository already contains a GitHub Actions workflow. The workflow tests, lints and builds the browser-only site, then deploys `dist/` with GitHub Pages.

### Publish checklist

1. Create a **public** GitHub repository named `BTH012_a2`. Do not add a README, licence or `.gitignore` on GitHub; the project already has them.
2. In the repository open **Settings -> Pages -> Build and deployment** and set **Source** to **GitHub Actions**. The workflow uses an Actions artifact, not "Deploy from a branch".
3. Push the prepared branch. The local repository is initialised on `master`; the workflow listens for both `master` and `main`, so either branch name works.
4. Wait for the **Deploy Emberfall to GitHub Pages** workflow to finish. If Pages was not enabled before the first run, enable it as in step 2 and re-run the workflow.
5. Open the game at `https://<github-username>.github.io/BTH012_a2/`.
6. Open **Commits**, copy the final commit URL, and submit that URL together with the game URL and the video.

On GitHub Pages, the browser talks to a static host: the Node save API is absent, so **Save journey** and **Continue a saved journey** automatically use this browser's `localStorage`. Locally, `npm start` keeps using Node's `fs` module for the optional persistence feature. The game is fully playable in both modes.

## How to play

The objective is shown on the welcome screen: find all **three Ember Shards**, carry them to the **Ember Beacon**, and ignite it. If health reaches zero, the journey is lost.

![Gameplay screenshot with inventory and journal](docs/screenshots/gameplay.jpg)

### Controls

| Input | Action |
| --- | --- |
| Arrow keys or `W` `A` `S` `D` | Move north, west, south, east. |
| `F` | Interact: take an item, fight a monster, ignite the Beacon, or look around. |
| `/` | Focus the command field. |
| `Esc` (while typing) | Return focus to the map; arrow keys move the player again. |
| `ArrowUp` / `ArrowDown` (while typing) | Recall earlier commands. |
| On-screen D-pad | Tap/click to move on touch screens and with a mouse. |
| Click/tap map tile | Move to an adjacent tile; click the current tile to look around. |
| **Enter fullscreen** | Toggle browser fullscreen mode. |

The **Begin journey** button and all command buttons are real `<button>` elements, and the map is rebuilt from DOM nodes after every action.

### Command language

Commands are case-insensitive and accept the following forms:

| Command | Examples |
| --- | --- |
| Move | `move north`, `go south`, `n`, `e` |
| Take | `take`, `take shard`, `pick up ember shard` |
| Use | `use herb`, `use ember shard`, `eat meadowwort` |
| Fight | `attack`, `attack wraith` |
| Ignite | `ignite`, `light the beacon` |
| Look | `look`, `look around` |
| Pack | `inventory`, `pack` |
| Status | `status` |
| Help | `help`, `?` |
| Interact | `interact` |

`help` prints the command reference in the journal. An item can be named by id, name, type or alias (`shard`, `sword`, `herb`, ...).

### Rules at a glance

| Object | Effect |
| --- | --- |
| Ember Shard (x3) | Required quest items. Use one while standing at the Beacon to win. |
| Sunforged Blade | A weapon. Increases attack power from 1 to 2, so the wraith dies in one strike. |
| Meadowwort (x2) | A herb. Restores 2 health and is consumed; it is not consumed at full health. |
| Drowning Mire | A terrain hazard. Costs 1 health whenever the player enters the tile. |
| Gloom Wraith | A monster with 2 health. It ambushes for 1 damage on entry and counterattacks for 1 damage after a non-fatal strike. `attack` removes it once its health reaches 0. |

Moving, taking an item, using an item, attacking and igniting spend a turn; looking, checking status and asking for help do not. A game moves through `welcome -> playing -> won | lost`. The map is seven columns by six rows on the default settings; the generated layouts, items and hazards are reachable from the start.

Locally, saves are written to `saves/game-state.json` by the Node server. On a static host such as GitHub Pages, saves stay in the browser's `localStorage` instead. There is one active save slot, and a saved won/lost game reopens on its result dialog.

## Feature highlights

### Required features

- **Welcome and game screens.** The welcome screen explains the goal, controls and seed field. The game screen is a DOM-built 7 x 6 world with terrain tiles, item and hazard tokens, a player token, a HUD, location panel, pack, controls, journal and win/lose dialog.
- **Windowed and fullscreen modes.** A single topbar button switches between them through the browser Fullscreen API and stays in sync through `fullscreenchange`.
- **Keyboard, mouse and touch controls.** Keyboard events drive movement, interaction, focus and command history. The D-pad, adjacent map tiles, Take/Fight/Use buttons and command form are available to touch and mouse users.
- **Graphics.** A generative-AI hero illustration plus custom SVG terrain, item, hazard and character art. All tiles are served as individual image assets and arranged by DOM code.
- **External stylesheets only.** Four CSS files contain every style rule. The HTML has no `<style>` blocks and no `style` attributes, and the client JavaScript never assigns to `.style`.
- **CSS animations.** The suite uses twenty `@keyframes` animations for entrance, fog, embers, player bobbing and hit feedback, token shimmer, HUD pips, journal entries, the victory dialog and more.
- **Required classes.** `Game`, `World`, `Location`, `Item`, `Hazard` and `Player` live in `src/core/`. `Item` actions are arrow-function maps, and `Hazard` effects are functions applied when the player arrives.
- **Gameplay flow.** The game presents the goal on the welcome screen, starts on a button press, parses commands, updates state and DOM, checks win/loss conditions after every action, and offers new-journey and title-screen actions.

### Optional advanced features

- **Deterministic pseudo-random maps.** A Mulberry32 generator and a generator-based random stream build a new map for every seed. The same seed always rebuilds the same valley. The generator guarantees that every quest object is reachable and the walkable map is connected.
- **Persistent save/load.** Locally, the browser talks to a small Node HTTP server. `FileGameStore` uses `node:fs/promises`, validates paths, writes atomically through a temporary file, and restores the full world, player, items, hazards and status. On static GitHub Pages hosting, the same UI transparently falls back to `localStorage`, so the published game can still save and continue.
- **Richer gameplay.** The game combines a shard-collection objective, a torch-like health pool, two hazard types, a two-hit monster with counterattacks, a weapon that changes combat, consumable healing, and an explicit ignite puzzle at the Beacon.

### Requirement traceability

The complete mapping from each course requirement to code, tests and documentation is in [docs/PART_A_DESIGN.md](docs/PART_A_DESIGN.md). In short:

| Requirement | Main evidence |
| --- | --- |
| Welcome / game / fullscreen | `public/index.html`, `src/client/ui.js`, `src/client/fullscreen.js` |
| Keyboard and touch controls | `handleKeydown`, D-pad and map click handlers in `ui.js` |
| Graphics | `public/assets/art/hero.jpg`, `public/assets/tiles/`, `public/assets/sprites/` |
| External CSS only | `public/css/*.css`; enforced by `test/static.test.js` |
| At least three CSS animations | `public/css/animations.css`; enforced by `test/static.test.js` |
| `Game` / `World` / `Location` / `Item` / `Hazard` / `Player` | `src/core/game.js`, `world.js`, `location.js`, `items.js`, `hazards.js`, `player.js` |
| Commands, state updates and win/loss | `src/core/game.js`, `src/core/commands.js` |
| Vitest tests and Web API mocks | `test/*.test.js`, especially `test/ui.test.js`, `test/fullscreen.test.js` and `test/server.test.js` |
| Lint-clean standard style | `eslint.config.js`, `npm run lint` |
| Seeded generator map | `src/core/prng.js`, `World.generate` |
| Node `fs` persistence | `src/server/store.js`, `src/server/app.js` |
| Static GitHub Pages build and deployment | `scripts/build-pages.js`, `.github/workflows/pages.yml`, relative URLs in HTML, CSS and JS |

## Project structure

```text
bth012-a2/
|-- .github/
|   `-- workflows/pages.yml     # test, lint, build and deploy to GitHub Pages
|-- public/
|   |-- index.html              # welcome and game screens, no inline styles
|   |-- css/
|   |   |-- base.css            # tokens, reset, buttons, inputs, utilities
|   |   |-- welcome.css         # welcome layout and hero frame
|   |   |-- game.css            # HUD, map, tiles, tokens, panels, overlay
|   |   `-- animations.css      # every @keyframes block
|   `-- assets/
|       |-- art/hero.jpg        # AI-generated hero illustration
|       |-- favicon.svg
|       |-- tiles/*.svg         # 8 terrain illustrations
|       `-- sprites/*.svg       # player, items and hazards
|-- src/
|   |-- core/
|   |   |-- prng.js             # seed normalisation, Mulberry32, generators
|   |   |-- items.js            # Item class, catalogue, arrow-function actions
|   |   |-- hazards.js          # Hazard class and mire/wraith definitions
|   |   |-- location.js         # Location class
|   |   |-- player.js           # Player class
|   |   |-- world.js            # World class and map generator
|   |   |-- commands.js         # parser and command reference
|   |   `-- game.js             # Game controller and state machine
|   |-- client/
|   |   |-- fullscreen.js       # Fullscreen API wrapper
|   |   |-- ui.js               # DOM rendering and event handling
|   |   `-- main.js             # browser entry point
|   `-- server/
|       |-- store.js            # FileGameStore using node:fs/promises
|       |-- app.js              # static file server and /api/save
|       `-- start.js            # npm start entry point
|-- scripts/
|   `-- build-pages.js          # assembles the static site in dist/
|-- test/                       # 14 Vitest files + shared fixtures
|-- docs/                       # Part A, Part B, peer review, graphics, images
|-- saves/                      # runtime save location (git-ignored)
|-- dist/                       # generated Pages build (git-ignored)
|-- eslint.config.js
|-- vitest.config.js
`-- package.json
```

## Architecture in one minute

```text
public/index.html
        |
        v
src/client/main.js --> GameUI (DOM rendering + events)
                         |            |
                         |            +--> FullscreenController --> Fullscreen API
                         v
                 Game (state machine) --> World (2D Location array, map generator)
                         |                       |
                         |                       +--> Location --> Item / Hazard
                         +--> Player             |
                         +--> commands parser    +--> prng (Mulberry32 + generators)
                         |
                         +--> fetch('api/save') --> Node HTTP server --> FileGameStore --> saves/game-state.json
                         |       (GitHub Pages: 404 -> browser localStorage fallback)
```

The core modules are pure browser-independent JavaScript. The server modules use only Node built-ins (`node:http`, `node:fs/promises`, `node:path`, `node:url`). The client modules own all DOM code. All browser-facing URLs are relative, so the same page works at `http://127.0.0.1:4173/` and at a GitHub Pages project URL. There are no runtime dependencies.

For more detail, see the class and test design in [docs/PART_A_DESIGN.md](docs/PART_A_DESIGN.md).

## Testing

The suite currently contains **319 tests in 14 files** and runs in a couple of seconds:

```text
$ npm test
...
 Test Files  14 passed (14)
      Tests  319 passed (319)
```

The tests cover:

- every core class, including constructors, validation, edge cases, state transitions and error paths;
- map generation invariants across many seeds, determinism, strings vs numbers, traversal and serialisation;
- command parsing and full command-to-state flows;
- browser code in jsdom: DOM building, events, command history, D-pad, map clicks, Take/Fight/Use, hit feedback, focus trapping, overlays, fullscreen state and fetch-backed save/continue;
- save persistence in both modes: Node API snapshots, browser-storage fallback when the API is missing, invalid snapshots, and server/storage errors;
- Web APIs with mocks: injected `fetch`, a `vi.stubGlobal('fetch', ...)` test for the default transport, `requestFullscreen`/`exitFullscreen`, keyboard events and DOM click events;
- the Node server and `fs` persistence against real temporary directories;
- the GitHub Pages build: copied `js` and `core` folders, `.nojekyll`, stale-file cleanup, subpath-safe relative URLs, workflow steps and protected output directories;
- the assignment's structural rules: external CSS only, no `.style` assignments, at least three animations and shipped assets.

Test-first workflow: the test files were used as the executable specification for each class and interaction. Two concrete bugs found and covered during the loop were the D-pad using `event.currentTarget` instead of the clicked button, and a stale overlay class surviving into a new journey. Both have regression tests.

## Graphics and generative AI

The headlining hero illustration is AI-generated. It was created through the Pollinations image endpoint and then cropped to a 4:5 frame. Prompt and provenance are recorded in [docs/GRAPHICS.md](docs/GRAPHICS.md). It is the only raster artwork; the terrain tiles, character/item/hazard tokens, beacon icon and favicon are original SVG artwork created for this project.

No image-generation library or remote runtime service is used by the game. All assets are served locally.

## Documentation

- [Part A - Design specification](docs/PART_A_DESIGN.md): goals, architecture, class design, algorithms, UI plan, test plan, traceability.
- [Part B - Video walkthrough script](docs/PART_B_WALKTHROUGH.md): a timed, 14-16 minute script in the required topic order, covering the live demo, file-by-file code structure, tests, challenges and reflection.
- [Submission checklist](docs/SUBMISSION_CHECKLIST.md): GitHub publishing, Pages setup, video recording and Canvas submission steps, plus a rubric evidence map.
- [Peer review form](docs/PEER_REVIEW.md): checklist and open questions for the Part A peer review.
- [Graphics provenance](docs/GRAPHICS.md): AI prompt, service, cropping and original SVG notes.
- [Screenshots](docs/screenshots/): captured from the running game in Chrome.

## Dependencies and scope

Runtime dependencies: none.

Development dependencies (from the course template and test environment):

| Package | Why it is used |
| --- | --- |
| `vitest` | Required unit-test runner. |
| `jsdom` | Vitest DOM environment for testing browser code. It is a test environment, not a game engine. |
| `eslint`, `@eslint/js`, `eslint-plugin-n`, `eslint-plugin-promise`, `globals` | Linting and style checks. |
| `@vitest/eslint-plugin` | Vitest-aware lint rules. |

No third-party library renders the map, implements the game loop or supplies game logic. All game code is standard JavaScript and browser/Node built-in APIs.

## Known limitations

- Single-player and one save slot by design.
- GitHub Pages is static, so its save slot lives in the visitor's browser (`localStorage`) rather than in a shared server database. The Node version uses `saves/game-state.json`.
- No sound or music.
- The victory dialog traps focus, but the page does not implement a full ARIA roving-tabindex pattern for the map grid.
- The generated map size is fixed to 7 x 6 in the UI; the core supports other dimensions from 4 x 4 to 20 x 20 and tests cover them.
- The AI hero is a cropped preview; tiles and sprites are intentionally crisp vector art rather than raster artwork.

## License

ISC (see `package.json`). The course template convention is kept.
