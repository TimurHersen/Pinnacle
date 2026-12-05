import { MAPS, MOUNTAINS } from "../data/content.js";
/* ============================== PROGRESS ON THE MAPS ==============================
   The one place that says where a team is. Each map is one road of six stops in a fixed order (MAPS[].order); the
   team's place on it is the furthest stop it has climbed (t.stats.peaks), and only that is stored: everything else
   follows from it. The next stop is the one after it. Stops behind it are open to climb again (or for the first time,
   for a team that skipped one under the old forked trails); stops beyond the next are locked. Climbing the last stop,
   the map's summit, completes the map and opens the next one. The map's cards, its road and the jeep all read this,
   so they can never disagree. */
export const climbed = (t, id) => !!(t.stats?.peaks || {})[id];
export const mapDone = (t, mi) => climbed(t, MAPS[mi].order[MAPS[mi].order.length - 1]);
/* Every map and mountain open whatever the team has climbed, for trying the later maps: off in the game (the owner's
   choice, 2026-12-05), and turned on from test.html's "Open every map" switch. */
let ALL_OPEN = false;
export function setAllOpen(on) {
  ALL_OPEN = !!on;
}
export const allOpen = () => ALL_OPEN;
// (a map is reached once the one before is done; one a team has climbed on already stays reached)
const mapReached = (t, mi) => mi === 0 || mapDone(t, mi - 1) || MAPS[mi].order.some(k => climbed(t, k));
export const mapOpen = (t, mi) => ALL_OPEN || mapReached(t, mi);
/* where the team is on map mi: pos is the index of the furthest stop climbed (-1: still at the camp), at that stop's
   id (null at the camp), next the stop to climb next (null once the map is done, or while it is locked), done
   whether its summit is climbed, open whether it is reached */
export function progress(t, mi) {
  const order = MAPS[mi].order,
    open = mapOpen(t, mi);
  let pos = -1;
  order.forEach((k, i) => {
    if (climbed(t, k)) pos = i;
  });
  const done = pos === order.length - 1;
  return { order, pos, at: pos >= 0 ? order[pos] : null, next: open && !done ? order[pos + 1] : null, done, open };
}
/* one stop's state: "done" (climbed), "next" (the one to climb now), "open" (behind the team, not climbed) or
   "locked" (further along, or on a map not reached) */
export function stopState(t, id) {
  const m = MOUNTAINS[id];
  if (!m) return "locked";
  if (climbed(t, id)) return "done";
  const P = progress(t, m.map),
    i = P.order.indexOf(id);
  if (!P.open) return "locked";
  if (i === P.pos + 1) return "next";
  return i < P.pos || ALL_OPEN ? "open" : "locked";
}
export const isOpen = (t, id) => !!MOUNTAINS[id] && stopState(t, id) !== "locked";
// the map the team is on now: the furthest one its climbs have reached
export const currentMap = t => {
  let mi = 0;
  while (mi < MAPS.length - 1 && mapReached(t, mi + 1)) mi++;
  return mi;
};
