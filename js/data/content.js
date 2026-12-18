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
      pineknoll:
        "A gentle first climb from camp, through old pine woods and rocky trails. Easy questions and plenty of time.",
      stonehorn: "A dark horn of rock above the meadows. The path is easy until the steep last pitch near the top.",
      bramble: "A rocky shoulder high above the lake, its ledges tangled with brambles. Watch your footing.",
      greycrown: "The snow-capped crown of Greenvale, the highest peak in the valley. Climb it to finish the map."
    },
    subs: {
      pineknoll: "The First Steps",
      stonehorn: "The Dark Horn",
      bramble: "Over the Lake",
      greycrown: "Greenvale's Crown"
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
      bamboo: "A tall spire with bamboo clinging to every ledge. This is where the mist begins.",
      cranepeak: "A rounded peak where the cranes come to nest. Climb quietly and you may see them.",
      cloudpillar: "A stone pillar so tall that its top is often hidden in the clouds.",
      jadefall: "A sheer cliff with a waterfall pouring off its edge. The rock is wet and the spray is cold.",
      jadecrown: "The great pillar wrapped in mist, the highest of the Jade Peaks. Climb it to finish the map."
    },
    subs: {
      bamboo: "Green Ledges",
      cranepeak: "Where Cranes Nest",
      cloudpillar: "Above the Clouds",
      jadefall: "The Waterfall Cliff",
      jadecrown: "The Misty Crown"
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
      redbutte: "A flat-topped butte at the canyon's mouth, red as rust. The heat begins here.",
      mesatop: "A wide mesa high above the winding river. Its top is flat; its sides are not.",
      sunspire: "A slender spire that glows like fire at sunset. Narrow holds and a long way down.",
      vulturerock: "A crooked tower where the vultures circle. Keep moving and don't look down.",
      sunstone: "The towering red spire that rules the canyons. Climb it to finish the map."
    },
    subs: {
      redbutte: "The Canyon Gate",
      mesatop: "High Above the River",
      sunspire: "The Sunset Glow",
      vulturerock: "Circling Wings",
      sunstone: "The Red Giant"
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
      iceblade: "A sharp blade of ice above a frozen lake. The cold sets in and time grows short.",
      glacierdome: "A round summit wrapped in a glacier, where the snow comes down low.",
      shardpeak: "A shattered ridge of ice and rock. Test every hold before you trust it.",
      frostfang: "An ice-clad giant above the snowfields. Climb it to finish Frostreach."
    },
    subs: {
      iceblade: "The Ice Edge",
      glacierdome: "The Glacier's Dome",
      shardpeak: "The Broken Ridge",
      frostfang: "The Frozen Giant"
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
      ashcone: "A small, quiet cone on the ash plain. The ground is warm under your boots.",
      smokestack: "A smoking cone that never quite sleeps. Climb while it rests.",
      basaltfang: "A jagged tooth of black basalt, cracked with glowing seams of lava.",
      obsidian: "A needle of black volcanic glass, the steepest climb of all.",
      emberheart: "The great volcano at the heart of the Emberlands. Climb it to finish the map."
    },
    subs: {
      ashcone: "The Quiet Cone",
      smokestack: "Never Asleep",
      basaltfang: "Glowing Seams",
      obsidian: "The Glass Needle",
      emberheart: "The Great Volcano"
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
      nightglass: "A peak of clear blue ice that holds the aurora's light through the polar night.",
      icewarden: "A great wall of ice that has guarded the fjord for ages.",
      auroraspire: "The colossal ice spire under the northern lights. The last summit of all."
    },
    subs: {
      nightglass: "Light in the Ice",
      icewarden: "Guardian of the Fjord",
      auroraspire: "The Last Summit"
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
  for (const k in M.subs) M.subs[k] = tt(M.subs[k]);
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
      sub: M.subs[id],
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
