---
name: pinnacle-map-roads
description: How Pinnacle's world map progression works (each map one road of six stops in a fixed order, the team's jeep, the stop cards) and how to lay, move or check a road on a map painting (js/data/roads.js, art/tools/mapgrid.py, the road tests). Use when a road, a stop, a card or the jeep looks wrong, or a map or mountain is added or moved.
---

# Map roads and progression

Redesigned 2026-12-05 (the forked trails it replaced kept drawing wrong connections). One source of truth each:

- **Order** (rules): `MAPS[].order` in `js/data/content.js`, six mountain ids; the last is the map's summit. Each
  mountain's numbers (`step`, difficulty) come from its place in this order.
- **Where the team is**: `js/rules/progress.js`, from `t.stats.peaks` alone (nothing else is stored). `progress(t, mi)`
  gives `{order, pos, at, next, done, open}`: `pos` the furthest stop climbed (-1 at the camp), `next` the one after it.
  `stopState(t, id)`: done / next / open (behind the team, never climbed: old forked saves) / locked. `isOpen`,
  `mapDone`, `mapOpen`, `currentMap` live here too. `setAllOpen(true)` opens everything: test.html's "Open every map"
  switch (the game's `?allmaps` flag, test mode only).
- **Where the road runs**: `js/data/roads.js`, per map and shape (`wide`, `tall`): `camp` (the painted camp's fire),
  optional `start` (where the road leaves it; on tall paintings above the phone's bottom controls), and per stop `pin`
  (its card on the mountain) and `at` (where the jeep parks), with optional `via` waypoints on the way to it.
- **The road itself**: `js/rules/road.js` `roadOf(mi, shape)`: one centripetal Catmull-Rom curve through camp, vias
  and stops, cut into one leg per stop. `drive(road, from, to)` is the path the jeep drives, the same points. `checkRoad`
  says what's wrong (order, gaps, ends not at stops, outside the painting, stops too close, legs crossing).
- **Drawing**: `js/ui/map-road.js` (the road behind, the dashed leg to the next stop with a ring at its end, nothing
  further on; the jeep, drawn in code with the two climbers' map sprites riding; its drive when the team has moved
  since this device last saw the map, key `mapseen.<code>.<mi>`), `js/ui/map-pins.js` (the cards), `css/map-stops.css`.

## Laying or moving a road

1. `python3 art/tools/mapgrid.py <map> <wide|tall> [x0 y0 x1 y1]` → `qa-out/grid_<map>_<shape>.png`: the painting with a
   grid in painting pixels, the road as the game draws it (yellow), the stops numbered (cyan) and the pins (orange). It
   prints any road problem.
2. Edit `js/data/roads.js`. Keep the jeep's stops on open ground near their mountain's foot, the road on painted paths
   where it can, never back across itself; on tall paintings keep `at` and `start` above y ≈ 565 (the phone's controls).
3. `node test/rules.test.js` checks every road; then look at it in the game (pinnacle-qa: the map at phone and desktop).

No asset is involved: a road change is a code change (raise `window.V`).
