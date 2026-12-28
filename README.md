# DeskCraft Planner

A 3D desk-setup daily planner. Finish your tasks, build scale-model cars part by part, and show them off on your trophy shelf.

**Live:** https://garvvchaudhary.github.io/DeskCraft_Planner/

## Run it

```
npm install
npm run dev
```

Then open http://localhost:5173. Everything is saved in your browser (localStorage + IndexedDB for the 360° photo). Use **More → Export backup** to keep a copy.

## How the car builder works

- **Daily mode:** finish 50% of today's tasks (you can change this in More) → the next part of the car is fitted for free. One free part per day, 9 parts per car.
- **Lego mode:** spend credits to buy any part in any order (Garage tab).
- A finished car goes on the shelf above your desk, you get a +50 bonus, and the next model starts.

Credits: tasks earn by priority (Schedule 20, Do now 15, Delegate 8, Later 5, Big 3 +5). Habits +5, focus +10 per 25 min, bucket list item +100.

## Features

- **Today:** a dated masthead, the big three, a road that your car drives along as you finish tasks, quick add with plain-text shortcuts (below), list / hours / priority-matrix views, repeating tasks, carry-over of yesterday's leftovers, a focus dial and an end-of-day reflection.
- **Year:** asks what you want next year to look like, then holds a few goals with progress bars; "Step today" turns any goal into a task.
- **Daily log (on Today):** water glasses, sleep with a 7-night chart, reading pages, "days without" counters and a one-line-a-day journal that shows what you wrote a week, a month and a year ago.
- **Focus timer:** a mini timer at the top right on every page, a live countdown in the browser tab, and a pop-out window that floats over other tabs (Chrome and Edge).
- **Hover cards:** hover any heatmap day, habit dot, car part or the Today road to see that day's numbers.
- **Habits:** 14-day chains, streaks, best streak, streak freezes (earn one every 7 days).
- **Numbers:** headline figures, notes on what the numbers say, tasks per day, done rate against the unlock line, a 17-week heatmap, category, priority, hour, weekday, focus, mood and habit figures, and a table view.
- **Someday (bucket list):** ticket cards with steps, target dates, "To today" for any step, and a stamp when it's done.
- **Rooms:** Productive Workspace (oak slats, daylight window, bookcase), Gaming Battlestation (RGB, glass-panel PC, triple screens) and Minimal Zen Studio (shoji light, olive tree); a decor shop.
- **Room lighting:** follows the clock (day from 6:00, night from 18:00) or can be fixed to day or night.
- **Camera:** desk, build bay, shelf, a cinematic tour, 360° look-around, and your own 360° room photo.

### Quick-add shortcuts

`Write the report #work !1 @14:00 for 90m * daily`

| Shortcut | Meaning |
|---|---|
| `#work`, `#health` … | category |
| `!1` – `!4` | priority: do now, schedule, delegate, later |
| `@14:00`, `@9am` | start time |
| `30m`, `for 1.5h` | length |
| `*` | one of the big three |
| `daily`, `weekdays`, `weekly` | repeat |

## How it's made

- 3D: three.js with procedural PBR textures (wood, plaster, fabric, concrete), soft shadows, reflections captured from the room itself, and bloom on lights. The cars are lofted bodies with modelled wheels, brakes, engine and interior.
- Motion: GSAP (letter-by-letter headlines, scroll-triggered reveals, counters, the page slide) and Lenis smooth scrolling.
- Type: Fraunces, IBM Plex Sans and IBM Plex Mono, bundled locally.
- `tools/carlab.html` is a dev-only studio for checking the car models (`npm run dev`, then open `/tools/carlab.html?m=gt`).

## Extending

- New decor: add an entry to `DECOR` in `src/scene/decor.js` (id, cost, position, `build()`).
- New room: add a builder in `src/scene/rooms.js` and an entry in `ROOMS` in `src/data.js`.
- New car: add a definition to `DEF` in `src/scene/cars.js` and an entry in `CAR_MODELS`.
