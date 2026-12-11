# Onyx's climb, redrawn with his near hand on the rock (2026-12-11)

Onyx (modcut) is drawn over Birch's (lumberjack) poses. His earlier climb held the near hand a few pixels short of
the rock, further back than Birch's own, so even placed by hand and toes he showed a hand in the air in about a third
of frames. These 12 frames were redrawn the usual way (one reference picture, `art/reference/onyx-ref.png`, posed by
skeletons in one `animate_with_skeleton_v3` call; look as in `art/tools/camp-poses.py`, seed 4242), with one change
to the skeletons: in each of Birch's climb frames the near hand (RIGHT ARM) is moved out to two pixels short of that
frame's knee line (CLIMB_GEO.wall in js/scene/climber-art.js), its elbow half as far. The far arm, hidden behind the
body, is left as estimated. `keypoints.json` holds the edited skeletons (one list per frame).

Cost: 1.3 generations for the skeletons, 3 for the drawing. Measured afterwards (the game's own placement over 1,200
heights): hands more than 2 px off the rock in 1% of frames (was 30%).

His clothing layers for the climb were refitted with `art/tools/clothes-refit.py modcut climb`: shifted to the new
frames, and the puffer jacket's and chicken suit's sleeves carried on over the forearm that now reaches further.
