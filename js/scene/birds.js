// The birds that bring the summit prize, one for each map, as recurring characters of the mountains: each flies in
// with the team's bundle, drops it between the climbers and flies on (js/scene/delivery.js). Each is a wing beat of a
// few frames, all drawn by PixelLab from one approved picture (art/birds/<map>-ref.png), facing right.
//   name   what the panel calls it (English; its Turkish is in js/lang/tr.js)
//   n      frames in the wing beat (assets/birds/<map>/<i>.png); glide: the frame held while it glides
//   feet   [x, y] of its talons in each frame, where the bundle hangs while it carries it
//   fps    wing beats' frame rate; call: its cry as it comes in (a sound in js/audio/sfx-bank.js)
import { asset } from "../core/base.js";

export const BIRDS = {
  // the white dove of the owner's storyboard (2026-12-14), drawn with PixelLab from a crop of it in the eagle's style
  // (art/birds/dove-ref.png), its wing beat animated from that picture; it brings the prize on every map for now
  dove: {
    name: "white dove",
    // 8 drawn keys (art/birds/dove-keys) with PixelLab in-betweens between them (ANIMATION_BIBLE.md "In-betweens"):
    // three on every step of the slow upstroke and glide, one or none at the bottom of the stroke, where a real wing
    // snaps through; fps keeps the beat the keys had (12 a second over 8 frames)
    n: 27,
    glide: 8,
    fps: 40,
    call: "coo",
    feet: [
      [29, 51],
      [29, 51],
      [29, 50],
      [29, 50],
      [29, 50],
      [29, 50],
      [29, 49],
      [29, 48],
      [29, 48],
      [29, 48],
      [29, 48],
      [29, 47],
      [29, 47],
      [29, 45],
      [29, 46],
      [29, 46],
      [29, 46],
      [29, 47],
      [29, 48],
      [29, 48],
      [29, 48],
      [29, 49],
      [29, 50],
      [29, 50],
      [29, 50],
      [29, 50],
      [29, 51]
    ]
  },
  green: {
    name: "golden eagle",
    n: 8,
    glide: 1,
    fps: 11,
    call: "hawk",
    feet: [
      [24, 50],
      [24, 49],
      [23, 46],
      [22, 46],
      [22, 43],
      [22, 42],
      [22, 42],
      [23, 44]
    ]
  }
};
// the bird of a map: the white dove everywhere (the owner's storyboard); the golden eagle is kept for a map that
// wants it back (birdOf would then return "green" for it)
export const birdOf = () => "dove";
const IM = {};
export function birdFrames(id) {
  if (!IM[id])
    IM[id] = Array.from({ length: BIRDS[id].n }, (_, i) => {
      const im = new Image();
      im.src = asset(`assets/birds/${id}/${i}.png`);
      return im;
    });
  return IM[id];
}
