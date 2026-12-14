/* In-between poses (the owner's animation brief, 2026-12-14; ANIMATION_BIBLE.md §4): the climbers' looping clips
   jumped between too few poses (the climb changed ~42% of the figure from one frame to the next, the walk ~68%), so
   PixelLab drew real in-between poses between every pair of neighbouring frames, in the climber's own pixels
   (art/tools/inbetween.py: three per pair, a quarter, half and three quarters of the way). They sit beside each clip
   as "<clip>x": frame k*3+j (j 0..2) lies between the clip's frames k and k+1, the last pair looping back to frame 0.
   The original frames keep their numbers, so everything measured on them (the rope's tie, the clothing layers, the
   rests after the climb) still holds; an in-between's own measurements are taken from its pixels or eased between
   its two neighbours.

   USE says how many of the three a step plays: 1 is the halfway pose (twice the poses), 3 all of them (four times).
   A clip whose in-betweens haven't loaded for a climber simply plays its own frames. */
export const USE = { climb: 3, walk: 1, cheer: 1 };
const PICK = { 1: [1], 3: [0, 1, 2] };
// the clip's own frame counts (kept here, not read from climber-art.js, so the two files don't import each other)
const N = { climb: 12, walk: 6, idle: 4, cheer: 8, mantle: 9 };
// clips played once: their in-betweens stop at the last frame (no pair back to the first); the pull-up over a ledge
// draws them itself (js/scene/rig-draw.js), from how far it is between two of its frames
const OPEN = {}; // (mantle: 1 once its in-betweens are drawn)
export const INB_CLIPS = [...Object.keys(USE), ...Object.keys(OPEN)];

// how many in-betweens this climber's clip plays per step (0 while they haven't loaded)
export const useOf = (A, clip) => (A && A.inb && A.inb[clip] ? USE[clip] || 0 : 0);
// a looping clip's frames in play order, counting the in-betweens
export const stepsOf = (A, clip) => N[clip] * (useOf(A, clip) + 1);
// the picture at place d of that order: [clip, k] for an original frame, [clip + "x", i] for an in-between
export function artAt(A, clip, d) {
  const m = useOf(A, clip),
    n = N[clip];
  d = ((d % (n * (m + 1))) + n * (m + 1)) % (n * (m + 1));
  if (!m) return [clip, d];
  const k = Math.floor(d / (m + 1)),
    s = d % (m + 1);
  return s ? [clip + "x", k * 3 + PICK[m][s - 1]] : [clip, k];
}
// the climb's in-between after frame f, the s-th of m (s 1..m): its index in "climbx"
export const climbX = (m, f, s) => f * 3 + PICK[m][s - 1];
// an in-between's two neighbours and how far it lies between them: [k, k2, u]
export function between(clip, i) {
  const n = N[clip],
    k = Math.floor(i / 3);
  return [k, (k + 1) % n, ((i % 3) + 1) / 4];
}
// the clip an in-between belongs to ("climbx" -> "climb"); any other key as it is
export const baseOf = k => (k && k.endsWith("x") && N[k.slice(0, -1)] ? k.slice(0, -1) : k);

// loading: every in-between of the clip, or none (a missing file leaves the clip on its own frames)
export function loadInb(A, who, url) {
  A.inb = A.inb || {};
  for (const clip of INB_CLIPS) {
    const n = (N[clip] - (OPEN[clip] ? 1 : 0)) * 3,
      fr = [];
    let left = n,
      bad = false;
    for (let i = 0; i < n; i++) {
      const im = new Image();
      im.onload = () => {
        if (!--left && !bad) {
          A.clips[clip + "x"] = fr;
          A.inb[clip] = true;
        }
      };
      im.onerror = () => {
        bad = true;
        --left;
      };
      im.src = url(`assets/climbers/${who}/${clip}x/${i}.png`);
      fr.push(im);
    }
  }
}
