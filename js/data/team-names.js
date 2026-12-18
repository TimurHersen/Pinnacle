import { tt } from "../core/i18n.js";
/* Names offered for a new rope team (redesign T06): the New expedition field comes filled with one, so making a
   team needs no typing; ↻ offers another. Shown in the player's language, kept as typed once the team is made. */
const NAMES = [
  "Pine Rope",
  "Summit Seekers",
  "Ridge Runners",
  "Cloud Walkers",
  "Granite Pair",
  "Eagle Rope",
  "Snow Lions",
  "Starlight Climbers"
];
export function suggestTeamName(prev) {
  const all = NAMES.map(n => tt(n)).filter(n => n !== prev);
  return all[Math.floor(Math.random() * all.length)];
}
