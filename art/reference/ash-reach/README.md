# Ash reaching for the strand (assets/climbers/redcat/ash-reach.png)

Made with PixelLab `inpaint_image_pro_flash` on Ember's `climb/0` frame (128 px), so every pixel outside the mask
stayed exactly as drawn:

1. `source-climb0-with-guide-thread.png`: the frame with a thin white guide thread drawn above Ash (outside the
   mask) for her to look and reach at.
2. `mask-pose.png` (white = redrawn): Ash, plus the sky above and behind her up to row 18, so she can lift her head
   and a paw but not grow. `prompt-pose.txt`, seed 44 (of 11/22/33/44; earlier masks that were taller made her grow
   and stand, narrower ones gave stick legs, a 64 px crop lost the scene and floated her head).
3. `mask-paw.png`: only the raised paw, redrawn with `prompt-paw.txt`, seed 6 (of 5/6/7) for a rounded paw with
   pink toe beans.
4. Cut out by hand: only the masked pixels of the result, the thread removed, two stray pixels cleared, one gold
   pixel on her chest painted grey. `result-climb0.png` is the finished frame.

The game (js/scene/ash.js) swaps this Ash in for the drawn one on any of Ember's frames during a swipe, placed by
Ash's head (assets/climbers/redcat/ash.json; on climb/0 the head is at 54.3, 32.2 and the sprite's top-left at
39, 16).
5. The paw redrawn by hand smaller (4x4, two pink toe beans) after the owner found it too big; the PixelLab
   one is paw-big.png.
