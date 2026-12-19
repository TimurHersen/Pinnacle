# Pinnacle sound inventory

Written after playing a whole climb (meadow, both camps, summit) in `test.html` with every `sfx()` call logged, and
going through every screen (title, menus, climber select, map, team menu, settings). Over that one climb the game
made 1,589 sounds: 894 hand grabs, 363 boot scuffs, 180 steps, then everything else. So the movement sounds need
many variations and must stay quiet. The big moments are rare and can afford weight.

To listen to every sound by name: `sounds.html` (the sound board; it reads its groups from this file, so a sound
added here, in a table's first cell, shows up there).

Mix layers (each has its own gain node and the settings slider in brackets):
**music** (Music), **amb** environment beds and spot sounds (Ambience), **sfx** gameplay (Effects),
**ui** taps and panels (Effects, set a little under sfx). Weight runs from 1 (a whisper) to 5 (the summit).

## Movement on the wall (sfx bus): tactile, dry, quiet, never the same twice
| kind | trigger | sound | var | type | wt |
|---|---|---|---|---|---|
| grab | a hand takes a hold (rig-update) | chalky palm on rock: soft slap and a grain of grit | 8 | one-shot, density-limited | 1 |
| scuff | a boot finds the rock | rubber smear on stone, 90 ms | 6 | one-shot, density-limited | 1 |
| step | a footfall on meadow, ledge or camp | boot on grass and grit; on snowy ground, a snow crunch (`stepsnow`) | 6+6 | one-shot | 1 |
| mantle | pulling over a ledge | exhaled effort, clothes and boots scraping, a knee down | 3 | layered one-shot | 2 |
| hup | the heave over the summit edge / a jerk lifts them | short breathy effort ("hff") | 3 | one-shot | 2 |
| chalk | both dip into the chalk bag before a result | powder puff, a pat of the bag | 4 | one-shot | 1 |
| thud | landing on a ledge or the meadow | body weight on ground: low thump plus grit | 4 | one-shot | 2 |
| pebbles | stones knocked loose (falls, rope jerk) | small rocks skittering down the face | 4 | one-shot | 2 |

## The rope and gear (sfx bus): physical weight
| kind | trigger | sound | var | type | wt |
|---|---|---|---|---|---|
| clip | a hook clipped (button, partner's hook) | carabiner gate snap and a metal ring | 4 | one-shot | 2 |
| creak | the rope comes tight between them | loaded nylon creak through metal | 4 | one-shot | 1 |
| catch | the rope catches a fall | rope thrum going taut, harness thump, a clink of gear | 3 | layered | 3 |
| jerk | **rope jerk** (was "boing") | hard snap of a shock-loaded rope, a deep thrum, rattling gear, grit; deliberately strong (worklog decision) | 2 | layered | 4 |
| woosh | a fall | air rushing past, rising | 3 | one-shot | 3 |
| fallsting | the own climber falls clear (was a slide whistle) | tension stinger: a short dissonant swell that drops | 2 | one-shot | 3 |
| restock | gear restocked at camp | carabiners jingling on a sling, a warm confirm tone | 2 | layered | 2 |

## Questions and answers (ui and sfx buses): clear meaning, no buzzers
| kind | trigger | sound | var | type | wt |
|---|---|---|---|---|---|
| count | the 3-2-1 before the clock (was "tick") | soft wooden tick | 3 | one-shot | 1 |
| tick | the last five seconds | a firmer clock tick, a step higher each second | 5 pitches | one-shot | 2 |
| qcard | the question appears (new) | paper card sliding in, a faint bell | 2 | one-shot | 1 |
| pick | an option tapped (was "pop") | soft felt tock | 4 | one-shot | 1 |
| lock | locking an answer in | a latch: a click and a warm low tone | 2 | layered | 2 |
| partner | the partner locks in (new) | two quiet notes up | 1 | one-shot | 1 |
| timeup | the clock runs out with no answer (new) | muted low bell, air | 1 | one-shot | 2 |
| hint | chalk (two wrong answers gone) or a scout used (new) | a chalk puff and a soft rising shimmer | 2 | layered | 2 |
| right | a right answer | rewarding: two bell notes rising a fifth (D–A, in key with every map's music) on a soft bloom | 3 | layered | 3 |
| wrong | a wrong answer | disappointed, not harsh: two muted marimba notes falling, a dull knock | 3 | layered | 3 |

## Moments (sfx bus, music ducks under the biggest)
| kind | trigger | sound | var | type | wt |
|---|---|---|---|---|---|
| word | a pop-up word over a climber (was "pop") | a little air puff and a tick | 2 | one-shot | 1 |
| camp | arriving at Camp I/II (new; was a thud) | a small achievement: a warm pad swell, bells I–V, the wind settling | 1 | layered | 4 |
| hammer | the mallet on a tent peg | wooden mallet thock, the peg ringing | 5 | one-shot | 2 |
| tentup | the tent rises (was "thud") | canvas filling with a whump | 2 | one-shot | 2 |
| zip | into the tent for the night | the door zipped shut | 2 | one-shot | 2 |
| fabric, pack, tentpole, stove | offered to the Art session's new tent set-up frames | canvas shaken out, a rucksack set down, poles clicking, a stove lit | 2 each | one-shot | 1-2 |
| latch, lid, untie | the summit cache (js/scene/cache.js): the partner knocks it open, the leader lifts the lid, the bundles are untied | a gloved knock, ice cracking off and a steel latch clacking free; an old tin hinge groaning up, a light tap; a cord rubbed through a knot, a tug, the wrap falling loose | 3, 2, 2 | one-shot | 2-3 |
| summit | the top (arrive and the summit phase both fire it: played once) | the biggest: a rising air swell into a bright D-major bloom of bells and choir pad, a gust and the flag snapping | 1 | layered, ducks music | 5 |
| award | badge, new rank (was "fanfare") | a warm brass-and-bell flourish | 1 | layered | 4 |
| join | the partner joins the rope (was "fanfare") | a carabiner clip and two friendly notes | 1 | layered | 3 |
| radio | a rope-radio message (was "tug") | a tug on the rope and a soft two-tone blip | 2 | one-shot | 2 |
| storm, loose, calm | a wall event at the start of a question (new) | thunder far off / rocks rattling down nearby / the wind dropping and a soft chime | 2/1/1 | one-shot | 3 |

## Interface (ui bus): small and soft
| kind | trigger | sound | var | type | wt |
|---|---|---|---|---|---|
| pop | general taps (menus, kit, profile) | soft wooden tap | 3 | one-shot | 1 |
| dot | a bead of the level map's trail lighting up (the next stop tapped, a new stretch climbed) | a wooden tick with a bell note, rising a step each bead (D major) | 8 pitches | one-shot | 1 |
| nav | moving through the title menu, climber arrows | lighter tick | 3 | one-shot | 1 |
| confirm | create team, let's climb, set off | a firm tap and a rising tone | 1 | one-shot | 2 |
| back | closing a panel | a lower tap | 1 | one-shot | 1 |
| toggle | a setting switched | a switch click (on higher, off lower) | 2 | one-shot | 1 |
| page | paging the map | a paper slide with air | 2 | one-shot | 1 |
| pin | choosing a mountain on the map | a wooden marker and a small bell | 2 | one-shot | 1 |

## Environment (amb bus): alive but never busy
Beds are seamless stereo loops, faded in and out (2–3 s), crossfaded as the team climbs (low bed → high bed by
height), and silent where the music should carry (summit). Spot sounds are scheduled at random, sparse intervals.
| bed | where | sound |
|---|---|---|
| meadow | low on Greenvale and Jade Peaks | breeze in trees, a far stream |
| dry | low in Sunstone Canyons | dry wind, sand hiss |
| ice | Frostreach, Aurora Reach | cold hollow wind, drifting snow |
| ember | Emberlands | a deep distant rumble, faint embers |
| alpine | high on every mountain | gusty open wind that grows with height |
| night | camp at night (low maps) | crickets, a light breeze |
| nightcold | camp at night (snowy maps) | wind on the tent, fabric flutter |
| rain | the storm event | rain on rock, with thunder spots |
| title | title screen | a soft high night wind |
| spots | per map | Greenvale and Jade songbirds, a canyon hawk, Frostreach ice creaks, Emberlands rumbles, Aurora shimmers |

Haptics (`buzz`) stay as they were.
