# Part A - Design Specification

**Game:** Emberfall: The Last Beacon  
**Course:** BTH012, Assignment 2  
**Document status:** Final design specification, aligned with the submitted implementation. Section 12 records the changes made while building it.

## 1. Purpose and scope

Emberfall is a browser adventure game in which one player explores a generated valley. The player collects three Ember Shards, survives two kinds of hazard, fights an optional wraith, and carries the shards to a distant Ember Beacon to ignite it. The design aims to exercise advanced JavaScript concepts in a way that is testable:

- ES modules, classes and private helper methods;
- arrow functions and higher-order functions in item actions;
- generator functions and the iterator protocol for random values and map traversal;
- functional-style result objects rather than exceptions for expected player mistakes;
- DOM creation, event listeners, forms, keyboard events and the Fullscreen API;
- external CSS with multiple keyframe animations;
- Node built-in modules for a small HTTP server and atomic `fs` persistence;
- Vitest tests with jsdom and dependency injection for Web APIs.

The game is intentionally not a real-time engine. It is turn-based, has no runtime dependencies, and can be run with `npm start`.

## 2. Requirement traceability

### 2.1 Web and DOM requirements

| ID | Requirement | Implementation | Primary tests |
| --- | --- | --- | --- |
| W1 | Build the game with HTML5 and the DOM; provide a welcome screen, a game screen with a DOM-built world and a window/fullscreen toggle. | `public/index.html`; `GameUI.renderMap`; `FullscreenController`; `updateFullscreenUi`. | `test/ui.test.js`, `test/fullscreen.test.js` |
| W2 | Read keyboard and touch input. | `GameUI.handleKeydown`, `handleDirectionClick`, map click handling, HTML buttons and command form. | `test/ui.test.js` (keyboard, D-pad, map click, command form) |
| W3 | Use graphics and an AI graphics tool. | AI-generated `assets/art/hero.jpg`; original SVG tiles, sprites and favicon. | `test/static.test.js` checks assets; browser smoke check verified every image loads. |
| W4 | All styles live in stylesheets. | `public/css/base.css`, `welcome.css`, `game.css`, `animations.css`. | `test/static.test.js` checks four external stylesheets and no `<style>` elements. |
| W5 | No inline styles in HTML or script. | HTML has no `style` attributes; client and core code never use `.style`, `cssText` or `setAttribute('style', ...)`. | `test/static.test.js` |
| W6 | At least three CSS animations. | `public/css/animations.css` defines twenty keyframe animations for entrance, fog, embers, tokens, HUD, journal, winning dialog and toasts. | `test/static.test.js` counts keyframes and checks every animation name resolves. |
| W7 | The game must be playable from a public GitHub Pages URL and its source must be publishable in a public GitHub repository. | Relative asset and module URLs; `scripts/build-pages.js`; `.github/workflows/pages.yml`; browser-storage fallback on static hosting. | `test/pages.test.js`, `test/static.test.js`, browser Pages-mode smoke run |

### 2.2 Functional requirements

| ID | Requirement | Implementation | Primary tests |
| --- | --- | --- | --- |
| F1 | A top-level `Game` class controls state and flow: start, play, end. | `Game` state machine (`welcome`, `playing`, `won`, `lost`), `start`, `executeCommand`, `evaluateEndState`, `toJSON`. | `test/game.test.js` |
| F2 | A `World` class generates the map, represented as a 2D array of `Location` objects. | `World.generate(seed, options)`; `world.locations[row][col]`; connectivity guarantee; seed stored on the world. | `test/world.test.js` |
| F3 | A `Location` contains items, hazards and a description such as a terrain tile. | `Location` fields `terrain`, `description`, `blocked`, `items`, `hazards`, `visited`; add/find/remove methods; tile art files. | `test/location.test.js`, `test/world.test.js` |
| F4 | An `Item` has a name, description, actions as a map of arrow functions and optional attributes. | `Item` constructor; `hasAction`, `use`, `actionNames`; catalogue shards, weapon and herb; `attackBonus`, `icon`, `keywords`. | `test/items.test.js`, `test/game.test.js` |
| F5 | A `Hazard` has a name, description and behaviour applied when the player reaches it. | `Hazard` constructor; `isMonster`, `isDefeated`, `apply`, `takeDamage`; mire and wraith definitions. | `test/hazards.test.js`, `test/game.test.js` |
| F6 | A `Player` stores current location, items and health. | `Player` fields `location`, `inventory`, `health`, `maxHealth`; `attackPower`, item methods, damage/heal. | `test/player.test.js` |
| F7 | Show the objective, start on a button press, read/process commands, update state and map, check win/loss. | Welcome copy; `Game.start`; `parseCommand`; dispatch in `Game.executeCommand`; `GameUI.runGameAction`; `evaluateEndState`. | `test/commands.test.js`, `test/game.test.js`, `test/ui.test.js` |

### 2.3 Quality, linting and optional requirements

| ID | Requirement | Implementation | Primary tests |
| --- | --- | --- | --- |
| Q1 | Automated Vitest unit tests. | 319 tests in 14 files. | All `test/*.test.js` |
| Q2 | Mock tools for Web API code and global objects. | `vi.fn`, `vi.spyOn`, `vi.stubGlobal('fetch', ...)`, injected `fetchImpl`/`storage`/`document` doubles; jsdom DOM environment. | `test/ui.test.js`, `test/fullscreen.test.js`, `test/server.test.js` |
| Q3 | Standard JS style, no lint errors or warnings. | No-semicolon ES module style; `npm run lint` returns clean. | `eslint.config.js`; run via npm script. |
| O1 | Pseudo-random generated maps for every game. | Mulberry32 PRNG, generator-based number stream, seeded placement and topology checks. | `test/prng.test.js`, `test/world.test.js` |
| O2 | Save/load through the Node `fs` module. | HTTP save/load API; `FileGameStore` with `node:fs/promises`; atomic write. A browser-storage fallback keeps Save/Continue working on static GitHub Pages. | `test/store.test.js`, `test/server.test.js`, UI save tests |
| O3 | Advanced gameplay: puzzles, item combinations, combat. | Shard/Beacon puzzle, weapon choice, herbal healing, wraith combat with counterattacks and turn costs, map hazards. | `test/game.test.js`, `test/ui.test.js`, browser playthrough |

## 3. Game overview

### 3.1 Goal

The welcome screen states the objective: **find all three Ember Shards and rekindle the Ember Beacon**. The Beacon is in the corner opposite the player's starting camp. To win, the player must:

1. hold all three shards;
2. stand on the Beacon tile;
3. issue `ignite`, use a shard, press the action button, or press `F`.

The game shows a victory dialog and marks the state `won`.

### 3.2 Failure

The player starts with 6 health. Mire tiles cost 1 health on entry. A wraith costs 1 health when entered and counterattacks for 1 after each non-fatal strike. When health reaches 0, the state changes to `lost`, the journal explains the defeat, commands are ignored, and a defeat dialog appears.

### 3.3 Turn accounting

Moving, taking an item, successfully using an item, attacking and igniting each spend a turn. Looking, status, help, looking around, failed actions and interaction with an empty location do not. A hazard can spend the player's health during a move in which a turn has already been recorded.

## 4. Architecture

```text
                     +-----------------------------+
                     |  public/index.html          |
                     |  welcome + game markup      |
                     +--------------+--------------+
                                    |
                                    v
  +----------------------------+  +----------------------------+
  | src/server                 |  | src/client                 |
  | app.js   store.js start.js |  | main.js -> ui.js           |
  | node:http  node:fs/promises|  |            fullscreen.js   |
  +-------------+--------------+  +-------------+--------------+
                ^                               |
                | fetch('api/save')             | creates/calls
                |                               v
                |                   +----------------------------+
                |                   | src/core                   |
                |                   | Game -> World -> Location  |
                |                   |   |         |-> Item        |
                |                   |   |         |-> Hazard      |
                |                   |   |-> Player                |
                |                   +----------------------------+
                |                               |
                v                               v
        saves/game-state.json          public/css/*.css and assets

  Static GitHub Pages path:
  scripts/build-pages.js -> dist/ (index.html, css, assets, js, core)
          -> .github/workflows/pages.yml -> GitHub Pages URL
          -> no Node API: Save/Continue use localStorage
```

### 4.1 Separation of concerns

- **Core** (`src/core/`) depends on no browser or Node APIs. It can be imported by Vitest, Node, or the browser. It owns all rules.
- **Client** (`src/client/`) depends on `document`, events, `fetch`, the Fullscreen API and core modules. It never implements game rules beyond choosing labels and rendering.
- **Server** (`src/server/`) uses only Node built-ins. It serves static files and persists one snapshot. It validates a posted snapshot by attempting a full `Game.fromJSON` restore.
- **Build tooling** (`scripts/build-pages.js`) copies the public site, client modules and core modules into `dist/`, which `.github/workflows/pages.yml` deploys to GitHub Pages. The workflow runs tests and lint first.
- **Tests** (`test/`) use the core directly for fast rule tests, jsdom for DOM tests, temporary directories for fs tests, and a real ephemeral HTTP server with `fetch` for server tests.

### 4.2 Dependency injection points

| Collaborator | Production value | Test double |
| --- | --- | --- |
| `GameUI` document | global `document` | jsdom document loaded from the real HTML |
| `GameUI` fetch | bound global `fetch` | `vi.fn()` returning a fake response |
| `GameUI` storage | `localStorage` when available | jsdom `localStorage`, cleared between tests; optional injected fake |
| `GameUI` seed factory | `generateSeed` | fixed, deterministic mock |
| `GameUI` timers | global `setTimeout` / `clearTimeout` | `vi.fn()` to prevent delayed side effects |
| `FullscreenController` document | browser document | fake document with mocked Fullscreen API methods |
| `FileGameStore` fs | `node:fs/promises` set | injected failing/instrumented fs object |
| HTTP server store | `FileGameStore` | real temporary file store in tests |

## 5. Class design

### 5.1 Overview

```text
Game
 |-- world: World
 |-- player: Player
 |-- status: welcome | playing | won | lost
 |-- turns, beaconLit, log, nextLogId
 |
 |-- start()
 |-- executeCommand(input)
 |-- move/take/useItem/attack/interact/igniteBeacon
 |-- evaluateEndState/checkWinCondition/checkLossCondition
 |-- toJSON() / Game.fromJSON()

World
 |-- seed, rows, cols
 |-- locations: Location[][]            (the 2D map)
 |-- startLocation, beaconLocation: Location
 |
 |-- static generate(seed, {rows, cols})
 |-- locationAt, neighbor, neighbors
 |-- *locationsInReadingOrder(), [Symbol.iterator]()
 |-- findLocation, toJSON(), static fromJSON()

Location
 |-- row, col, terrain, description, blocked, visited
 |-- items: Item[], hazards: Hazard[]
 |-- findItem, addItem, removeItem, addHazard, removeHazard
 |-- getMonsters, hasLivingMonster, markVisited, toJSON

Item
 |-- id, name, type, description, icon, keywords
 |-- actions: { [actionName]: arrowFunction }
 |-- attackBonus
 |-- actionNames, hasAction, use(actionName, context), toJSON

Hazard
 |-- id, type, name, description, kind, damage, icon
 |-- effect: function
 |-- maxHp, hp
 |-- isMonster, isDefeated, apply({player}), takeDamage, toJSON

Player
 |-- name, location, maxHealth, health
 |-- inventory: Item[]
 |-- isAlive, attackPower
 |-- moveTo, findItem, hasItem, addItem, removeItem, countType
 |-- takeDamage, heal, toJSON
```

`src/core/prng.js`, `src/core/commands.js`, `src/client/fullscreen.js` and `src/server/*` are supporting classes/modules described below.

### 5.2 `Game`

**Responsibility:** own one journey, enforce its rules and sequence, and expose a result object for the UI.

Important members:

| Member | Behaviour |
| --- | --- |
| `constructor({ seed, world, player, status, turns, beaconLit })` | Generates a world when one is not supplied; places a default player at the camp; validates status and turn count. |
| `start()` | Only a `welcome` game may start. Switches to `playing` and records waking text, the objective and a control hint. |
| `executeCommand(raw)` | Parses text and dispatches to movement, take, use, attack, ignite, interact, look, inventory, status or help. |
| `move(direction)` | Checks bounds and blocked terrain, moves, spends a turn, marks the tile visited, logs the arrival, applies every hazard, adds the Beacon hint, and evaluates the end state. |
| `take(query)` | Finds an item by loose name at the current tile, moves it to the inventory, spends a turn, and adds a third-shard hint. |
| `useItem(query)` | Calls the item's arrow-function `use` action with `{game, player, location}`; consumes the item if requested; records the outcome unless the action marks it as already handled. |
| `attack()` | Strikes the first living monster for `player.attackPower`, removes a defeated monster or applies its counterattack, then evaluates the end state. |
| `igniteBeacon()` | Checks that the player is at the Beacon and carries three shards; sets `beaconLit`; lets `evaluateEndState` record victory. |
| `interact()` | Convenience action: take an item, else fight, else try to ignite at the Beacon, else look around. |
| `evaluateEndState()` | Changes `playing` to `lost` when health is 0, else to `won` when the Beacon is lit and the player is alive; records the final journal entry. |
| `applyHazards(location)` | Applies active hazards in order and stops after a fatal one. |
| `describeLocation()`, `describeInventory()`, `describeStatus()` | Build text for the journal/commands from state. |
| `getStatusSummary()` | Returns UI-ready health, shards, turns, Beacon flags and seed. |
| `record`, `succeed`, `fail` | Add typed journal entries (capped at 120) and build consistent `{ok, message, type, status}` results. |
| `toJSON()` / `static fromJSON()` | Serialise full state; restore classes from ids and snapshots; reject malformed data. |

**State machine**

```text
          start()                 igniteBeacon() + 3 shards
welcome -----------> playing ------------------------------> won
   |                    |
   |                    | health reaches 0 (hazard / counterattack)
   |                    v
   +----------------> lost
```

Only `start()` moves a game out of `welcome`. `ensurePlaying()` returns a failure result once the game is no longer playing. Victory is checked after every mutating command through `evaluateEndState`; `checkWinCondition()` is `beaconLit && player.isAlive`, and `checkLossCondition()` is `!player.isAlive`.

**Command dispatch**

| Parser type | Handler | Turn spent |
| --- | --- | --- |
| `move` | `move(direction)` | On success |
| `take` | `take(query)` | On success |
| `use` | `useItem(query)` | On successful, unhandled use that does not delegate |
| `attack` | `attack()` | Yes, when a monster exists |
| `ignite` | `igniteBeacon()` | On success |
| `interact` | `interact()` | Delegated |
| `look` | `describeLocation` | No |
| `inventory`, `status`, `help` | Description methods | No |
| `empty`, `unknown` | Journal hint | No |

### 5.3 `Item`

**Responsibility:** describe a collectible and own the behaviour the player can invoke on it. The `actions` map uses arrow functions so each action retains the lexical `this` of its definition and can be called as a first-class value; data and behaviour stay together without needing a switch in the parser.

Action result contract:

```js
{
  ok: boolean,
  message: string,
  consume?: boolean,   // remove from the pack after a successful use
  handled?: boolean    // the action already recorded its own journal messages
}
```

Examples:

- `ember-shard-1..3`: `use` calls `game.igniteBeacon()` and returns `{ ...result, handled: true }`. This handles success, wrong location and missing shards in one place.
- `sunblade`: passive `attackBonus: 1`; its `use` action reports the resulting 2 damage.
- `meadowwort-1..2`: heals up to 2 when not at full health, asks to be consumed, and fails without consuming at full health.

Matching uses `matchesItem(item, query)`: ids, names, types and explicit keywords are normalised so "ember-shard-2", "ember shard", "shard" and "crystal" all identify a shard.

### 5.4 `Hazard`

**Responsibility:** represent a danger attached to a location and apply its effect to a player.

| Type | Kind | Health | Effect |
| --- | --- | --- | --- |
| `mire` | `terrain` | none | On application, takes 1 health and reports the damage. |
| `wraith` | `monster` | 2 | On application, takes 1 health. Monsters can be damaged with `takeDamage`, and a defeated hazard's `apply` returns an empty result. |

`Hazard.toJSON()` stores only `{id, type, hp}`. On load, the catalogue recreates the effect function and applies the saved `hp`, so functions never need to be serialised.

**Combat loop**

1. Entering a wraith's tile calls `apply` (an ambush).
2. `attack` calls `player.attackPower`, then `monster.takeDamage`.
3. If health remains, the wraith calls `apply` again (a counterattack).
4. At 0 health, the game removes the hazard from the location and logs the victory.
5. If the player's health reaches 0, the game becomes `lost` and no further commands run.

### 5.5 `Location`

**Responsibility:** represent one cell of the world. It owns item/hazard arrays and enforces unique ids at that cell. Blocks are tracked with `blocked`; terrain visuals are selected from the terrain name. Its `toJSON()` stores ids and hazard snapshots rather than functions.

### 5.6 `World`

**Responsibility:** hold the 2D map, generate it, provide navigation, and iterate it lazily.

Public API:

```js
World.generate(seed, { rows = 6, cols = 7 } = {})
world.locationAt(row, col)             // Location | null
world.neighbor(location, direction)    // Location | null
world.neighbors(location)              // [{direction, location}]
world.findLocation(predicate)          // Location | null
world.locationsInReadingOrder()        // generator
world[Symbol.iterator]()               // generator
world.toJSON() / World.fromJSON(raw)
```

The constructor accepts an already-built grid for tests and snapshots. `generate` is the production path.

### 5.7 `Player`

**Responsibility:** health, inventory and location. It validates damage/healing amounts, clamps health to `[0, maxHealth]`, rejects duplicate item ids, finds items with the same loose matching as locations, computes attack power from weapon bonuses, and serialises location as coordinates plus inventory ids.

### 5.8 Supporting modules

| Module | Responsibility |
| --- | --- |
| `prng.js` | Validate/normalise seeds; produce Mulberry32 values; infinite generator stream; inclusive `randomInt`; Fisher-Yates `shuffle`; generate a six-digit seed. |
| `commands.js` | Map commands and synonyms to typed descriptors. Keeps grammar separate from game rules. |
| `client/fullscreen.js` | Thin wrapper around `requestFullscreen`/`exitFullscreen` with support detection, change listening and an `onChange` callback. |
| `client/ui.js` | Cache real DOM nodes, bind events, render, handle fetch save/load, fullscreen UI, focus trap, toasts and command history. |
| `server/store.js` | Atomic JSON save/load/clear using `node:fs/promises`. |
| `server/app.js` | Static serving for the allowed directories, `/api/save` GET/POST, size limit, path traversal defence, snapshot validation. |
| `scripts/build-pages.js` | Assemble the static GitHub Pages artifact with the same layout the local server exposes. |
| `.github/workflows/pages.yml` | Install, test, lint, build and deploy `dist/` through GitHub Pages Actions. |

## 6. Generated map algorithm

### 6.1 Determinism

`createSeededRandom(seed)` is a Mulberry32 PRNG. Seeds are normalised to unsigned 32-bit integers. Numeric and textual forms of the same integer produce identical maps. `World.generate` uses one stream for the whole layout, so the same seed reproduces terrain, items, hazards and obstacles exactly.

`randomNumberStream(seed)` is an infinite generator wrapper used by the tests and available as an alternative consumption path. `World` itself is iterable, with `locationsInReadingOrder()` as a generator. These are the assignment's generator/iterator examples beyond the PRNG callback itself.

### 6.2 Generation steps

1. Validate dimensions (4-20 in each direction; enough cells for all special objects).
2. Choose one of the four corners for the camp using the seeded stream; the Beacon goes in the diagonally opposite corner.
3. Fill every cell with a weighted base terrain: glade, forest, marsh or ruins.
4. Create a shuffled list of all cells except the camp and Beacon.
5. Place the fixed set of special objects one by one:
   - three Ember Shards (shard 1, 2, 3);
   - one Sunforged Blade on ruins;
   - two Meadowwort herbs on glades;
   - two Drowning Mires on marsh;
   - one Gloom Wraith on ruins.
6. Try to convert leftover cells into water or cliff obstacles, up to 3 on maps of 36+ cells (2 on 25-35 cells, 1 on smaller maps). A candidate is kept only if a breadth-first search from the camp still reaches every remaining walkable location; otherwise the candidate is restored to its previous terrain.
7. Build `Location` instances and a `World`, mark the camp visited, and return it.

Splitting item/hazard/obstacle placement from the `World` constructor means tests can also create tiny deterministic worlds by hand (see `test/helpers.js`).

### 6.3 Invariants

For every generated map the tests assert:

- camp is a corner, Beacon is the opposite corner and both are unique;
- there are exactly 3 shards, 1 blade, 2 herbs, 2 mires and 1 wraith;
- all item and hazard ids are unique;
- every populated cell is walkable and reachable from the camp;
- every walkable cell is reachable from the camp (stronger than just reaching the quest objects);
- blocked cells are only water/cliff and contain no items or hazards;
- generation is deterministic for a fixed seed and differs between sampled seeds;
- all documented terrain styles can appear.

## 7. Persistence design

The browser cannot use Node's `fs` module, so locally the game runs a small Node HTTP server:

```text
GET  /api/save   -> 200 snapshot JSON, or 404 if nothing is saved
POST /api/save   -> validate body with Game.fromJSON, then store
```

The body limit is 1 MiB. `Game.fromJSON` validates version, status, world, player, inventory ids, location, hazard types and turn count, so malformed JSON or an impossible snapshot is rejected with HTTP 400. Path traversal is blocked by resolving static paths under allow-listed directories. The server listens on `127.0.0.1` by default.

`FileGameStore` writes to `<file>.pid.counter.tmp`, then renames over `saves/game-state.json`. On failure it removes the temporary file. `load()` returns `null` only for `ENOENT`.

### 7.1 Static GitHub Pages mode

GitHub Pages can serve only files. The browser therefore calls the relative endpoint `api/save`:

- on the local Node server, `api/save` resolves to `/api/save` and uses the `fs` store described above;
- on `https://<user>.github.io/BTH012_a2/`, it resolves under the project path, receives 404/405/501 (or the network request fails), and the client transparently falls back to `localStorage` under the key `emberfall.save.v1`.

The same snapshot JSON is used in both modes and is validated by `Game.fromJSON` on both load paths. A real server error such as HTTP 500 is still reported as a save/load error rather than silently switching to browser storage. The HUD toast distinguishes "saved" from "saved in this browser".

All HTML, CSS, SVG and browser-module URLs are relative, so the same files work at a domain root and at a project subpath. `scripts/build-pages.js` copies `public/` to `dist/`, `src/client/` to `dist/js/` and `src/core/` to `dist/core/`; the deployment workflow then publishes `dist/`.

Snapshot shape:

```json
{
  "version": 1,
  "status": "playing",
  "turns": 12,
  "beaconLit": false,
  "world": {
    "seed": 2025,
    "rows": 6,
    "cols": 7,
    "start": { "row": 0, "col": 0 },
    "beacon": { "row": 5, "col": 6 },
    "locations": [
      {
        "terrain": "camp",
        "description": "...",
        "blocked": false,
        "visited": true,
        "items": [],
        "hazards": []
      }
    ]
  },
  "player": {
    "name": "Wanderer",
    "health": 5,
    "maxHealth": 6,
    "location": { "row": 2, "col": 1 },
    "inventory": ["ember-shard-1"]
  }
}
```

The UI exposes **Save journey** in the HUD and **Continue a saved journey** on the welcome screen. Only an active journey can be saved. A saved won/lost game reopens on its result dialog. Saved games restore the full world, items, defeated hazards, visited cells, player position, health, inventory, turns and status.

## 8. User interface design

### 8.1 Screen flow

```text
Welcome screen
  |-- Begin journey (seed optional) --> Game screen
  |-- Continue a saved journey ------> fetch GET api/save (or localStorage) --> Game screen
  |-- Enter fullscreen ---------------> Fullscreen API
  |
Game screen
  |-- movement/commands/interactions -> Game rule -> re-render DOM
  |-- Save journey -------------------> fetch POST api/save (or localStorage) -> toast
  |-- state won/lost -----------------> result dialog
  |                                       |-- New journey --> new game
  |                                       `-- Return to title --> Welcome
```

### 8.2 DOM structure

The welcome screen is semantic HTML: an eyebrow, title, objective list, control hints, a labelled seed field, the primary action and a status paragraph. The game screen has separate semantic regions:

- a HUD with seed, hearts, shard pips, turn count and the save button;
- a map container with `role="grid"` whose 42 tiles are created from `World` after each action;
- a location panel with terrain title, description, contents and item/monster buttons;
- a pack panel with 0-6 items and Use buttons;
- a controls panel with a D-pad, an adaptive action button and a command form;
- a journal with typed entries and a live region;
- a result dialog with role `dialog`, `aria-modal`, statistics and two actions.

Every render rebuilds only data-bearing children (tiles, contents, pack, journal). Static shell nodes and event listeners are created once in `init()`, which avoids accumulating listeners and keeps event handling simple. Rebuilding 42 tiles is cheap for this game.

### 8.3 Event handling

| Event | Target | Result |
| --- | --- | --- |
| `keydown` Arrow/WASD | document, when not typing and while playing | Calls `game.move(direction)`; ignores key repeat; prevents page scrolling. |
| `keydown` `f` | document, when not typing and while playing | Calls `game.interact()`. |
| `keydown` `/` | document | Focuses the command input. |
| `keydown` ArrowUp/Down | command input | Recalls previous commands without moving the player. |
| `keydown` Esc | command input | Blurs back to the map. |
| `keydown` Tab | result dialog | Cycles between New journey and Return to title. |
| `keydown` Enter | seed input | Starts the journey. |
| D-pad click/tap | `#dpad` delegation | Moves in the clicked direction. |
| map click/tap | `#map` | Moves to an orthogonally adjacent tile; current tile logs a look. |
| Take/Fight buttons | location contents | Calls `game.take`/`game.attack`. |
| Use button | pack | Calls `game.useItem`. |
| form submit | command form | Executes the typed command, records history and blurs. |
| button clicks | static buttons | Start, continue, save, new journey, return, fullscreen. |

Touch and mouse both activate the same real buttons and clickable tiles; the layout uses `touch-action: manipulation` on movement controls to avoid double-tap zoom during play.

### 8.4 Fullscreen

`FullscreenController` checks support, requests fullscreen on `document.documentElement`, exits via `document.exitFullscreen`, listens for `fullscreenchange` and notifies the UI. The UI disables the button and shows "Fullscreen unavailable" when the API is missing or disabled. The `is-fullscreen` body class widens the app shell.

### 8.5 Responsive layout and accessibility

- Two-column welcome (copy + framed art) collapses to one column under 1000 px; the seed row stacks under 620 px.
- Two-column game collapses to one column at 1080 px; the sidebar becomes a two-column grid then a single column at 760 px.
- Focus-visible outlines, semantic labels, `aria-label` on icon-only D-pad buttons, alternative text on the hero, and hidden semantic labels are present.
- `prefers-reduced-motion` reduces all animations and transitions to effectively zero.
- The result dialog receives focus when it opens and traps Tab.
- Color contrast uses light parchment/gold on dark ink panels.

## 9. CSS architecture and animations

| File | Contents |
| --- | --- |
| `base.css` | Custom properties, reset, typography, buttons, inputs, badges, utility classes, toast shell, topbar. |
| `welcome.css` | Welcome grid, title, objective cards, seed row, art frame, fog, embers, caption, responsive rules. |
| `game.css` | HUD, heart/pip styles, map grid, tiles, artifact layers, tokens, token states, panels, D-pad, journal, overlay, responsive rules. |
| `animations.css` | Every `@keyframes`, ember direction variables, reduced-motion media query. |

Twenty keyframe animations are used (names can be audited in `animations.css`): `rise-in`, `screen-enter`, `art-breathe`, `fog-drift`, `ember-float`, `mark-flicker`, `button-glow`, `heart-beat`, `shard-pip`, `player-bob`, `player-hit`, `item-twinkle`, `hazard-haunt`, `mire-bubble`, `current-glow`, `beacon-pulse`, `log-entry-in`, `overlay-fade`, `overlay-rise`, `toast-in`.

They cover four distinct uses: decorative atmosphere (fog, embers, logo flicker), feedback (player hit, hearts, current tile, latest journal line), narrative emphasis (Beacon pulse, button glow, result dialog) and UI transition (screen enter, toast). The base `.token--player` uses bobbing; after a health drop the renderer adds `.token--hit` so the next render uses the recoil animation. No inline style is used to animate anything.

## 10. Test plan and results

### 10.1 Test strategy

- **Pure unit tests** for every core class and helper. Expected player mistakes are tested as returned result objects; constructor misuse is tested as thrown errors.
- **State-machine tests** exercise full command flows in a custom 4 x 4 world with exact item/hazard positions.
- **jsdom component tests** load the real `public/index.html` body, instantiate `GameUI`, dispatch keyboard/click/form/fullscreen events and inspect DOM classes and text.
- **Web API tests** mock `fetch` through injection, use `vi.stubGlobal('fetch', ...)` for the default transport, and mock `fullscreenElement`, `requestFullscreen` and `exitFullscreen` through a fake document or jsdom's global document. `vi.fn` records calls and assertions check payloads. Browser `localStorage` is tested for the static-hosting fallback.
- **Server tests** start the real HTTP server on an ephemeral port with a temporary store and use real `fetch` against it.
- **Store tests** use real temp directories and also inject failing fs implementations to exercise cleanup and error propagation.
- **Static requirement tests** protect the assignment constraints (external CSS, no inline styles, animations, assets) from regression.
- **Pages build tests** exercise the static build, copied module layout, relative URLs, stale output cleanup, protected output directories and the workflow file.
- **Browser verification** (not part of `npm test` because it needs Chrome) exercised a full seed-2025 playthrough with real `Input.dispatchKeyEvent` presses, Node-backed saving, reloading and continuing, and the static-host flow under a `/BTH012_a2/` project path.

### 10.2 Test files

| File | Target | Tests |
| --- | --- | --- |
| `test/prng.test.js` | Seed handling, PRNG determinism, stream, randomInt, shuffle, generateSeed | 30 |
| `test/items.test.js` | Item validation, catalogue, arrow actions, matching, actions | 18 |
| `test/hazards.test.js` | Hazard catalogue, apply, monster health, serialisation | 14 |
| `test/location.test.js` | Location item/hazard management, monsters, visited, serialisation | 13 |
| `test/player.test.js` | Health, inventory, attack power, validation, serialisation | 14 |
| `test/commands.test.js` | Synonyms, phrases, edge input, help text | 26 |
| `test/world.test.js` | Generation invariants over many seeds, navigation, iteration, serialisation, constructor validation | 28 |
| `test/game.test.js` | Setup, movement, hazards, items, combat, winning, losing, interact, observations, summary, snapshots | 67 |
| `test/fullscreen.test.js` | Support detection, enter/exit, errors, listener attach/detach | 10 |
| `test/store.test.js` | Atomic fs save/load/clear, corrupt data, injected failure paths, validation | 11 |
| `test/server.test.js` | Static files, MIME types, 404, traversal, save/load API, validation, methods, 413 | 11 |
| `test/ui.test.js` | Welcome, HUD, map DOM, keyboard, clicks/touch, commands, server/localStorage save and continue, global fetch mock, dialogs, fullscreen, focus trap | 62 |
| `test/static.test.js` | External CSS, no inline/script styles, relative subpath URLs, animation names, required assets | 8 |
| `test/pages.test.js` | Static Pages build layout, relative URLs, module imports, stale cleanup, protected directories, workflow | 7 |
| **Total** | | **319** |

`test/helpers.js` supplies a deterministic 4 x 4 world with fixed item and hazard coordinates and two small coordinate helpers. The fixture is deliberately independent from the random generator so rule tests do not rely on random placement.

### 10.3 Test-first workflow

Tests were written and run alongside each class as an executable specification. In practice the loop was: define the expected public behaviour in a test file, implement the smallest core code to satisfy it, run the focused file, then run the full suite and lint. The UI tests were particularly useful for finding integration defects:

- a D-pad delegation bug where the handler read `event.currentTarget.dataset` (the container had no direction) instead of the clicked button - fixed with `closest('[data-direction]')`;
- the win/draw overlay classes remaining on the hidden dialog after starting a new journey - fixed by removing `overlay--won/lost` when the state is no longer over.

Both now have regression tests through the full click flow.

### 10.4 Commands

```bash
npm test
npm run lint
npm run build:pages
```

At the time of writing: **14 test files passed, 319 tests passed**, and ESLint reports no errors or warnings. Browser smoke runs reported no runtime exceptions and no failed asset requests in both local-server and static-subpath modes.

## 11. Advanced features mapped to code

| Feature | Where | What to point out |
| --- | --- | --- |
| Pseudo-random generator map | `src/core/prng.js`, `World.generate`, `world.locationsInReadingOrder` | Mulberry32 and an infinite generator stream; deterministic same-seed layouts; tests assert invariants for many seeds. |
| Node `fs` persistence | `src/server/store.js`, `src/server/app.js`, `test/store.test.js`, `test/server.test.js` | Browser -> relative fetch API -> validated snapshot -> atomic temp-file write -> rename; localStorage fallback when the API is absent. |
| GitHub Pages delivery | `scripts/build-pages.js`, `.github/workflows/pages.yml`, `test/pages.test.js` | Relative subpath URLs, browser-only static build, test/lint gate, official Pages artifact deployment. |
| Combat and item choice | `src/core/game.js`, `src/core/items.js`, `src/core/hazards.js` | Blade changes attack power; wraith ambushes and counterattacks; herbs heal and are consumed; shards only work at the Beacon. |
| Puzzle-like objective | `Game.igniteBeacon`, `Game.interact`, UI action label | Three shards plus correct location plus explicit ignite. |

## 12. Changes from the initial plan to the implementation

The class list and overall architecture stayed stable. The following refinements were needed for a clean final game:

1. **UI rendering approach.** The plan treated the UI as a thin external renderer listening for events. The final `GameUI` holds the `Game` instance and re-renders after each action. This avoided building an event-emitter layer in the pure core, and rebuilding 42 DOM tiles is fast enough for a turn-based game.
2. **Richer item action contract.** Early item actions were planned to return only a string. The final contract is an object with `ok`, `message`, `consume` and `handled`. `consume` lets Meadowwort remove itself, while `handled` lets an Ember Shard delegate to `igniteBeacon` without duplicate journal messages.
3. **Persistence boundary.** Browser code cannot import Node's `fs`. The local server exists specifically to satisfy the optional fs feature while keeping the browser sandbox intact. `FileGameStore` is isolated so its atomic-write and error behaviour can be tested with real and injected file systems.
4. **Full map connectivity.** The initial generator idea only checked that quest objects were reachable. The final generator checks that every walkable cell is reachable from the camp. This makes the world feel complete and removes unreachable decorative pockets.
5. **Interaction convenience.** In addition to typed commands, an `interact` action plus `F` control was added so keyboard, touch and mouse players all have a single contextual action. The button label adapts to Take, Attack, Ignite or Look.
6. **Focus trap and overlay cleanup.** Accessibility testing showed that Tab could leave the modal dialog; a two-button focus trap was added. A new-journey regression showed stale overlay classes; those are now removed when state stops being over.
7. **Server and asset details.** A JPEG MIME type was added after browser verification found that the hero image was being served as an octet-stream even though browsers still displayed it. The server test now covers the correct image/jpeg type.
8. **GitHub Pages submission mode.** Because GitHub Pages cannot run the Node save API, all browser URLs were made relative and the Save/Continue UI gained a transparent `localStorage` fallback for static hosting. A build script and GitHub Actions workflow were added so a push runs the tests, lints, builds `dist/` and deploys the site. The local Node server and its `fs` store remain unchanged.

## 13. Peer review

Part A of the assignment also asks for a peer review of the design. [PEER_REVIEW.md](PEER_REVIEW.md) contains a structured review form (checklists, risk questions, action-item table and sign-off). It is intentionally left blank for a reviewer to complete; the repository does not claim a review that has not happened.

Self-checks completed before hand-over:

- every required class and method exists and is covered by direct tests;
- win, loss, command failure and invalid-save paths are covered;
- all browser API use has a mock-based test or an injected seam;
- generated maps maintain the documented invariants across many seeds;
- accessibility, reduced-motion and responsive breakpoints have been reviewed;
- the static Pages artifact was verified under a project subpath, including the browser-storage save path;
- `npm test` and `npm run lint` both pass.

## 14. Known limitations and possible extensions

- One save slot and one local player.
- On GitHub Pages the save slot is local to each browser and device, because the static host has no shared file store. The local `npm start` version still persists through Node's `fs` module.
- The UI uses a fixed 7 x 6 map, although the core supports sizes from 4 x 4 up to 20 x 20 and tests that flexibility.
- No sound, no animated spritesheet characters, no roving-tabindex map navigation.
- Map generation intentionally has no "fog of war"; the whole valley is visible, which keeps the objective legible and works with the assignment's DOM graphics requirement.
- Possible extensions: multiple save slots, difficulty settings, a recipe system combining two items, NPC dialogue, map click pathfinding, music, and a recording or replay of turns.
