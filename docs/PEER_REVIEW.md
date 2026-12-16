# Peer Review Form - Part A Design

This form is for the reviewer of Emberfall's design and implementation. It is intentionally blank; the repository does not claim that a review has already been completed.

**Reviewer name:** ____________________  
**Reviewer role / group:** ____________________  
**Date:** ____________________  
**Build reviewed (commit or folder):** ____________________  

## How to review

1. Read [PART_A_DESIGN.md](PART_A_DESIGN.md) sections 1-10 first.
2. Skim the implemented files listed in the traceability tables.
3. Run the project if possible:
   ```bash
   npm install
   npm test
   npm run lint
   npm start
   ```
4. Open <http://127.0.0.1:4173>, start seed `2025`, and try a short route (the script in [PART_B_WALKTHROUGH.md](PART_B_WALKTHROUGH.md) gives a full route).
5. Fill in each section and add concrete file/method references where something could improve.

## 1. Design clarity

| Question | Yes / No / Partial | Comment |
| --- | --- | --- |
| Is the game goal and turn structure explained clearly? | | |
| Is the role of each required class obvious? | | |
| Are the public methods and their responsibilities understandable without reading the implementation? | | |
| Are win and loss conditions unambiguous? | | |
| Is the random map algorithm described precisely enough to reimplement? | | |
| Is the save/load boundary explained and justified? | | |
| Are the planned tests tied to the classes and risks? | | |

## 2. Requirement coverage

Tick when the submission provides enough evidence.

- [ ] Welcome screen and game screen are designed.
- [ ] The map is described as a 2D array of locations built with the DOM.
- [ ] Windowed/fullscreen switching is covered.
- [ ] Keyboard controls are covered.
- [ ] Touch or pointer controls are covered.
- [ ] Graphics are included and their source is described.
- [ ] CSS is external and inline styles are forbidden.
- [ ] At least three CSS animations are used.
- [ ] `Game` class controls state and flow.
- [ ] `World` class generates the map.
- [ ] `Location` class holds items and hazards.
- [ ] `Item` class has arrow-function actions.
- [ ] `Hazard` class applies its effect on arrival.
- [ ] `Player` class stores location, inventory and health.
- [ ] Commands, state updates and win/loss checks are planned.
- [ ] Automated Vitest tests are planned for each class.
- [ ] Web API code is tested with mocks.
- [ ] Test-first workflow and linting are addressed.
- [ ] The optional generator map is addressed.
- [ ] The optional fs persistence is addressed.
- [ ] Advanced gameplay (puzzle/combat/items) is addressed.

## 3. Architecture and code quality

| Question | Observation |
| --- | --- |
| Is the core independent from the DOM, or are browser concerns mixed in? | |
| Are the classes small enough to understand and test? | |
| Is state changed in one obvious place per rule? | |
| Are expected player errors handled as messages rather than crashes? | |
| Are file formats and validation rules documented? | |
| Is the client separate from the server boundary? | |
| Are relative URLs and the static GitHub Pages build considered? | |
| Are naming, modules and linting consistent? | |

Specific strengths:

- 
- 

## 4. Test review

| Question | Observation |
| --- | --- |
| Is every required class covered by direct tests? | |
| Are win, loss and invalid-input paths tested? | |
| Are generator invariants tested over more than one seed? | |
| Is the UI tested with a real DOM (jsdom), not only pure functions? | |
| Are `fetch`, Fullscreen API and filesystem behaviour mocked or isolated? | |
| Are tests deterministic and independent of each other? | |
| Is the test suite fast enough for a normal development loop? | |

Tests or gaps I would add first:

- 
- 

## 5. Risks and edge cases

Check any that deserve discussion, and note the closest test or reason it is acceptable.

- [ ] Seed 0 or very large seeds.
- [ ] A 4 x 4 or a very narrow map.
- [ ] Blocking a tile could make an item unreachable.
- [ ] Re-entering a mire or wraith tile.
- [ ] A wraith counterattack that kills the player.
- [ ] Taking or using an item that has already been removed.
- [ ] Igniting with fewer than three shards.
- [ ] Loading a corrupt, old-version or impossible save.
- [ ] Two saves or a failure during a save.
- [ ] Browser without the Fullscreen API.
- [ ] User typing in the command field while pressing movement keys.
- [ ] Mobile width and touch targets.
- [ ] Reduced-motion preference.

Additional risk or edge case:

- 

## 6. Open questions for the author

1. 
2. 
3. 

## 7. Action items

| # | Action | Severity | Owner | Status |
| --- | --- | --- | --- | --- |
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

## 8. Recommendation

- [ ] Accept as is.
- [ ] Accept with minor changes (listed above).
- [ ] Revise and re-review before submission.

Overall comment:

> 

**Reviewer signature:** ____________________
