/* Where each map's road runs on its two paintings (wide for a landscape screen, tall for a phone held upright), in
   the painting's own pixels. The order of the stops is the map's (MAPS[].order in js/data/content.js); here each
   stop has its banner's place on its mountain (pin) and the place on the road where the jeep parks below it (at), and
   the road from the stop before (the camp, for the first) bends through the points in via, if any. The camp is where
   its fire burns; start, if given, is where the road leaves it and the jeep waits (on a phone the bottom of the tall
   painting is under the map's controls, so there the road starts a little above the painted camp). js/rules/road.js
   draws one smooth road through all of them, and test/rules.test.js checks it: one road, stop to stop, nowhere
   crossing itself and inside the painting. */
export const ROADS = {
  green: {
    wide: {
      camp: [230, 330],
      stops: {
        moss: { pin: [102, 98], at: [135, 205], via: [[185, 270]] },
        fernhill: { pin: [222, 98], at: [225, 180] },
        pineknoll: { pin: [343, 58], at: [330, 170] },
        stonehorn: { pin: [470, 48], at: [445, 195] },
        bramble: { pin: [640, 116], at: [615, 215] },
        greycrown: { pin: [588, 20], at: [545, 150] }
      }
    },
    tall: {
      camp: [195, 646],
      start: [200, 585],
      stops: {
        moss: { pin: [88, 502], at: [130, 548] },
        fernhill: { pin: [265, 499], at: [235, 525] },
        pineknoll: { pin: [135, 274], at: [175, 345], via: [[215, 420]] },
        stonehorn: { pin: [292, 188], at: [255, 240], via: [[225, 290]] },
        bramble: { pin: [72, 132], at: [110, 195], via: [[180, 215]] },
        greycrown: { pin: [190, 56], at: [185, 125] }
      }
    }
  },
  jade: {
    wide: {
      camp: [236, 330],
      stops: {
        mistgate: { pin: [75, 140], at: [95, 215], via: [[170, 285]] },
        bamboo: { pin: [155, 112], at: [165, 200] },
        cranepeak: { pin: [255, 84], at: [255, 212] },
        jadefall: { pin: [355, 62], at: [350, 198] },
        cloudpillar: { pin: [465, 40], at: [465, 215] },
        jadecrown: { pin: [600, 16], at: [590, 205] }
      }
    },
    tall: {
      camp: [156, 612],
      start: [150, 580],
      stops: {
        mistgate: { pin: [46, 268], at: [70, 385], via: [[95, 500]] },
        bamboo: { pin: [105, 240], at: [125, 360] },
        cranepeak: { pin: [205, 215], at: [200, 345] },
        jadefall: { pin: [315, 192], at: [300, 320] },
        cloudpillar: { pin: [85, 95], at: [120, 200], via: [[215, 265]] },
        jadecrown: { pin: [205, 35], at: [200, 150] }
      }
    }
  },
  canyon: {
    wide: {
      camp: [232, 330],
      stops: {
        redbutte: { pin: [80, 130], at: [85, 195], via: [[150, 300]] },
        dustarch: { pin: [100, 214], at: [140, 240] },
        mesatop: { pin: [215, 112], at: [220, 180] },
        sunspire: { pin: [360, 90], at: [355, 175] },
        vulturerock: { pin: [480, 68], at: [470, 185] },
        sunstone: { pin: [612, 30], at: [585, 175] }
      }
    },
    tall: {
      camp: [205, 640],
      start: [205, 585],
      stops: {
        redbutte: { pin: [205, 440], at: [180, 515] },
        dustarch: { pin: [130, 325], at: [150, 395] },
        mesatop: { pin: [355, 290], at: [310, 355] },
        sunspire: { pin: [250, 210], at: [215, 290] },
        vulturerock: { pin: [130, 120], at: [150, 205] },
        sunstone: { pin: [205, 22], at: [195, 135] }
      }
    }
  },
  frost: {
    wide: {
      camp: [232, 330],
      stops: {
        snowcap: { pin: [32, 140], at: [60, 215], via: [[150, 290]] },
        rimehill: { pin: [118, 98], at: [140, 190] },
        iceblade: { pin: [342, 58], at: [320, 180] },
        glacierdome: { pin: [478, 108], at: [450, 205] },
        shardpeak: { pin: [634, 124], at: [610, 215] },
        frostfang: { pin: [594, 20], at: [545, 155] }
      }
    },
    tall: {
      camp: [180, 628],
      start: [185, 588],
      stops: {
        snowcap: { pin: [54, 542], at: [110, 550] },
        rimehill: { pin: [322, 542], at: [270, 560] },
        iceblade: { pin: [187, 210], at: [170, 330], via: [[200, 440]] },
        glacierdome: { pin: [82, 150], at: [85, 280] },
        shardpeak: { pin: [302, 134], at: [255, 235] },
        frostfang: { pin: [192, 20], at: [205, 160] }
      }
    }
  },
  ember: {
    wide: {
      camp: [225, 330],
      stops: {
        ashcone: { pin: [55, 154], at: [80, 225], via: [[150, 290]] },
        cinder: { pin: [148, 126], at: [160, 205] },
        smokestack: { pin: [245, 94], at: [250, 180] },
        basaltfang: { pin: [375, 82], at: [365, 180] },
        obsidian: { pin: [468, 42], at: [470, 190] },
        emberheart: { pin: [600, 76], at: [575, 215] }
      }
    },
    tall: {
      camp: [160, 640],
      start: [170, 588],
      stops: {
        ashcone: { pin: [85, 580], at: [115, 560] },
        cinder: { pin: [215, 474], at: [195, 525] },
        smokestack: { pin: [138, 380], at: [155, 425] },
        basaltfang: { pin: [95, 188], at: [130, 245], via: [[160, 330]] },
        obsidian: { pin: [300, 244], at: [255, 290] },
        emberheart: { pin: [190, 68], at: [205, 160], via: [[240, 210]] }
      }
    }
  },
  aurora: {
    wide: {
      camp: [232, 330],
      stops: {
        starfall: { pin: [115, 92], at: [130, 200], via: [[175, 280]] },
        polarhorn: { pin: [220, 94], at: [225, 170] },
        driftpeak: { pin: [343, 50], at: [330, 170] },
        nightglass: { pin: [468, 40], at: [455, 190] },
        icewarden: { pin: [660, 115], at: [625, 215] },
        auroraspire: { pin: [595, 8], at: [560, 150] }
      }
    },
    tall: {
      camp: [90, 632],
      start: [125, 588],
      stops: {
        starfall: { pin: [55, 520], at: [90, 552] },
        polarhorn: { pin: [210, 445], at: [185, 490] },
        driftpeak: { pin: [58, 318], at: [90, 370] },
        nightglass: { pin: [240, 250], at: [200, 305] },
        icewarden: { pin: [315, 196], at: [275, 250] },
        auroraspire: { pin: [190, 24], at: [190, 200] }
      }
    }
  }
};
