/* The level map as a close-up (the owner's "Summit Map" reference, 2026-12-18): each map shows one part of its tall
   painting (assets/maps/<id>-tall.png, 384x688) where a few mountaintops stand, and its stops sit on those tops along
   one winding trail from the foot of the picture to the highest summit.
   view: the part of the painting to show [x, y, w, h], in painting pixels; the screen may show a little more round it.
   stops: each mountain's spot on its top [x, y], in painting pixels, in the map's order (js/data/content.js).
   bends: an extra knot between two stops, for the trail to swing round a cliff instead of crossing it (optional);
   bends[i] lies between stop i-1 and stop i (bends[0] between the trail's start and the first stop).
   start: where the trail comes in at the foot of the view. */
export const SUMMIT_MAPS = {
  green: {
    view: [64, 24, 256, 400],
    start: [176, 410],
    stops: {
      fernhill: [206, 356],
      pineknoll: [118, 268],
      stonehorn: [286, 196],
      bramble: [148, 150],
      greycrown: [190, 54]
    },
    bends: [null, [168, 318], [222, 238], [214, 182], [176, 104]]
  },
  jade: {
    view: [56, 30, 256, 400],
    start: [186, 396],
    stops: {
      mistgate: [172, 348],
      bamboo: [106, 246],
      cranepeak: [200, 224],
      jadefall: [292, 200],
      cloudpillar: [96, 104],
      jadecrown: [206, 44]
    },
    bends: [null, [146, 310], null, [250, 250], [200, 150], [150, 70]]
  },
  canyon: {
    view: [64, 16, 256, 400],
    start: [200, 380],
    stops: {
      redbutte: [134, 328],
      dustarch: [168, 176],
      mesatop: [256, 214],
      sunspire: [234, 92],
      vulturerock: [128, 122],
      sunstone: [196, 26]
    },
    bends: []
  },
  frost: {
    view: [56, 8, 256, 400],
    start: [150, 376],
    stops: {
      snowcap: [128, 326],
      rimehill: [236, 290],
      iceblade: [188, 212],
      glacierdome: [80, 150],
      shardpeak: [298, 134],
      frostfang: [194, 22]
    },
    bends: []
  },
  ember: {
    view: [56, 40, 256, 400],
    start: [160, 420],
    stops: {
      ashcone: [140, 372],
      cinder: [214, 318],
      smokestack: [300, 250],
      basaltfang: [264, 176],
      obsidian: [92, 178],
      emberheart: [190, 70]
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
      nightglass: [304, 198],
      icewarden: [160, 160],
      auroraspire: [190, 30]
    },
    bends: []
  }
};
