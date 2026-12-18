---
name: pinnacle-map-roads
description: How Pinnacle's world map progression works (each map one road of stops in a fixed order, the team's jeep, the stop cards) and how to lay, move or check a road on a map painting (art/maps/road-knots.json, art/tools/roadtrace.py, js/data/roads.js, the road tests). Use when a road, a stop, a card or the jeep looks wrong, or a map or mountain is added or moved.
---

# Map roads and progression

**Since 2026-12-18 the map screen no longer draws the painted road or the jeep** (the owner: "zoom in on the map, forget
the jeep"). It is a close-up card (js/ui/summit-map.js), its stops placed in `js/data/summit-maps.js`. The order and
progression below still hold; `roads.js`, `road-paths.js` and `js/rules/road.js` are kept for their tests only.

**For now the map shows the cards only, no trail between them** (the owner, 2026-12-18: simpler to design maps this
way): `TRAIL = false` in js/ui/summit-map-draw.js. Each card stands just above its summit, centred on it, the peak showing
under it (the owner, 2026-12-18): a stop's point in `SUMMIT_MAPS` is the tip of its peak, found on the painting
zoomed in. The camera (js/ui/summit-map-fit.js `framing`) picks the scale and the part shown so every card fits
there, clear of the title, stars, gear, Back and arrow and of each other, drawing sky on above the painting where a
high summit needs room; near a screen side a card slides in, still above its summit. Clouds drift only on bands that
cross no summit (`cloudLanes`). A new map needs only its summit points; check it with `ALL=1 mapshot.js` at phone
and desktop. Every stop is a real
mountain (Fernhill, no mountain, was taken out on 2026-12-18; Greenvale has four). If the trail is turned back on, this
rule holds:

**The trail and cards rule (the owner, 2026-12-18; for every map, now and future):** a dotted or beaded trail always
leads up to the stop's card and goes on from that card to the next one, entering every card at the same place (its
middle). Nothing stands beside a card (no extra star or round mark; the next stop's flag and a padlock sit inside the
card before the name). How the summit card does it: each card is centred on its mountain top in `SUMMIT_MAPS` (moved off
it a little only to avoid another card, `placeStops`), and `js/ui/summit-map-draw.js` routes the trail through the
middle of each card where it ended up (`SMD.cover(rects, mids, SM)`); beads under a card are not drawn or ticked.
Beads: all one size (17-21 CSS px), about 1.7 beads apart. When placing stops for a new map, pick mountain tops far
enough apart for a ~120x60 px card each, and check with `ALL=1 node tools/qa/mapshot.js <out> <map index>`.

Redesigned 2026-12-05 (the forked trails it replaced kept drawing wrong connections). One source of truth each:

- **Order** (rules): `MAPS[].order` in `js/data/content.js`, the mountain ids (six; Greenvale five, as Mossback became
  its starting camp on 2026-12-12); the last is the map's summit. Each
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
  high top-down, 64 px; kept as `art/maps/src/jeep-64.png`, and `python3 art/tools/jeepsmall.py 40` scales it to the
  40 px sheet the game draws, as 64 px was far too big on the paintings): 8 rows (south, then clockwise: SE, E, NE, N, NW, W, SW) x 9 frames (0 parked, 1-8 a drive
  cycle). The jeep is the map's only "you are here" (owner, 2026-12-08). Since 2026-12-12 (owner) it rests where the team
  last was: by the camp (the road's `start`) on a map not climbed yet, then at the foot of the last stop cleared (the
  summit once the map is done). A tap on the next stop's card (`roadGo`, from js/ui/map-panel.js) drives it there and
  opens the card when it has parked; so every map's first drive is camp to first mountain, then mountain to mountain.
  The next stop's card has no flag, arrow or ring, just a notch up at its peak, and stays shown while the jeep drives
  to it. It drives at a steady speed along the road (cosine ease in and out, `profile`/`covered`), faces its way
  (smoothed through bends), leans out of bends, bounces, throws dust and settles on its springs when it stops. Key
  `mapseen.<code>.<mi>` is where it last parked on this device: if the team moved on elsewhere (the partner's tap, the
  TV), it catches up the next time the map is uncovered, the next card hidden until it stops. The cards: `js/ui/map-pins.js`, `css/map-stops.css`.

## Laying or moving a road

The owner's rule (2026-12-06): the jeep drives only where a real road could be: never over a mountain, a cliff, water
or lava. Each stop's jeep parks at the foot of its mountain (the card stays on the peak), and the road between stops
is a road painted in the picture: the artist's own paths where they exist, and where they don't, a track that
`art/tools/roadpaint.py` paints into the picture in its path colours, with a plank bridge over water or lava.

- `art/maps/src/<map>-<shape>.png`: the paintings as the artist made them. **Never edit `assets/maps/<map>-<shape>.png`
  by hand**: roadtrace.py makes it from the source plus the road. A new painting goes into `art/maps/src/`.
- `art/maps/road-knots.json`, per painting (`"<map>|<wide|tall>"`): `start` (by the camp) and per stop, in the map's
  order, the knots from the stop before to where the jeep parks (the last). Options:
  - `"route": true`: the road is the cheapest way over the whole picture by `roadpaint.cost_map`: a painted path costs
    1, open ground 3, dark woods 10, water/lava 60 (so it crosses where narrowest, on a bridge), and the hand-drawn
    `"nogo"` polygons (mountains, cliffs, mesas: `[[x, y], ...]`) 400, so it never goes there. Usually one knot per stop
    (where it parks) is enough; add one to pick a way (e.g. not past the next stop and back).
  - `"dirt"` (`[[r, g, b], ...]` + `"tol"`): the painting's path colours where they aren't the default tan;
    `false` where they can't be picked out (then knots are joined straight: aurora tall follows its painted snow road).
  - `"water"`: the water's colours where blue snow or night would pass for water (frost, aurora); `"hazards":
    ["lava"]` on ember.
  - `"paint": {"core", "shade"}`: paint the road in (the path's colour and its darker edge). Without it the
    painting is copied unchanged (the road must already be painted there).
  - `"lift"`: the jeep waits where the road first climbs above that y: on wide paintings clear of the desktop map
    card (288), on tall ones clear of the phone's controls (552; ember 568, aurora 562, whose first mountains are low).
    The jeep now waits there until the first tap, so it must be in view: check each map at 390x844.
- `python3 art/tools/roadtrace.py <map> <shape>` (no arguments: all twelve) traces, smooths (the same curve as
  js/rules/road.js), paints, writes js/data/road-paths.js and prints per leg how much is on a path the artist painted
  and how much crosses water/lava. Then `node test/rules.test.js`, and look at it in the game (pinnacle-qa: the map at
  phone and desktop, and a drive).
- To see a painting with its nogo outlines and knots, draw them over the picture (the scratch viewer used in the 2026-12-06
  work did this with PIL in a few lines); `art/tools/mapgrid.py` shows the road the game drives.

A road change changes js/data/road-paths.js (raise `window.V`) and the paintings in assets/maps (raise `window.AV` and
`?art=`). A new jeep sheet is an asset too.
