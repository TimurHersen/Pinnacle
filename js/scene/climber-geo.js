/* Each climber's measured numbers: where the rope ties in on every frame, where a climbing frame meets the rock, and
   how the pull-up over a ledge sits. Measured from the art (art/tools/ties.py and the climber skill); a climber drawn
   on a base climber's poses shares its numbers (js/scene/climber-art.js copies them), unless drawn to a build of its
   own, like the small Onyx. How they are used: js/scene/climber-art.js (tieOf, climbAt) and rig.js / rig-draw.js. */
export const TIE = [70, 58]; // the front of the belt in the climbing frames (where the rope ties in)
// where the rope ties in on every frame of every clip, [x,y] pairs in clip order (the clips' extra frames after their
// own, as loadClimber appends them), measured from the art by art/tools/ties.py; the knot moves with the body
export const TIE_GEO = {
  lumberjack: {
    climb: [
      70, 58, 70, 57, 71, 56, 71, 56, 71, 57, 71, 57, 70, 58, 70, 58, 71, 57, 71, 57, 71, 56, 71, 56, 71, 57, 71, 57,
      70, 59, 69, 59, 69, 60, 69, 60, 70, 59, 71, 58, 71, 57, 71, 57, 71, 57, 69, 57, 68, 58, 67, 59, 68, 58, 69, 57,
      70, 57, 71, 57
    ],
    fall: [
      66, 56, 65, 55, 68, 54, 57, 68, 55, 73, 54, 76, 68, 54, 67, 56, 65, 53, 66, 55, 66, 57, 68, 60, 65, 53, 68, 54,
      68, 54, 64, 53, 64, 53, 64, 53, 64, 53, 64, 53, 64, 53, 64, 53, 64, 53
    ],
    idle: [
      55, 54, 54, 53, 54, 52, 54, 54, 55, 54, 55, 54, 54, 54, 52, 54, 51, 54, 51, 54, 52, 55, 53, 54, 55, 54, 55, 54,
      55, 54, 52, 53, 51, 53, 50, 53, 50, 53, 52, 53, 55, 54, 55, 54, 59, 57, 59, 59, 59, 55, 59, 55, 55, 54, 55, 54,
      59, 56, 54, 58, 55, 61, 56, 64, 56, 68, 57, 71, 58, 74, 59, 77, 55, 54, 55, 54, 54, 54, 51, 54, 51, 54, 51, 54,
      51, 54, 54, 54, 55, 54
    ],
    walk: [54, 53, 53, 53, 53, 52, 55, 54, 54, 53, 53, 55],
    belay: [66, 58, 66, 58, 66, 57, 66, 57, 66, 58, 66, 57],
    yank: [66, 58, 68, 55, 73, 55, 76, 60, 75, 61, 73, 60],
    cheer: [75, 68, 75, 67, 73, 60, 70, 62, 71, 63, 71, 64, 73, 63, 75, 68],
    mantle: [71, 62, 72, 53, 74, 39, 79, 34, 84, 37, 87, 37, 85, 38, 78, 53, 78, 53]
  },
  woman: {
    climb: [
      70, 58, 70, 58, 70, 57, 70, 57, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58,
      68, 61, 66, 63, 67, 64, 66, 62, 67, 61, 69, 59, 70, 58, 70, 58, 70, 58, 67, 60, 67, 61, 67, 60, 67, 61, 67, 60,
      69, 58, 70, 58
    ],
    fall: [
      63, 58, 63, 59, 65, 56, 56, 58, 53, 59, 50, 65, 65, 56, 65, 56, 64, 56, 63, 56, 65, 50, 62, 55, 63, 56, 64, 56,
      65, 56, 61, 55, 59, 54, 59, 54, 60, 56, 58, 54, 60, 55, 61, 54, 60, 54
    ],
    idle: [
      53, 55, 52, 56, 52, 53, 52, 55, 53, 55, 53, 55, 51, 55, 51, 55, 51, 55, 51, 55, 51, 55, 53, 55, 53, 55, 53, 55,
      53, 55, 52, 55, 51, 55, 51, 55, 51, 55, 51, 55, 52, 55, 53, 55, 55, 64, 55, 58, 55, 54, 55, 55, 53, 55, 53, 55,
      53, 57, 53, 60, 54, 62, 55, 64, 56, 66, 56, 67, 57, 69, 58, 71, 53, 55, 53, 55, 52, 54, 52, 54, 52, 54, 52, 54,
      52, 54, 53, 54, 53, 55
    ],
    walk: [54, 54, 54, 53, 54, 54, 53, 53, 51, 55, 51, 55],
    belay: [65, 60, 65, 60, 63, 60, 63, 61, 63, 61, 63, 61],
    yank: [63, 59, 62, 58, 63, 57, 72, 60, 74, 65, 73, 64],
    cheer: [73, 67, 73, 66, 71, 65, 70, 65, 70, 66, 71, 68, 71, 68, 73, 67],
    mantle: [71, 63, 70, 54, 69, 53, 74, 48, 80, 48, 83, 50, 79, 51, 77, 52, 76, 52]
  },
  // the small Onyx (2026-12-17): his own build, so his own marks (art/tools/ties.py)
  modcut: {
    climb: [
      70, 85, 70, 85, 70, 84, 70, 85, 71, 83, 71, 84, 70, 84, 70, 84, 71, 85, 70, 84, 70, 84, 71, 85, 71, 84, 71, 84,
      71, 84, 70, 85, 70, 85, 70, 85, 70, 85, 70, 85, 71, 85, 71, 84, 71, 84, 69, 84, 69, 84, 70, 85, 69, 85, 70, 85,
      70, 85, 71, 85
    ],
    fall: [
      66, 84, 65, 84, 62, 81, 55, 83, 57, 89, 57, 88, 68, 80, 66, 79, 64, 80, 68, 80, 68, 80, 68, 80, 65, 79, 67, 80,
      68, 80, 64, 78, 64, 78, 64, 78, 64, 78, 64, 78, 64, 78, 64, 78, 64, 78
    ],
    idle: [
      54, 76, 54, 76, 54, 76, 54, 76, 54, 76, 54, 76, 53, 76, 54, 75, 54, 75, 54, 75, 52, 76, 53, 76, 54, 76, 54, 76,
      54, 76, 54, 76, 53, 75, 52, 74, 53, 75, 54, 76, 54, 76, 54, 76, 57, 77, 57, 80, 57, 77, 57, 77, 54, 76, 55, 76,
      55, 77, 57, 79, 56, 80, 55, 81, 54, 82, 52, 83, 51, 84, 50, 85, 54, 77, 55, 77, 54, 76, 54, 77, 54, 77, 54, 77,
      54, 77, 54, 77, 54, 77
    ],
    walk: [55, 75, 55, 75, 55, 75, 55, 78, 53, 77, 54, 75],
    belay: [66, 84, 66, 84, 66, 84, 66, 84, 66, 84, 66, 84],
    yank: [68, 83, 68, 84, 68, 84, 72, 84, 72, 84, 71, 84],
    cheer: [73, 89, 70, 89, 67, 86, 65, 83, 65, 86, 67, 87, 70, 89, 67, 84],
    mantle: [70, 87, 70, 88, 72, 78, 72, 73, 75, 79, 77, 80, 79, 78, 75, 81, 74, 81]
  }
};

// (pelv and boot: where the body's point and the boots sit in a climbing frame, for a climber whose build differs from
// the base climbers' CYC_PELV and CLIMB_BOOT; the small Onyx is drawn to a short chibi build)
export const CLIMB_GEO = {
  lumberjack: { wall: [84, 85, 85, 85, 84, 84, 83, 83, 84, 86, 85, 84] },
  woman: { wall: [83, 83, 83, 83, 83, 84, 84, 84, 83, 84, 84, 83] },
  modcut: { wall: [77, 79, 80, 76, 79, 78, 78, 78, 79, 77, 79, 76], pelv: 85, boot: 104 }
};

// the pull-up over a ledge: where its first frame sits from the still climb frame, and each frame's sole row
// (step: the forward boot's) and the boots' middle
export const MANTLE_SK = {
  lumberjack: {
    step: [105, 97, 86, 83, 83, 85, 85, 83, 83],
    off: [0, 5],
    sole: [106, 98, 87, 84, 84, 86, 86, 84, 84],
    foot: [76, 75, 72, 72, 78, 80, 80, 76, 76]
  },
  woman: {
    step: [104, 95, 84, 82, 82, 83, 83, 83, 83],
    off: [0, 4],
    sole: [105, 96, 85, 83, 83, 84, 84, 84, 84],
    foot: [76, 78, 76, 72, 76, 79, 78, 76, 76]
  },
  modcut: {
    step: [107, 108, 98, 96, 95, 95, 95, 95, 95],
    off: [0, 2],
    sole: [108, 109, 99, 97, 96, 96, 96, 96, 96],
    foot: [69, 70, 70, 69, 69, 68, 69, 70, 69]
  }
};
// the climbers drawn over the first two's frames (the same poses, so the same grips on the rock and the same pull-up
// over a ledge) share those two's measurements, unless they were drawn to a build of their own (the small Onyx) and
// carry their own above
export function shareBase(chars) {
  for (const c of chars)
    if (c.base) {
      CLIMB_GEO[c.id] ||= CLIMB_GEO[c.base];
      MANTLE_SK[c.id] ||= MANTLE_SK[c.base];
      TIE_GEO[c.id] ||= TIE_GEO[c.base];
    }
}
