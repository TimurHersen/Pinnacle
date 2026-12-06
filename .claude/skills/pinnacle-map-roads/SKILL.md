---
name: pinnacle-map-roads
description: How Pinnacle's world map progression works (each map one road of six stops in a fixed order, the team's jeep, the stop cards) and how to lay, move or check a road on a map painting (art/maps/road-knots.json, art/tools/roadtrace.py, js/data/roads.js, the road tests). Use when a road, a stop, a card or the jeep looks wrong, or a map or mountain is added or moved.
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
- **Where the road runs**: along the paths painted in each picture. `art/maps/road-knots.json` holds, per painting
  (`"<map>|<wide|tall>"`), a few hand-placed knots per leg; `art/tools/roadtrace.py` snaps them onto the painted path
  and follows it between them, writing `js/data/road-paths.js` (`ROAD_PATHS`: `start` and, per stop, the leg's points,
  the last where the jeep parks). Never edit road-paths.js by hand. `js/data/roads.js` keeps only what's hand-placed:
  `camp` (the painted fire, for the "Camp" label) and per stop `pin` (its card on the mountain).
- **The road itself**: `js/rules/road.js` `roadOf(mi, shape)`: a centripetal Catmull-Rom curve through the traced
  points, one leg per stop. `drive(road, from, to)` is what the jeep drives. `checkRoad` says what's wrong (order,
  gaps, ends not at stops, outside the painting, stops closer than 24 px). Legs may overlap: painted paths fork, and the
  jeep sometimes drives back along a spur.
- **Drawing**: `js/ui/map-road.js`. Nothing is drawn over the road (the owner's call, 2026-12-06: the painted paths are
  the road). The jeep is `assets/maps/jeep.png`, made with PixelLab (object 7dcb8125-7112-45ba-9f4f-1fe9a9ffacb0,
  high top-down, 64 px): 8 rows (south, then clockwise: SE, E, NE, N, NW, W, SW) x 9 frames (0 parked, 1-8 a drive
  cycle). It faces its direction of travel (smoothed through bends), cycles frames with distance driven, throws dust,
  and parks facing the way on, with a ring on the ground at the next stop. It drives when the team has moved since this
  device last saw the map (key `mapseen.<code>.<mi>`). The cards: `js/ui/map-pins.js`, `css/map-stops.css`.

## Laying or moving a road

1. Look at the painting zoomed with a grid: `art/tools/mapgrid.py <map> <wide|tall> [x0 y0 x1 y1]` →
   `qa-out/grid_<map>_<shape>.png` (the road as the game drives it in yellow, stops cyan, pins orange; prints problems).
2. Edit the painting's knots in `art/maps/road-knots.json`: per stop, in the map's order, the knots from the stop
   before to where the jeep parks (the last). A knot only has to sit on the right painted path, every 20-60 px and at
   each fork. Per painting: `"dirt"` names the path's colours (`[[r,g,b], ...]` with `"tol"`) where they aren't the
   default tan (canyon, frost, ember); `false` where the paths can't be picked out by colour (snow): then lay knots
   densely and they are joined straight. A knot `[x, y, 0]` is reached straight even where the dirt is followed (a
   meadow or ford with no painted path). `"lift"` (wide paintings): the jeep waits where the road first climbs above
   that y, clear of the desktop's map card; on tall paintings keep `start` above y ≈ 588 (the phone's controls).
3. `python3 art/tools/roadtrace.py <map> <shape>` (no arguments: all twelve), then `node test/rules.test.js`, then look
   at it in the game (pinnacle-qa: the map at phone and desktop).

A road change changes js/data/road-paths.js: raise `window.V`. A new jeep sheet is an asset: raise `window.AV` and `?art=`.
Known compromises (2026-12-06): wide paintings have gaps in their painted paths, crossed straight (Greenvale's lake
shore, Jade's ford below the falls, Ember's one short lava ford below Obsidian); the art session could paint links in.
