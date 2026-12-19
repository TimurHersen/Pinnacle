import { RM } from "../scene/state.js";
/* ---------- one way for every window to come and go (redesign T18, the owner's yes on 2026-12-19) ----------
   A window rises 12 px and fades in over 240 ms, and leaves sinking and fading out over 180 ms (leaving is quicker
   than arriving), its dimmed veil fading with it: each window's own sheet (the windows' motion rules, merged there in T22) and css/motion.css, from the motion system's tokens. This is the
   leaving half for windows that are taken away by code: the class "out" plays the exit, then `done` takes the window
   away once it can no longer be seen. With reduced motion it goes at once. */
export const SHEET_OUT = 180;
export function sheetOut(el, done) {
  if (!el || el.hidden || RM.matches) return done();
  if (el.classList.contains("out")) return;
  el.classList.add("out");
  setTimeout(() => {
    el.classList.remove("out");
    done();
  }, SHEET_OUT);
}
