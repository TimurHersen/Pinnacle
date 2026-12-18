import { tt } from "../core/i18n.js";
/* ============================== THE ROUTE ==============================
   The climb in three stages: base camp to Camp I, on to Camp II, then the summit. Every pitch is one question, and
   each pitch has a difficulty tier (see js/data/quiz.js). */
// the first stage: five pitches from base camp to Camp I
export const SEG0_TIERS = [1, 1, 2, 2, 3];
// the way on from each camp: one route per stage, harder the higher it goes (at camp the team only rests and picks
// an extra piece of gear; there is no choice of route)
export const FORKS = [
  { camp: "Camp I", next: "Camp II", A: { name: "Shoulder Ridge", tiers: [2, 2, 3, 3, 3, 4] } },
  { camp: "Camp II", next: "the summit", A: { name: "Summit Ridge", tiers: [3, 4, 3, 4, 4] } }
];
export const ALT = { base: 1800, c1: 2600, c2: 3400, top: 4100 };
/* ============================== THE MOUNTAINS ==============================
   The mountains come on maps: six painted regions of six mountains each (Greenvale five: its first camp sits where
   Mossback was), played in order. Each map is one road with a stop per mountain in a fixed order (order): the team's
   jeep drives it from the camp, one stop at a time. A team can climb
   the stop after the furthest one it has climbed, and any stop behind it; the last stop is the map's own summit, and
   climbing it completes the map (it joins the team's collection) and opens the next. js/rules/progress.js reads this
   order; where the stops and the road lie on each painting is js/data/roads.js.
   Every mountain shares the route above (three stages, two camps, the same pitches); what changes is how hard it is:
   the questions are drawn a tier easier or harder (tier), each comes with more or less time (secs), the team starts
   every stage with more or fewer hooks (hooks), and the snow line sits lower or higher on the wall (snow). Heights are
   only shown scaled to the mountain's own (alt). Difficulty rises along each map and from map to map. */
export const MAPS = [
  {
    id: "green",
    theme: "Nature",
    name: "Greenvale",
    label: "Easy",
    blurb: "Forested foothills and green summits: the place to learn the ropes.",
    // (Mossback, the green hill by the first camp, is where the jeep starts, not a climb: owner, 2026-12-12; Fernhill,
    // no real mountain either, taken out by the owner on 2026-12-18)
    order: ["pineknoll", "stonehorn", "bramble", "greycrown"],
    names: {
      pineknoll: "Pine Knoll",
      stonehorn: "Stonehorn",
      bramble: "Bramble Peak",
      greycrown: "Greycrown"
    },
    desc: {
      pineknoll: "A brown pyramid above the pines, the first climb from the camp. Gentle questions and plenty of time.",
      stonehorn: "A dark horn of rock, steep near the top.",
      bramble: "A rocky shoulder above the lake.",
      greycrown: "Greenvale's snow-capped crown. Climb it to finish the map."
    },
    art: {
      wide: {
        src: "assets/maps/green-wide.png",
        w: 688,
        h: 384
      },
      tall: {
        src: "assets/maps/green-tall.png",
        w: 384,
        h: 688
      }
    }
  },
  {
    id: "jade",
    theme: "Animals",
    name: "Jade Peaks",
    label: "Easy",
    blurb: "Misty limestone pillars, waterfalls and terraces.",
    order: ["bamboo", "cranepeak", "jadefall", "cloudpillar", "jadecrown"],
    names: {
      bamboo: "Bamboo Spire",
      cranepeak: "Crane Peak",
      cloudpillar: "Cloud Pillar",
      jadefall: "Jadefall",
      jadecrown: "Jade Crown"
    },
    desc: {
      bamboo: "A tall spire with bamboo clinging to its ledges.",
      cranepeak: "A rounded peak where the cranes nest.",
      cloudpillar: "A pillar so tall its top is often in cloud.",
      jadefall: "A cliff with a waterfall pouring off its edge.",
      jadecrown: "The great mist-wrapped pillar. Climb it to finish Jade Peaks."
    },
    art: {
      wide: {
        src: "assets/maps/jade-wide.png",
        w: 688,
        h: 384
      },
      tall: {
        src: "assets/maps/jade-tall.png",
        w: 384,
        h: 688
      }
    }
  },
  {
    id: "canyon",
    theme: "History",
    name: "Sunstone Canyons",
    label: "Medium",
    blurb: "Red rock towers, arches and a river deep below.",
    order: ["redbutte", "mesatop", "sunspire", "vulturerock", "sunstone"],
    names: {
      redbutte: "Red Butte",
      mesatop: "Mesa Top",
      sunspire: "Sun Spire",
      vulturerock: "Vulture Rock",
      sunstone: "Sunstone"
    },
    desc: {
      redbutte: "A flat-topped butte at the canyon's mouth.",
      mesatop: "A wide mesa above the river.",
      sunspire: "A slender spire that glows at sunset.",
      vulturerock: "A crooked tower where the vultures circle.",
      sunstone: "The towering red spire. Climb it to finish the canyons."
    },
    art: {
      wide: {
        src: "assets/maps/canyon-wide.png",
        w: 688,
        h: 384
      },
      tall: {
        src: "assets/maps/canyon-tall.png",
        w: 384,
        h: 688
      }
    }
  },
  {
    id: "frost",
    theme: "Weather",
    name: "Frostreach",
    label: "Medium",
    blurb: "Snowfields, frozen lakes and glaciers: less time, harder questions.",
    order: ["iceblade", "glacierdome", "shardpeak", "frostfang"],
    names: {
      iceblade: "Iceblade",
      glacierdome: "Glacier Dome",
      shardpeak: "Shardpeak",
      frostfang: "Frostfang"
    },
    desc: {
      iceblade: "A sharp ice-clad blade above the lake.",
      glacierdome: "A glacier-wrapped summit; the snow comes down low.",
      shardpeak: "A shattered ridge of ice and rock.",
      frostfang: "An ice-clad giant. Climb it to finish Frostreach."
    },
    art: {
      wide: {
        src: "assets/maps/frost-wide.png",
        w: 688,
        h: 384
      },
      tall: {
        src: "assets/maps/frost-tall.png",
        w: 384,
        h: 688
      }
    }
  },
  {
    id: "ember",
    theme: "Science",
    name: "Emberlands",
    label: "Hard",
    blurb: "Volcanoes, ash and lava: the hardest questions and only two hooks.",
    order: ["ashcone", "smokestack", "basaltfang", "obsidian", "emberheart"],
    names: {
      ashcone: "Ashcone",
      smokestack: "Smokestack",
      basaltfang: "Basalt Fang",
      obsidian: "Obsidian Spire",
      emberheart: "Emberheart"
    },
    desc: {
      ashcone: "A small, quiet cone on the ash plain.",
      smokestack: "A smoking cone that never quite sleeps.",
      basaltfang: "A jagged tooth of basalt, cracked with glowing seams.",
      obsidian: "A needle of black glass, the steepest of them all.",
      emberheart: "The great volcano. Climb it to finish the Emberlands."
    },
    art: {
      wide: {
        src: "assets/maps/ember-wide.png",
        w: 688,
        h: 384
      },
      tall: {
        src: "assets/maps/ember-tall.png",
        w: 384,
        h: 688
      }
    }
  },
  {
    id: "aurora",
    theme: "",
    name: "Aurora Reach",
    label: "Expert",
    blurb: "Polar night, ice and the northern lights. The last map.",
    order: ["nightglass", "icewarden", "auroraspire"],
    names: {
      nightglass: "Nightglass",
      icewarden: "Ice Warden",
      auroraspire: "Aurora Spire"
    },
    desc: {
      nightglass: "A peak of clear blue ice that holds the aurora's light.",
      icewarden: "A great ice wall that guards the fjord.",
      auroraspire: "The colossal ice spire under the aurora. The last summit of all."
    },
    art: {
      wide: {
        src: "assets/maps/aurora-wide.png",
        w: 688,
        h: 384
      },
      tall: {
        src: "assets/maps/aurora-tall.png",
        w: 384,
        h: 688
      }
    }
  }
];
// (each phone shows the words in its own language, js/core/i18n.js; the English label is kept for the team's shared log.
// The names stay as they are in every language)
for (const M of MAPS) {
  M.labelEn = M.label;
  M.label = tt(M.label);
  M.blurb = tt(M.blurb);
  for (const k in M.desc) M.desc[k] = tt(M.desc[k]);
}
// each mountain's numbers, from how far along the maps it is (d: 0 at the first mountain of the first map, 11 at the
// last one of the last map, in even steps between; counted along every map's order, whatever its length)
export const MOUNTAINS = {};
const ALL_N = MAPS.reduce((a, M) => a + M.order.length, 0);
let gi = 0;
MAPS.forEach((M, mi) =>
  M.order.forEach((id, si) => {
    const d = (gi++ * 11) / (ALL_N - 1);
    MOUNTAINS[id] = {
      id,
      name: M.names[id],
      desc: M.desc[id],
      map: mi,
      step: si,
      diff: Math.min(3, 1 + Math.floor(mi / 2)),
      label: M.label,
      labelEn: M.labelEn,
      final: si === M.order.length - 1,
      alt: { base: Math.round((800 + d * 230) / 10) * 10, top: Math.round((2100 + d * 440) / 10) * 10 },
      tier: d < 2.5 ? -1 : d < 6.5 ? 0 : 1,
      len: mi === 0 ? 0.55 : mi === 1 ? 0.7 : mi === 2 ? 0.85 : 1,
      secs: Math.round(58 - d * 2.2),
      hooks: d < 2.5 ? 4 : d < 6.5 ? 3 : 2,
      snow: +(-0.3 + d * 0.058).toFixed(2)
    };
  })
);
const MOUNTAIN_ORDER = MAPS.flatMap(M => M.order);
// (teams from before the maps: their mountains under the names they have now)
export const OLD_MOUNTAIN = { kebne: "pineknoll", frost: "frostfang" };
