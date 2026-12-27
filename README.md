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

- **Today:** Big 3 priorities, time blocks, Eisenhower matrix, repeating tasks, carry over unfinished tasks, focus timer, daily reflection (mood, wins, gratitude, intention).
- **Habits:** 7-day grid, streaks, best streak, streak freezes (earn one every 7 days).
- **Stats:** KPIs, tasks per day, completion vs target, 17-week heatmap, by category and priority, productive hours, weekday averages, focus, mood, habit consistency, automatic insights, table view.
- **Bucket list:** categories, target dates, step checklists, "+ Today" turns a step into a task, achievements.
- **Rooms:** Productive Workspace, Gaming Battlestation, Minimal Zen Studio; decor shop.
- **Camera:** desk, build bay, shelf, cinematic room tour, 360° look-around, and you can upload a real 360° photo of your own room.

## Extending

- New decor: add an entry to `DECOR` in `src/scene/decor.js` (id, cost, position, `build()`).
- New room: add a builder in `src/scene/rooms.js` and an entry in `ROOMS` in `src/data.js`.
- New car: add geometry to `GEO` in `src/scene/cars.js` and an entry in `CAR_MODELS`.
