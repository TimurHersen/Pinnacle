/* The level map as a close-up (the owner's "Summit Map" reference, 2026-12-18): each map shows one part of its tall
   painting (assets/maps/<id>-tall.png, 384x688) where a few mountaintops stand, and its stops sit on those tops along
   one winding trail from the foot of the picture to the highest summit.
   view: the part of the painting to show [x, y, w, h], in painting pixels; the screen may show a little more round it.
   stops: each mountain's summit, the tip of its peak [x, y] (its card stands just above it, the summit showing below;
   a stop with no peak, a gate or a cave, its middle), in painting pixels, in the map's order (js/data/content.js).
   bends: an extra knot between two stops, for the trail to swing round a cliff instead of crossing it (optional);
   bends[i] lies between stop i-1 and stop i (bends[0] between the trail's start and the first stop).
   start: where the trail comes in at the foot of the view. */
export const SUMMIT_MAPS = {
  green: {
    view: [64, 24, 256, 400],
    start: [176, 410],
    stops: {
      pineknoll: [118, 266],
      stonehorn: [293, 184],
      bramble: [144, 155],
      greycrown: [190, 51]
    },
    bends: [
      [168, 318],
      [222, 238],
      [214, 182],
      [176, 104]
    ]
  },
  jade: {
    view: [56, 30, 256, 400],
    start: [186, 396],
    stops: {
      mistgate: [172, 348],
      bamboo: [105, 235],
      cranepeak: [200, 214],
      jadefall: [304, 190],
      cloudpillar: [98, 94],
      jadecrown: [204, 33]
    },
    bends: [null, [146, 310], null, [250, 250], [200, 150], [150, 70]]
  },
  canyon: {
    view: [64, 16, 256, 400],
    start: [200, 380],
    stops: {
      redbutte: [127, 321],
      dustarch: [168, 176],
      mesatop: [261, 208],
      sunspire: [229, 70],
      vulturerock: [128, 116],
      sunstone: [199, 23]
    },
    bends: []
  },
  frost: {
    view: [56, 8, 256, 400],
    start: [150, 376],
    stops: {
      snowcap: [128, 326],
      rimehill: [226, 281],
      iceblade: [189, 204],
      glacierdome: [84, 143],
      shardpeak: [303, 128],
      frostfang: [194, 14]
    },
    bends: []
  },
  ember: {
    view: [56, 40, 256, 400],
    start: [160, 420],
    stops: {
      ashcone: [140, 372],
      cinder: [214, 318],
      smokestack: [302, 241],
      basaltfang: [264, 176],
      obsidian: [92, 178],
      emberheart: [192, 62]
    },
    bends: []
  },
  aurora: {
    view: [56, 20, 256, 400],
    start: [170, 390],
    stops: {
      starfall: [150, 340],
      polarhorn: [76, 300],
      driftpeak: [200, 262],
      nightglass: [315, 189],
      icewarden: [157, 125],
      auroraspire: [192, 23]
    },
    bends: []
  }
};
