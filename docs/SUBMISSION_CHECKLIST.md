# Assignment 2 Submission Checklist

This file turns the Canvas/GitHub instructions into a concrete checklist for this project. The code, tests, documentation and GitHub Pages workflow are prepared. Publishing the repository and recording the video require the student's own GitHub login and voice.

## Already prepared in this project

- Complete game under `public/`, `src/core/`, `src/client/` and `src/server/`.
- 14 Vitest files with **319 passing tests** and a clean `npm run lint`.
- `scripts/build-pages.js` for the static site and `.github/workflows/pages.yml` for automatic deployment.
- Relative browser URLs and a `localStorage` save fallback so the game works at a GitHub Pages project URL.
- Local git repository on branch `master` with a clean committed history.
- Design specification, graphics provenance, recording script and peer-review form under `docs/`.
- A `README.md` with local run, test and publish instructions.

## 1. Publish the repository on GitHub

1. On GitHub create a new **public** repository named `BTH012_a2`. Leave it empty: do not add a README, licence or `.gitignore`.
2. Open a terminal in this project folder (`bth012-a2`) and run:
   ```bash
   git remote add origin https://github.com/<your-github-username>/BTH012_a2.git
   git push -u origin master
   ```
   If you prefer the branch name `main`, run `git branch -M main` before pushing, then `git push -u origin main`. The workflow listens for both names.
3. If Git asks for credentials, sign in with a GitHub account that has write access to the new repository.
4. Open the repository on GitHub and confirm that the code and `.github/workflows/pages.yml` are visible.

## 2. Enable GitHub Pages

1. In the repository open **Settings -> Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**. This workflow deploys an artifact; do not choose "Deploy from a branch".
3. Open the **Actions** tab and wait for **Deploy Emberfall to GitHub Pages** to finish. If the workflow failed at the Pages step before Pages was enabled, re-run the workflow after enabling Pages.
4. The deployed site URL is:
   ```text
   https://<your-github-username>.github.io/BTH012_a2/
   ```
5. Open the deployed URL and check:
   - the welcome screen and hero image load;
   - seed `2025` can be played to victory;
   - **Save journey** reports "saved in this browser" and **Continue a saved journey** restores after a reload;
   - the browser console has no uncaught errors.

## 3. Find the final commit URL

1. On GitHub open the repository's **Commits** page.
2. Copy the URL of the latest commit (the long commit link, not just the short hash).
3. Keep this URL for the Canvas submission.

## 4. Record the 10-20 minute video

Follow [PART_B_WALKTHROUGH.md](PART_B_WALKTHROUGH.md) for the full timed script and the two demo routes.

Before recording:

- [ ] `npm ci`, `npm test` and `npm run lint` all pass.
- [ ] `npm start` is running and <http://127.0.0.1:4173> works.
- [ ] The GitHub repository, Actions run and live Pages URL are open in browser tabs.
- [ ] VS Code is open with the project loaded.
- [ ] Microphone is tested with a short recording and the audio is clear.
- [ ] The recorder is Canvas Studio or another screen recorder, and the final video will be 10-20 minutes at normal speed.

During recording, cover in this order:

- [ ] Introduction with your **name** and **course code**; game name and goal.
- [ ] Game logic and live demo, including movement, items, hazards/combat, win, loss, fullscreen, save and continue, D-pad/map click and keyboard controls.
- [ ] Code structure, **file by file**, including how a command is handled and how an item action works.
- [ ] Tests and code, **starting with the Game tests**, then the other test files and the mocked Web APIs.
- [ ] Challenges and design changes.
- [ ] Learning and reflection.
- [ ] Live GitHub Pages URL and final commit URL at the end.

Keep the Canvas Studio recording below any file-size limit it shows; lower frame rate/resolution before lowering audio quality.

## 5. Submit in Canvas

Submit all three items requested by the assignment:

- [ ] The video recording.
- [ ] The final commit URL from GitHub.
- [ ] The playable GitHub Pages URL.

Re-submit the new commit URL if you push changes that you want graded.

## Rubric evidence map

| Rubric area | Where to show it | Main evidence |
| --- | --- | --- |
| HTML5/DOM structure and screens (15) | Live demo; `public/index.html`; `ui.js` render methods | Welcome, game, map tiles, panels, result dialog, fullscreen |
| Player controls and commands (15) | Live demo; command flow in section 3 of the video | Keyboard, D-pad, map click, form commands, Take/Attack/Use, `commands.js`, `Game.executeCommand` |
| Game graphics (5) | Welcome and game screen | AI hero, 8 SVG terrain tiles, 6 sprites, HUD/tokens |
| Coding standards (10) | Terminal | `npm run lint` clean |
| Unit tests for game functionality (10) | Test section of video | `test/game.test.js`, `world.test.js`, `items.test.js`, `hazards.test.js`, `player.test.js`, `location.test.js`, `commands.test.js` |
| Unit tests mocking global objects (10) | Test section of video | `vi.fn` fetch, `vi.stubGlobal('fetch', ...)`, mocked Fullscreen API, jsdom localStorage, fake fs |
| CSS styling (20) | CSS files and live UI | Four external stylesheets, no inline styles, responsive layout, reduced motion |
| CSS animations (5) | Welcome/game screen; `animations.css` | 20 `@keyframes` animations and static-animation test |
| Extra credit - gameplay (10) | Live demo and demo seed 71 | Shard/Beacon puzzle, wraith combat, mire, blade, herbs, random maps |
| Extra credit - graphics (10) | Welcome and game screens; `GRAPHICS.md` | AI hero + original SVG art, layered CSS visuals |
| JavaScript classes (5) | Code walkthrough | `Game`, `World`, `Location`, `Item`, `Hazard`, `Player`, `FullscreenController`, `FileGameStore` |
| ES6 modules (5) | Project structure | `"type": "module"`, import/export across core/client/server/tests |
| Iterators/generators (5) | `prng.js` and `world.js` | `randomNumberStream`, `*locationsInReadingOrder`, `[Symbol.iterator]` |
| Arrow functions and closures (5) | `items.js`, `ui.js` | Arrow actions closing over `game`/`player`, arrow event handlers, injected callbacks |
| GitHub repository and playable Pages URL | Publish checklist above | Public repo, Actions deployment, Pages URL |
| Video demonstration (30) | Video | 10-20 minute recording following `PART_B_WALKTHROUGH.md` |

## Final pre-flight check

- [ ] Repository is public and the final commit is pushed.
- [ ] GitHub Actions run is green.
- [ ] `https://<your-github-username>.github.io/BTH012_a2/` is playable.
- [ ] Video is 10-20 minutes, clear, and follows the required order.
- [ ] Video URL/recording, commit URL and Pages URL are ready for Canvas.
