// The birds that bring the summit prize, one for each map, as recurring characters of the mountains: each flies in
// with the team's bundle, drops it between the climbers and flies on (js/scene/delivery.js). Each is a wing beat of a
// few frames, all drawn by PixelLab from one approved picture (art/birds/<map>-ref.png), facing right.
//   name   what the panel calls it (English; its Turkish is in js/lang/tr.js)
//   n      frames in the wing beat (assets/birds/<map>/<i>.png); glide: the frame held while it glides
//   feet   [x, y] of its talons in each frame, where the bundle hangs while it carries it
//   fps    wing beats' frame rate; call: its cry as it comes in (a sound in js/audio/sfx-bank.js)
import { asset } from "../core/base.js";

export const BIRDS = {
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
// the bird of a map (until a map has its own, the golden eagle flies there)
export const birdOf = theme => (BIRDS[theme] ? theme : "green");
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
