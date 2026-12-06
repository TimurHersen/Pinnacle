/* The hand-placed things on each map's two paintings (wide for a landscape screen, tall for a phone held upright), in
   the painting's own pixels: where the camp's fire burns, and for each mountain the place on it where its card stands
   (pin). The road the jeep drives, along the paths painted in the picture, is in js/data/road-paths.js (traced by
   art/tools/roadtrace.py); js/rules/road.js puts the two together and test/rules.test.js checks every road. */
export const ROADS = {
  green: {
    wide: {
      camp: [230, 330],
      stops: {
        moss: { pin: [102, 98] },
        fernhill: { pin: [222, 98] },
        pineknoll: { pin: [343, 58] },
        stonehorn: { pin: [470, 48] },
        bramble: { pin: [640, 116] },
        greycrown: { pin: [588, 20] }
      }
    },
    tall: {
      camp: [195, 646],
      stops: {
        moss: { pin: [88, 502] },
        fernhill: { pin: [265, 499] },
        pineknoll: { pin: [135, 274] },
        stonehorn: { pin: [292, 188] },
        bramble: { pin: [72, 132] },
        greycrown: { pin: [190, 56] }
      }
    }
  },
  jade: {
    wide: {
      camp: [236, 330],
      stops: {
        mistgate: { pin: [75, 140] },
        bamboo: { pin: [155, 112] },
        cranepeak: { pin: [255, 84] },
        jadefall: { pin: [355, 62] },
        cloudpillar: { pin: [465, 40] },
        jadecrown: { pin: [600, 16] }
      }
    },
    tall: {
      camp: [156, 612],
      stops: {
        mistgate: { pin: [46, 268] },
        bamboo: { pin: [105, 240] },
        cranepeak: { pin: [205, 215] },
        jadefall: { pin: [315, 192] },
        cloudpillar: { pin: [85, 95] },
        jadecrown: { pin: [205, 35] }
      }
    }
  },
  canyon: {
    wide: {
      camp: [232, 330],
      stops: {
        redbutte: { pin: [80, 130] },
        dustarch: { pin: [100, 214] },
        mesatop: { pin: [215, 112] },
        sunspire: { pin: [360, 90] },
        vulturerock: { pin: [480, 68] },
        sunstone: { pin: [612, 30] }
      }
    },
    tall: {
      camp: [205, 640],
      stops: {
        redbutte: { pin: [205, 440] },
        dustarch: { pin: [130, 325] },
        mesatop: { pin: [355, 290] },
        sunspire: { pin: [250, 210] },
        vulturerock: { pin: [130, 120] },
        sunstone: { pin: [205, 22] }
      }
    }
  },
  frost: {
    wide: {
      camp: [232, 330],
      stops: {
        snowcap: { pin: [32, 140] },
        rimehill: { pin: [118, 98] },
        iceblade: { pin: [342, 58] },
        glacierdome: { pin: [478, 108] },
        shardpeak: { pin: [634, 124] },
        frostfang: { pin: [594, 20] }
      }
    },
    tall: {
      camp: [180, 628],
      stops: {
        snowcap: { pin: [54, 542] },
        rimehill: { pin: [322, 542] },
        iceblade: { pin: [187, 210] },
        glacierdome: { pin: [82, 150] },
        shardpeak: { pin: [302, 134] },
        frostfang: { pin: [192, 20] }
      }
    }
  },
  ember: {
    wide: {
      camp: [225, 330],
      stops: {
        ashcone: { pin: [55, 154] },
        cinder: { pin: [148, 126] },
        smokestack: { pin: [245, 94] },
        basaltfang: { pin: [375, 82] },
        obsidian: { pin: [468, 42] },
        emberheart: { pin: [600, 76] }
      }
    },
    tall: {
      camp: [160, 640],
      stops: {
        ashcone: { pin: [85, 580] },
        cinder: { pin: [215, 474] },
        smokestack: { pin: [138, 380] },
        basaltfang: { pin: [95, 188] },
        obsidian: { pin: [300, 244] },
        emberheart: { pin: [190, 68] }
      }
    }
  },
  aurora: {
    wide: {
      camp: [232, 330],
      stops: {
        starfall: { pin: [115, 92] },
        polarhorn: { pin: [220, 94] },
        driftpeak: { pin: [343, 50] },
        nightglass: { pin: [468, 40] },
        icewarden: { pin: [660, 115] },
        auroraspire: { pin: [595, 8] }
      }
    },
    tall: {
      camp: [90, 632],
      stops: {
        starfall: { pin: [55, 520] },
        polarhorn: { pin: [210, 445] },
        driftpeak: { pin: [58, 318] },
        nightglass: { pin: [240, 250] },
        icewarden: { pin: [315, 196] },
        auroraspire: { pin: [190, 24] }
      }
    }
  }
};
