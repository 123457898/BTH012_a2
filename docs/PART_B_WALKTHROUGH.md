# Part B - Video Walkthrough Script (14-16 minutes)

This is a timed script for the recorded demonstration of Emberfall. It follows the order required by the course:

1. Introduction (name and course code, game concept and goal)
2. Game logic and live demo
3. Code structure, file by file, including an example of how a player command is handled
4. Tests and the corresponding code, starting with the Game tests
5. Challenges and how they were handled, including design changes
6. Learning and reflection

The recording itself must be made by the student, using Canvas Studio or another screen recorder. This document is a plan for that recording, not a substitute for it. Test the microphone with a short recording, prefer a lower frame rate and resolution if necessary, and keep the audio clear to limit file size. The final video should be between 10 and 20 minutes at normal speed; the main timings below add up to about 15 minutes, which leaves room for pauses and natural speech. It covers every game feature and every test file. For the 319 individual test cases, show each test file's groups and walk through representative cases rather than reading every assertion aloud.

## Before recording

Use Node.js 22.13+ or Node 24+ (the same range as `package.json`).

1. Install dependencies, run the checks and start the local game:
   ```bash
   npm ci
   npm test
   npm run lint
   npm start
   ```
2. In the browser, keep these tabs ready:
   - the local game at <http://127.0.0.1:4173>;
   - the public GitHub repository (`https://github.com/123457898/BTH012_a2`);
   - the live GitHub Pages game (`https://123457898.github.io/BTH012_a2/`);
   - the repository's **Actions** page and its final **Commits** page.
3. Open the project in Visual Studio Code. Useful tabs:
   - `public/index.html`
   - `public/css/animations.css`
   - `src/core/game.js`
   - `src/core/items.js`
   - `src/core/world.js`
   - `src/core/prng.js`
   - `src/client/ui.js`
   - `src/server/store.js`
   - `test/game.test.js`
   - `test/ui.test.js`
   - `test/world.test.js`
   - `.github/workflows/pages.yml`
4. Use 100% browser zoom. A 1440 x 1050 window fits the desktop game well.
5. Do one practice run of the two demo routes below. Make sure the microphone is working and that the first recording has a clear test of your voice.
6. Fill in your name and course code in the introduction; the course requires both in the first minute.

## Demo routes

### Route A - win, save, reload, continue, fullscreen (seed 2025)

Enter seed `2025` and press **Begin journey**. The camp is at the top-left corner. The first move can be made by clicking the tile immediately to the east of the player (or by clicking the D-pad and then the right arrow); this shows the mouse/touch control. Then use the keyboard:

| Step | Input | Result |
| --- | --- | --- |
| 1 | Click the east tile, or press `D` | Move to (0,1). |
| 2 | `S`, then `F` | Move to (1,1); take the Sunforged Blade. |
| 3 | `D`, `S`, `D`, `D`, `F` | Walk to (2,4); take the first Ember Shard. |
| 4 | `D`, then `F` | Move to (2,5); take the second Ember Shard. |

At this point the HUD should read **10 turns**, the pack should hold the blade and two shards, and the player is at (2,5).

7. Click **Save journey** and let the toast confirm the save. Locally this calls the Node API and writes `saves/game-state.json`.
8. Reload the page, then click **Continue a saved journey**. The same seed, location, health, turn count and pack must return.
9. Click **Enter fullscreen**, wait a moment, then click **Exit fullscreen**.
10. Finish the route:

| Step | Input | Result |
| --- | --- | --- |
| 11 | `W`, `A`, `W`, `A`, `F` | Travel to (0,3); take the third Ember Shard. |
| 12 | `D`, `S`, `D`, `S`, `S`, `S`, `S`, `D`, then `F` | Travel to the Beacon at (5,6) and ignite it. |

The victory dialog should show **24 turns**, **6/6 health**, and **3/3 shards**.

### Route B - wraith combat, mire, and defeat (seed 71)

Click **Return to title**, enter seed `71`, and press **Begin journey**. This seed starts at (5,6) with a wraith immediately north and a mire immediately west. Use:

| Step | Input | Result |
| --- | --- | --- |
| 1 | `W` | Enter the wraith tile; ambush costs 1 health. |
| 2 | `F` | Strike for 1; the wraith survives and counterattacks for 1. |
| 3 | `S`, then `W` | Leave and re-enter; another ambush costs 1 health. |
| 4 | `F` | Strike for 1; the wraith is defeated and removed. |
| 5 | `S`, `A`, `D`, `A`, `D`, `A` | Bounce between the camp and the mire until health reaches 0. |

The defeat dialog should appear. This route shows the two hazard types, the monster's ambush/counterattack behaviour, its defeat, and the loss condition. (The mire causes 1 damage each time it is entered.)

## Timed script

### 0:00 - 0:50 | 1. Introduction

Say:

> Hello, my name is **[YOUR NAME]** and my course code is **[COURSE CODE]**. This is my BTH012 Assignment 2 game, Emberfall: The Last Beacon. It is a browser exploration game built with vanilla JavaScript modules, HTML5 DOM APIs and external CSS. The goal is to find three Ember Shards, survive the valley's hazards, and light the ancient Beacon. In this video I will show the game logic first, then walk through the code structure file by file, then connect the tests to the code, and finish with the challenges and what I learned.

Show the welcome screen briefly and point out the objective list, controls, optional seed field, the AI-generated hero illustration, and the Begin/Continue buttons.

### 0:50 - 3:40 | 2. Game logic and live demo

Show the welcome screen and then run **Route A** with narration like this:

> A new map is generated from the seed. The HUD shows health, collected shards, turns and the seed. The map is a grid of DOM-built tiles; tokens show the player, items and hazards. Movement uses the arrow keys or WASD. The D-pad and adjacent tiles are the mouse and touch equivalent. The action button changes with context between Take, Attack, Ignite the Beacon and Look around. F triggers that same action.

Continue with the first part of Route A:

> Items are real objects with actions. The blade raises attack from 1 to 2. The shard count and pack update after every action. The journal explains what happened.

After collecting two shards, do the save/reload/continue sequence:

> Locally, Save journey calls a small Node API, which validates the full snapshot and writes it atomically with the fs module. Reloading and choosing Continue restores the whole world, not just the seed. On the public GitHub Pages site there is no Node server, so the same buttons fall back to this browser's localStorage.

Show fullscreen and then finish the route.

> At the Beacon, igniting with all three shards satisfies the win condition. The result dialog shows turns, health and shard count. The game checks win and loss conditions after each mutation, and commands are disabled once the journey is over.

Then run **Route B** more quickly:

> This seed is useful for showing the dangers. A wraith is a monster hazard with two health. Entering its tile applies the hazard immediately. An attack that does not kill it triggers a counterattack. The blade would have killed it in one hit. Entering the mire costs health every time. At zero health the state changes from playing to lost and the defeat dialog appears.

Optionally point out the visible animations during the demo: the bobbing player, hit shake, twinkling item tokens, pulsing heart, glowing current tile, Beacon glow, and the animated hero fog and embers.

### 3:40 - 7:10 | 3. Code structure, file by file

Switch to VS Code and walk through the repository in this order. Keep the file open long enough to show its main export and then move on.

| File or folder | What to say and show |
| --- | --- |
| `package.json` | ESM project (`"type": "module"`), no runtime dependencies, scripts for start, test, lint and the Pages build. |
| `.github/workflows/pages.yml` | On pushes to main/master: install with `npm ci`, run tests, run lint, build the static site, deploy it with GitHub Pages actions. |
| `scripts/build-pages.js` | Copies `public/` to `dist/`, `src/client/` to `dist/js/`, `src/core/` to `dist/core/` and adds `.nojekyll`. This matches the paths the local server exposes. |
| `public/index.html` | Welcome and game screens, semantic sections, no inline styles. Show the id names used by the UI. |
| `public/css/` | Four external files: base, welcome, game and animations. All state styles are classes. Show `animations.css` and one keyframe, such as `player-bob` or `overlay-rise`. |
| `public/assets/` | AI-generated hero plus original SVG terrain tiles and sprites. |
| `src/core/prng.js` | Seed normalisation, Mulberry32, generator-based number stream, `randomInt` and `shuffle`. |
| `src/core/items.js` | `Item` class, catalogue and the `actions` map of arrow functions. Highlight `shardUse` and `herbUse`. |
| `src/core/hazards.js` | `Hazard` class and the mire/wraith definitions. Show how `apply` receives the player and how `takeDamage` works. |
| `src/core/location.js` | One map cell: terrain, description, items, hazards, add/find/remove methods. |
| `src/core/player.js` | Location, inventory, health, attack power, damage/heal methods. |
| `src/core/world.js` | 2D `Location[][]` map, `generate`, navigation, generator iteration, seed determinism and the connectivity check. |
| `src/core/commands.js` | Pure parser that turns synonyms into command objects. |
| `src/core/game.js` | The top-level controller and state machine. Point out `start`, `executeCommand`, `move`, `useItem`, `attack`, `igniteBeacon`, `evaluateEndState` and `toJSON`/`fromJSON`. |
| `src/client/main.js` | The only browser entry point; it creates `GameUI` and calls `init`. |
| `src/client/fullscreen.js` | Fullscreen API wrapper with support detection and a change listener. |
| `src/client/ui.js` | DOM rendering, event listeners, fetch save/continue, localStorage fallback, toasts, command history and focus trap. |
| `src/server/app.js` | Node HTTP server, static serving with path checks, save/load API and request size limit. |
| `src/server/store.js` | `FileGameStore` using `fs/promises`, temporary file + rename, and error handling. |
| `src/server/start.js` | `npm start` entry point. |
| `test/` | 14 Vitest files plus the shared 4 x 4 fixture in `test/helpers.js`. The next section will cover them. |

Then explain the player-command flow with one concrete example. Keep `commands.js`, `game.js` and `ui.js` open:

> For example, pressing W fires a keydown event on the document. `GameUI.handleKeydown` ignores text fields, maps W to north, and calls `Game.move('north')`. `World.neighbor` finds the target `Location`. The method checks bounds and blocked terrain, moves the player, marks the tile visited, records a turn, applies hazards, updates the journal and calls `evaluateEndState`. The UI then re-renders the map, HUD, location, pack and journal from the new state. Typing in the command field follows the same path: `handleCommandSubmit` calls `Game.executeCommand`, `parseCommand` returns a descriptor, and the switch in `executeCommand` dispatches to the same methods. For example, `use ember shard` dispatches to `Game.useItem`, which finds the `Item` and calls its arrow-function action; the shard action calls `igniteBeacon`, and at the Beacon with three shards that sets the win state.

Show the generator relationship too:

> `World.generate` uses the seeded random function for every choice. `randomNumberStream` is an infinite generator built on the same PRNG, and `World` itself implements the iterator protocol through `locationsInReadingOrder`. The tests rely on this iterator when they inspect maps.

End this section by explaining the two hosting modes:

> Locally, the Node server serves the relative URL `api/save` and writes `saves/game-state.json`. On GitHub Pages, there is no API; the same relative URL returns 404, so the UI falls back to localStorage. All page URLs are relative, which is why the same files work under the `/BTH012_a2/` project path.

### 7:10 - 11:20 | 4. Tests and the corresponding code

Open the test files in the order below. This section deliberately starts with the Game tests, as required.

#### 4.1 `test/game.test.js` first (about 1 minute 40 seconds)

Show the shared 4 x 4 fixture in `test/helpers.js`: camp at (3,0), Beacon at (0,3), shards, blade, herbs, mire and wraith at known coordinates.

Then walk through these groups and link each one to code:

1. **Setup and state machine** - `describe('Game setup and state machine')`: starts in `welcome`, rejects commands before `start()`, starts on request, rejects a second start. Show `Game.start`, `ensurePlaying` and the status values.
2. **Movement** - `describe('movement')`: moving north from the camp spends a turn and marks the tile visited; edge and blocked terrain fail without a turn. Show `Game.move` and `World.neighbor`.
3. **Hazards and health** - `describe('hazards and health')`: entering a mire or wraith applies damage; health reaching 0 switches to `lost`; further commands are refused. Show `applyHazards`, `Hazard.apply` and `evaluateEndState`.
4. **Taking items** - `describe('taking items')`: a loose query such as `take shard` works, the item leaves the Location and enters the pack, and the third shard adds a hint. Show `Game.take`.
5. **Using items** - `describe('using items')`: Meadowwort heals and is consumed, full health does not consume it, a shard away from the Beacon fails, and using a shard at the Beacon wins. Show `Game.useItem`, then `items.js` arrow functions, then `igniteBeacon`.
6. **Combat** - `describe('combat')`: no target fails, the wraith takes two unbuffed hits and counterattacks, the blade kills it in one hit, and a counterattack can kill the player. Show `Game.attack`, `Hazard.takeDamage` and `Player.attackPower`.
7. **Ignite and winning** - `describe('igniting the Beacon and winning')`: wrong location, missing shards, success with three shards, and commands refused after a win. Show `checkWinCondition` and `Game.fromJSON`/`toJSON` in the serialisation tests.
8. **Observations, summary and serialisation** - show `describeLocation`, `getStatusSummary`, and at least one test from `Game serialisation`. Explain that the snapshot contains no functions and that arrow-function effects are recreated from the catalogue on load.

#### 4.2 World, generator and supporting classes (about 50 seconds)

- `test/prng.test.js`: same seed gives the same sequence, string and number seeds match, values stay in [0, 1), `randomInt` and `shuffle` are deterministic.
- `test/world.test.js`: show the generation invariants. Point out `assertReachable` and the tests that every walkable cell is reachable, every populated cell is walkable, the special counts are exact, blocked cells are water/cliff, and serialisation restores `Location` instances and monster health. Link these to `World.generate` and the BFS helper.
- `test/items.test.js`, `test/hazards.test.js`, `test/player.test.js`, `test/location.test.js`: one sentence each about validation, action dispatch, healing/consumption, inventory operations and location contents.
- `test/commands.test.js`: parser synonyms, whitespace and case handling, unknown commands.
- Point out the helper's role: rules tests use a deterministic map, so they do not depend on random placement.

#### 4.3 Browser, mocking and persistence tests (about 1 minute 15 seconds)

Open `test/ui.test.js`:

- Show how the real `public/index.html` body is loaded into jsdom, then how each test replaces only the body and calls `new GameUI(...).init()`.
- Show that `fetchImpl` is injected and asserted with `vi.fn()` for save payloads and load responses.
- Show the test **"mocks the global fetch object for the default save transport"** with `vi.stubGlobal('fetch', fetchMock)`. This is the explicit global-object mocking test for the fetch API.
- Show how the Fullscreen API is mocked: `fullscreenElement` is defined on the real document, and `requestFullscreen`/`exitFullscreen` are `vi.fn()` methods. This covers the second Web API.
- Show the keyboard, D-pad, map click, command history, Take/Fight/Use, focus trap, dialog and failure-path tests.
- Show the browser-storage fallback tests: API 404 or a rejected request falls back to `localStorage`; a server save wins over an older browser save; invalid server data is rejected.

Open `test/fullscreen.test.js`: unit tests for support detection, enter/exit, rejected requests, and listener attach/detach using a fake document.

Open `test/server.test.js` and `test/store.test.js`:

- the server is started on an ephemeral port with real `fetch` calls;
- save endpoints validate snapshots and reject bad JSON, bad game states, oversized bodies and wrong methods;
- the store uses temporary directories and injected failing fs objects to test atomic rename and cleanup.

Open `test/static.test.js` and `test/pages.test.js`:

- no inline styles or `<style>` blocks, style code never touches `.style`, all asset URLs are relative, required assets exist, animation names resolve;
- the GitHub Pages build copies the correct layout, keeps relative imports, cleans stale files and the workflow runs tests, lint, build and deploy.

Finish by running:

```bash
npm test
npm run lint
```

Say:

> The final suite has 14 test files and 319 passing tests. Lint reports no errors or warnings. The same commands run in the GitHub Actions workflow before every deployment.

### 11:20 - 12:50 | 5. Challenges and how they were handled

Cover these honestly and concretely:

1. **Map connectivity.** My first generator idea only made sure the quest objects were reachable. That left visible but unreachable pockets of the map. I changed `World.generate` to keep an obstacle only if a BFS still reaches every walkable cell, and added tests over many seeds.
2. **Browser sandbox and persistence.** The assignment asks for Node `fs` persistence, but the browser cannot import `fs`. I built a small local Node server and a `FileGameStore`; later, when preparing the public GitHub Pages version, I had to recognise that static hosting has no API. I made the save URL relative and added a localStorage fallback, while the local server still uses fs. This is a design change from the Part A plan.
3. **Item actions.** The first idea returned a message string, but Meadowwort has to be consumed and an Ember Shard has to trigger the Beacon rule without logging twice. The final action contract has `ok`, `message`, `consume` and `handled`.
4. **DOM integration bugs.** A UI test found that the D-pad handler read `event.currentTarget` (the container) instead of the clicked button, so the buttons did nothing. I switched to `closest('[data-direction]')`. Browser testing also found that the overlay's `overlay--won` class stayed on the hidden dialog after starting a new journey; I now remove those classes when the state is not over.
5. **Accessibility and feel.** The result dialog originally allowed Tab to move to hidden controls behind it; I added a two-button focus trap. The hit animation, reduced-motion handling and mobile layout were also added after reviewing the browser.
6. **GitHub Pages paths.** Absolute `/assets/...` URLs worked on my local server but would break at `username.github.io/BTH012_a2/`. I converted all browser URLs and fetch paths to relative ones and added a build script plus tests that prevent them from returning.

Mention that the design document's changes section records these points, and that the AI-generated hero image was cropped to remove the service mark at its lower edge, with the service credited in `docs/GRAPHICS.md`.

### 12:50 - 14:20 | 6. Learning and reflection

Say something close to this, in your own words:

> The biggest thing I learned was how much testability depends on boundaries. The core classes never touch the DOM or Node APIs, so most of the rules can be tested directly. Only the UI, fullscreen and server layers need jsdom, mocked globals or temporary files. Separating parsing, rules, rendering and persistence made each part much easier to debug.
>
> I also learned that generators are not only for producing values. Making `World` iterable meant tests and rendering code could walk the map without knowing its array layout. Arrow-function actions were another useful lesson: they let an item own its behaviour while the Game supplies the context, and they avoid a growing switch over item names.
>
> GitHub Pages forced me to think about deployment as part of the design, not something added afterwards. Relative URLs, the static build layout, the workflow and the localStorage fallback all came from testing the game as a user would encounter it.
>
> If I did this again, I would plan the GitHub Pages build and its storage fallback from the start, and I would add a browser-level smoke test earlier. I would also spend more time on keyboard focus and screen-reader behaviour for the map grid. The thing that surprised me most was how much clearer a bug becomes when a test reproduces the exact user event rather than calling a method directly.

### 14:20 - 15:00 | Closing and submission links

Show the GitHub repository, the green Actions run and the live Pages game. Say:

> The complete source is in the public repository, and the GitHub Actions workflow tested, linted, built and deployed it. The playable site is **https://123457898.github.io/BTH012_a2/**. The final commit URL is the latest commit on the repository's `master` branch, shown on screen. Locally, the game runs with `npm start`, and the Node version uses the fs save API shown earlier. Thank you for watching.

## If the recording runs long

The 15-minute version is inside the 10-20 minute requirement. If you are running over 18 minutes, shorten in this order:

1. Show one representative test per test file instead of two or three in section 4.
2. Shorten the Route B wraith sequence to only the wraith fight (skip the mire/defeat bounce), while still naming the mire and defeat tests.
3. In section 3, group the supporting classes (`location`, `player`, `commands`) into one screen rather than opening each one.

Never remove the live demo, the Game tests, the fetch/fullscreen mock discussion, or the reflection: those are the clearest evidence for the rubric.

## Recording checklist

- [ ] First line includes your **name** and **course code**.
- [ ] Game name, goal and controls are clear.
- [ ] Route A reaches the 24-turn victory after a save/reload/continue and a fullscreen toggle.
- [ ] Route B shows wraith combat, mire damage and the defeat dialog.
- [ ] Walkthrough covers every file group in section 3.
- [ ] Tests start with `test/game.test.js`, then move to the other files.
- [ ] At least one `vi.fn` fetch test and the `vi.stubGlobal('fetch', ...)` test are shown.
- [ ] The Fullscreen API mock is shown.
- [ ] The GitHub Pages build and workflow are shown.
- [ ] Challenges include at least one change from the Part A design.
- [ ] Reflection is in your own words and mentions something you would do differently.
- [ ] Live GitHub Pages URL and final commit URL are shown at the end.
- [ ] `npm test` shows 14 files and 319 tests passing; `npm run lint` is clean.
- [ ] Audio is clear and the recording is between 10 and 20 minutes at normal speed.
