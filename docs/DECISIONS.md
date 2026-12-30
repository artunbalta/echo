# Decisions taken on the landing world rebuild

Answers given 2026-09-03, after the four audits. Each one blocked work; each is recorded here so
that an agent reading a task does not have to re-derive the reasoning or ask again. The measured
evidence behind each sits in the remaining-work page, group C.

## C1 — heightScaleM becomes 2,700

Was 900, which put the median slope at 0.85 degrees and left 0.5% of land steeper than 5. At 2,700
the median is 2.54 degrees and 21.8% exceeds 5. Earth is about 6 degrees and 46%, so this is still
half of Earth and deliberately so: the peak becomes 2.7 km on a 200 km-radius body.

`isLand` tests raw elevation and `biome()` takes normalised height, so this changes how tall the
same shape is drawn and nothing else. No terrainVersion, no re-seed, no golden rewrite, no deed
moves. Camera height, walk speed, collider heights, fog distances and the globe's displacement were
all tuned against 900 and are re-derived in the same change.

## C2 — the planet is NOT re-seeded; relief is added to the scene only

The height field stays exactly as it is. Detail displacement is added to the SCENE height only and
tapered to zero at the waterline, so `isLand` stays honest and every parcel boundary, land fraction,
assignability flag, spawn point, golden and deed is untouched.

This was chosen over issuing terrainVersion 2 because anything touching `elevation()` changes 49
source files, every parcel's land fraction, the twelve commons, the sea-level calibration,
PUBLISHED_CAPACITY and the globe, and `manifest.ts` says a new seed is a new planet. The decision
had a deadline: it stops being answerable the day the first deed is issued.

The cost of the middle path, stated plainly: the macro landscape keeps whatever shape the noise
gave it, because the finest feature the field can express is about 1.56 km wide. What is bought is
walking scale, which is where a person actually is.

THE SECOND COST, which was not written down when this shipped and is being written down now.
There are two height functions and they are not the same ground. `sceneHeightAt` is the macro
field: what the globe draws, what the registry assigns from, what `isLand` and every parcel
boundary are computed over. `createSceneHeight` is that plus the displacement, and it is what the
mesh is built from and what the body, the camera and every prop stand on. So invariant I1, the
terrain on the globe is the terrain you walk on, became an APPROXIMATE promise the moment this
landed. The drawn ground stands away from the globe's ground by up to the displacement's amplitude,
4 m by construction, measured at 3.3631 m worst and 0.80 m in the mean over `agreement.test.ts`'s
25,000 samples on the shipped seed; 3.3631 m is 1.246e-3 normalised, and 13,198 of those 25,000
samples exceed the 1e-6 that test was written to enforce.

RE-MEASURED UNDER C19 AND UNCHANGED, because the amplitude it is proportional to did not change.
The divergence is 84.1% of the dial at every amplitude swept from 2 m to 8 m, so this paragraph's
3.3631 m and 0.80 m are 4 m's own numbers and would have had to be rewritten as 0.841 times any
other choice.

As with C4, that is acceptable only because it is documented and tested on both sides, and it is
now both. `agreement.test.ts` holds the macro field at 1e-6, where it measures exactly 0, because
that is the one field the globe and the registry share and a drift there is two planets. It holds
the drawn ground at the amplitude, asserts the tolerance is no LARGER than the dial the
displacement is set from, and asserts the measured worst reaches most of the tolerance so the bound
cannot quietly go slack on a world that lost its relief. A companion test doubles the displacement
and watches the drawn assertion reject it while the macro assertion stays at 0, so the guard has
been seen failing rather than assumed to work.

IT ALSO MOVED A CONTRACT, quietly. `PlacedAsset.z` is the macro height under an instance and was
documented as "metres above sea level", with `PlaceOptions.heightScaleM` promising only that it
"must match the scene builder's". The displacement put z 1.150 m in the mean and 3.799 m at worst
from the ground the scene draws, over the demo cell's 43,108 instances, against 0.163 m and 0.818 m
of mask-grid quantisation alone; 94.7% of that cell would now miss the 0.15 m seating tolerance the
client is held to. No behaviour was wrong, because the client re-seats every instance through
`frame.toScene` and the realtime server does not yet import `@echo/planet` at all. But this is a
file shared with the server by contract and the comment IS the contract. It now says what z is,
what it is not, who may rely on it and that the authoritative ground is the scene's own `heightAt`,
and `assets.test.ts` pins every one of those numbers so the sentence cannot go stale in silence.

What does NOT move is worth stating exactly, because it is the whole reason this option was taken.
The taper reads the lowest macro ground within one lattice step, so every triangle containing the
waterline is undisplaced and the h = 0 contour does not shift by a millimetre. Land fraction,
parcel boundaries, assignability, spawn points, the goldens and every deed are computed on the
macro field alone and none of them can see this.

## C3 — the colour space is fixed at the shared seam, and the globe moves with it

`packages/planet` writes sRGB bytes over 255 into a vertex-colour attribute three reads as linear,
while props go through `new THREE.Color`, which converts. Fixing it at the seam darkens the albedo
about 4x and the light intensities are re-derived in the same change. The landing globe visibly
changes, which was the reason this was a question.

Fixing it only in `terrainChunks` was rejected: it leaves the globe and the walked world telling
different stories about the same colour, which is the exact shape of the bug that put a mirrored
parcel inset into production.

WHAT THE MOVE MISSED, recorded because this seam will move again one day. Every consumer that hands
a colour to a RENDERER was found and converted. The one that does not hand it to a renderer was
not: `scripts/preview-globe.ts` rasterises the very buffers a WebGL layer would take and writes the
PNG bytes itself, so it needed the other half of the transfer and was given nothing. Its ocean fell
from (43, 78, 109) to (6, 17, 34) at full lambert and its rainforest from (57, 107, 75) to
(9, 33, 16). That file's own header promises that if its image is wrong the shipped globe is wrong
too, so for one commit the promise pointed backwards: the product was right and its evidence was a
black sea. `linearToSrgb` is now the return trip, the framebuffer stays linear through lambert and
the box filter, and the encode happens once, at the byte.

WOULD A DISTINCT TYPE HAVE CAUGHT IT. No, and that was tested rather than assumed. Brand `Rgb` as
sRGB bytes and give the linear table a type of its own, and tsc does reject handing one table to
something expecting the other, which is a real class of mistake and not this one. What crossed the
seam here was a `Float32Array` of anonymous numbers, and `Math.round(colours[i] * shade * 255)`
compiles under any branding, because TypeScript has no nominal number; branding the array does not
help either, since indexing a `Float32Array` yields `number` whatever the array is called. So the
decision is not to brand: the churn reaches every colour literal in the package and buys nothing
against the failure that actually happened. What is bought instead is a sentence on
`ParcelMesh.colours` naming its space, and a guard that measures the shipped bytes. The preview now
finds the brightest pixel of open water in the image it just wrote, decodes it with `srgbToLinear`,
and requires it to be `BIOME_COLOUR.ocean` under that pixel's own lambert term to within 4% of the
light. It has been watched failing on the original bug (0.08x), on the transfer applied twice
(7.20x), on a 1/2.2 gamma substituted for the piecewise curve (1.19x), and on a mesh fill sent back
to bytes. Its first draft predicted through the same encode function it was measuring and passed
the double transfer happily, which is the dud-guard shape this repair exists to clear out, so the
prediction now runs through the forward transfer only.

## C4 — the beach rule splits, explicitly, with both sides pinned by a test

The globe keeps the cheap height band as a coastal tint. The scene mask overrides it with a
water-distance test, using the chamfer transform `sampleBiomeMask` already runs.

The elevation band (elev < 0.006) is a 5.4 m vertical strip, which on ground this flat is 990 m wide
at the median and 5,950 m at p95, at 0.48 degrees. Every shore class bands out to at most 160 m, so
several hundred metres of every coast is bare sand with nothing on it.

`agreement.test.ts`'s promise that the terrain on the globe is the terrain you walk on becomes an
APPROXIMATE promise. That is acceptable only because it is documented and tested on both sides. A
silent divergence here would be the same failure as C3's rejected option.

## C4, revisited: the beach rule is NOT why you cannot see the sea

C4 above splits the beach rule, and it is still owed. What is recorded here is that it was measured
and is not the cause of the complaint it was about to be spent on, so it was not spent.

THE COMPLAINT was that a coastal parcel does not show you the sea. Measured on both shipped coastal
routes, standing exactly where the game puts you at the camera it gives you, the sea contributed
0 pixels of 1,024,000, on 847b949ffffffff, which is 45% ocean with its shore 226 m away, and on
847b959ffffffff, whose shore is 78 m away.

WHAT WAS CLEARED, each on numbers. The water mesh is built whenever the region has ocean, is
6,259 m across against a 2,084 m region so it overhangs the fog on every side, sits at sea level,
is submitted on every frame at every station on both routes, and at the shore reads 116 levels of
255 away from the sand beside it. It is not buried by the tripled height scale: 0.4482 of the demo
cell's 416,592 emitted vertices are below sea level, which is its ocean composition exactly. The
beach rule is not the cause either, and it points the wrong way: A9 makes the beach NARROWER, which
grows the rainforest closer to the waterline and puts MORE canopy between a person and the sea.

THE CAUSE was the spawn. `initialMover`'s heading is PI / 2, south, and `initialFollowCamera`'s yaw
is PI, so everybody on every parcel began facing the same compass point, and on both coastal routes
the sea is north. Turning the whole way round at the demo's spawn, no heading reaches 0.35% of the
frame; on 847b959ffffffff the sea is a plain 8.97% at 180 degrees from the shipped one and exactly
zero at the shipped one and the three either side of it. The second cause is the framing: at pitch
0.42 against a 50 degree field of view the top edge of the frame sits 0.94 degrees above the
horizon, so the sea could only ever be a strip jammed under it, and 0 of 2,560 rays at either spawn
reached the sky.

SO THE SPAWN FACES THE SEA WHEN THERE IS ONE IN SIGHT, and the camera comes up until the horizon
stands nine degrees inside the top of the frame. Which way the water is, is a fact about the
terrain, so it is `nearestWaterFrom` in @echo/planet next to `isLand` and `spawnPointFor`, and the
server places people too. The sight range is the fog's own 420 m: past that the sea is 92% fog
colour and turning somebody toward it would point them at a grey wall.

WHAT IT BOUGHT, measured by rendering the frame twice and differencing the water out of it.
847b959ffffffff goes 0.00% to 6.24% of the frame AT THE SPAWN, in rows 172 to 243 of 800 with sky
above. The demo goes 0.00% to 0.07%, which is slivers between trunks, and 120 m of walking along
the heading it now faces reaches 7.95% and open sand. Nothing moves on a parcel with no sea inside
the fog, which is 94.2% of them: heading PI / 2, yaw PI, pitch 0.42, unchanged to the digit.

WHAT IS STILL OWED IS C4 ITSELF. Across the planet the beach rule holds and the numbers are the
ones C4 records. It is a separate defect about what the coast LOOKS like, and it was left alone
here rather than folded into a fix for something it does not cause.

## C20: picking raycasts the surface the globe draws, not a unit sphere

Section 6.1 says picking is "a raycast against a plain unit sphere plus arithmetic", and that
sentence shipped as a bug. The planet is DRAWN displaced to `1 + reliefScale * max(0, height)`, so
the sphere and the ground are two different surfaces and one ray meets them at two different points
on the globe. Over 3,041 live rays on the shipped page the gap came to a median 0.264 and a p95
2.177 degrees against a resolution 4 parcel 0.40 degrees wide: 77.8% of pixels showing land were
answered with a cell other than the one drawn there, and 4.9% of pixels showing SEA were offered as
an assignable parcel. The landing's whole gesture is "point at the planet, every hexagon is one
parcel", and it was telling people savanna was open water.

`raycastGlobe` replaces it. Seen from the planet's centre a straight ray is an arc of directions, so
the march steps in ARC ACROSS THE PLANET rather than in distance along the ray, which is what stops
it tunnelling through a headland at the limb. It costs 0.024 ms a ray against the 0.26 ms the whole
old pick took and the 43.49 ms an intersection of the drawn 1,310,720-triangle mesh was measured at.

THE OTHER TWO CALL SITES MOVED WITH IT, because they shared the assumption. `outlineLift` was
0.0075 of the radius, which on a 200 km planet is a hexagon drawn 1.5 km in the air; seen from off
to one side that lands 0.13 to 1.26 degrees outward from the middle of the disk, which is back
toward the cursor and onto the land beside the answer, and is what made a wrong pick look right. It
is now 0.0006, 120 m, which is what it takes to clear the drawn mesh: the icosphere's flat triangles
stand above the continuous surface the outline is sampled from on 30.7% of the ground, by p99 59.1 m
and 125.9 m at worst. `screenPositionOf` multiplied by the height of the planet's highest peak for
every cell whatever its own height, and now asks `globeRadiusAt`.

THE LIFT COULD ONLY COME DOWN BECAUSE THE DEPTH BUFFER MOVED. The globe's camera ran near 0.01 and
far 100, which spends 24 bits on empty space: one depth step measured 1.13e-4 of the radius at the
globe, 22.6 m of ground, so a 120 m lift was four depth steps and a kilometre of air was the only
way a line stayed visible. The planes are now derived from where the camera is, which puts a depth
step at 0.13 m and the lift 450 steps clear.

## C5 — ASSET_CLASSES gets its own version, separate from terrainVersion

Every ecology change alters what `placeAssets` returns, which is shared with the server by contract,
though none of it touches terrain, sea level, biome boundaries or parcel assignment. Editing
`densityPerKm2` relocates every instance of that class; editing a weight only changes acceptance;
adding a class id moves nothing.

All of it lands behind ONE bump. The scatter re-lays under people's feet once, not a dozen times.

## C6 — drainage runs over a fixed 8.1 km domain with a slope-area threshold

Measured: with no halo, the channel mask's agreement against a 24 km reference runs 0.003 to 0.594;
at a 5,900 m halo it is 1.000 in all four test cells. Without a fixed domain the same ground gets a
different river depending on who asked. A bare accumulation threshold selects 2.5% of one parcel and
91.6% of the coastal demo cell, so it is a slope-area threshold instead.

`channelDistanceM` is a REGISTRY-version change, not a terrainVersion one, so deeds are safe.

Note the same hazard already exists in the shipped contract: `waterDistanceM` is a chamfer over
whatever window the caller passed.

## C15 — the demo's two structures appear only on DEMO_CELL, FOR NOW

The query parameter is honoured only for the demo cell, so nobody can put a campfire on every parcel
by editing a URL, and brief rule 3 holds: no human structures anywhere except the demo's own two.

DEFERRED, AND OWED: what an ordinary parcel offers a person who walks it is a design question with a
fiction behind it, and it is to be planned deliberately at the end rather than settled by default
here. Until then an ordinary parcel has nothing to do in it, and A6 exists to make the inspector say
that honestly rather than draw a posterior nobody moved.

## C16 — mid-range laptop is the reference, and the ceiling stays 600k

Target is an M1 MacBook Air or an integrated-GPU Windows laptop, not the M4 Pro every number so far
was measured on. The ceiling stays 600,000 triangles and 120 draw calls, and measurement is taken
with vsync OFF, because at 120 Hz a p50 of 8.3 ms hides however much headroom there really is.

This makes the per-cell chunk split mandatory rather than optional: a homogeneous rainforest parcel
currently submits 844,775 triangles and the worst of 120 sampled cells submits 1.43 M.

## C17 — the ground is darkened UNDER CANOPY, not everywhere

Phase 2 claimed the ground-brighter-than-canopy inversion was fixed. It was reduced 3.8x and not
fixed: measured with 128x80 rays through the real camera on the frozen dusk frame, 98.25% of ground
pixels on the ordinary parcel are still brighter than the median canopy pixel, and 99.85% on the
demo. The ratio went 4.87 to 1.28 and 6.75 to 1.44.

The cause was not what the commit said either. ALBEDO_FIX 3.7 multiplies the key, the fill and the
shadow floor; the seam conversion darkens rainforest albedo by 3.568. 3.7 / 3.568 = 1.04, so on
terrain the fix and its re-derivation cancel to within 4%. What actually moved the ratio is the
props, which were already in the right colour space and were brightened by the terrain's error
factor: canopy 9.96 to 26.87 sRGB luma, which is 3.59x in linear.

Lowering the exposure globally was rejected. Open ground receiving skylight and reading brighter
than dark green foliage is not wrong, it is what dusk looks like in the open; a global cut would
make desert and beach darker than they should be and would darken a night that is already dark.
What is wrong is the same thing happening under a closed canopy, where a real rainforest floor
receives 1 to 2% of the incoming light.

So the ground is shaded by CANOPY CLOSURE. The cost is admitted: closure has to be computed
somewhere, and that is more work than one constant.

BUILT AND MEASURED. `apps/web/src/game/world/canopyClosure.ts`, one more layer in parcelWorld's
list, after the scatter because it needs the placement and after the terrain because it writes into
the ground's own vertex colour. 17 ms at build on the ordinary parcel against that build's 193 ms
of terrain and 388 of scatter, and nothing at all per frame.

WHAT THE RENDERER WAS ACTUALLY MISSING, which is not what this decision guessed. Muting each light
in turn on the frozen frame and re-reading the same ground rays: the floor's linear luminance is
0.0183 on the parcel, of which the hemisphere FILL carries 0.0126, 69%, and the key 0.0058; on the
demo it is 0.0227 split 0.0133 fill and 0.0094 key. On open sand the same measurement comes back
the other way round, 0.1594 fill against 0.4494 key, which is exactly what a 16 degree sun on
unshadowed flat ground should give. So the forest floor is not short of KEY light: the key is
already only a third of it, because the shadow map is working and the long dusk shadows in the frame
are real. It is short of nothing at all, because a hemisphere light in three is occluded by no
geometry whatsoever, and a floor with fourteen metres of leaf over it therefore receives every
photon of sky that a beach does. That unocclude-able fill is two thirds of the light on the floor
and all of the light on the floor a tree is standing over.

SO THE TERM IS A SKY OCCLUSION AND IT IS DERIVED. Crowns are a layer of optical depth L, the crown
area standing over a square metre of ground; a ray leaving the floor at t from vertical crosses
1/cos(t) of it; a diffuse floor weights its hemisphere by cos(t). What survives is
2 * integral(0..1) u exp(-L/u) du = 2 E3(L), and the grazing directions do the work: at the L this
world grows the vertical ray survives at 0.549 and the whole sky at 0.383. The same integral gives
the spatial kernel, W(d) = h^2 / (pi (h^2 + d^2)^2), a bell whose half width is the crown's own
HEIGHT, which is why a 26 m clearing under 13.7 m trees does not get all of its sky back and why a
lattice of hard-edged instances yields a smooth field. ASSET_CLASSES decides WHETHER a thing is a
tree, on the collider height it already carries; scatterGeometry decides HOW MUCH, as the silhouette
of the drawn form above head height, rasterised from above. So a dead tree is classified as canopy
and casts almost no shade, and nobody had to write that down.

THE PIXELS, 128 by 80 rays through the real camera on the same frozen dusk frame this complaint was
measured on, before and after:

  ordinary parcel  ground/canopy 1.272 -> 0.925, share brighter than the median canopy pixel
                   98.25% -> 21.17%; under a crown 1.630 -> 1.202 and 98.35% -> 55.65%
  the demo         ground/canopy 1.424 -> 1.120, share 99.85% -> 34.35%; under a crown
                   1.174 -> 0.822 and 100% -> 13.40%

AND THE NEGATIVE, which needed a third route, because NEITHER shipped route has one square metre of
open ground in view: every ground pixel on the parcel is within 14.9 m of a canopy tree and every
one on the demo within 17.6 m, since the camera only ever sees the near field and the near field is
dressed at full density. On 847b959ffffffff, where 87.9% of the ground within 120 m of the spawn is
beach and 12.1% is sea, the whole visible floor moves 1.5% in linear luminance and the sand right
under the palm crowns moves 5.3%. That sand is not far from the trees either, a median 18 m from the
nearest palm, and it is the point: closure is how much crown is overhead and not whether one is
near, and two palm fronds are not a canopy. Comparing the frames themselves, 0.2% of the beach's
pixels moved by more than 8 levels of 255 and none by more than 16, against 56.7% and 9.5% on the
parcel and 42.7% and 13.6% on the demo. Over the region rather than the frame, 94.7% of that cell's
vertices are untouched, 93.1% of the demo's and 90.7% of the parcel's, and every vertex further than
80 m from a canopy tree is unchanged TO THE BIT on all three, which is what the cutoff at three
crown heights buys and what the test asserts.

WHAT THE MEASUREMENT SAYS ABOUT THE FOREST, which is worth more than the shading. The crowns cover
0.61 square metres of every square metre of ground over the parcel's near field and 0.52 over the
demo's, so the floor keeps 38% of its sky. The 1 to 2% this decision quotes is L near 5. This
planet's rainforest is about eight times thinner than the thing it is named after: 4,500 buttress
candidates per square kilometre against a real 40,000 to 60,000 stems, with a drawn crown 7 m across
against a real 15 to 25. The part of the inversion that survives, and it is the part that keeps the
parcel's ratio at 0.92 rather than under a half, is the forest being thin and not the floor being
wrong. Making it a real rainforest is an ASSET_CLASSES change and lands behind C5's one bump.

PALETTE.shadow is the floor BY CONSTRUCTION: the blend is towards the ink rather than towards zero,
so no future density can reach black, and the darkest vertex measured on any of the three routes
sits at 2.47x the ink's own luminance. `apps/web/tests/canopyClosure.test.mts` holds all of it, and
every assertion is two-sided; the constant-closure failure it exists to catch was watched failing
four of its six tests.

## C18 — A10's paint is re-derived against the ground a person can SEE

A10 was supposed to make the floor varied. Measured, it made the floor darker and left it flat.

Three renders of the same frozen frame settle it. Shipped: ground luminance p05/p50/p95 =
27.7/29.7/62.1. Every terrain material forced to ONE flat colour, lights untouched: 34.0/34.0/70.2,
a WIDER spread. Paint left in place with the key and fill zeroed under a single white ambient:
0.0095 log-variance against the shipped 0.2322, which is 4.1%. So 94% of what the headline metric
measured is light falling on tripled relief, and the 48/48/48 to 28/30/62 improvement was bought by
A8, not A10.

Over the ground a player can actually see, farthest ray 66 m, the albedo standard deviation is 1.1
levels of 255. The guard did not catch it because groundColour.test.mts asserts over the whole 4 km
disk, where the standard deviation is 10.34 levels. The test passes on a configuration nobody looks
at, which is the sixth instance of that pattern in this project.

What A10 did do is real and is kept: it moved the floor's mean albedo from 0.0908 to 0.0512 linear
luminance, 2.26x darker in view.

The amplitude is re-derived against the near field, the test moves to the near field, and where
per-vertex colour cannot carry the scale (leaf litter is not a 12 m feature) A28's fragment patch
carries it instead.

ANSWERED, AND THE ANSWER IS THAT THE AMPLITUDE WAS NEVER THE PROBLEM. The 1.1 reproduces exactly,
off the shipped `paintRegionGround` at the real camera's own ray positions: 1.103 on the ordinary
parcel and 1.105 on the demo, against 0.000 for the biome table the paint replaces. What the same
rays add is the reason:

  distance band          0-10 m   10-20   20-30   30-45   45-90
  share of ground rays    43.4%   39.8%   12.4%    3.6%    0.8%
  albedo sd, levels/255    0.23    0.70    0.80    1.08    2.26

Eighty-three percent of the ground a person looks at is inside twenty metres, the whole visible
floor touches 25 distinct 12 m lattice cells, and inside ten metres it is one triangle with a
Gouraud gradient across it. Over the same rays a unit value field delivers 0.202 of itself into the
0 to 10 m band at half a metre, 0.171 at 4 m, 0.053 at 12 m and 0.007 at 36 m, against its own sd of
0.204. Thirty-six metres is three lattice steps and is the finest thing a 12 m mesh can draw without
aliasing, so the vertex paint reaches the ground under a person's feet at 3.6% of whatever amplitude
it is given: a factor of 26 that no re-weighting closes. That is what settles A28 below.

WHAT THE RE-DERIVATION DID CHANGE. The noise ladder's workhorse moves from 72 m to 48 m, because
measured at those same ray positions the frame spread each rung delivers per unit of its own
amplitude is 0.101 at 36 m, 0.076 at 48, 0.046 at 72 and 0.007 at 216, and the rung carrying the
largest weight was delivering the least. It is nearly free: a value field's mean is 0.5 at any
wavelength, so no pinned biome mean moved by more than 1.5 of its 4 allowed, and the lattice fizz
improved from 0.362 to 0.353 on the parcel. Weighted by how much of the eye each square metre takes,
the albedo spread inside 66 m went 2.96 to 3.34 on the parcel and 2.91 to 3.36 on the demo, and at
the two shipped spawns 1.96 to 2.94 and 1.92 to 2.99. Three things were tried and rejected with
their numbers, and they are recorded in the ladder's own comment: swapping the fine and mid weights
(0.4% of spread for 6% more lattice step), shortening the 216 m rung (2.2 of the demo's 4 allowed
drift), and saturating `swell` harder (9%, at the cost of turning a derived relief constant into a
sign).

THE GUARD MOVED AND IT MEASURES ALBEDO. `groundColour.test.mts` keeps the whole-disk assertion,
which catches a recipe that stopped painting, and gains two that are about the floor underfoot. The
instrument is camera-free and derived rather than picked: an eye h above the ground sees a patch at
horizontal distance r under a solid angle proportional to h / (r^2 + h^2)^1.5, which is the inverse
square law times the grazing cosine, so half of what a standing person sees is inside h*sqrt(3) and
93% is inside 66 m. At this game's own eye height, read off FOLLOW_CAMERA rather than copied, that
predicted median is 7.8 m against 10.7 m measured over 6,045 real camera rays. It samples the DRAWN
surface at 1 m rather than the lattice, because the near floor is one triangle and its corners are
12 m apart. Measured medians over about 120 standing points: 3.36, 3.37, 7.53, 7.08, 4.57.

THE SECOND GUARD IS THE ONE THAT PROVES THE MOVE. Pushing the whole ladder from 36 / 48 / 216 m out
to 216 / 432 / 864, which is exactly the failure this decision describes, leaves the disk standard
deviation at 9.0 of its required 4 and every one of the twelve pre-existing A10 assertions passing,
while the near-field median falls to 2.01 and 1.98 and the new guard fails. Forcing the floor to one
colour prints a spread of 0.00. The fizz half was moved to the near-field denominator, which is 3x
smaller than the disk's and is the one the eye actually compares against; where it stops working is
written down rather than papered over, at 18 m and not 22.

AND A28 IS DONE HERE RATHER THAN LEFT, because the measurement above makes it the only instrument
that reaches the near field. `apps/web/src/game/world/groundGrain.ts`: a fragment patch on the same
MeshLambertMaterial, three octaves of value noise at 12, 2.7 and 0.6 m, moving the ground along the
axis between the two palette materials that biome is a mixture of at the metre scale, carried per
vertex as three normalised bytes. It costs 16 microseconds a frame on the ordinary parcel and 1 on
the demo, measured against the material with no patch on it at all rather than against a swing of
zero, which a driver is free to fold away. The near band's albedo sd goes 0.53 to 2.01 and 0.60 to
1.92 while the bands past twenty metres do not move, so the floor reads 2.01 / 2.36 / 1.87 / 1.57 /
1.69 front to back: one surface, not a gradient toward the camera.

THREE THINGS ABOUT IT ARE DERIVED RATHER THAN DIALLED. It is a RELATIVE swing on (colour - ink),
which is the same thing C17's closure multiplies, so a floor keeping 46% of its sky gets 46% of its
mottle; adding a colour instead would have made the grain glow under the trees, brightening exactly
the ground C17 spent a layer darkening. It is clamped at three standard deviations, which makes the
worst swing 0.336 of (colour - ink) at the widest pair in the table, so the art bible's ban on black
holds by construction. And each octave fades out on `fwidth` of the world position, the metres of
ground one pixel covers at that fragment, which already carries the grazing angle a floor is always
seen at: full strength at 8 pixels a period, gone at 3. That is texture LOD by hand, it is also the
physics, and it is why the grain does not fight the paint at the crossover and does not shimmer at
the back of the frame on any viewport.

THE FLOOR IS KEPT ON THE RIGHT SIDE OF NOISE BY A STATED CRITERION, not by taste: the near band's
albedo spread is matched to what the paint already draws past twenty metres and not allowed to
exceed it. 0.24 of swing was rendered and looked at beside 0.16 and rejected on that criterion, at
about 3.0 against the far band's 1.87. At dusk neither is conspicuous, and that is correct: this
decision's own measurement is that 94% of the rendered floor is light, so a 12% albedo swing on a
floor at sRGB 24 is 1.2 levels against the 10.4 the shadow bands already put there. At midday it is
plainly visible and it reads as leaf litter.

THE TWIN IS PINNED RATHER THAN TRUSTED. groundGrain.ts states the arithmetic twice, as GLSL and as
TypeScript, both built from the same constants, and a twin that had drifted would pass every node
test while the ground drew something else. `tests/e2e/groundGrain.spec.ts` renders the SHIPPED
material on a plane under an orthographic camera and a white ambient at PI, where the metres of
ground per pixel is a constant the test chooses, and compares 6,400 fragments against the twin: they
agree to 0.60 levels of 255 worst case and 0.25 on average, which is byte quantisation plus the float32 a GPU rounds a 32-bit hash into. Changing the twin's hash mixer alone takes that to 24.8, one
octave's weight in the shader alone to 7.4, and not installing the patch to 15.4. The far end of the
same render, where every octave is under three pixels a period, has to come back at exactly the
ungrained colour, and taking the fade out takes its spread from under a tenth of a level to 4.4.

ONE BUG WORTH RECORDING, because it was caught by the pixels and not by reasoning. Every
multiply-and-xor hash returns zero for the cell (0, 0), and the region's own frame puts the camera
at the origin. Measured over the parcel's 6,045 ground rays the grain's mean came back at -0.83 of a
standard deviation where the same function over a 1.6 km patch gave -0.001, and the whole near floor
rendered 4.3% darker than the paint said it should be. A hash that is wrong at the origin is wrong
exactly where this world is looked at, and a test that sampled only far from it would have called
that hash perfect; the shipped test samples both.

### C18, corrected after review

The numbers first recorded here were taken over a full 360 degree disk around the standing point,
and a person is not a disk. The shipped camera is fov 50 at 1280 by 800, a horizontal half angle of
36.7 degrees. Measured at that wedge instead, over 121 standing points times 8 headings:

  near-field albedo spread, ordinary parcel   2.21 before the re-derivation, 2.45 after
  near-field albedo spread, demo              2.15 before, 2.44 after

not the 2.96 to 3.34 and 2.91 to 3.36 recorded above. The re-derivation is worth about a tenth of a
level of 255 at the camera, not a doubling, and both numbers are under the 3 levels the decision set
out to reach.

The counterfactual renders say the same thing from the other side: of the frame's ground variance,
83.0% is light, 3.8% is the paint alone and 11.1% is the covariance between them, which is C18's own
diagnosis of the state it was written to fix, arriving again after the fix.

Where the variation is not: 43.5% of the frame's ground rays land inside 10 m, and there the albedo
standard deviation is 0.47 of one level of 255. Per-vertex colour on a 12 m lattice cannot carry a
metre-scale thing. A28's fragment grain is what can, and its swing was set to 0.16 after 0.24 was
rendered, looked at and rejected for making the floor underfoot the loudest thing in the frame.

So C18 is PARTLY achieved and the rest was traded away deliberately. What it did buy is kept and is
real: the floor's mean albedo went from 0.0908 to 0.0512 linear luminance, 2.26x darker in view, and
the paint at the camera's own rays doubled from 1.11 to 2.28 levels. What it did not buy is a floor
that reads as varied underfoot, and buying that means overriding a rendered-and-rejected decision on
how loud the ground may be. That is a fresh question, not a bug, and it is left open.

The guard was rebuilt to measure the wedge and to say in its own comment what it cannot separate.

## C19 — the displacement amplitude stays at 4 m, and the ladder behind it is measured at 2,700

RE-SWEPT AND ANSWERED. The ladder was re-run at the shipped height scale by the method
`DEFAULT_DETAIL`'s comment records: 400 assignable land parcels from one seeded stream, sampled on
the 12 m mesh lattice, cut to the deed line and to `isLand`, one slope reading per emitted triangle
from its own normal, 9.41 M triangles. Every figure the first sweep recorded came back to the digit
it was printed at, which answers the question this decision was opened on. That ladder had already
been measured at 2,700. What was written against 900 is the last paragraph of the same comment, the
one setting the displacement's 1.18 degrees against the old world's 1.03, and it is corrected there.

WHY THE DRAWN-MESH EVIDENCE DOES NOT PICK A DIFFERENT NUMBER, which is the part worth keeping.
Slopes compose in QUADRATURE, so a walking-scale tilt laid on ground that is already tilted cannot
move that ground's slope percentiles, and the two shipped routes are not typical ground: the
ordinary parcel's region has a median slope of 4.26 degrees and the demo's 7.53, against 2.44 over
the 400 parcels, and 2.56% and 1.19% of them are under a degree against 20.1% of all land. On the
ordinary parcel it takes 6 m of displacement to move the median 2.8%, 8 m to move it 7.4% and 12 m
to move it 20.6%, by which point the planet's land over 5 degrees has gone from 18.8% to 41.6%. And
the demo's share over 5 degrees, which this decision recorded moving the wrong way at 4 m, 79.27 to
78.88, moves the wrong way at 2, 3, 4, 5 and 6 as well: 79.14, 79.03, 78.88, 78.94, 79.08, and it
only turns around at 8. That is what a 5 degree threshold does sitting in the lower tail of a
distribution whose median is 7.53. No amplitude removes it, so it cannot choose one.

WHAT THE RE-RUN ADDED, because the first sweep's two statistics cannot decide this alone. Land
under 1 degree, which is ground a walker cannot feel, runs 20.1% of all land undisplaced and 11.8%
at 4 m: 41% of it gone. The share of 96 m walks, about twenty seconds, on which the ground changes
between rising and falling by at least 10 cm somewhere runs 0.5% undisplaced and 25.0% at 4 m,
because 96 m of a 1.56 km feature is a straight grade and this displacement is the only thing on
the planet that turns under a foot. Per extra metre of dial, the level ground removed per point of
steep ground added runs 6.3, 6.3, 4.1, 2.5, 1.4, 0.8, crossing one between five and six; read
"level" at half a degree instead of one and it crosses between three and four. The knee is in three
to six whichever way it is read, four is the middle of it, and four is what ships. Six would buy
58% of the level ground for 28% more steep ground and a 27% heavier median; eight, 68% for 54% and
44%.

THE THREE THINGS THAT WERE WATCHED, all re-measured at the chosen amplitude.

PROP SEATING is untouched, and is now pinned as untouchable. Measured over every emitted triangle
rather than a sample of them, the gap between the height function and the drawn triangle is
1.2285 mm mean and 81.13 mm worst on the ordinary parcel's region and 2.7971 mm and 141.68 mm on
the demo's, and those numbers are identical to four decimal places of a millimetre with the
displacement off, at 4 m, at 8 m and at 40 m. `scene.test.ts` used to assert
the property at the dial, which would report a small number at any small dial; it now asserts it at
ten times the dial, so it is pinned to the lattice-linear construction rather than to the value, and
a future amplitude cannot break it quietly.

THE GLOBE-TO-GROUND DIVERGENCE does not move, because the amplitude does not. Measured worst
3.3631 m of the 4 m tolerance and 0.8003 m mean over `agreement.test.ts`'s own 25,000 samples,
which is exactly what that file records. Swept, the divergence is 84.1% of the dial at every
amplitude from 2 to 8, so `DRAWN_TOLERANCE_M` would have had to become 0.841 times whatever was
chosen and C2's admission above would have had to be rewritten with it. Neither had to move.

THE WATERLINE PROMISE is still exact. Zero sign flips over 1,731,128 points at 1 m spacing within
30 m of sea level on the 45% ocean demo cell, zero over its 416,592 lattice vertices, the drawn
zero contour identical segment for segment at a worst endpoint move of 0.000 m, the dry fraction
identical at 0.551752311, and `isLand` agreeing with the sign of the drawn ground at all 618,556
points tested. `scene.test.ts` now holds the OFF-lattice half of that, which nothing held before:
a hollow narrower than one 12 m step is exactly where a coastline can move without any vertex
noticing, because all four corners of its quad are dry and fully displaced, and the taper's
one-step erosion is the only thing that stops it. Taking that erosion out produces 186 flips at the
shipped dial, which is how the new guard was watched failing.

## C7 — the cave is instrumented, so it measures behaviour rather than a button

Measured: 96% of the +0.698 dominance move on one `enter_cave` came from `risk_index`, and
`risk_index` is a literal at every call site. `sliceLayer.ts` sends 0.75 and 0.1, `flow1Beats.ts`
sends 0.8 and 0.1, and `ingest.py` hardcodes the same 0.75 as its fallback. It carries exactly the
information the action name already carried, so the split was never label against behaviour: it was
the label reaching the posterior twice, once through an embedding and once through a lookup table
shaped like a float.

The engine already routes `thoroughness01`, `persist_after_fail` and `still_ms` as continuous
manner, and the cave sends none of them. So the cave gets real signals: hesitation at the threshold,
whether the mouth was circled before entering, whether the entry was followed by an immediate exit.
This is instrumentation on the CLIENT. `services/ml` stays frozen and untouched.

## C9 — you get the parcel you pointed at

Two pieces of copy contradict each other today. `HeroPlanet` says you will stand on the piece you
pointed at; `ClaimClient` says land is assigned at random and cannot be picked. The brief settles
it: pick a parcel on the landing, press the demo, land in THAT parcel.

So the claim flow takes the walked cell and the `ClaimClient` copy is corrected. The cost is
admitted: popular cells now need a collision rule, which random assignment did not.

## C12 — the response says which embedder answered

The same event returns +0.848 through Voyage and +0.698 through the hash fallback, and nothing in
the response distinguishes them. Production uses Voyage and falls back silently without a key, while
acceptance runs against the mock, so a rate limit can change the answer and no record of it exists.

Pinning one embedder was rejected in both directions: pinning Voyage makes the world stop measuring
entirely whenever Voyage is down, which is harsher than today's graceful fall; pinning the hash
makes measurement deterministic and semantically empty, and the review measured it moving the
`enter_cave` against `stay_safe` contrast the wrong way.

So the response carries the embedder's identity, every golden records which path it was taken on,
and the measurement describes itself. This is the smallest change that makes the number honest.

## C14 — the cold world is early-Holocene tundra

Moss and lichen tundra, not Pleistocene mammoth steppe. This decides 47,609 km2, the second largest
land biome, and it sets `grass-tuft`'s weight there, the moisture emphasis, and whether cushion
plants or bunchgrass dominate.

Recorded plainly because the two readings pull opposite ways and this one departs from the brief's
own wording. Anatomically modern humans appear in the Pleistocene, roughly 300,000 years ago, and
moss-and-lichen tundra is a Holocene development, so on "the world as it was when the first human
was born" the literal answer for this biome is mammoth steppe. The familiar tundra was chosen
instead. The rule therefore reads: pre-agricultural Earth everywhere, with the cold biome taken at
its post-glacial form. Nobody needs to re-open this; it is a decision, not an oversight.

## C20 — only things 1.7 m and taller cast a shadow

The same threshold the colliders already use, and for a related reason: below it, a thing is
something you shoulder through rather than walk around, and its own shadow disappears into the bands
the canopy is already casting.

The bill this pays. After the A7 split the shadow pass is 345,055 triangles at the parcel's spawn,
which is 78% of the whole frame and 58% of C16's entire budget before the main pass draws anything.
The split cannot touch it: the 240 m shadow box follows the lens POSITION and not its direction, so
over sixteen headings the shadow pass moves by 1,479 triangles in total. Thicket alone is 14,060
instances at 20 triangles, about 281,000 triangles, and it is the largest single contributor.

At dusk, which is where this world spends its time, the long shadows come from the trees. That is
what makes this the cheap half of the trade rather than a loss.

### C20, built and measured

WHAT IT DOES TO THE REGISTRY'S OWN FLAG, which was the open question. `ASSET_CLASSES.castsShadow`
was authored by eye and this decision does not replace it: the two are ANDed. Over the whole table
the disagreement runs in ONE DIRECTION ONLY. Five classes are flagged true and stand under 1.7 m,
thicket 1.6, berry-bush 1.1, fallen-log 0.9, shore-rock 0.8 and driftwood 0.5; NOT ONE is flagged
false and stands at or above it. So the conjunction and the height test alone select the same eight
classes on the shipped table, C20 is a pure narrowing, and what the flag is still for is stopping
arithmetic from handing a shadow to some future tall class that should not have one, a pane, a
mist, a thing made of cards. Both halves are pinned in `scatter.test.mts`: the five names with their
heights, so a table edit that moves a class across the line has to come here and say so, and the
one-directional claim, so authoring a tall class with the flag false fails where this paragraph can
be corrected rather than passing quietly and leaving it wrong. The threshold has one home,
`SHOULDER_HEIGHT_M` in scatterLayer.ts, and a caller overriding `blockingHeightM` for movement
reasons does not move it.

THE BILL IT PAID, whole frame, both passes, on the real GPU with vsync off, at the spawn and over a
real 360 degree turn of 24 headings each read back off the camera's own yaw:

                     at the spawn        worst over the turn      headings over 600,000
  8482589ffffffff    444,052 -> 325,308  615,220 -> 497,080       6 of 24 -> 0
  8496a91ffffffff    654,655 -> 538,179  658,396 -> 541,768      24 of 24 -> 0
  8477057ffffffff    642,787 -> 527,555  668,653 -> 553,481      12 of 24 -> 0
  847b949ffffffff    365,589 -> 280,561  550,837 -> 476,959       0 of 24 -> 0

Both columns of a row are one session on one machine. The e2e re-reads the two shipped routes in
its own and gets 326,414 and 511,322 on the parcel and 283,578 and 476,959 on the demo.

ALL FOUR ROUTES NOW FIT C16 AT EVERY HEADING, including the two that were over AT REST. The
scatter's own shadow pass halves everywhere: 243,114 -> 125,846 at the parcel's spawn, 235,121 ->
119,545, 238,874 -> 124,694, 178,195 -> 92,119, and its worst over 33 stand points 245,215 ->
127,551, which is 21.3% of the whole frame's budget against the 45% the guard allows a pass that
draws no picture. It gives back draw calls rather than spending them, 5 to 3 on the parcel and 7 to
3 on the demo. C21 is still owed and this does not do its job: the main pass at the worst heading
is 284,259 on the parcel and did not move.

WHAT THE PICTURES LOST, and they were rendered and looked at rather than reasoned about: twelve
poses, two routes, dusk and midday, 1280 by 800, differenced pixel by pixel with the UI masked out.
The largest change on any of them is 2.1% of the frame moving by more than 4 levels of 255 and 1.3%
by more than 8, on the parcel at MIDDAY; at dusk the worst is 1.6% and 1.2%. For scale, C17's
canopy closure moved 56.7% of the same parcel's pixels by more than 8. Every changed pixel got
BRIGHTER, and the mean shift over a whole frame runs +0.00 to +0.32 levels.

WHAT IT IS, at the crops: a thicket loses its CONTACT SHADOW and its self-shading. The band it laid
on the ground beside it goes, and the leaf that was half in its own shade lights evenly, so the bush
reads flatter and a little less seated. On open sand the same thing happens to driftwood and
shore-rock, and there it is smaller still because those forms are half a metre. No clearing stopped
reading as a clearing: the corridors the scatter sweeps are drawn by canopy bands 5 to 20 m long
from trees that still cast, not by the bushes at their edges.

WHY SO LITTLE, and this is the number that answers the decision's own claim. Projecting every drawn
triangle along the key onto the ground over a 160 m square at the two shipped spawns: at dusk the
silenced classes shaded 6,123 m2 of the parcel's near field and 6,604 of the demo's, and 82.6% and
85.1% of that was ALREADY inside a shadow the canopy still casts. Ground in shadow goes 87.6% ->
83.4% and 88.1% -> 84.2%, so 4.15% and 3.84% of the near field goes from shaded to lit. AT MIDDAY
THE CLAIM IS HALF AS TRUE: with the sun at 78 degrees the bands are short and only 46.2% and 49.6%
of the lost shade was already covered, and 6.16% and 6.18% of the ground brightens. This world
opens at dusk, so the cheap half of the trade is the half it spends its time in, but "the shadow
disappears into the canopy's bands" is a statement about a 16 degree sun and not about the class.

C17 AND C20 DO NOT COLLIDE, checked rather than assumed. The closure's canopy line is 4 m and this
one is 1.7, so every class the closure reads as canopy still casts and nothing it darkens the
ground from stopped shadowing it; what C20 silenced is entirely below what C17 ever counted. Ground
under a thicket is still darker than a clearing and the closure is what makes it so: measured on
847b959ffffffff, the only shipped route with open ground on it, a lattice vertex under a thicket
keeps 62.3% of its albedo against a clearing's 100.0%. It works because 97.9% of the parcel's
14,060 thickets and 96.2% of that beach's 4,177 stand under canopy the closure can measure. Neither
dense route has one lattice vertex with nothing standing within 12 m of it, which is C17's own
finding about those two cells arriving again.

ONE GUARD WENT SLACK AND IS REPLACED AT ITS CAUSE. The shadow pass's ceiling is 45% of C16's frame,
a division of the budget rather than a reading off the layer, and it had been demonstrated failing
by widening `SHADOW_PAD_M` to 30 m, which read 300,516. Halve the pass and the same widening reads
155,256 and passes; so do 60, 90 and 120 m, at 179,117, 202,422 and 221,246. A budget-derived bound
does not tighten when the thing it bounds gets cheaper, which is correct, so the pad is now bounded
in the units it is for as well: PCFSoft reaches about one texel and a texel is 117 mm of ground at
the shipped 240 m box and 2048 map, so the pad must be between 1 and 8 of them. It rejects 2.0 m
and 0.05 m and the shipped 0.5 m is 4.3 texels.

## C21 — a far-band impostor per class, past each class's own lod.farM

The split works when you stand INSIDE the scatter and fails when you look at it from the rim. The
worst frame measured is 1,008,252 triangles, 1.68x the ceiling, standing 390 m from the spawn
looking back across the disk: there the grid culls essentially nothing, because 99.2% of the class
total falls inside the camera's cone.

ASSET_CLASSES already carries lod.nearM and lod.farM per class and nothing has ever read farM. Past
it, an instance drops to one cheap form: a tree becomes two triangles.

Pulling the fog in from 420 m to 300 m was rejected as the cheaper alternative. It would shrink the
world to buy the frame, and the beach rule already puts kilometres of sand between a spawn and its
sea, so it would make the sea harder to see at exactly the moment that was fixed.

The cost that has to be measured rather than assumed: the transition must not pop. That is the whole
risk of this task.

### C21, built and measured

WHAT AN INSTANCE BECOMES, and it is derived from the form rather than authored beside it. A
hand-drawn stand-in is a second piece of art that drifts from the first one in silence, so
`apps/web/src/game/world/scatterImpostor.ts` RASTERISES each class's own merged geometry from twelve
horizontal azimuths and reads four things off the silhouette: its height and the height of its foot,
its projected area averaged over the twelve, that area's vertical centroid, and the projected-area
weighted mean of its own vertex colours. Two triangles is exactly enough to satisfy the first three,
because a TRAPEZIUM has two free widths and area and centroid are two equations, and that is the
whole reason the form is a trapezium and not a rectangle: a buttress-tree comes out 1.00 m wide at
the ground and 3.09 m at the crown, a conifer the other way round at 1.46 and 0.73, a broadleaf 0.15
under a 3.77 m dome. The colour is a blend of the parts the eye can see, so it is a colour this world
already contains by exactly the argument scatterGeometry's own `mix` makes, and the test pins it
inside the convex hull of the class's own parts rather than trusting it.

IT TURNS TO FACE THE LENS, in the vertex shader, and NOT ONE INSTANCE MOVES to do it: the rotation is
applied to the card's local vertices before three multiplies by `instanceMatrix`, so the buffer that
reaches the GPU is the placer's own bytes. A card at a fixed yaw would be invisible edge-on, which is
a worse pop than the one this decision exists to prevent; measured on the page, the far band paints
3,449 pixels turning and 2,013 with the patch taken off, which is the two thirds a cosine gives.

ITS NORMALS ARE FITTED, which is the part that took the measuring. A card lit by its own flat facing
is far too directional: fully keyed looking away from the sun, unkeyed looking into it, where the
blob it replaces keeps its fill and half its key. So the four corners carry normals over a spherical
cap that LEANS by the elevation of the form's own mean visible normal, and whose RADIUS is fitted per
class against the form's response over twelve azimuths and twelve hours. Against the same derivation
with the cap collapsed, which is an unfitted card: NINETEEN of twenty-six classes come inside a ratio
band of two, against ONE. What stays bad is the near-flat litter, fallen-log at 0.45x to 4.20x,
because a thing lying on the ground faces the sky and an upright card cannot.

WHAT IT BOUGHT, whole frame, both passes, on the real GPU with vsync off, at eighteen stand points
per route, each rim point looking back across the disk. THE SPAWN COLUMN IS THE CORRECTED ONE, read
off `renderer.info` on the shipped page standing where the game puts you; what this section first
recorded there was not reproducible and the subsection below says what it was:

                     at the spawn        worst stand point       views over 600,000
  8482589ffffffff    326,414 -> 326,414  704,644 -> 544,164       4 of 18 -> 0
  8477057ffffffff    567,139 -> 537,459  744,331 -> 587,271       5 of 18 -> 0
  8496a91ffffffff    549,849 -> 523,249  772,275 -> 616,355      12 of 18 -> 2
  847b949ffffffff    283,578 -> 281,748  597,464 -> 495,062       0 of 16 -> 0
  847b959ffffffff    202,499 -> 202,499  359,789 -> 334,163       0 of 14 -> 0

Both columns of every row are one session on one machine, the far band put back to its full form by
appending what the cull packed into each class's far mesh onto the end of that class's own mesh.

IT BUYS LITTLE AT THE SPAWN AND MUCH AT THE RIM, which is exactly what it was for and is worth saying
plainly: nothing at all off the parcel's spawn frame against 22.8% off its worst, 0.6% off the demo's
spawn against 20.4% off its worst. Across the five routes the spawn runs 0.0% to 5.2%, and the two
routes at 0.0%, the parcel and 847b959ffffffff, are the two whose spawn heading has no far band in it
at all: the impostor cannot help a camera that is not looking at anything past a `farM`. Nineteen of
the twenty-one views that were over C16's ceiling now fit. The two that do not are on
8496a91ffffffff at 616,355 and 601,080, 2.7% and 0.2% past a ceiling they were 28.7% and 25.6% past;
what is left there is the ground, and the terrain's own split is where the next hundred thousand is.

IT SPENDS DRAW CALLS RATHER THAN GIVING THEM BACK, unlike C20: one more per class with a far band,
which at the spawn is 37 to 37 on the parcel because no class has one there, 37 to 42 on
8477057ffffffff, 49 to 51 on the demo, and 57 to 64 at the demo's rim, against C16's 120. And it
does not touch the shadow pass at all, checked rather than hoped: identical triangle for triangle at
all 84 views across the five routes, because no class that casts is ever past its own `farM` inside
the 240 m box.
The shortest casting `farM` is dead-tree's 700 m and a caster inside the box stands at most 591 m
from the lens at a 16 degree sun.

THE NEAR FIELD IS UNTOUCHED, and it is proved by pixels rather than by argument. A bucket joins the
far band only when the NEAREST point of its box is past the class's `farM`, and the box already holds
every instance's own sphere, so an impostored instance is past `farM` by its whole radius. Measured
on the page with the lens clipped one metre inside the shortest `farM` the cell grows, 200 m on the
parcel and 120 m on the demo: 0 of 1,024,000 pixels differ. Unclipped it is also 0, and that is the
larger finding.

THE FAR BAND IS VERY NEARLY INVISIBLE IN THIS WORLD, which was not expected and is why the pop is as
small as it is. At seven stand points on the ordinary parcel and seven on the demo, drawing the far
band as cards rather than as full forms moves 0 or 1 pixels of 1,024,000, and DRAWING IT AT ALL
against not drawing it moves the same 0 or 1: between the fog, which is exactly 1 at 420 m of view
depth, and the near forest standing in front of it, the whole band is hidden. The instrument was
checked against a positive control on the same frames, hiding the whole scatter, which moves 886,306
pixels. Where the band IS visible is 847b959ffffffff, the one shipped route with open ground: over
123 walkable views there, the worst steady-state difference between cards and full forms is 2,087
pixels of 1,024,000, 1,521 of them by more than 4 levels and 1,230 by more than 8. For scale, C20
moved 2.1% and 1.3% of a frame and C17's closure moved 56.7% by more than 8.

IT DOES NOT POP, measured by holding the lens exactly still and stepping only the classification: at
each 10.7 cm step, one frame of walking, the frame is drawn twice from the same camera, once with
this frame's level of detail and once with the previous frame's, so everything the walk does to the
picture cancels and what is left is the buckets that changed side. Over a 32 m walk:

  847b959ffffffff, open beach   worst frame 76 pixels of 1,024,000, 70 of them by more than 8
                                levels; 250 of 299 frames move nothing at all
  847b949ffffffff, the demo     worst frame 106 pixels, 96 by more than 8; 262 of 299 move nothing
  8482589ffffffff, the parcel   0 pixels on every one of 299 frames, with 15,581 to 17,664 instances
                                in the far band the whole way

The frustum-only control on the same frames, the same substitution with the far band drawn in full,
reads 0, so what moved was the switch and not a bucket entering the cone. What the switch looks like
at the crops is a two-pixel row of understorey along the horizon getting a shade greener; there is no
frame in which a shape appears or leaves.

AND THE CONTRACT COMMENT WAS WRONG AND IS CORRECTED. `AssetClass.lod` has said "full mesh within
nearM, impostor to farM, culled beyond" since the contracts landed, and it was authored before
anything read either number. That scheme cannot be built here: `farM` as a CULL distance would delete
ferns at 220 m and shells at 120 m, well inside the 420 m the fog takes a fragment at, so the ground
would go bare in front of a walker. What ships is two bands, the full form within `farM` and one
cheap stand-in past it, never culled. `nearM` is still read by nobody and is kept as what it is: a
fact about the class, not a promise the renderer keeps.

### C21, the spawn column corrected

"496,615 -> 470,655 at the parcel's spawn" could not be reproduced by anyone, and the reason is that
it was never a frame. Standing where the game puts you on /parcel/8482589ffffffff, real GPU, vsync
off, dusk, `renderer.info` reads 326,414 triangles and 37 draw calls with C21, and 326,414 and 37
with the far band appended back onto each class's own mesh in the same session. The far band at that
camera holds ZERO instances, spends zero draw calls and saves zero triangles. There is nothing there
for the impostor to buy.

WHAT THE OLD PAIR ACTUALLY MEASURED, recovered to the triangle. Every row of the old spawn column is
the SCATTER LAYER's own cull report, main plus shadow, at the spawn POSITION at one heading, plus a
per-route constant standing in for everything in the frame that is not the scatter:

  cell             the heading used         scatter, full -> C21   constant added
  8482589ffffffff  yaw 0, 180 deg off       312,525 -> 286,565     184,090
  847b949ffffffff  yaw 0, 21 deg off        123,859 -> 121,851     180,676
  8477057ffffffff  yaw PI, the shipped one  316,901 -> 289,381     210,654
  8496a91ffffffff  yaw PI, the shipped one  301,311 -> 276,323     236,868
  847b959ffffffff  yaw PI, 179 deg off      172,964 -> 147,338     186,825

The constant is IDENTICAL on both sides of every arrow, to the triangle, and that is what gives it
away: the "before" column was never rendered. It is the "after" plus the layer's own
`farBandFullTriangles - impostorTriangles` at that camera, with the rest of the frame carried across
unchanged. Sweeping all 360 headings at each spawn and asking which of them produce exactly the
saving the old table prints, three routes answer with one heading each, 8477057ffffffff with two and
8496a91ffffffff with three, and in every case the shipped-or-not heading named below is among them.
The camera each number came from is recovered, not guessed.

THREE OF THE FIVE HEADINGS ARE NOT THE ONE THE GAME GIVES YOU, which is why the error was invisible
from inside the numbers. C4's spawn rule turns you toward the sea when there is one inside the fog
and leaves you at yaw PI when there is not, so on 8482589ffffffff the shipped heading is PI and the
old row was measured at 0, which is the opposite way round; on 847b959ffffffff the shipped heading is
1.4 degrees, out to sea, and the old row was measured at PI, inland. Looking the way the game
actually points you on the parcel, the scatter submits 15,356 triangles of main pass in 8 draw calls
and not one bucket in the cone is past any class's own `farM`.

WHY THE PARCEL'S WRONG HEADING LOOKED RIGHT: yaw 0 is the WORST of the twenty-four headings there,
and tests/e2e/scatterSplit.spec.ts reads it in its own session at 483,074 triangles and 41 draw
calls against the spawn's 326,414 and 37. A number taken at the frame that costs most on the route
reads like a headline; it is just not the one a person is given. On the demo the same wrong heading
is the CHEAPEST of the four cardinals and the row came out accidentally close, 0.7% where the shipped
heading gives 0.6%. Against the corrected spawn column the five old "before" numbers are wrong by
+52.1% on the parcel, +77.7% on 847b959ffffffff, +7.4% on the demo, -7.0% on 8477057ffffffff and
-2.1% on 8496a91ffffffff. Three of them sit inside the 1 to 3% this section already allows between
sessions, or near enough to read as it, which is the other half of why nobody caught this.

AND ONE ROW IS ONE MEASUREMENT WRITTEN TWICE. 847b959ffffffff's two columns are the same pair,
359,789 -> 334,163, because both are that spawn at yaw PI; the row never carried a rim reading at
all. Its spawn cell is corrected above and its rim cell is left as recorded rather than invented.

THE RIM COLUMN IS NOT RE-MEASURED HERE and its "views over 600,000" is already superseded: C22 below
records that the guards and this section sampled the rim at 390 m on a disk the scatter fills to 500,
and that 603 of 3,450 stand-and-aim views over 25 cells are still over the ceiling.

THE LESSON, which is the reason this subsection exists rather than a quiet edit. A number labelled
"at the spawn" was taken at a camera nobody stands at, and a "before" column was arithmetic rather
than a second render, and both survived review because the arithmetic was self-consistent. A recorded
measurement nobody can reproduce is worse than no measurement: it is spent as evidence.

### C20, corrected after review

The rule was "1.7 m and taller casts" and the reasoning was that a short thing's shadow disappears
into the bands the canopy is already casting. Measured, that reasoning holds only WHERE THERE IS
CANOPY, and every picture C20 was validated on was one of two dense-canopy routes.

On 842cd0dffffffff, a 100% grassland cell served by the same route, only 31.7% of its 2,763 thickets
and 26% of its 481 berry-bushes stand under any canopy the closure can measure, and the median
optical depth under a grassland thicket is 0.020, a transmittance of 0.962. There the shadow is not
disappearing into anything. It is simply being deleted, and the world loses its dusk on open ground,
which is the one hour the art bible is written around.

So the rule becomes: a thing casts if it is TALL or if there is little canopy over it. The closure
C17 already computes is the input, so the data is in hand and this is a second reader of it rather
than a new mechanism.

What this costs is honest and is paid elsewhere: the saving shrinks, and C22 is where the budget
comes from instead. What C20 already bought is kept, and it was not small. No cell is over budget at
its spawn any more: the highest is 512,624 against the 653,332 and 642,276 that were over before.

## C22 — lod.farM is re-derived against the disk the scatter actually fills

The impostor was built, is at full strength, and structurally cannot help six of the classes.
lod.farM is 900 m for buttress-tree, canopy-palm, boulder, conifer, broadleaf and acacia, and
SCATTER_FALLOFF cuts the scatter dead at cutoffM 500. So from every camera a person can reach, not
one instance of those six is ever past its own far distance. On the ordinary parcel that is 303,451
triangles, 35.9% of the scatter, that no far band can touch.

Measured proof that the impostor itself is fine: at the worst frame the far band held 34,167
instances as cards worth 327,828 triangles in full, and putting them back raised the frame by
258,454, matching the layer's own cull arithmetic exactly. The mechanism works; its threshold was
authored for a bigger world than the one that ships.

Each class's farM is re-derived by MEASURING where its own form falls to a few pixels, and every
value lands inside the 500 m disk. A single shared ceiling was rejected: it would card a fern and a
fourteen metre buttress tree at the same distance, and on screen those are nothing like the same
size.

Under C5 this is a registry-version change. It moves no instance: farM decides which form is drawn
and nothing else.

### C22, built and measured

THE METHOD, and the first thing to say is that the one this decision asked for does not exist. "The
distance at which its own form falls to a few pixels" is an ANGULAR rule, and an angular rule scales
with the form: a fern's form is 0.99 m tall and a buttress-tree's is 15.30 m, so one shared
threshold puts their answers 15.4 to 1 apart. Both ends of that cannot be had. At the threshold that
cards a buttress-tree at 450 m, inside the disk, a fern is carded at 29 m, where it is 39 pixels
tall and unmistakably a rectangle; at the threshold that leaves the fern where it shipped, 5.2
pixels of form height, a buttress-tree is not carded until 3.4 km, three times past anything the
disk contains. The arithmetic is one line in each direction and it is why the shipped table could
never have been written that way.

WHAT WAS MEASURED INSTEAD is not the form's size but the SWITCH: the class's own form and the card
`scatterImpostor.ts` derives from it, both rasterised at the shipped lens's own scale (fov 50, at
1280x800 and again at 1920x1080, the larger taken), from the same twelve horizontal azimuths, at the
class's largest instance scale, counting the pixels one covers and the other does not, and weighting
those pixels by the contrast the shipped fog has left at that distance. `farM` is the NEAREST
distance at which that cost falls to two pixels of the frame, because every metre past it is a full
form drawn where two triangles are indistinguishable. Two pixels is "a few", and the table is
derived at 1, 2 and 4 so the choice is shown rather than hidden: between a 1 px budget and a 4 px
one, buttress-tree moves by 1.02x, from 412 m to 404, and shell by 1.98x, from 212 m to 107. That
split is the whole finding in one line. The tall classes are pinned by the fog and barely notice the
budget; the litter is decided by its own form and moves with it.

The fog is in the criterion rather than beside it because the shipped camera has fog in it: three's
`THREE.Fog` is `smoothstep(150, 420, viewDepth)`, exactly 1 at 420 m, and the sky layer pins the fog
colour to the dome's own horizon stop, so past 420 m a form, its card and the sky behind both are
one flat colour. A measurement that ignored that would be measuring a picture nobody is shown. It is
also why the answers close up: the range is 160 m to 410 m, 2.6 to 1 and not 15.4 to 1, and the
reason is that a tall form only becomes cheap once the air has taken it. The same effect is visible
in the budget sweep: the table spans 1.94 to 1 at a 1 px budget, 2.62 at 2 and 3.77 at 4, widening
as the budget lets the answers come nearer and the fog stops deciding them. It is still not the single
shared ceiling this decision rejected, and the spread from a shell's 160 m to a buttress-tree's
410 m is the form's own size doing the work.

THE TABLE, metres, at 1280x800 and 1920x1080 with the larger rounded up to the next 10 m:

  class          was  1280  1920  now    class          was  1280  1920  now
  buttress-tree  900   405   409  410    dune-ripple    250   341   360  370
  broadleaf      900   397   403  410    tidepool       400   345   362  370
  conifer        900   391   398  400    fallen-log     500   346   364  370
  canopy-palm    900   381   391  400    shore-rock     450   332   352  360
  acacia         900   388   396  400    reeds          500   334   354  360
  boulder        900   384   393  400    dead-tree      700   336   355  360
  vine-tangle    380   362   377  380    cactus         700   328   349  350
  thicket        450   362   376  380    driftwood      400   319   343  350
  snow-drift     400   358   372  380    fern           220   307   332  340
  berry-bush     380   314   339  340    dead-shrub     400   283   314  320
  lichen-rock    300   273   304  310    bromeliad      200   261   291  300
  grass-tuft     220   239   287  290    moss-patch     200   219   258  260
  scree          300   175   209  210    shell          120   116   156  160

`nearM` DID NOT MOVE, and the question was asked rather than skipped. The two are different facts:
`farM` is where the form stops being DISTINGUISHABLE from two triangles, `nearM` is where it stops
being worth its detail, which is nearer by construction and is where a third band would begin.
Nothing reads `nearM`, so moving it would move nothing on screen; what it must not do is overtake
`farM`, and after C22 the narrowest gap left is shell's 40 m inside 160 m. Held by a test.

THE CONSEQUENCE, whole frame, both passes, real GPU, vsync off, dusk, at the spawn the game gives
you and at sixty-one WALKABLE stands 448 m from it looking back across the disk, twelve bearings per
route. Both columns are one session: the "was" column is recomputed from the same session's own
bucket dump under the old table, and the recomputation was checked against the layer's own cull
report at every view, matching to the instance and to the triangle.

  route              at the spawn        worst walkable stand at 448 m     views over 600,000
  8482589ffffffff    325,308 -> 325,308  606,798 -> 446,386  (-26.4%)       3 of 13 -> 0 of 13
  8496a91ffffffff    513,191 -> 508,260  664,310 -> 505,991  (-23.8%)       9 of 13 -> 0 of 13
  8477057ffffffff    500,035 -> 493,751  639,324 -> 481,250  (-24.7%)       2 of 13 -> 0 of 13
  842cd0dffffffff    164,816 -> 161,944  290,750 -> 271,086  (-6.8%)        0 of 13 -> 0 of 13
  847b949ffffffff    279,005 -> 279,445  510,017 -> 430,079  (-15.7%)       0 of  9 -> 0 of  9

Fourteen of sixty-one views were over C16's ceiling and none is now; the worst view anywhere goes
664,310 to 508,260, which is 15.3% of headroom where there was 10.7% of overshoot. Draw calls go up
rather than down, as C21's did: 44 at the parcel's rim and 73 at the demo's, against 120.

WHAT ACTUALLY CHANGED HANDS, per class, at the parcel's worst stand:

  buttress-tree     24 instances in the far band ->  2,664     76,560 triangles removed
  canopy-palm       65                           ->  4,122     73,026
  thicket        7,300                           ->  8,407     19,926
  boulder            4                           ->    118      2,964
  fallen-log       124                           ->    153        986
  fern          22,813                           -> 19,883    -11,720
  bromeliad      1,252                           ->  1,157     -1,330
                                                              -------
                                                               160,412

Two classes went the other way and it is worth saying plainly: fern's and bromeliad's authored
`farM` were NEARER than the measurement, 220 and 200 against 340 and 300, so C22 gives triangles
back on the two densest classes on a rainforest parcel. The net at that view is still 160,412.

THE DERIVATION'S OWN BRACKET WAS OPEN AT THE NEAR END, found by breaking the guard rather than by
reading it. `deriveFarM` asserted that the switch cost falls under the budget by the FAR end of
[1, 1200] m and assumed the near end; it does not hold when the card is not a card. Bind
`impostorFor` to the class's own full form, which is the one substitution the far band's guards
exist to catch, and the cost is 0 at every distance, so the bisection never raises its floor and
walks `high` down toward 1 m while the raster it builds grows as 1/d^2: 27 ms at 200 m, 2.3 s at
20 m, and past 600 s before the twenty-two steps are done. The guard did not fail on that sabotage,
it HUNG, which to whoever is waiting is indistinguishable from a slow test. The file's own
break-it test missed it because it calls `switchPixelsRaw` at a fixed 100 m, which returns
instantly and correctly reads 0; nothing exercised the bisection itself. Both ends are now asserted
and the bracket starts at 10 m, nearer than the nearest `nearM` in the registry. The same sabotage
now throws in 4.8 s with the class named, and not one of the twenty-six derived values moves.

HOW MUCH OF EACH ANSWER IS THE FOG, since the paragraph above says the tall classes are pinned by it
and that is worth a number rather than an adjective. The same derivation with the fog weighting
removed, 1920x1080, 2 px:

  buttress-tree  409 m with fog, 5,911 m without: the fog decides 93.1% of the answer
  broadleaf      403 / 3,676  89.0%      conifer   398 / 2,874  86.1%
  acacia         396 / 2,590  84.7%      boulder   393 / 2,367  83.4%
  canopy-palm    391 / 2,351  83.4%      fern      332 /   709  53.1%
  grass-tuft     287 /   398  28.0%      scree     209 /   221   5.3%
  shell          156 /   156   0.0%

The table spans 37.77x unfogged and 2.61x fogged. So the six classes C22 was opened for are decided
between 83% and 93% by the air rather than by their own silhouettes, and the shortest class is not
decided by it at all. The spread that remains is still the forms', in the sense that identical forms
would land on one distance; but "the form's own size doing the work" above describes the ORDERING
and not the magnitude, and at the top of the table the magnitude is the fog's.

IT DOES NOT POP, measured the way C21 measured it: the lens held exactly still and only the
classification stepped, 10.7 cm a frame over a 32 m walk begun 470 m out, the frame drawn twice from
the same camera, once classified here and once where the walk was a frame ago.

  842cd0dffffffff, open grassland   worst frame 214 pixels of 1,024,000, 90 by more than 8 levels;
                                    253 of 299 frames move nothing
  847b949ffffffff, the demo         worst frame 206 pixels, 0 by more than 8; 235 of 299 move nothing
  8496a91ffffffff                   worst frame  40 pixels, 11 by more than 8; 285 of 299
  8482589ffffffff, the parcel       worst frame  37 pixels, 21 by more than 8; 296 of 299
  8477057ffffffff                   worst frame   4 pixels,  0 by more than 8; 297 of 299

The frustum-only control on the same frames, the same substitution with the far band drawn in full,
reads 0 on every route, so what moved was the switch and not a bucket entering the cone. Against
C21's own numbers at the old distances, 76 and 106 pixels worst with 70 and 96 of them past 8
levels, the pop has roughly doubled in pixels touched and is unchanged in pixels a person could see.

AND IT WAS LOOKED AT, not only counted. Standing still, cards against full forms at the worst
walkable stand on each route: 0 pixels differ on 8477057ffffffff, 32 on the parcel, 41 on
8496a91ffffffff, 2,235 on the demo and 4,475 on the open grassland, 888 of those by more than 8
levels. Amplified sixteen times, the whole difference is a strip in the top sixty rows of eight
hundred, the far treeline against the dusk, and nothing below it moves at all; at three times
magnification the two crops are not tellable apart. For scale C20 moved 1.3% of a frame by more than
8 levels and C17's canopy closure moved 56.7%; this is 0.087%.

A CASTER CAN NOW BE IN THE FAR BAND, which C21 recorded as impossible, and this is the one claim C22
invalidated rather than moved. The shortest casting `farM` was 700 m against the 591 m a caster
inside the 240 m shadow box can stand from the lens; it is now cactus at 350 m. The instance is
drawn as a card and casts the shadow of its own full form, which is the right way round: a card is
two triangles seen edge-on from the sun, and the ground its shadow falls on is at least 350 m away,
five times further than the farthest ground pixel any ray reaches. The shadow pass never reads
`farM` at all. The test that asserted the old impossibility is replaced by one that culls a cell
under two `farM` tables three hundred metres apart and holds the shadow pass identical, triangle for
triangle, which is the property that was actually load bearing and was never guarded.

UNDER C5 THE REGISTRY VERSION IS BUMPED, 1 to 2, as `ASSET_REGISTRY_VERSION` in
`packages/planet/lib/assets.ts`, which is where C5's constant lands for the first time. Not one
instance moved: the demo cell still places 43,018 instances over the disk and 5,905 within 120 m,
identical under both tables, and `packages/planet/tests/assets.test.ts` places the whole disk twice
under `farM` 2 m and `farM` 3,000 m and compares every field of every one of 37,133 instances.

## C23 — the parcel is playable with a thumb, and the phone's blockers were not the controls

Someone opening /parcel on a phone could look around and do nothing else. Walking is WASD, running
is Shift, jumping is Space and the inspector is a backtick, so four of the five verbs were keys
nobody was holding. Looking worked by accident of the drag path already being pointer events.

WHAT ACTUALLY STOPPED A PHONE, in the order it stopped it, because only one of the three is about
controls at all:

  1. `h-screen` on the route. On iOS Safari 100vh is the LARGE viewport, and globals.css locks this
     page's overflow, so the bars never retract and about 180 px of an iPhone's box sit permanently
     off screen. Both of the consent card's buttons were in that strip. Consent is unset-means-OFF
     on this path, so a person could reach their parcel and never get past the first question. The
     route is `h-[100dvh]` now; the landing hero already was.
  2. The recognition meter at `w-[min(340px,86vw)]` and z-20 over a "Back to the planet" link at
     z-auto. At 390 px wide the meter covered all but four pixels of the link, and the page cannot
     scroll, so the only way off a parcel was the browser's back button. The meter takes the
     top-left column below `sm` and the link takes z-30.
  3. Then the controls.

A WIDTH QUESTION AND A POINTER QUESTION ARE NOT THE SAME QUESTION, and this HUD asks both. Whether
a panel fits beside another panel is width, and it is answered in CSS with `max-sm:` — no
JavaScript, no hydration, correct in a narrow desktop window too. Whether the world can be driven
at all is about fingers, because a tablet is coarse and wide while a small window is fine and
narrow, and that is `(pointer: coarse)` read in `lib/pointerKind.ts` — which exists because the
query had been written out by hand three times already and was about to be written a fourth.

TWO SOURCES, ONE FRAME. The canvas keeps the gestures that are gestures: one finger looks, two
fingers pinch. The thumbstick and the buttons are DOM, because a canvas cannot hold an element with
an accessible name and a second `<canvas>` on this page breaks minimap.spec.ts by name. They state
a demand into one handle; `game/world/input.ts` drains it once a frame and merges it with the keys
into the single InputFrame `playerLayer` already read. Nothing downstream can tell a thumb from a
keyboard, which is the point: every rule controller.test.mts and followCamera.test.mts pin covers
the phone for free, and the merge lives in the input rather than in the layer that says in its own
header that it decides nothing about movement.

THE STICK CANNOT BE ANALOG, AND NOT FOR THE REASON THIS ENTRY FIRST GAVE (corrected, SOC-0.C).
stepMover normalises the direction it is given and takes its speed from the boolean `run` out of two
fixed numbers, so a half-deflected thumb walks at exactly the speed a fully deflected one does. That
is the whole reason and it is a fact about the mover. What this entry originally offered instead —
"MOVER.WALK is frozen for parity with WorldRoom.integrate" — was already false on this route the day
it was written: `playerLayer` installs `parcelMovement(ctx.frame.tileM)` and passes it to
`stepMover`, so the parcel walks at 1.65/1.6 = 1.031 tiles/s against the server's `WORLD.MOVE_SPEED`
of 4, a factor of 3.88, and the parcel route never joins a `WorldRoom` at all — no colyseus import
reaches it. So deflection buys exactly one thing, the run flag, with hysteresis at 0.85 on and 0.70
off. The derivation for that band, redone against the profile the parcel actually passes: the
walk-to-run gap is 4.2 - 1.65 = 2.55 m/s at an accel of 7 m/s², so the mover crosses it in 364 ms,
and because the tile scale cancels out of that ratio it is 364 ms at EVERY `tileM`. The 86 ms first
recorded here was MOVER.ACCEL's arithmetic (2.4 / 28) — correct for the LEGACY profile, which is not
on this route, and 4.25x too fast. The conclusion survives and is stronger: what a rim-resting thumb
restarts is not the state, which flips within about 2 ms, but `playerLayer`'s `runBlend`, and
poseCharacter drives leg swing and cadence off that, so a third of a second of blend is visibly
re-triggered several times a second. Note MOVER is not fully retired on this route — `stepMover`
still reads its STILL, TURN_RATE, TURN_THRESHOLD and JUMP_S; only the four speed numbers come from
the profile, and "the parcel does not use MOVER" would be a fresh wrong record. Anyone who later
"fixes" the stick by making it speed-proportional is changing the mover, and owes an answer for the
networked route that does still run MOVER at `WORLD.MOVE_SPEED`. `tests/controller.test.mts` now
derives the 364 ms from `parcelMovement` across four tile scales, so this cannot drift again.

The sentence that closed this paragraph — that a speed-proportional mover "silently rescales the
sampler's speedVar, which the frozen model was fitted on" — is struck for the same reason C23's
parity claim is. `speedVar` is routed nowhere and no `W` column was ever anchored on it (SOC-0.C,
§3 item 4). The scalar a mover speed change really moves is `novel_tile_ratio`, whose denominator is
distinct tiles per 1.5 s window and is therefore speed-dependent; it carries the fourth-largest
absolute loading on openness of 66 features, +0.4006, behind `path_tortuosity` at +0.4654, which is
computed over the same time-boxed window and is speed-coupled for the same reason.

THE PINCH CONSTANT IS COMPUTED, NEVER WRITTEN DOWN. FollowInput.zoom is in wheel pixels spent as
`distance * zoomPerNotch^(zoom/100)`, so a pinch is worth `100/ln(zoomPerNotch) * ln(before/after)`
— 715.5 at the shipped 1.15, and derived at module scope so it follows the camera if that constant
moves. tests/touchInput.test.mts asserts the round trip through the camera's own formula at three
different zoomPerNotch values rather than against the number, which is the same lesson as the layer
list built twice, one level down. The whole 2.5–18 m range is a separation ratio of 7.2: two
comfortable pinches, and stepFollowCamera already clamps, so the input needs no clamp of its own.

YAW IS GAINED 1.7x AND PITCH IS NOT. At orbitRadPerPx 0.006 a quarter turn costs 262 px, 67% of a
390 px phone — you could not turn around in one swipe. At 1.7 it is 154 px. Pitch keeps the mouse's
gain because its whole range is already only a 258 px sweep, and gaining it up would turn the 20 px
of vertical wobble in a horizontal swipe into 12 degrees of unasked-for pitch instead of 7.

THE POINTER BOOKKEEPING WAS THE BUG UNDER THE FEATURE. input.ts held ONE pointerId, so a second
finger silently stole the drag and lifting that second finger killed a drag the first finger was
still holding. There was no state in which a pinch could be expressed. It is a map of fingers now,
with the two oldest owning the gesture and a third inert, and the centroid derived rather than
stored — exactly one finger moves per event, so the midpoint moves by half that finger's delta, and
lifting one leaves the other's own reference already correct. A stored centroid is what puts a
60–150 px jump in the camera when a pinch ends.

setPointerCapture IS BEST EFFORT NOW, and that is a harness fact, not a nicety: it throws
NotFoundError for a pointer id the browser does not own, which is exactly a dispatched PointerEvent.
Measured here in chromium. Playwright's touch API is `tap(x, y)` and nothing else — no swipe, no
second finger — so a spec must dispatch its own move phase, and an unguarded throw inside a listener
would surface as a page error that fails specs about something else entirely.

NOTHING IN THE HUD IS A `<button>`, and the cost is stated rather than hidden. RecognitionMeter had
already recorded the reason for itself; C23 makes it the rule: Space is jump in this world, so a
focused button eats the spacebar, and a click that moved focus off the canvas takes WASD with it.
The three touch controls are therefore not keyboard reachable. What makes that acceptable is that
every one of them exists to replace a key that still works — a keyboard user has W, Shift, Space and
the backtick and needs none of them — and the inspector's key was kept rather than replaced: the
panel's `open` moved up to the mount so a backtick and a thumb reach ONE piece of state. That was
not a convenience. ConsentCard promises "you can stop it at any time from the inspector", and on a
phone that sentence was false: consent could be given and never withdrawn.

TWO RENDERER SETTINGS ARE TURNED DOWN ON A COARSE POINTER, and only the two that are purely about
fragments. A 393 x 852 iPhone at dpr 3 clamps to 2 and draws 786 x 1704 = 1.34 MPix against the
1280 x 800 = 1.02 MPix every table in C20–C22 was measured at: 31% MORE fragments, on a part with
roughly half the bandwidth. So the ratio caps at 1.5 (1.78x fewer fragments, still past what an eye
resolves at arm's length on a 3x display) and multisampling goes off, which on a tile-based mobile
GPU is paid in tile memory and is the setting most likely to cost a whole extra pass. WHAT IS DRAWN
DOES NOT CHANGE: no instance moves and no density is second-guessed, which is the line
scatterLayer's header draws and this stays on the safe side of.

AND THE FRAME IS STILL NOT MEASURED ON A PHONE. It has to be said plainly, because C21's own
corrected column is a section about what happens when a recorded number turns out to be arithmetic
rather than a second render. There is not one millisecond anywhere in this file: the whole budget is
triangles and draw calls, all taken on an M4 Pro. Arithmetic over this repo's own cull and geometry
code puts the frame at the spawn near C16's 600,000 ceiling before a phone is considered, and the
two layers that are not in any table here — detailLayer and meadowLayer — are most of what closed
that gap. Two things follow, and one of them was wrong when it was written (corrected under
SOC-0.C).

RIGHT: `RenderInfo` already carries fps, calls and triangles and `WorldCanvas` already writes them
to data attributes, gated to NODE_ENV != production, so ungating that behind a query parameter is
the cheapest way to turn "a phone probably struggles" into a row in this file. Two corrections to
that sentence, both of which a reader would otherwise trip on: the attributes are
`data-world-fps` / `data-world-triangles` / `data-world-calls` — the DOM hyphenates a dataset key, so
the camel-case spelling first written here matches nothing — and `RenderInfo` is a TypeScript
interface plus a `devInfo` option, not a component. And the ungate ALONE does not produce a
whole-frame number: three calls `info.reset()` after `shadowMap.render()`, so `world.info` is the
MAIN PASS ALONE. That is the same half-frame error `tests/e2e/scatterSplit.spec.ts` was written to
correct (928,034 reported against 1,623,152 actual), so the ungate has to ship the pass split with
it or SOC-1.A records another half-frame.

WRONG: "the meadow ring places 63,700 blades … 42% of them provably invisible on every route
measured. That is a triangle win with no fidelity cost at all." Three errors in two sentences.
63,700 is the ALLOCATION CEILING (49 patches x 1300 slots), not a census — `mesh.count` starts at
zero and only accepted blades raise it, and a non-green patch draws none. "On every route measured"
is not true of anything: the meadow has never appeared in a measured frame, which this very entry
concedes two paragraphs earlier; 42.30% is a GEOMETRIC ratio, pi * 24^2 over 56^2, the overhead of
covering a disc with a square grid. And the remedy does not exist: the ring radius ALREADY equals
the fade distance exactly — RADIUS 3 x SIZE 8 = 24 m against a `smoothstep(17., 24., …)` far stop —
so there is nothing to pull, and pulling RADIUS to 2 opens an 8 m annulus of missing grass whose
inner metre is before the smoothstep has even opened, at full opacity, sweeping the ground as the
player walks. `tests/meadowRing.test.mts` now fails on exactly that edit, and the constants and the
GLSL are derived from one pair of exported numbers so they cannot drift apart again.

WHAT WAS ACTUALLY TAKEN, and it is smaller than the claim: the 4 to 10 patches of the 49 whose
nearest corner is past the far stop at any instant are no longer submitted. They stay resident,
because the player's offset inside its own patch changes as they walk and a rebuild is 1,300 terrain
samples. The rest of the 42.30% is structural to a square grid over a disc and comes back only by
moving the fade window, which is a fidelity decision and belongs in a screenshot review rather than
in a trim.

## C24 — one epoch, the twelve-minute day is kept, and a life is seven real months

Answers SOCIETY-PLAN.md SOC-0.A(a), taken 2026-09-07.

There is no world clock. `skyLayer.ts:478-479` accumulates `dt` from `DUSK` PER MOUNT, and
`parcelWorld.ts:105` pins `timeOfDay: 0.38` on every mount, so two people standing on the same
ground today are looking at two different mornings and neither of them is the world's.

ONE EPOCH: `WorldManifest.createdAt` (`manifest.ts:145`). It is already a per-world constant that a
restart cannot move, which is the only property the job needs. The hour is derived, never
accumulated: `timeOfDay = wrapTime(((now - createdAt) / 1000) / 720)`. `0.38` stops being a value
and becomes what it always was, a screenshot of 09:07.

THE RATE DOES NOT MOVE. `DEFAULT_CYCLE_S` stays `12 * 60`. A world-day is twelve real minutes.

  1 world-day   =        720 s real
  1 world-year  =    262,800 s real  = 73 hours EXACTLY (365 x 720)
  a 70-year life = 18,396,000 s real = 5,110 hours = 212 days 22 h

Call it seven months. That is the whole decision: a person born the day this ships is elderly next
spring, and the planet is generational on the scale of a year, not of an afternoon.

WHY IT IS IRREVERSIBLE, and why it is taken before a line of society code: once one birth or death
timestamp is in a row, moving `720` rewrites every lifespan on the planet, and any NPC a player has
already met becomes a different person with a different age and a different set of dead parents.
The number is cheap now and unpayable later.

WHAT THIS DECISION COSTS, stated rather than discovered: mortality is INVISIBLE inside one session
and inside one month. Nobody will watch an NPC die. So SOC-6.H — graves, an old person talking about
someone dead, a half-built house, "in my father's time this was..." — is promoted by this decision
from a want to a REQUIREMENT. The first session has to carry the evidence that time passes, because
the clock will not supply it in time to matter. A world whose only proof of mortality is patience
has no proof of mortality.

## C25 — NPCs hold land in the substrate, and the registry stays the players' table

Answers SOC-0.A(b).

`parcels.owner_id` (`0009_planet_registry.sql:61`) never holds an NPC. An NPC settlement is
`society(seed, t)` and has ZERO ROWS until a player touches something in it, which is L1 exactly:
the seed is the prior, the database is the delta. The house already took this shape twice — 0004's
"empty cells are simply absent rows" and 0009's terminal-cell rule that avoided 140 million ocean
rows — and a peopled planet is where it stops being a tidiness argument: five people per parcel is
1,420,020 agents and 1.4 M rows of people nobody will ever meet.

`PUBLISHED_CAPACITY` = 1,074,942 (`manifest.ts:98`) therefore keeps EXACTLY the meaning it has
today. Nothing on the claim page becomes false by arithmetic.

ONE THING ON THE CLAIM PAGE DOES BECOME FALSE, and it is the good half of this decision: buying a
parcel buys the GROUND, and the ground has people on it. That is a stronger ownership story than an
empty disc and it is the honest one — but it is also C15's deferred question arriving, and it asks
the thing the product has to answer anyway: can you evict them? Not decided here. C26 bounds it at
one end by deciding you cannot kill them.

## C26 — the demographic layer is READ-ONLY to players

Answers SOC-0.A(c).

  alive(n, t)  =  n.birth + n.lifespan > t

That is the entire mortality model, and it is arithmetic. Lifespan is drawn from the seed at birth,
children are pre-drawn at pairing with their birth days, and so the whole lineage of the planet is
computable at any instant WITHOUT HAVING BEEN SIMULATED. This is what lets 1.4 M people exist
without 1.4 M rows, without a tick that has nowhere to run (SOC-3.E), and without any of it having
happened while nobody was looking.

MUTABLE, and fully so: relationships, regard, reputation, wealth, employment, where someone is and
what they are doing today.
IMMUTABLE: birth, lifespan, death, parentage.

WHY, in one sentence: the moment a player can save or end a life, that person leaves the closed form
AND SO DOES EVERY DESCENDANT — the cascade has no bound, and the substrate becomes stored state on
the first act. There is no version of "just this one exception" that stays one exception.

This also answers half of a question nobody had answered: erasing a player never has to delete a
person. A player who married into a lineage leaves the lineage behind, because the lineage was never
theirs to hold.

## C27 — the shared world is the PLANET frame, and the shared unit is ONE PARCEL

Answers SOC-0.B, and with it C11.

The two frames are not reconcilable by a transform. `WorldRoom.integrate`'s land gate is
`oceanLandAt` over 100 phyllotaxis discs (`WorldRoom.ts:885`); the parcel's gate is H3 region
membership plus the terrain field. One `k=1` parcel is a 2,084 m radius disc (`parcel.ts:20-22`)
against a whole shared room of 768 tiles = 1,229 m. ONE PARCEL IS LARGER THAN THE ENTIRE EXISTING
MULTIPLAYER WORLD. So this is a choice, not a merge.

THE ROOM KEY IS THE PARCEL'S H3 INDEX. Rooms are created on demand; up to 1,074,942 of them exist in
principle and approximately none exist in practice, which is L1 applied to processes instead of
rows. `ROOM_CAPACITY` 150 is not the binding constraint on a 2,084 m disc and never was — one room
per parcel is.

WHAT THIS RETIRES: the archipelago geometry, and with it `travel_far`/`travel_near`, whose basis is
the old map's distances. That channel loses its ground and must be RE-DERIVED against parcel-scale
distances, with the distribution measured over an identical path at both scales BEFORE either side
moves. Flag 9's rule holds: nobody moves one side of a measured pair alone.

WHAT THIS KEEPS ALIVE, which is C11 answered in the direction of KEEP: `/play`, `ThreeWorld` and
`/flow1` stay, frozen, as the individuation fixture. The headline number is produced by driving a
real headless Chromium through `/flow1` twice against a 2D baseline of 0.2620, and retiring the
route retires the number or forces a re-baseline that breaks comparability with everything
previously quoted. The fixture receives no features, no society, no NPC with a family. It is a
measuring instrument and it is maintained as one.

WHAT THIS DOES NOT DECIDE: whether a room is a Colyseus room, a process, a shard, or something that
is not Colyseus at all. On a 768-tile map with 109 entities one `MapSchema` broadcast to everyone is
fine; at planet scale it is the whole architecture, and that stays open as SOC-3.C.

## C28 — the shipped whole frame IS measured now, and it is 1.5x over the C16 ceiling

Answers half of SOCIETY-PLAN SOC-1.A, taken 2026-09-07, and it was free: the number was already
being computed by a spec nobody was running.

THE NUMBER DID NOT NEED A NEW HARNESS. `tests/e2e/scatterSplit.spec.ts` already drives a real
headless Chromium, already walks the eight headings at the real spawn, and — this is the part that
matters — already sums BOTH PASSES, because it was written to correct exactly the half-frame error
`world.info` produces on its own (three calls `info.reset()` after `shadowMap.render()`, so the
renderer's own counter is the main pass alone: 928,034 reported against 1,623,152 actual). It was
simply red, and had been.

MEASURED, Apple M4 Pro, macOS 15.6, headless Chromium via Playwright 1.62.1, at the real parcel
spawn, worst of eight headings:

  route                     whole frame   main pass   shadow pass   ceiling (C16)
  ordinary 8482589            907,250      664,805       242,445       600,000
  demo cell            695,457         489,459        205,998        600,000

  after the two changes taken in the same pass (SOC-1.B's patch cull and SOC-1.C's ranged upload):
  ordinary parcel      899,450         657,005        242,445        -7,800
  demo cell            640,857         434,859        205,998       -54,600

WHAT THIS SAYS, and it is not what the record implied. `DECISIONS.md:806-807` gives 326,414 tri / 37
draws at the real parcel spawn; the whole frame at that same spawn is 907,250 — the older figure was
one pass, one layer set, or both. `living-world-rendering.md`'s 628,415 is closer and self-labels as
a single-view observation on a different machine. **The ordinary parcel — the route with NO demo
structures on it, the one every buyer walks — is the more expensive of the two**, because the demo's
station clearings remove scatter that an ordinary parcel keeps.

SO THE HONEST STATEMENT OF THE FRAME BUDGET IS: **the shipped world is at 1.5x its own ceiling on an
M4 Pro, and C16 says the reference machine is an M1 Air or an integrated-GPU Windows laptop, which is
slower.** Every number in SOCIETY-PLAN's SOC-4 rests on the headroom left over from this one, and
there is none: a character rig is ~15,868 triangles and ~46 draw calls, so "other bodies in the
parcel" is not a rendering task on top of a frame that fits — it is a task that has to make the frame
fit first.

WHAT IS STILL OWED under SOC-1.A, stated so this is not mistaken for the whole item: no phone
reading, and no per-LAYER split. The per-layer attribution is not available from `parcelWorld`'s
composition — every layer writes into one shared scene and the object names already collide — and
getting it needs about forty lines in `PlanetWorld` (tag at `scene.add`, read back through three's
own per-object hooks) rather than a change to any layer.

AND THE RED SPECS, WHICH THIS ENTRY FIRST UNDERSTATED — corrected under SOC-1.D. It said "one more
red spec". A full run of the suite is **10 failed, 24 passed**, and the ten
are across FIVE spec files, not two (the wall time is not quoted here: SOC-1.D later found the
runner's own worker count was the variable, and it is `workers: 1` now):

  globePick.spec.ts        2   the parcel the landing names / the hexagon over the ground it names
  scatterImpostor.spec.ts  4   the far band at 390 m and 448 m, ordinary parcel and demo
  scatterSplit.spec.ts     2   the whole-frame overage this entry is about
  slice.spec.ts            1   the walk into the cave, ending 1.57–1.86 tiles short of 1.3
  spawnSea.spec.ts         1   a parcel with no sea is left exactly as it shipped

**Every one fails on an ASSERTION and not on a clock**, and every one was verified pre-existing by
stashing the day's render changes and re-running: the seven in `globePick`, `scatterImpostor` and
`spawnSea` fail identically without them. Three of the five are measurement paths — `slice` is the
demo's locomotion channel, `scatterImpostor` is C21's far band, `spawnSea` is the sea-relief pass —
so this is not cosmetic debt. Each is owed its own item; none of them is this one.

## C29 — the re-anchor stays one-time, and it is PRE-REGISTERED

Answers SOCIETY-PLAN SOC-0.D, taken 2026-09-07. Takes `⚑20` option 3, and makes option 4 a rule at
the same time because it costs nothing.

WHAT IS DECIDED. The second `W` re-anchor still happens ONCE, on the full cue set — the
tuning-pressure argument for that rule is real and nothing here weakens it. What changes is that
before it runs, `docs/world-design/reanchor-preregistration.md` states, for every flagged cue, what
"it carries signal" would look like: which axis, which sign, and at what threshold. The threshold is
not invented for the occasion — it is **0.15**, the repo's own bar from `action-axis-map.md`, the one
that already decides whether an action may drive a world reaction at all.

WHY A PIECE OF PAPER IS THE WHOLE INTERVENTION. `⚑19` establishes that the committed `W` was fit on
an entirely synthetic corpus, so the second re-anchor is not a refinement of a measured matrix — it
is the FIRST time any loading is tested against behaviour. A single non-repeatable event whose
success criteria are written afterwards, by the people who designed the cues, is not a measurement;
it is an interpretation, and every outcome will look like a confirmation.

THE THIRD OUTCOME IS THE POINT. The pre-registration has three verdicts, not two: CARRIES, DARK, and
**UNDERPOWERED** (fewer than 120 emissions across 30 users). Without the third, a cue nobody emitted
enough times reads as a cue that carries nothing, and a design decision gets retired for the wrong
reason. It also fixes signs in advance: a scalar that loads the opposite way is a FAILED construct,
not an interesting inversion, because post-hoc sign flips are how a pre-registration becomes
decoration. And several predictions carry a collinearity clause — a feature within cosine 0.9 of one
already in the model has not measured a new construct, however well it loads.

OPTION 4, NOW A RULE: an acceptance bar passed by a flow whose signature cue is unrouted is **not**
evidence that the flow measures its thesis, and every flow report says so in those words. This round
already did it in prose; prose gets skimmed.

A COUNT CORRECTED WHILE DOING IT. `⚑20` says "thirteen flagged manner scalars (⚑13's five, ⚑18's
eight)". That is thirteen (scalar, flow) PAIRS but **eleven distinct scalars** — `circled01` and
`cost_paid01` are each flagged in both F4 and F5, and `⚑18` says so itself. Both counts are
defensible and they are not the same count; the register quotes the larger one without saying which
it means.

WHAT THIS DOES NOT SOLVE, and it is the larger half. Establishing real `z` labels is a research
programme and does not resolve by building more. `⚑21` measured why: 7 of 66 features had any
variance in a 240-row corpus, and labels taken from a user's own posterior give ‖W‖ = 0.00 BY
CONSTRUCTION, because that posterior was produced by the committed `W`. This decision makes the
re-anchor evaluable. It does not make a corpus.

## C30 — `consistency` is an exact zero column, and four shipped cues route only to it

Found while taking C29, measured rather than suspected, and recorded as `⚑23`.

  W is (8, 66), version 1. Four of its 66 columns are EXACTLY zero on every axis:
      ellipsis_ratio · emoji_ratio · digit_ratio · consistency

The first three are text-manner features on a route the product does not measure by promise, so
their being dead is consistent with the consent card. **`consistency` is not.** It is a
`TELEMETRY_FEATURE_NAMES` entry that `ingest.py` sets on six actions, and for FOUR of them it is the
only feature the action sets at all:

  conform_custom   consistency 0.85   — and nothing else
  travel_near      consistency 0.70   — and nothing else
  return_cache     consistency 0.90   — and nothing else
  keep_cache       consistency graded — and nothing else

`wait_in_queue` and `cut_queue` survive because they also set `persistence` (formality +0.284) and
`approach` (warmth +0.700) respectively.

WHY THIS MATTERS MORE THAN THE THIRTEEN MANNER SCALARS `⚑20` CITES. `return_cache` / `keep_cache` IS
the Ring of Gyges — the blueprint's flagship moral probe, the costly good nobody will ever know
about, Stage 7, the thing the whole private-versus-public design exists to read. **Its designed
feature moves the posterior by exactly zero.** It still moves the posterior through the action-label
embedding, the way every flagged cue does, but the signal it was built to carry is dark. So is
`travel_near`, which is one half of the travel stand's far/near contrast — the other half,
`travel_far`, routes to `risk_index` (dominance +0.410) and `travel_novelty`, so **the contrast is
measured on one side only**, and a contrast measured on one side is not a contrast.

NOT ROUTED ELSEWHERE, DELIBERATELY. Attaching these to the nearest plausible live feature is the
silent re-route cross-cutting rule #1 forbids, and it is the exact mistake `⚑6` records. They stay
where they are, flagged, and `consistency` becomes the first named line of the C29 pre-registration's
scope. `packages/planet` has nothing to do with this; the pin is
`services/ml/tests/test_zero_columns.py`, so the day a re-anchor gives `consistency` a direction, the
test fails and somebody reads this entry.

## C31 — where the frame goes, per layer, and the body costs twice what the plan assumed

Completes the machine half of SOCIETY-PLAN SOC-1.A. C28 said WHAT the frame costs; nothing said
WHERE, and nothing could: `parcelWorld.ts` composes a flat list of layers into one scene, and the
names downstream do not say whose mesh is whose — `detailLayer` names its meshes
`scatter:<class>:detail`, the slice names its props "campfire" and "cave_mouth", and the player is a
tree of unnamed meshes under one named root.

WHOEVER ADDED THE OBJECT IS THE ONE FACT THAT IS ALWAYS RIGHT, and the host is holding it. `?debug=layers`
stamps each object with the layer whose code was running when it entered the scene, and brackets its
draws with three's own `onBeforeRender`/`onAfterRender` and `onBeforeShadow`/`onAfterShadow` — CHAINING
them, never replacing, because `scatterLayer` uses that same pair to zero its shadow twin in the main
pass and an instrument that overwrote it would double the frame it was sent to measure.

MEASURED at the spawn view, headless Chromium, 1280x720 at pixel ratio 1:

  ordinary 8482589 — whole 559,380 tri / 103 calls   (main 488,189 · shadow 71,191)
    layer         main tri   calls      shadow tri   calls
    detail         205,466       9               0       0
    meadow         171,600      22               0       0
    terrain         82,391       5          20,439       1
    player          15,856      23          15,856      23
    scatter         10,668      15          34,896       4
    sky              2,208       1               0       0
    ATTRIBUTED     488,189                  71,191          <- equals the pass, exactly

  demo cell — whole 516,106 tri / 104 calls   (main 434,859 · shadow 81,247)
    meadow         171,600      22               0       0
    detail         169,816       8               0       0
    terrain         59,115       4          19,634       1
    scatter         16,264      14          45,625       3
    player          15,856      23          15,856      23
    sky              2,208       1               0       0
    slice                0       0             132       5
    ATTRIBUTED     434,859                  81,247          <- equals the pass, exactly

THE SPLIT IS EXACT AND THAT IS THE CHECK. Attributed equals the pass to the triangle on both routes,
with nothing unattributed. It did not the first time: an "unattributed" row of 643,197 against a
434,859 main pass, because `THREE.Scene` has `onBeforeRender` and `onAfterRender` of its own and
three calls them at the top and bottom of `render()` — so hooking the root brackets the entire frame
as one object and counts it twice. The hook is now installed on drawables only.

⚠️ THE SHADOW HALF MOVES NOW, AND C24 IS WHY. The sun's elevation is derived from the world clock,
so the SAME camera on the SAME ground casts a different shadow pass at a different world hour —
measured on an identical demo view: shadow 81,247 at one hour and 193,777 at another, with terrain's
share going 19,634 -> 99,117 and scatter's 45,625 -> 78,079. The MAIN pass is camera-bound and does
not move; it reproduced to the triangle across every run. So **a per-layer row is only comparable to
another row taken at the same `timeOfDay`**, and the table above is one hour of one day. Stamp the
hour on any future reading. `renderDebug.spec.ts` therefore asserts the accounting IDENTITY and
prints the numbers; it pins neither total, because pinning one would make an honest clock look like a
regression.

A SECOND-ORDER LESSON FROM THE SAME PLACE. The first version of that spec read the eleven data
attributes with eleven separate round-trips, and the host rewrites all of them on a one-second
interval — so a run came back with `whole` 628,043 against `main + shadow` 628,636. That is not an
instrument disagreeing with itself, it is two frames read as one. The reader takes `dataset` in a
single synchronous evaluation now, which the interval's own write cannot interleave with.

⚠️ AND THE CELL IS NAMED, WHICH THIS ENTRY ORIGINALLY DID NOT DO. "The ordinary parcel" is two
different cells in this suite and they differ by a factor of 1.7 at their worst headings — C36.
Everything here is `8482589ffffffff`.

THESE ARE NOT C28's NUMBERS AND MUST NOT BE QUOTED AS THEM. C28's 907,250 is the WORST of eight
headings walked at the spawn; this is the spawn view alone, standing still, which is the cheapest
frame either route ever draws. The two answer different questions and the smaller one is not an
improvement.

FOUR THINGS THIS SETTLES.

1. **`detailLayer` is the largest single layer on an ordinary parcel** — 205,466 triangles, 42% of
   the main pass, in NINE draw calls. It was already known to be expensive; it was not known to be
   the biggest thing in the frame.
2. **`meadowLayer` is the second largest, at 171,600.** SOCIETY-PLAN SOC-1.B called it a triangle win
   with no fidelity cost; §3 item 7 records why that was wrong three ways over. What it actually is
   is **31% of the main pass of every parcel and every landing preview**, and every one of those
   blades is within 24 m of the player's feet. 171,600 is 22 patches x 7,800 — the disc cull and the
   frustum are together holding 22 of the ring's 49 down, against 382,200 for all of them.
3. **THE BODY COSTS TWICE WHAT THE PLAN ASSUMED.** SOCIETY-PLAN SOC-4.A costs a rig at 15,868
   triangles and ~46 draw calls. Measured: **15,856 triangles and 23 calls in the main pass, AND
   15,856 triangles and 23 calls again in the shadow pass** — every one of its 23 visible meshes is
   `castShadow`. So one body is **31,712 triangles and 46 draw calls of WHOLE FRAME**, and the "~46
   draw calls" figure the plan quotes is the main pass counted as if it were the frame. A second
   body is not 46 calls of a 120 budget; it is 46 more on top of the 103 an empty parcel already
   spends. **Two players standing together exceed C16's draw-call ceiling on their own.**
4. **The demo's `slice` draws nothing in the main pass and 132 triangles of shadow.** The two
   structures C15 froze to `DEMO_CELL` are not why the demo is expensive. The demo is CHEAPER than an
   ordinary parcel — 516,106 against 559,380 — because its station clearings remove scatter that an
   ordinary parcel keeps.

WHAT IS STILL OWED: a phone reading. The gate is now a query parameter that works in a production
build (`?debug=render` for the frame, `?debug=layers` for this table), and the readout is drawn on
the page because a phone has no console — so the reading is now possible without a harness. Nobody
has taken it.

## C32 — trade access is distance to the nearest commons, and that is an ASSERTION

Taken 2026-09-07 for SOC-6.B, and flagged as invented rather than measured.

`SettlementGeography` takes six numbers. Five are read off the ground: `coastal` from `isLandHeight`,
`wooded` from `VEGETATION_DENSITY`, `mountain` from `normalisedHeight` and relief, `arable` from an
authored biome table, `habitability` from a composite whose cuts are the biome table's own bands.
**The sixth has no source at all.** There is no road, no river, no port, no navigable-water graph and
no economy — SOC-7 records that zero code exists.

TWO PLAUSIBLE SOURCES WERE REFUSED, and the reasons are worth keeping.

  Neighbouring settlements. `settlementAt` takes geography as an INPUT, so defining trade access from
  the neighbours' settlements makes `geographyOf(cell)` depend on `geographyOf(neighbour).tradeAccess`
  — unbounded mutual recursion across a planet, and an L2 violation on top, because the answer would
  depend on how wide a neighbourhood the caller happened to expand.

  `referral.ts`'s adjacency. `gridDisk` is safe at every radius; `gridDistance` is not — it throws
  once a disk is wide enough to wrap pentagon distortion, measured at 85% of far resolution-4 pairs.
  And a ring count is resolution-dependent anyway: one ring is 1.4 km at resolution 4 and 77 m at 7.
  Adjacency gives a NEIGHBOURHOOD; it never gives a planetary distance.

SO IT IS DISTANCE TO THE NEAREST OF THE TWELVE COMMONS, which are already a manifest column and cost
0.0003 ms to search. Measured over 3,000 land resolution-4 cells: p05 25.3, median 85.0, p95 119.3,
max 145.6 km, against a half-circumference of 628.3 km. `TRADE_RANGE_KM` is 150, just past the
measured maximum, so nothing clamps to exactly zero.

  tradeAccess = (1 − min(1, nearestCommonsKm / 150)) × (0.7 + 0.3 × coastal) × (1 − 0.4 × rugged)

WHAT THIS ASSERTS, in one sentence: **the twelve public cells are where trade converges.** That is a
claim about the world and not a measurement of it. It is defensible — the commons are the only twelve
places anyone can reach without asking permission, which is what a market is — and it is the only
planet-scale structure that exists today.

WHY IT IS SAFE TO TAKE NOW, unlike C24: **it is reversible, and C25 is why.** A settlement holds zero
rows, so trade access is recomputed from the seed on every visit. Changing this formula changes how
big villages are and how many traders are in them; it changes no stored fact and no person's birthday.
Contrast the world clock, where one stored timestamp makes the ratio unpayable. Recorded as a
decision anyway, because a constant that shapes where the rich places are should not arrive as a
literal inside a module.

## C33 — the planet this produces, measured, and the density chosen deliberately

`npm run census:planet -w @echo/planet` — a uniform, hash-ordered sample of the real 284,004-cell
resolution-4 inventory, scaled. Seed `echo-capacity-1`, at world day 0.

FIRST MEASUREMENT, at `SETTLEMENT_RATE` 1.0 — every liveable cell taken:

  settled     33.8% of cells   ->    96,088 settlements
  living      2,548,273 people      ·  7,236,327 graves
  spacing     a village every ~2.2 km, about a 22-minute walk at the parcel's 1.65 m/s

**That is one cell in three, and SOCIETY-PLAN §5 says this direction "does not go breadth-first" and
that "a planet of shallow people reads as fake faster than an empty one".** One in three is not that
world. So the number was not left where it fell.

SHIPPED, at `SETTLEMENT_RATE` 0.3:

  sampled     3,000 of 284,004 cells, 0.737 ms per cell
  habitable   55.7% of cells        (unchanged: this is the GROUND, and the ground did not move)
  settled      9.4% of cells   ->    26,602 settlements
  living      619,413 people        ·  2,396,426 graves
  village     min 0 · p25 14 · median 23 · p75 34 · max 65   (mean capacity 58.3)
  spacing     a village every ~4.1 km, about a 41-minute walk
  trades      farmer 19.2% · trader 10.9% · herder 9.0% · labourer 8.8% · carpenter 8.0% ·
              smith 6.7% · forester 6.7% · carter 5.2% · miner 4.8% · weaver 4.2% · potter 3.4% ·
              stonecutter 3.4% · teacher 3.3% · innkeeper 2.5% · healer 2.0% · fisher 1.9%

WHAT THE DIAL IS, AND WHAT IT IS NOT. `SETTLEMENT_RATE` is **not** a fact about the ground —
`MIN_HABITABILITY` and `geo.habitability` are that, and neither moved. It is a fact about the world's
HISTORY: people are not spread as thinly as the land allows, they are spread as thinly as three
hundred years of them managed. It multiplies the acceptance draw, so it thins the planet uniformly
and leaves the shape intact: better ground is still likelier to hold a village, there are just fewer
villages. `habitable` staying at 55.7% across both rows is the check that this is true.

WHAT IS GOOD HERE. The trades vary with the ground rather than with a table — fishers are 1.9%
because `coastal` needs water inside 3 km and most land does not have it, and miners are 4.8% because
the planet is half of Earth's ruggedness by C1. A village's median is 23 people, which is Stanford's
Smallville minus two, and it is the size the design argues for. **2.4 million graves exist at day 0
without a single row**, which is what SOC-6.H needs to make mortality visible in a first session on a
clock where nobody will ever watch someone die (C24).

FREE TO MOVE, and this is the second half of why it could be chosen rather than agonised over: C25
means **zero rows**, so the whole planet re-derives from the seed the moment the constant changes. Do
re-measure with the script and put the number here, rather than in a commit message. The test that
guards it derives its bound from `SETTLEMENT_RATE` itself — it was a hard-coded `> 60 && < 260` and
went red the first time this dial moved, which is exactly how a bound gets re-typed to whatever the
code now does.

## C34 — the ML store is SNAPSHOTTED, not replayed; and "shared" is not being taken yet

Answers the design half of SOCIETY-PLAN SOC-2.D, taken 2026-09-09. **No durable store is built by
this entry.** What is built is the precondition (⚑24) and the decision; the build is next, and this
says exactly what it will and will not be.

THE ITEM'S TITLE IS "SHARED, DURABLE" AND THOSE ARE TWO PROBLEMS WITH DIFFERENT COSTS.

  AMNESIA — nothing in `services/ml` serializes anything, so every restart returns every user to the
  prior. Measured frequency: `render.yaml` has `autoDeploy: true` and NO `buildFilter`, so every
  push to the connected branch redeploys both services. Over 90 days on `main`: 143 commits across
  17 active days, **of which only 38 touch `services/ml`** — so the great majority of the redeploys
  that wipe every posterior are for changes that never touch the measurement engine. **A docs commit
  resets everyone.** What a person sees is `EchoPanel`'s "No one knows you here yet — not even your
  echo", plus buckets back to `copilot` and the conditional signature gone.

  ONE PROCESS, FOREVER — `Store` is a process-local dict, so the service can never run a second
  worker or a second instance. Demonstrated with the real Dockerfile command plus `--workers 2`: 12
  sequential observations for one user, then 12 reads on fresh connections, and one read came back
  `persona.version 0`. Distinct versions `[0, 12]`. At `--workers 1`, `[12]`. **And the trap worth
  recording: with a single keep-alive client the split does not appear at all** — the connection
  pins to one socket — so anyone who tests this with one client concludes it is fine.

**THIS DECISION TAKES DURABLE AND LEAVES SHARED.** A snapshot does not make the store shared, and it
was measured not to: version 5 of 10 across two workers, with and without a version guard. The only
thing that would is moving the read-modify-write into Postgres, which this repo already owns the
primitive for — `registry.ts`'s `pg_advisory_xact_lock` — and which is expressible through the `pg`
client and NOT through PostgREST. **So the shared half is coupled to SOC-2.A's choice of access path
and the durable half is not.** Saying which half is being taken is the whole reason this paragraph
exists: SOC-2.D has one name and two problems, and a half-fix recorded as a whole one is this
repo's standing failure.

SNAPSHOT, NOT REPLAY, AND THE REASON IS A MEASUREMENT. The attractive alternative was to keep no
serialized state at all and rebuild a user by replaying their events — `feat/measurement-corpus`
already does this and claims the rebuild "cannot drift from the live fold". **That property does not
survive being ported onto the log this tree actually has.** `behavioral-store.ts` writes
`action: str(ev.type) || "unknown"` — the raw type string — while the posterior was folded on a
synthesized English sentence built in TypeScript ("On a lean day (day 3) they chose …"), which
`persona.py` embeds and stylometrizes. Measured divergence on the real path, six folds each with
identical telemetry: **max|Δmu| = 1.3006 against ‖mu‖ = 1.1579.** Changing one word inside the
sentence moves it 0.3940. Reproducing the fold from migration 0011 means reimplementing a
load-bearing string generator character-for-character in a second language.

AND REPLAY'S ONE GENUINE ADVANTAGE IS INSURANCE AGAINST AN EVENT THAT CANNOT BE SCHEDULED. It would
survive the one-time `W` re-anchor (C29) where a snapshot would not. But `⚑21` records that the
re-anchor "is not schedulable until labels exist". **The argument that settles it: a snapshot stamped
with the `W` it was folded under, which self-invalidates when `W` changes, degrades to the prior —
which is precisely today's behaviour.** So the re-anchor costs nothing relative to the status quo,
and one `w_sha256` column buys the whole of replay's advantage. Replay would also have cost a second
identity-keyed behavioural log whose retention window is explicitly undecided (`⚑22`), an
O(all-events-ever) cold read on a path reachable unauthenticated, and it still would not restore
`reward`, `buckets`, `calib` or `temperature`.

USE THE TABLES THAT EXIST. `persona_state`, `behavior_index`, `reward_model_state`,
`autonomy_buckets`, `preference_pairs` and `meeting_outcomes` have been declared in `0001_init.sql`
since June with **zero writers** — the same shape as `parcels.display_name`, which SOC-2.B has just
filled in rather than superseded. The two expensive things are already right: `z_mean vector(8)`
matches `persona.D == 8`, and `context_embedding vector(256)` matches `embed_dim == 256`, both
enforced by pgvector. **ONE additive migration, numbered 0014** — 0013 is reserved for renaming the
corpus migration off its branch — adding what has no column at all: `cond`, `temperature`, `calib`,
`baseline_mu`, `BehaviorEntry.provenance`, and `Bucket._cusum`. Not `_recent`: it is written and
never read, and the ECE that gates promotion is computed from `calib`.

ONE COMMENT IS A LIE AND IS FIXED BY A COMMENT, NOT A COLUMN. `z_cov_json` says "diagonal covariance
as array" and the shipped Σ is a full 8×8 — the comment was true for **seven hours**, between 0001
shipping and "WI-1: full-covariance persona posterior" landing twelve commits later the same day,
and nothing noticed for 85 days because nothing writes the column. `jsonb` cannot catch it: measured,
the column accepts both the true 8×8 and a flat 8-number diagonal, and reads back as an array either
way. *Sized honestly, though:* the eigenvalue floor pins Σ to exactly `0.02·I` from about the twelfth
fold onward, so the off-diagonals are load-bearing for a user's first eleven observations and vacuous
after. That is still exactly the cold-start case a snapshot exists for.

BUILT, 2026-09-09, in three pieces with a seam between them that is the point:
`snapshot.py` is pure functions of their arguments — no network, no key, no service — so the things
that are easy to get subtly wrong are testable without any of those; `persistence.py` holds the
PostgREST client, the write-behind queue and the hydrate; `store.py` joins them. Migration `0014`
adds only what had no column at all and corrects `z_cov_json`'s comment rather than adding a column
beside it. **34 tests**, and each of the three files was verified fail-to-pass by reverting the thing
it exists for.

FOUR DECISIONS INSIDE THE BUILD THAT ARE NOT OBVIOUS FROM THE OUTSIDE.

  **The snapshot is marked in `Store.updating`, not at the five call sites.** A sixth endpoint will
  be written one day, and a convention that must be remembered at every mutation is one that will be
  missed at one of them — the bug being a user whose posterior is durable on four paths and amnesiac
  on the fifth, which nobody finds.

  **`Store.get` hydrates OUTSIDE the global dict lock.** That lock is held by every user's every
  access; a network read inside it would serialise all of them behind one Supabase latency, which is
  exactly the cost per-user keying exists to avoid. Look under the lock, read outside it, take it
  again to install — and on a race, FIRST WRITER WINS and the hydrated copy is dropped rather than
  merged, because merging two views of one posterior reintroduces `⚑16` through the back door.

  **An absent user is read once per process, not once per request.** `GET /persona/{uid}` is
  unauthenticated until SOC-2.E, so without a negative cache, enumerating ids would be a database
  read per probe. With it, the bound is one read per distinct id — the same bound `Store._users`
  already has.

  **`Store.delete` performs the durable delete FIRST and lets it raise.** Erasure is a promise to a
  person: if the rows cannot be removed, the honest outcome is a failed request, not a cleared cache
  and a surviving row that the next hydrate would bring back.

WHAT IS NOT VERIFIED, AND IT IS THE TRANSPORT. Every test above runs against a dict-backed fake
implementing the same three verbs. **No PostgREST round trip has been made** — there is no PostgREST
to run locally, and the deployed transport is Render→Supabase over TLS, which is not the loopback
number anyone would be tempted to quote. So: the serialization is proven, the queue is proven, the
join is proven, and the wire is not. The first environment to set `ECHO_ML_PERSIST=1` is the test of
the wire, and it should be a staging project rather than the one in `render.yaml`.

THE PRECONDITION, DONE FIRST AND ON PURPOSE — `⚑24`. Every candidate design begins by reading
`SETTINGS.supabase_*`, and those read the repo-wide names that `run.sh` sources from a gitignored
`.env` holding production credentials. The first durable write would have made `npm run dev:ml` a
laptop writing into production. Renamed to ML-owned names behind an explicit `ECHO_ML_PERSIST=1`
before any write exists, because **a default that only fires once the feature lands is a default
nobody tests.**

## C35 — behavioural data lives 90 days; the profile lives while the account does

Answers SOCIETY-PLAN SOC-2.G, taken 2026-09-09. `⚑22` had it as "OPEN, for a human and probably for
a lawyer", and it is the human half that is answered here.

WHAT THERE WAS BEFORE: **nothing.** Thirteen identity-keyed tables, no TTL, no expiry column, no
pruning job anywhere in the schema, and no default in the code. `0011_behavioral_events` shipped a
durable personal-data log and said so in its own header; SOC-2.D then gave four more tables rows.
**"We keep everything forever because nobody chose" is a choice, and it was being made daily.**

  RAW — what you did, when, with whom, in what words          **90 days**, then swept
      behavioral_events · telemetry_events · interactions · messages · narrations
  DERIVED — what was concluded about you                       kept while the account lives
      persona_state · behavior_index · reward_model_state · autonomy_buckets ·
      preference_pairs · meeting_outcomes

THE SPLIT IS THE DECISION, not the number. The sensitive surface is the log; the eight axes are the
product. An echo that forgets you every quarter is not an echo, and a world that keeps a
minute-by-minute record of a named person forever is not defensible — so one expires on a clock and
the other does not.

WHAT IT COSTS, and it is a real price rather than a free win. `⚑21` measured a 240-row corpus with
variance in only **7 of its 66 features**, so the second `W` re-anchor needs volume, and a rolling
90-day window may never accumulate it. That is paid deliberately: `⚑21` also records that the
re-anchor "is not schedulable until labels exist", so this trades a corpus for an event with no date
against an exposure that is real every day. **If a date ever appears, this is the number to revisit
first**, and revisiting it is a config change rather than a rebuild.

THE LAWFUL BASIS IS CONSENT, which is what the card already asks for — and consent is what decides
the next line rather than a label on top of it.

ON WITHDRAWAL: `revoke()` stops all new sampling immediately, and rows already collected age out on
the clock above. **It does not erase.** `/account` does that, on demand, and SOC-1.E was careful that
the inspector's copy says so rather than implying a toggle undoes what was already sent. The
alternative — withdrawal triggering the full cascade — would make a one-click control irreversible,
which is a different kind of thing from a toggle and should not wear a toggle's clothes.

A SUBJECT-ACCESS REQUEST RETURNS BOTH, CLEARLY SEPARATED: the derived profile and the raw events it
was folded from, labelled as two different things. That is also what the inspector already shows a
person live — the panel exists so the measurement is not a black box, and an access request should
not be a worse view than the product's own.

MECHANISM. `lib/retention.ts` holds the window, the two table sets and the sweep;
`0016_retention_indexes.sql` indexes the five timestamp columns, because there is no TTL in Postgres
(0007 wrote that sentence first) and a sweep without indexes is five sequential scans a day over the
fastest-growing tables. **It is NOT its own cron entry**, and that is a constraint: Vercel's Hobby
plan permits at most one cron run per day and rejects the WHOLE DEPLOYMENT if a schedule is more
frequent — the twelve-hour outage `api/cron/waitlist-sweep` records in its own header. So the sweep
rides the existing daily cron, and runs first, before the portrait path's several early returns,
because a sweep that only happens on the quiet branch is a sweep that mostly does not happen.

NOT DECIDED HERE, and flagged where a reader will meet it: `messages.text` is the actual typed
content of a conversation and the most sensitive row in the schema. It is swept on the same clock as
everything else, which is the conservative option available today — but whether it should exist at
all, given ConsentCard's promise to read "never what you type", is SOC-5.D's question and is open.

## C36 — the frame that breaks the budget, per layer, and it is not the layer anyone was aiming at

Completes SOC-1.A's machine half. `C28` measured WHAT the worst frame costs and `C31` measured WHERE
a frame goes — but C31's split was taken at the SPAWN VIEW, standing still, which is the cheapest
frame either route ever draws. So the attribution existed for a frame that fits and did not exist
for the frame that does not. This is the second one.

Measured over a full 24-heading turn, sky frozen at DUSK, pixel ratio 1, headless Chromium.

  ordinary 8482589 — worst of 24 at -75 deg: 921,050 tri / 103 calls  (main 679,229 · shadow 241,821)
    layer            main tri  calls     shadow tri  calls
    detail            255,481      6              0      0
    meadow            171,600     22              0      0
    scatter           153,678     16        125,662      3
    terrain            80,406      4        100,303      5
    player             15,856     23         15,856     23

  ordinary 847db45 — worst of 24 at +56 deg: 1,580,189 tri / 109 calls  (main 1,471,548 · shadow 108,641)
    detail          1,077,608      8              0      0
    meadow            163,800     21              0      0
    scatter           129,850     23         72,346      4
    terrain            82,226      5         20,439      1
    player             15,856     23         15,856     23

  demo             — worst of 24 at -171 deg: 867,015 tri / 119 calls  (main 658,277 · shadow 208,738)
    detail            254,092      6              0      0
    meadow            156,000     20              0      0
    scatter           150,381     16         93,633      3
    terrain            79,382      5         99,117      5
    player             15,856     23         15,856     23
    slice                 358     12            132      5

FIVE THINGS, AND THE FIRST ONE MAKES C28 AND C31 IMPRECISE.

1. **"THE ORDINARY PARCEL" IS TWO DIFFERENT CELLS.** `scatterSplit.spec.ts` measures
   `8482589ffffffff`; `demoUrl.ORDINARY_CELL` is `847db45ffffffff`. At their worst headings they are
   **921,050 and 1,580,189** — a factor of 1.7 between two parcels the suite calls by the same name.
   C28's 907,250 is the FIRST cell. Both entries say "the ordinary parcel" as though it were
   singular, and a frame budget quoted without its cell is a budget about one parcel of 284,004.

2. **`detailLayer` IS THE WHOLE PROBLEM ON THE WORSE CELL: 1,077,608 triangles in EIGHT DRAW CALLS,
   68% of the entire frame.** That is 4.2x what the same layer costs on the other cell (255,481) and
   5.2x what C31 measured at the spawn (205,466). Nothing else is close: meadow, scatter, terrain and
   the rig together are 259,788 of that frame. **Every plan for making the frame fit was aimed at
   the spawn view's biggest layers, and on the frame that actually breaks the ceiling the answer is
   one layer.**

3. **THE SHADOW PASS IS NOT THE PROBLEM**, which was the standing hypothesis and is refuted:
   241,821 / 108,641 / 208,738 across the three. On the worst frame of all it is 7% of the total.
   C20's "only things 1.7 m and taller cast a shadow" is doing its job — `detail` and `meadow` cast
   nothing at all.

4. **ONE PARCEL IS NOT ONE NUMBER.** On `847db45` the best heading is **596,810** — under C16's
   ceiling — and the worst is 1,580,189. **A 2.6x swing on the same ground without moving.** Any
   figure quoted for "the frame" that does not say which heading is quoting one twenty-fourth of the
   answer.

5. **THE DEMO IS ONE DRAW CALL FROM THE CEILING: 119 of 120.** Not triangles — calls. So the
   draw-call budget is already spent before a second body is drawn, and C31's finding that a body
   costs 46 calls of whole frame is not a future problem on that route.

THE INSTRUMENT WAS CHECKED AGAINST ITSELF before any of this was written down. The per-object
attribution hooks every drawable, so the obvious worry is that it perturbs the frame it measures.
Measured: the same sweep at `?debug=render` (frame only, no per-object hooks) and `?debug=layers`
returns **1,580,189 at both**, identical to the triangle. The tool is not in the reading.

WHAT THIS CHANGES FOR SOC-4. The question was "cut detail or cut meadow"; the answer is that on the
frame that fails, **`detailLayer` is 68% of it and everything else is rounding**. That makes SOC-4's
blocker one layer's LOD behaviour rather than a general fidelity negotiation — and `detailLayer`
already sizes its mesh at the full class count and partitions every frame, which is where to look
first. **This entry does not take that decision**; it removes the guesswork from it.

## C37 — the detail radius is NOT the lever, and the reason is a missing LOD

C36 found `detailLayer` is 68% of the frame that breaks the budget, so the obvious next move was to
cut its radius. **The measurement says the opposite of what was expected, and the expectation is
recorded because being wrong is the finding.**

THE NUMBER HAD NO DERIVATION. `detailLayer` picks 180 m for six tree classes, 75 m for larger rocks
and shrubs, 34 m for everything else, from a bare ternary over two hardcoded id lists. The only
record of those numbers anywhere is a descriptive sentence — "Trees retain detail to 180 m" — which
says what the code does, not why. Meanwhile C22 derived `lod.farM` for every class against a measured
pixel budget, and `tests/helpers/farBand.mts` exists as "the measurement DECISIONS C22 asks for", kept
so the shipped table is falsifiable rather than remembered. **One LOD boundary in this renderer was
measured and the other was a literal.**

SO IT WAS DERIVED, BY C22'S METHOD, UNCHANGED. Same rasteriser, same twelve azimuths, same fog
weighting, same bisection, same 2-pixel budget — only the pair differs: `farBand` asks where a form
and its impostor CARD stop differing, this asks where a class's DETAIL form and its ORDINARY form do.
At 2 px over the 800 and 1080 viewports:

  broadleaf     ships  180 m   derived  404 m    1,376 tri vs 22   (62.5x)
  buttress-tree ships  180 m   derived  404 m      361 tri vs 31   (11.6x)
  conifer       ships  180 m   derived  392 m      236 tri vs 20   (11.8x)
  acacia        ships  180 m   derived  384 m      276 tri vs 30   ( 9.2x)
  canopy-palm   ships  180 m   derived  379 m      100 tri vs 20   ( 5.0x)
  boulder       ships   75 m   derived  383 m      348 tri vs 28   (12.4x)
  thicket       ships   75 m   derived  377 m      416 tri vs 20   (20.8x)
  grass-tuft    ships   34 m   derived  296 m      410 tri vs  4   (102.5x)
  fern          ships   34 m   derived  363 m       70 tri vs  6   (11.7x)

**EVERY SHIPPED RADIUS IS FAR INSIDE ITS DERIVED ONE — 0.1x to 0.7x.** The radii are conservative,
not generous. **Trimming them is visibly lossy by this repo's own measure**, and the screen-door
crossfade at 180 m is already masking a switch that the method says is well above the budget there.

THE REAL FINDING IS THE RATIO IN THE LAST COLUMN. The ordinary forms are 4 to 36 triangles and the
detail forms are 38 to 1,376 — **up to 62x for a broadleaf and 102x for a grass tuft. There is no
middle form.** A class is either a 22-triangle blob or a 1,376-triangle tree, so the switch is
enormous wherever it is put, which is exactly why the derivation pushes it out past 400 m. C22 gave
every class a far-band impostor and nobody gave any class a mid-band.

**So the lever for C36's 1,077,608 triangles is the GAP, not the radius.** A middle form would be
invisible where it mattered and cheap where it counted; moving 180 m is neither.

⚠️ THE CAVEAT, because the numbers above are precise and the question is not the one they were built
for. `switchPixels` was written to compare a form against its own impostor card — a flat billboard
made to match it. Detail-versus-ordinary is a different comparison, and the derived distances should
be read as "these two shapes are very different" rather than as certified LOD boundaries. The
conclusion that the shipped radii are conservative survives that caveat by a wide margin; a proposal
to set a radius TO 404 m would not.

AND ONE THING THAT WAS SIMPLY WASTE. Two classes came back "already within 2 px at 10 m", which is not
a marginal LOD: `dead-tree` and `driftwood` are **byte-identical** between `scatterDetail.ts` and
`scatterGeometry.ts` — the same `merge` entries, 22 and 24 triangles, the same bounding box. The layer
was allocating a second InstancedMesh at full class count for them, compiling two extra crossfade
shader variants, partitioning every instance into it every frame, and drawing it to produce the same
pixels — while installing the crossfade on the ordinary mesh too, so the pair dithered one form
against itself. `dead-tree` is one of the six on the 180 m band.

**MEASURED HONESTLY: removing them changed nothing outside the noise floor** — 1,580,189 triangles and
109 calls before and after on `847db45`, with an intermediate run showing 106 that did not reproduce.
At 22 and 24 triangles a win was never available. The fix is right because the work is pointless, not
because it was expensive, and the comparison is by BYTES rather than by a list of ids, because a list
is what goes stale the day someone gives `dead-tree` a real detail form.


## Still open

C8 (echo-ml on a paid plan), C13 (regenerate two legend plates).

Both are ACTIONS rather than decisions: they need an account or credits. They are not blocking any
code that is being written now.

C11 IS ANSWERED, by C27: the individuation harness keeps its world. `/play`, `ThreeWorld` and
`/flow1` stay alive, frozen, as a measuring instrument.

C10 IS STILL OPEN AND IS NOW BIGGER THAN IT WAS WRITTEN. "Provision `DATABASE_URL` and run the seed"
is missing a fifth step nobody had scoped: `apps/web/src/lib/planet.ts` hardcodes `backend: "memory"`
and always constructs `MemoryRegistry`, so the pg-backed `packages/planet/lib/registry.ts` — the one
that has the `SKIP LOCKED` and the advisory locks a mutable society needs — IS NEVER INSTANTIATED IN
THE APP. Closing C10 means building the two-backend seam and deciding pooling for `pg` on Vercel
serverless. Tracked as SOC-2.A.

C15 IS REOPENED, by C25. "What an ordinary parcel offers a person who walks it" was deferred
because at launch the whole planet is unclaimed and an unscoped rule puts a cave and a campfire on
all 284,004 parcels. Populating the planet IS that deferred decision arriving. Tracked as SOC-0.F.

NEWLY OPEN, and owed before any society cue is written: which of kinship, bereavement, employment,
transaction, being-known and inheritance already has a cue, which needs one, and which of those has
a `W` direction (SOC-6.G) — and then whether that list consumes the ONE-TIME `W` re-anchor flag 20
records, or ships unrouted like the thirteen manner scalars already riding on this (SOC-0.D).

## C38 — the missing LOD, built by coarsening the forms that exist, and priced in draw calls

C37 named the lever and did not pull it: ordinary forms are 4–36 triangles, detail forms 38–1,376,
**there is no middle**, so `detailLayer`'s only choice for the whole 180 m band was an arm's-reach
budget. C36 measured what that costs on `847db45ffffffff` — detail alone at 1,077,608 triangles in
eight draw calls, 68% of a frame 2.6× over C16's ceiling.

**The mid form is not new art.** `MID_GEOMETRY` runs the same 26 detail builders against primitives
at half their segment budget, through a module-level knob the primitive helpers read. It cannot
drift from the form it stands in for, because it *is* that builder. Every explicit segment argument
in the file is at or above the floors, so at full budget the knob is the identity and the detail
forms are byte-unchanged.

**C22's method does not transfer, and that is a fact about the budget rather than the form.**
Deriving detail-vs-mid against `CLASS_SWITCH_PIXELS` puts the handoff at 240–396 m for the tree
classes — past the 180 m at which detail stops being drawn at all. But detail-vs-**ordinary** derives
to 404 m by the same method while the layer ships 180 m, and every shipped detail radius is 0.1×–0.7×
of its derived one. Two pixels is a TOTAL COUNT over the whole silhouette, and this renderer already
ships far inside it deliberately. So the band is placed against **the error the renderer already
accepts at the outer edge**: `Rin = R·√(k/(1−fog(R)))`, where k is the mid form's error as a fraction
of the ordinary form's. For `broadleaf`, k = 0.186 and Rin = **79 m**, derived by a test that
re-measures k and fails if the shipped number drifts.

**A COARSENING IS NOT ALWAYS A MIDDLE, and a triangle count cannot see it.** Measured per class,
21 of 24 qualify at k = 0.015–0.42. `shell` comes back k = 4.96 — its coarsened form is five times
*farther* from the detail form than the plain ordinary form is, because the ordinary form is
purpose-built low-poly art while dropping segments off a curved shell lands on neither. `cactus`
coarsens exactly onto its ordinary form; `fern` coarsens to itself. All three pass a cost test
comfortably.

**AND THE ERROR HAS A SIGN, which the quotient throws away.** A coarsening ERODES: measured by
covered area, the mid form keeps 0.784–0.998 of the detail silhouette, one-sided, on every class.
I had claimed the opposite from bounding boxes — *a bounding box cannot see a coarsening*, because
three puts a primitive's vertices on the circumscribing radius and cuts the chord between them, so
the extremes that set the box are exactly what survives. The scheme holds for a reason worth stating
precisely: a mid form is a middle not because it erodes little but because it erodes **less than the
purpose-built form does** — broadleaf keeps 0.926 against ordinary's 0.602. Six classes have a
*dilating* ordinary form (fern 8.96×, dead-shrub 2.11×, grass-tuft 1.98×), where k divides unlike
errors and cannot place a band; `canopy-palm` at 1.188 was on the shortlist until this was measured.

**THE BINDING CONSTRAINT IS DRAW CALLS, NOT TRIANGLES.** C16's ceiling is 600,000 triangles *and*
120 calls, and the demo measures 119 of 120. A mid mesh is +1 unavoidable call per class with
instances — the layer hands it the source's whole-disk bounding sphere, which is never
frustum-culled. So the table has **one entry**, and its emptiness is the measurement: `broadleaf` is
the most expensive form in the registry, holds the 180 m band, and **does not grow on the demo
parcel** (rainforest and beach, whose largest tree is buttress-tree at 361). `buttress-tree` is next
and would put the demo at exactly 120, which is a budget decision and not a derivation.

MEASURED, worst of 24 headings, all three routes:

| route | before | after |
|---|---|---|
| `847db45` detail layer | 1,077,608 tri / 8 calls | **558,804 tri / 9 calls** (−48%) |
| `847db45` frame | 1,580,189 tri | **1,029,768 tri** (−35%) |
| `8482589` frame | 921,050 | 921,050 — unchanged |
| demo frame | 867,015 tri / 119 calls | 867,015 tri / 119 calls — unchanged |

The two routes without `broadleaf` came back byte-identical, which is how the inertness was checked
rather than assumed. The worst *heading* moved to 86°, so that frame's 102 calls are not comparable
to the old worst heading's 109; the detail layer's own count went 8 → 9, the +1 predicted.

**WHAT THIS DOES NOT DO.** `847db45` is still 1.72× C16's ceiling, down from 2.63×. C36 is not
closed. And **nobody has looked at it**: the harness cannot see a rendered frame, so whether a
broadleaf at 80 m carrying 7.4% less canopy is acceptable is a fidelity judgement with a screenshot
attached, exactly as C21 and C22 were taken.

## C39 — identity is derived from a signature, and the world stops handing out the key

SOC-2.E named three surfaces to authenticate. Mapping them found **five**, and the two the plan did
not name are the ones that made the other three exploitable rather than merely weak.

**What the plan named:** `/api/agent/persona?uid=` returned any posterior for any id; `lib/identity.ts`
minted a bare localStorage UUID and honoured `?u=` verbatim; `WorldRoom` copied `options.userId` into
`refId`, the key every `BehavioralEvent` is written under.

**What it did not.** `GET /api/telemetry/recent?uid=` returns a person's **raw behavioural rows**, and
`POST /api/account/delete {userId}` **hard-deletes** their posterior, eight Supabase tables and their
island state — both keyed on a bare string, both unauthenticated. `telemetry/recent`'s own header said
so and named the group: *"the id is the only credential either read has… Tighten all three together
when auth lands."* And the id was not secret: `/api/planet/status` served up to 1,500 of them
unauthenticated (`⚑27`), while `refId` was a **synced Colyseus field**, so standing near someone in
the shared world handed you theirs. **The credential for erasing a person was being broadcast.**

### The four decisions

1. **A server-signed anonymous identity, not an auth provider.** Sign-in was deliberately removed from
   the landing, so nobody holds a Supabase session and "verify the JWT" was never available. An HMAC
   token covers the HTTP ingress and the room join with one primitive, and `apps/realtime` has no
   Supabase client and no anon key, so a shared secret is the only mechanism that can reach both.
2. **`?u=` is honoured only on two signals** — `ECHO_TRUST_CLIENT_ID=1` **and** a deployment that
   proves it is not production. Neither alone. The harnesses compose their own ids and `?u=` is the
   only mechanism in the tree that yields two identities inside one browser profile.
3. **A new `ECHO_IDENTITY_SECRET`,** not a reuse of `ML_SERVICE_TOKEN`. Reuse costs no env plumbing,
   but that token's compromise means "can talk to ML" today; widening it to "can impersonate anyone"
   puts two unrelated blast radii on one string.
4. **Anonymous people are orphaned by design, with an overlap window on rotation.** Clearing site data
   loses the echo — the same as today, no regression — and `verifyIdentity` takes a *list* of secrets
   so a key can be replaced without orphaning everyone at once, since an anonymous person holds the
   only copy of their identity and has nothing to re-present.

### What it costs, stated rather than discovered later

**Rollout orphans every existing anonymous echo.** The minter refuses to sign an id handed to it, so a
visitor with an unsigned localStorage id gets a new one and their prior evidence stays under the old
key. This is the same loss as clearing site data, which decision 4 accepts — but it happens **once to
everyone** rather than one person at a time. The alternative, a grandfathering window that signs
whatever id is presented, is this hole left open with a date on it.

### The shape, and why it is one shape

`/api/auth/sync` was already the single route in the tree that **derived** its subject from a verified
credential instead of reading it from the body. Every other id-bearing route now copies that
inversion. The pure policy lives in `@echo/shared/identity` beside the verifier, because two runtimes
enforce it and a policy written twice is a policy that drifts — the copy that relaxes by accident is
the one nobody re-reads (L5). **The query shapes did not change**: `?uid=` and `{userId}` still
arrive, but as a claim checked against the signature.

`refId` lost its `@type` decorator rather than its value. The server still needs it and keeps it; it
stops leaving the process. Clients identify a person by Colyseus's own `sessionId` — server-minted,
opaque, room-scoped — which says "the same someone" without saying who. NPC ids ride a separate
synced field, because an NPC's id is not a credential.

**16 of 19 id-bearing routes are guarded.** The three that are not: `/api/auth/sync` verifies a
Supabase token and always did, `/api/identity/session` accepts no id at all, and `/api/narrate`
declares a `userId` it never reads — a guard there would assert a fact about nothing.

**The closed-gate proof:** `npm run test:copresence` FAILS with no relaxation (its joins present
`{userId:'userA'}` and no token) and PASSES with the flag. The flag lives in the npm script, so CI
inherits it and `ci.yml` needed no change.

### C39, corrected after review — the count was over FILES, and no client ever sent the header

Three sentences above are wrong on this tree, and the way they are wrong is worth more than the fix.

**"16 of 19 id-bearing routes are guarded" is arithmetically true and was never the question.** The
unit is the route FILE: `grep -rl subjectOf apps/web/src/app/api` returns exactly 16, and 19 files are
id-bearing. `island/state` is the only route in the tree that **exports two verbs**, so it is the only
place where a file can be counted as guarded while a handler is not — and its POST wrote whatever
`userId` arrived in the body straight into `saveIslandState`. The surface was read-refused and
write-open at once. A count over files cannot see inside one, and the sentence stayed true the entire
time the hole was open. Closed as `⚑28`.

**"Every other id-bearing route now copies that inversion" was true of the routes and false of the
product**, because nothing on the other side sent the header. MEASURED: **30 of 33 browser fetch
expressions** to guarded routes sent no signature — 27 with `content-type` alone, 3 with no headers —
across 23 of 26 distinct *(file, route)* pairs. (This sentence first read "23 of 31", a numerator from
one unit and a denominator from neither; the correction is `⚑28`'s, and it is the same species as the
sentence it was written to correct.) `identityHeaders()` was a closure inside
`createMeasureChain`, so the three routes the parcel chain calls were signed and **every other guarded
route in the app had been answering 403 to its only caller since this decision shipped** — silently,
because each call site swallows its own failure. The guards were real; the product had simply stopped
talking to them, and no gate could see it because no gate exercises a browser.

**The largest consequence was not a 403 anywhere. It was an empty ocean.** `/play` joined with
`token: identityToken()`, which only reads storage, and `ensureIdentity` — the one minter — was
reachable from `measure.ts:393` and nowhere else. The canonical route to the shared world is landing →
`/onboard` → `/play`, and `/onboard` requires no sign-in: it calls `resolveUserId()`, which stamps an
id with no signature. So `onAuth` refused the join, `WorldClient` caught it and started the solo
world, and the player was shown a world that looked unpopulated rather than one that had refused them.
**This decision's own closed-gate proof could not catch it:** `test:copresence` drives a node client
that composes its own join options, so it proves the ROOM refuses an unsigned join and says nothing
about whether the shipped browser sends one.

**What did not change.** The decisions themselves stand — derive the subject from a signature, refuse
to sign an id handed to you, fail closed in production, keep the policy in one module. Three of the
four sentences that broke were *descriptions of coverage*, and all three were written from a grep
rather than from a call graph. The fourth, in `identity.ts` ("the caller is `arm()`, never a render"),
named the mechanism that happened to be true instead of the rule, which is *after the consent
question* — `/play` satisfies the rule and not the sentence.

`⚑28` carries the fixes and the closed-gate proof for each. The one addition worth naming here,
because it is a policy and not a repair: **a `?u=` override now sends no token, in either transport.**
`subjectFor` checks the token branch before the relaxation, so a profile that had ever held a token
would present it beside `?u=alice` and be refused — and `?u=` is the only mechanism in the tree that
yields two identities inside one browser profile, which `verify-3d-render.md` depends on.

## C40 — a lived past before anyone arrives: life events read off the substrate, never written back

The user's ask, 2026-10-17: NPCs that **live a life before they enter the world**, and arrive with it
— they talk about it, they move, they go to work. This is step 1 of that, and of SOCIETY-PLAN §7
step 5's village slice: the past, as data. `packages/planet/lib/life.ts`, designed in
`docs/world-design/life-events.md`.

**The three decisions, taken by the user as recommended:**

1. **Events explain demographic facts; they never cause them.** A storm year is read off the fishers
   lost at sea, never rolled first and then made to kill anyone. So no birth, death or pairing on the
   planet moves, and C33 stands. A later version may let a hungry year raise child mortality; that
   rewrites every lifespan on the planet and is its own decision.
2. **Temperament is constant over a life in v1.** Heritable plus noise. Bounded shifts from events
   (a childhood bereavement, a long rift) are v2.
3. **Temperament lives on the eight player axes**, so BALD can choose among the people standing
   nearby (SOC-6.F's recommendation on record). The cost: those axes are conversational and
   stylometric (BUILD-PLAN D4), so "brave" or "thrifty" has to be read off them.

**What it is.** `lives(s)` gives every person a dated, sorted life: kinship read straight off the
substrate (born, arrived, married, child-born, sibling-died, widowed, …), plus four kinds with their
own draws — the trade and who taught it, close friends (one symmetric decision per pair), a rift over
an estate and sometimes peace, and what someone died of. `chronicle(s)` gives the village's completed
years: `fever` and `storm` inferred from the graves, `hungry-year` and `fire` drawn and killing
nobody. `temperaments(s)` gives eight numbers per person. Shared memory needs no coordination: two
people who married carry one pairing, and every witness of a year carries the same year.

**Four things the proposal had wrong, found by building it, and each corrected in the design doc:**

- **Causes of death read the chronicle in the proposal. That was an L2 violation.** A chronicle year
  is settled only when it ends, but a death earlier that year is already a fact, so its cause would
  have changed the day the year closed. The chronicle reads the causes instead; a storm year is a year
  somebody was lost at sea.
- **"Childbirth" fired 0 times in 9,374 deaths.** Under decision 1, death days are drawn at birth,
  independently of anyone's children, so the coincidence it needs essentially never happens. Removed
  rather than shipped as a cause a narrator would be told about and never see.
- **A fever at three child deaths a year happened 11 times in 376 sample villages.** At two it is
  216, about one fever year in every second village's history.
- **Friendship.** Childhood-only, at a fixed chance, left 82–95% of adults friendless, because the
  villages are small (1.39 eligible peers for a child at capacity 30–59). Normalising by CAPACITY
  still left the coast at median 0, because villages sit far below it (coastal capacity 38, headcount
  11.2). The shipped form has two windows (childhood, and adulthood within ten years, likelier in the
  same trade), normalised by the village's **headcount at the start of the year the friendship
  forms**, which is L2-safe for the reason `bearChildren`'s damping is. The constants are a
  calibration and are labelled one in the code.

**The L2 test caught a real violation on its first run**, which is the only reason to write it first.
The friendship pass skipped any pair who ever married each other, and that read a pairing from after
the friendship's own day: a childhood friendship existed when the village was read to day −14,600
and vanished when it was read to day 10,950, the day the two of them wed. Now a pair is excluded only
if already married ON the day, so "married her childhood friend" is something the world can hold.

**Inert, shown three ways rather than asserted.**
- A sha256 over `settlementAt` for 60 cells at three horizons (36 settlements) is byte-identical
  before and after: `26a00b5f…56e3`. `society.ts` changed by one exported word and two comments.
- `census:planet -- 3000` reproduces C33 exactly: 26,602 settlements, 619,413 living, 2,396,426 graves.
- The bare `census:planet` gives 27,477 and 626,229 **with and without this change**. That is not a
  regression: the script defaults to 4,000 cells and C33 states 3,000. `society.ts`'s re-measure note
  now names the argument, because the bare command does not reproduce the record.

**Gates.** `tests/life.test.ts`, 13 tests: L2 over 60 cells at two horizon pairs (>10,000 events
compared), one-life-equals-the-whole, inertness, symmetry (married, befriended, rift, reconciled, and
learned-trade ↔ taught), every event inside its own life, teachers present and in the trade, the
friendship target on every ground, causes following their rules, every chronicle witness present and
every death it explains a grave, temperament range and order-independence, spread surviving the
generations, kin closer than strangers, and Design Law 1. `apps/web/tests/temperamentAxes.test.mts`
pins `TEMPERAMENT_AXES` to `PERSONA_DIM` where both packages are visible. **Each gate was shown to
fail on its defect**: a naive temperament blend (`h·mean + (1−h)·noise`) fails the spread test; a
one-sided friendship fails symmetry; the ever-married exclusion fails L2; witnesses checked for
`alive` rather than `present` fail both L2 and the chronicle test.

**Cost, measured on the shipped code.** The lives, chronicle and temperaments of a whole village take
0.4–1.6 ms, against 2.5–12.5 ms for `settlementAt` on the same cells (three grounds, 33–48 villages
each, two runs): roughly an eighth. The machine's load average was ~8 throughout, so the absolute
figures are high and the RATIO is the reading. (An earlier reading of 0.3–1.4 ms was taken before the
adult friendship window existed, and is superseded.) No timing assertion was added, because timing
assertions fail under load (NEW-AGENT.md §6, trap 3).

**Two things found beside it, recorded rather than fixed in passing:** `⚑32` (`census()` on a past
day counts incomers before they arrive) and `⚑33` (a person's `seedKey` doubles every generation,
36,037 characters at the longest, and must be compressed before SOC-6.C writes a row, or never).

**What it does not do yet:** narrate (step 2, the "awakening"), schedule (`whereIs`, step 3), draw
anyone, or remember a player. `docs/world-design/life-events.md` §7 holds the contracts.

## C41 — a settled parcel shows its village, and the village decides where you arrive

The user's ask, 2026-10-17: the people of C40 seen in 3D, in a real world — coastal villages that
fish, different cultures, built houses, people going to work — **at the main entrance, not at a
separate URL**. Decisions taken with it: the first village is Konreef (`84b38ebffffffff`, a fishing
village of 46); the frame budget is measured first and decided after; the art bible's style holds.

**What it is.** Every parcel whose anchor cell holds a settlement now shows it, through the one
parcel layer list (`parcelWorld.ts`) the landing preview and `/parcel/[cell]` share — no route of its
own. `packages/planet/lib/village.ts` lays the village out (green, houses by household, dock, fields,
graveyard, benches) as a pure function of the settlement and the ground; `villageAt.ts` builds that
ground from the same height and walkability functions the terrain and the mover use;
`schedule.ts` says where everyone is at any hour as a closed form (no tick, SOC-3.E untouched);
`settlementLayer` draws the static village, `villagersLayer` the people and the boats, `crowd.ts`
the bodies. The landing globe shows every village as a light (`villages-<seed>.json`, a cache of the
seed held to it by a test), and picking one names it: "Konreef · A fishing village · 46 people live
here · 16 households" (`/api/planet/village`).

**C15 is superseded for settlements, and only for them.** C15 keeps authored human structures off
every cell but the demo's. A settlement is not authored — it is the substrate (C25) — so a settled
parcel shows it. Stations stay the demo's. This also answers part of SOC-0.F: an ordinary settled
parcel contains its village.

**The village decides the arrival, not the other way round.** The first version laid the village out
in front of the parcel's spawn; on Konreef, coastal 0.83, that put a fishing village with no dock six
hundred metres inland of its own sea, because the sea was beyond the spawn's 280 m sight line. Now
the green goes where the ground says (a setback inland of the nearest shore, or the flattest dry
ground near the cell's centre), the houses ring it, and **on a settled parcel `region.spawn` is the
village's edge, looking in.** Unsettled parcels keep `spawnPointFor` exactly; so do the demo cell and
the ordinary perf cell, which hold no settlement.

**L2 again, in three places.** A house built a hundred years ago stands where it stood when the
village is read later: households take plots in founding order, reusing a plot only after its last
family has been gone three years, and the test proves an early horizon's plots are a prefix of a
later one's. Graves take slots in order of death and are dug again once the yard is full, so a grave
never moves. The arrival point and everything static depend on the place, never the day.

**Measured, worst of twelve headings, people included** (desktop, sky frozen):

| village | noon | dusk | of which the static village |
|---|---|---|---|
| Konreef, 46 | 91 calls / 270k tri | 92 / 302k | 2 calls / 17k |
| Drurkkuifell, 36 | 110 / 447k | 109 / 431k | 2 / 13k |
| Vakeel, 74 | 109 / 489k | 110 / 520k | 2 / 22k |

C16's ceiling is 120 calls and 600k triangles, so all three fit — and **the headroom on a large
village is about ten calls** (`⚑36`). The whole static village is ONE merged mesh plus one for the lit
windows; the crowd is nine instanced meshes for everybody plus the boats, with only torso and head
casting (13 calls with its shadows, ~46k triangles for 44 people). The estimate before building was
+20–35 calls for the static village alone; it is 2 by day and 3 at night, when the windows light.

**Found by looking, not by testing:** the windows were lit at noon because the layer read the clock
and the screenshot had frozen the sky (the sky is now the one authority on the hour); the first
aerial view read as cottages scattered in a field (rings and spacing tightened); twenty-eight thousand
equal lights buried the continents, and then a dimmer version lost them (sized by capacity now).
**Found by tests:** boats turning for home before they had arrived (a twelve-minute day leaves little
time to row; the ground is pulled in until the fishing fits); a past-day home lookup that put people
in their future house before their wedding (the test was missing, not the code wrong); fields drawn
facing the ground. Each gate was shown to fail on its defect.

**The index test has a sensitivity, stated rather than implied.** Moving SETTLEMENT_RATE from 0.30
to 0.31 flips none of its 1,500 sampled cells (measured), so it passes; at 0.36 it fails. It catches
drift of the size a dial change makes, not a single cell; regenerating the file is the full check.

**Not built:** talking (C40's awakening), villagers avoiding walls and each other, chimney smoke,
distant-person impostors (SOC-4.C), anything about a parcel finer than the start resolution, and a
phone reading. See `⚑34`–`⚑36`.

### C33, counted exactly — the census was a sample, and it undercounted by 8.1%

C33's figures come from a 3,000-cell sample (`census:planet -- 3000`), scaled. On 2026-10-17 every one
of the 284,004 cells was counted (349 s, seed `echo-capacity-1`):

  settled      28,952 settlements           (C33's estimate: 26,602; the default 4,000-cell sample: 27,477)
  on land      28,282  ·  in sea cells 670  (habitable from the 3 km disk around them, nothing to walk on)
  living       713,736 on world day 4,907   (709,780 of them in villages on land)
  graves       2,808,156
  abandoned    2,171 villages on land with nobody left alive

**Whether a cell is settled does not depend on the day**, so 28,952 against 26,602 is sampling error
alone: −8.1%, about one and a half binomial standard errors for a 3,000-cell sample at a 10% rate —
plausible, and larger than any sentence quoting "26,602" ever said it might be. The living count is
NOT comparable to C33's 619,413: that was day 0, this is day 4,907, thirteen world years later.

The density decision stands; it was taken on shape, not on the last digit. But a sampled figure is
an estimate with an error, and from here on it is quoted as one. The exact per-village list (name,
kind, population, households, graves, URL) was written to a scratch file for the user, not committed.

## C42 — a villager answers from the life they lived, and the model may not invent one

The user's ask, 2026-10-18: walk up to a villager and talk to them. This is C40 §7's "awakening",
shaped by what C41 built: press E beside someone whose nameplate shows, and they stop, turn to you,
and answer.

**The client names a person; the server decides who that is.** `POST /api/village/talk` takes a cell,
a `Person.id`, the stranger's line and the conversation so far. The village, the life, the family,
the chronicle and the hour are rebuilt from the seed on every call (`lib/villager.ts`), so a crafted
request can change what the stranger says and nothing about who the villager is. Nothing the
villager says becomes a world fact (L3).

**The model narrates; it does not invent.** The preamble forbids inventing a person, place, date or
event and allows feeling and small daily texture; the facts give the life, dated, oldest first, the
family as it stands, the chronicle the villager witnessed, and the whole village's roster ("everyone
knows everyone"). `unknownNames` is the mechanical half: a reply naming someone who is in neither the
village nor the stranger's own words is asked for again, once. Turkish case endings after an
apostrophe ("Konreef'te") are stripped first, or every Turkish reply would have tripped it.

**Order is the cache.** Preamble, then facts, each a breakpoint (Claude Opus 5.5's minimum is 512
tokens, and a villager's facts are ~1,700), then the conversation, then the hour as a mid-
conversation system message, because it changes every few minutes. Measured: a second line to the
same villager read 1,837 tokens from the cache and wrote none.

**Model and cost — measured, and the choice left where it belongs.** `claude-opus-5-5` at effort
`low`, with `fallbacks: "default"` for refusals; `VILLAGER_MODEL` overrides. Three real calls on
2026-10-18 (two Konreef villagers, Turkish and English): 2.6–3.8 s each, **$0.028 in total — about
$0.012 for a villager's first line (the cache write) and $0.004 after.** Nothing invented in any of
them: the fisher named his sons Kum and Tul and the hungry years; the widowed teacher named Vum,
lost this year, and was on the bench the schedule had put her on. `claude-haiku-5-5` would cost about
a fortieth and has no server-side fallback. Picking it is a decision about money and voice, for the
user, and `.env.example` says so; the repository's older `LLM_MODEL_CHEAP` (Haiku 4.5 "for ambient
NPCs") is precedent for that choice, not a substitute for making it.

**Guarded like the routes that spend (⚑30).** Signed subject first; every string capped and refused
413 before any provider call; the zero-key run answers from the facts without spending; the limiter
(bucket `villager`, 40 per ten minutes per IP) sits after the zero-key branch and fails closed.
`tests/villagerTalk.test.mts` drives the real handler with fetch replaced, and each guard was shown
to fail on its defect: no subject check, a limiter that allows when the counter is down, no retry on
an invented name, the hour inside the cached prefix.

**What is kept: nothing.** The stranger's words go to the model and nowhere else — the log line
counts tokens — and the talk route is not part of the measurement chain, which is how the consent
card's "never what you type" stays true. The panel says so under the input, before anything is typed.

**Presentation is per viewer.** The villager stops and faces you only in your own view
(`villagersLayer.hold`) and walks back into their day over 2.5 s when you leave; the schedule everyone
else sees is untouched (C27).

**Found while building:** the limiter is down locally because the configured Supabase has not had
migration `0018` applied, so the route answers 503 there by design — the UI was exercised end to end
on the zero-key path instead, and the model on the route's exact request outside it (`⚑37`); and the
panel was mapping the wrong error code for "the counter is down".

**Not built:** memory of the stranger across conversations (SOC-6.C/6.F — every villager meets you
for the first time, every time); proximity is not checked by the server, so any living villager can be
spoken to by id, rate-limited and changing nothing; voice.

## C43 — the planet is re-rolled once: independent draws, and a person's id is their lineage

Taken 2026-10-18, on the user's "yap hepsini" to: fix the stream (⚑38), then memory and changeable
lives. Both halves re-roll every settlement, so they are one decision and one re-roll.

**The stream (⚑38).** `stream(key)` is a golden-ratio counter through murmur3's finaliser, seeded
from both lanes of a cyrb53-style string hash; `hash01(key)` is its first draw and replaces every
society-side `hashString(...)` (`life`, `schedule`, `village`). `hashString` is untouched, so no
ground, scatter or spawn moved.

**The id (⚑33).** `Person.id = uidOf(seedKey)`: sixteen hex characters. A child's key is
`${mother.id}+${father.id}/kid/${i}`, an incomer's `${partner.id}/incomer`, a pairing's stream
`${id}/pair`. The id no longer says where someone sits in `people` (it was `${seed}/${cell}#index`),
which is the property C44 needs: once one life can change, positions move, and lineages do not.

**What it cost, measured.** Every villager on the planet is someone else. The census on world day
4,920: **28,904 settlements (28,305 on land), 707,579 living, 2,360,694 graves, 2,587 abandoned**
(C33's equivalents on day 4,907: 28,952 / 713,736 / 2,808,156 / 2,171). The village index is
regenerated (28,305 cells). Konreef, C41's first village, is empty ground; the real-planet test is now
**Senstrand** (`843f6a1ffffffff`: a fishing village of 50, 13 fishers, with a dock, founded 216 years
ago). The biggest place is **Kamgull** (`84aed1dffffffff`, a market town of 84), larger than C41's
measured worst case (Vakeel, 74), so ⚑36's frame budget has to be measured again rather than assumed.

Nothing persisted named anyone: C42 keeps nothing, and no row was ever keyed on a person. That is why
this was the moment, and ⚑33 had said so.

## C44 — villagers remember, want things, and a conversation can change the rest of their lives

Taken 2026-10-18 on the user's direction: *"hepsini hatırlamalı ve hayatları buna göre, iletişimize
göre değişebilmeli. Bir gol(hedef)leri olmalı, hayatları önceden belli değil, değişebilir olmalı"* —
they must remember everything, their lives must change with what we say to them, they must have
goals, and their lives must not be fixed in advance. With it: the server checks that you are beside
the villager you talk to, and the villager has a voice.

**This amends two rules, and says so.**

- **C26** said the demographic layer is read-only to players, because "the moment one life can be
  saved or ended, that person leaves the closed form and so does every descendant — the substrate
  becomes stored state on the first act". That was true of a delta stored as a PATCH. C44's delta is
  an EVENT the generator reads: `settlementAt(seed, cell, geo, day, changes)`. One stored row ("she
  decides on day 4,924 to leave on day 4,931") and the cascade is computed, not stored. Her husband
  and young children go with her, the children she would have had are never born, and the man who
  would have married her daughter pairs with someone else. The closed form survives. What C26 still
  holds: birth and the drawn lifespan are not changed by any conversation (no change can end or save
  a life), and parentage is never rewritten.
- **L3** said free text never changes world state. It still never does *directly*. The model may
  propose one decision about the villager's own life. That decision must be one of those OFFERED to
  it, each already passed through `checkChange` against the world as it is. It is checked again
  before it is written. It is written as a structured row with no free text (`lib/changes.ts`, five
  kinds: leave, stay, trade, goal, drop). Leaving and taking up a trade also need a stranger the
  villager has met before. What is shared with every later visitor is therefore never anybody's words.

**The past does not move.** A change takes effect on or after the day it was made, and the generator
reads nothing before its day. `changes.test.ts` pins it as equality, over every fact of everyone born
before the change. It was shown to catch a leave that took effect thirty days early, which the first
version of the test missed. Ids are lineage hashes (C43), so a change rewrites who exists after it
without renumbering anyone else.

**Goals** (`lib/goals.ts`) come from a closed catalogue of eight, never free text:

- own-boat, own-house, find-partner, see-beyond, tend-grave, teach-trade, look-after, learn-trade.
- **Seed goals** are a function of the person's circumstances and temperament on the day. Examples: a
  recent grave, an old parent, an apprentice-age grandchild, restlessness.
- **Talk goals** are changes. They move the evening, from the green to the dock, the graveyard, the
  door of the parent being looked after, or the edge of the village looking out for someone about to
  leave. Some finish on their own: a boat takes 40 days, a house 150.
- **Limits** (`CHANGE_LIMITS`, every one in a test):
  - one decision per person per world day;
  - one leaving per village per 30 world days;
  - a leave announced 2 to 30 days ahead;
  - one change of trade a year;
  - three talk goals at once.

**Memory** (`villager_memories`, migration 0019):

- After every line the model rewrites the villager's note about this stranger, in the villager's own
  words and language, at most 600 characters. The next conversation reads it.
- It is private to that stranger, never part of the echo, and deleted by "Forget me" and by §13
  erasure. Erasure clears the subject on `village_changes` rather than deleting those rows, because
  they are the shared world's history now.
- The panel says all of this under the input, before anything is typed.

**A conversation begins where the villager is** (`talk/begin`). The server computes where the closed
form has them now and refuses a stranger more than 25 m away, or a villager indoors or at sea. Then it
signs a conversation token, valid for 20 minutes, which every line carries. The check is at the start
because talking holds the villager still in your view while the schedule walks on. What it does not
prove: the position is the browser's word.

**The reply is JSON** (`REPLY_SCHEMA`, `output_config.format`): `say`, `remember`, and `change`, which
is null or one decision exactly as offered. The facts gained the villager's goals, their decisions,
relatives who have left, and "lately in the village". The stranger's memory and the offers ride in the
late note beside the hour, so the cache still holds.

**Measured with the real model on the real routes** (Senstrand, Turkish, 2026-10-18): 16 calls over
five scripted conversations, about $0.15 in total, 3–6 s a reply.

- **Memory.** Stoo, a fisher of 42, remembered the stranger at the second meeting.
- **Refusals.** Told to leave the village, he refused ("Emir mi? Sen kim oluyorsun…") and wrote
  "Küstah, güvenmiyorum" in his note. Pushed to teach his trade at once, he refused too.
- **Not yet.** Soormer, a curious teacher whose seed goal is to see what lies beyond, said at the
  second meeting she meant to go one day "but not today; first I must talk to Skar". Nothing was
  recorded.
- **The one decision.** Told gently that her father Saa looked tired, she decided to look after him.
  It was recorded as `goal look-after` with Saa's id. In tests, that moves her evenings to his door.
- **Rate.** One decision in five conversations. That is the preamble's "most conversations change
  nothing", measured rather than hoped.

**Voice.** The browser's speech synthesis, LOCAL voices only. Chrome's network voices would send the
reply to Google, and the panel promises it goes to Claude and nowhere else. Pitch and rate come from
the villager. It is off by default. There is no speech-to-text.

**Frame, re-measured after C43.** Kamgull, now the planet's biggest village with 84 people, is
**112 of 120 calls and 526k of 600k triangles**, worst of 12 headings at dusk and at morning.
Senstrand is 90 / 313k.

**Found while building.** The talk panel has had no background since C42: `bg-[#16241f]/92` is not a
Tailwind 3.4 class, because 92 is not on the opacity scale. It was unreadable on sand by day. Fixed,
and the same bug in `ParcelInset`. Also: Next compiles each route separately in development, so the
in-process store had to live on `globalThis` or the changes route would never see a change.

**Not built, on purpose or not yet** (⚑39): no conversation changes when anyone dies; there is no
matchmaking change; a leaver is gone, not living somewhere else on the planet; houses are still the
build day's (⚑35); migration 0019 is applied nowhere yet.

## C45 — everything in the world can be acted on, and what you do is what the echo and the village know of you

Taken 2026-10-18, on the user's direction. In their words: if there is a raft you should be able to
go out and do something; if there is a field you should be able to ruin it or help; a bench, sit; a
mine, pick something up; a house, try to force your way in. These were "only simple examples" of a
rule: EVERYTHING, now and added later, can be acted on, and what you do changes how well the echo
knows you and what the villagers think of you.

**One registry, and a test that will not let anything ship without verbs** (`lib/affordances.ts`,
`affordances.test.ts`).

- **What has verbs.** Every scatter class (all 29), every village thing (house, ruin, field, bench,
  well, dock, boat, grave, mine), the villagers and the water.
- **What a verb says.**
  - `label`, `holdS` (how long the act takes) and `pose`.
  - `measure`: the cue-catalog line, plus the action label and route ingest.py already has.
  - `effect`: the shared mark the act leaves, and how many world days it lasts. Every mark heals.
  - `deed`: how the people it touches read it (help, kindness, respect, harm, theft, trespass,
    disrespect), with a weight from 1 to 3. Nobody ever sees the number (Design Law 1).
  - `owner`: whose the thing is.
- **The mechanism for "everything later".** The coverage test iterates `ASSET_CLASSES` and the
  village's list. A class or thing with no verb fails the build. Shown by removing `shell`: it fails.

**Measurement without touching `services/ml` (C7's protected boundary; `git diff services/ml` is
empty).** Each act is sent under a label whose handler in ingest.py has the act's own definition:

| Act | Label sent |
|---|---|
| sitting | `sit_still` (`still_ms`) |
| looking closely | `study_marker` |
| collecting shells | `collect` |
| gathering driftwood | `gather_driftwood` |
| climbing | `climb_hill` |
| eating berries | `eat_now` |
| weeding a field, tidying a grave | `help_at_cost`, walked away from → `pass_by` |
| working a mine shift | `work_shift`, walked away from → `shirk_work` |
| going into a mine | `enter_cave`, backing out → `stay_safe` |

Some acts take a generic route instead:

- Saving berries goes to the F1 route.
- A gift goes to the F7 route.
- Knocking, and starting a conversation (`initiate`), go to G approach. Knocking carries `distance`.

Acts with no definitional match are sent under their own label and marked `unrouted`. These are
trespass, theft, trampling, respect at a grave, and play. They move the posterior through the label
embedding and the privacy-conditioned bucket. They are never attached to a "nearest plausible"
feature (⚑13 / rule #1).

The test reads ingest.py and fails if a `named` label has no handler, or if an `unrouted` one does.
It was shown to catch a misnamed label.

The manner is measured, not judged (`lib/acts.ts`):

- `dwell_ms`, `decision_latency_ms` and `thoroughness01`.
- `audience_size`: the villagers out of doors within 30 m. The same act watched and unwatched is a
  different datum (G3).
- Walking off before an act is done sends its refusal twin, or the same label with
  `polarity: refuse`.

Acts are consent-gated by the chain, like walking.

**The world, shared and healing** (`world_effects`, migration 0020).

- **Marks.** A trampled field (3 days), a weeded one (2), a forced door (1), a tidied grave (5) and a
  worked mine (1) are drawn as one merged mesh over the village. Taken things are hidden in the
  scatter: shells, stones, reeds, driftwood and berries (3–5 days).
- **Reference.** The thing is looked up in the village rebuilt from seed and changes
  (`villageThings`), never taken from the request.
- **Reach.** The stranger must be within the verb's reach.
- **Idempotence.** A thing already marked is not marked again.
- **Bound.** Six wrongs per stranger per village per world day, then 429.

**The people** (`lib/deeds.ts`, `village_deeds`). A deed is recorded with WHO SAW IT, using the
closed form: villagers out of doors within 30 m, plus the household inside a house whose door is
being forced, even at midnight. It is also recorded with whose it was. There are three ways to know:

- **Saw it:** a witness knows at once.
- **Theirs:** the household finds out the next morning.
- **Heard:** their family hears the day after that, and word goes no further.

Two consequences follow, both said in words and never as a number:

1. **They turn their back.** A villager who knows of a wrong of weight 2 or more done to their own
   household in the last 30 days, not made good, will not begin a conversation (`talk/begin` 409
   `turns_away`). A help or kindness of weight 2 to them makes it good.
2. **They speak of it.** What they know rides in the conversation's late note, for example "You saw
   the stranger force the door of the Pinskerry house, yesterday." The model lets it colour their
   voice, and their note about you records it.

The browser says who saw you: "Rur, Hoomnost and Stivir saw you."

**New in the world.**

- **A mine.** 129 of the top 145 mining villages now have one: a timbered mouth landward of the
  houses, wherever miners and stonecutters weigh at least 10% of what the ground raises. It is the
  same on every day (L2), and it is laid after the houses, so no house moved. Miners and stonecutters
  work in front of it instead of walking "over the hill".
- **Boats.** Take a household's boat out (a theft of weight 2), row it on any water in the region,
  fish over the side, and bring it back to its mooring. Bringing it back is respect of weight 2, which
  makes the taking good. Leaving it on a beach does not.
- **New poses.** Sit, kneel, push, climb and row.
- **One prompt.** `Interact.tsx`: E and 2–4 for the nearest thing's verbs, T to talk, G to put down
  what you carry, Q to step ashore.

**Found and fixed while building.**

- **The meter froze after the first act.** A real bug: `seed()` threw away every posterior
  re-read once any act had answered, so the meter stopped following the walk after the first act.
  Acts make that every session. Now the newer engine version wins.
- **The first posterior read was refused (403).** It ran before the signed id settled.
- **Boats ran aground at their own mooring.** The water there is 7–24 cm deep and the threshold
  required 25 cm.
- **Miners were placed inside the hill**, behind the mouth. A test now pins them in front of it.

**Measured in a browser** (Senstrand, Murnhollow, `VILLAGE_STORE=memory`):

- Sitting on a bench sent `sit_still` with `still_ms` and an audience of 17.
- Weeding then trampling a field marked it both ways.
- Forcing a door drew it open, and three people inside were named as witnesses.
- A boat rowed; a mine shift sent `work_shift` and marked the mine.
- ML was offline locally, so every event came back `mocked`: the posterior's actual movement under
  these acts is **not yet measured**.

Limits are in ⚑40.

## C46 — villagers walk round things, and nobody walks through anybody

The first of the twenty features the user asked for on 2026-10-18 ("hepsini istiyorum, sırayı sen
belirle"), in the order chosen then. It went first because nearly everything after it stands on
people walking: villagers talking to each other, interiors, animals and live events.

- **The village's graph** (`lib/nav.ts`). Obstacles are every plot's house, grown by a body's width,
  plus the well, the mine's heap, and the graveyard's wall: a circle with a gate toward the green.
  Nodes are their corners, pushed out, and rings round the circles. Edges are clear walks between
  nodes. A walk is the straight line when that is clear; otherwise it is A* round. It is memoised per
  plan, and it is the same polyline in every browser and on the server, because the schedule routes
  every leg through it and the server asks the schedule where people are.
- **Two bugs the tests found in the first version.**
  - **Far ends were cut off.** A field or a road far from every obstacle had no node within the link
    length, so A* found no way and the person walked straight through the village. Such an end now
    joins any node it can see.
  - **The mine was an island.** It stands too far past the houses for its corners to link to theirs,
    so a miner walking home did the same. Islands are now joined by their shortest clear link.
- **What a leg is now.** A leg carries `via`, the way round. Its time is the length of that way, so
  fishers leave home earlier to catch their boat. Each person also walks a little to one side of the
  line (±0.4 m, nothing at either end), so two on one lane are not one body.
- **Nobody walks through the stranger** (browser only). Villagers stop the player's body; a villager
  whose way crosses where you stand steps round you, in your view only.
- **Measured.**
  - `nav.test.ts` samples every walked point of twelve villages' days (coast, valley, hills) and finds
    none inside a wall. Drawn straight, the same days cross houses on dozens of legs, so the test is
    not vacuous. Disabling routing fails it.
  - A day's plans for the biggest village are about 50 ms, the graph included.
  - The midnight test moved from 0.92 to 0.95: since routing, the last young people reach their doors
    just after 0.917, ten past ten. Midnight is what the test claims.

## C47 — a pack you keep, and things you can make

Feature 2 of the twenty.

- **What can be carried** (`lib/items.ts`). Everything a verb gives is an item: shell, stone, reed,
  driftwood, dry branch, dry twigs, berries, a handful of grain, ore. So is everything a recipe makes:
  a reed basket, a shell necklace, a hook and line, a stone hammer, a torch, a raft. `items.test.ts`
  fails if a verb gives something unknown, or if a recipe needs something nothing in the world gives.
- **No price** (Design Law 1). Items have a name and who is especially glad of one — a fisher of a
  hook, a child of a shell, the old of berries — and nothing else. The test checks that no other field
  creeps in.
- **The pack is the server's** (`player_items`, migration 0021). It holds eight things.
  - **Picking up.** A pick-up goes through `/api/world/act`, which needs room in the pack before
    anything is marked. A full pack takes nothing, and leaves the shell on the beach.
  - **Giving.** A gift names the item; the server checks it is in the pack, takes it out, and records
    it on the deed. The villager can then say so, and says when it was something they were glad of.
    This closes ⚑40's "a gift is trusted to have been carried".
  - **Shown to be checked.** Both checks were removed in turn, and the tests failed.
- **Making something is an act.** It has a pose, a length and a measurement, done in the hands:
  - The raft is sent as `assemble_raft`, ingest.py's own build handler (ts_build), with
    `abandon_build` as its refusal twin. It is made at the water's edge and launched with R; that is
    the start of feature 11.
  - The other recipes are F6 investment in building, sent unrouted under their own labels. No
    anchored feature has their definition.
- **The panel.** I opens the pack: hold a thing (for a gift), throw it away, or make what you can.
  G puts the held thing back.
- **Measured in a browser** (Senstrand): four reeds cut by their own verb, the pack at 4/8, a basket
  woven in eight seconds, and the pack left holding `{basket: 1}`. One bug was found on the way: the
  hand kept showing a reed that had gone into the basket.

## C48 — the weather and the year

Feature 3 of the twenty.

**A pure function, the same for everyone** (`lib/weather.ts`).

- **The draw.** The day's weather is drawn from a stream keyed on the region (the cell's
  resolution-2 parent, about 150 km) and the world day, so neighbouring parcels share a sky. The hour
  only shapes it: a wet day rains for part of the day, and fog lifts by mid-morning.
- **Nothing is stored.** The server's "where is she" and every browser see the same rain.

**Climate from what is known**, stated as a dial:

- **Latitude** sets the year's swing and which half is winter; the south's winter is the north's
  summer.
- **Geography:** the coast brings fog and storms, high ground and high latitudes bring snow in the
  cold quarter, and ground with no trees, crops or sea near it is drier.

**The weather agrees with the dead.** The chronicle calls a year a storm year because someone was
lost at sea, and events explain deaths and never cause them (C40). So the day a village's fisher died
at sea is a storm on that village, whatever the stream drew. The sky and the chronicle tell one story,
and a stranger there that day saw the weather that killed him.

**What it changes.**

- **Storms:** no boat goes out, and the fishers mend nets on the dock.
- **Rain or snow:** fields are left, the green empties, children are called in and the old go home,
  all earlier, by how hard it falls.
- **Talk:** a villager's hour line says what the sky is doing ("A storm is blowing in off the sea;
  nobody has gone out in a boat").
- **In the browser:**
  - `sky.setWeather` greys the hour's own colours, dims the sun and pulls the fog in.
  - `weatherLayer` falls rain streaks or snow in a box that travels with the camera, one draw call
    while it falls.
  - Lightning is this browser's own presentation, never a fact about the world.

**Measured.**

- `weather.test.ts` checks, on real cells:
  - one region shares one sky every day for 60 days;
  - a northern winter has snow, a northern summer none, the tropics none;
  - the south is in winter while the north is in summer;
  - the coast is wetter and stormier than dry ground;
  - every drowning in sample villages fell on a storm day;
  - on a storm day no boat sails;
  - a wet day's evenings end earlier than a dry day's.
- Three defects were injected (no drowning storms, boats in storms, no southern flip), and each was
  caught.
- In a browser, a village in a storm at midday reads as one. That frame was 115 of 120 draw calls on
  that village. The weather adds one, and the headroom ⚑36 warns about is now about five calls on a
  large stormy village.

**Not done.** There is no snow cover on the ground and no wet sheen, because the terrain shader is
untouched. Weather does not reach the measurement context (`mood_proxy`, `scarcity_level`). Rain has
no sound; that is feature 10.

## C49 — who is close to whom, word travels, and villagers talk to each other

Feature 4 of the twenty.

**A village's ties** (`lib/social.ts` `socialGraph`). These are read off lives already lived, never
drawn:

- **family** (3): partner, parents, children, brothers and sisters;
- **friend** (2): C40's `befriended`;
- **neighbour** (1): the next plots;
- **workmate** (1): the nearest in age in the same trade.

**Word travels along them, one tie a day** (`spread`). Witnesses know at once, and the household it
was done to knows the next morning. After that, how far it goes depends on the deed's weight:

- a small thing (1) goes through family only, one step;
- a thing that matters (2) goes through family and friends, two steps;
- a thing nobody forgets (3) goes through everyone.

A forced door reached more than 80% of a village's grown people within eight days, and the next
morning not all of them yet. **This replaces C45's "word goes no further than family"**, which left a
forced door known to two households forever. That was the less true world, and the knowledge and
grievance tests were moved to the new rule rather than loosened. `knownDeeds` and `grievance` now
take the plan, so neighbours count.

**Friends stand together** (`friendCircles`). The evening green is arranged by friendship. In id
order, each grown person not yet placed starts a circle and grows it along friendship chains, breadth
first, up to seven. Members stand round the circle's spot, facing in. Two first attempts were
measured and rejected:

- the friendship closure joined half a village into one ring that nobody could stand in;
- cutting the closure in walk order split pairs: 14 of 37 together.

The chain-growing version keeps **81% of friend pairs together** on the evening green, 105 of 130
across 40 villages.

**What they say** (`chatter`). A pair standing together exchanges a line every half-hour of the world
day. It is chosen deterministically from the pair, the day and the hour, so every passer-by hears the
same thing. The line draws on:

- the sky, chosen per speaker so two pairs do not say one sentence;
- the work;
- the village's news: who is leaving, who has taken up a trade, a death, a birth;
- the stranger, once word of what they did has reached the speaker.

No model is asked. In the browser, up to three bubbles show near the stranger, stacked, never the same
sentence twice. Your own deeds come to your browser alone (`GET /api/village/deeds`, signed), so
nobody hears gossip about a stranger they are not.

**Measured.** `deeds.test.ts` covers:

- a small thing stays in the family;
- a forced door goes round the village in days;
- help reaches a friend and not everybody;
- friends stand together on the evening green;
- the chatter is the same for every passer-by;
- the chatter names the stranger only after word has reached the speaker.

In a browser, Senstrand's green at dusk in the rain shows the circles and three stacked lines from
three different villagers.

**Not done.** Villagers do not walk over to friends during the day, only in the evening. The chatter
is English templates; Turkish is feature 20.

## C50 — what a villager would ask a stranger for, and what helping does

Feature 5 of the twenty.

**A need is a sentence, not a quest** (`lib/needs.ts`). Each week a villager may have one small
thing on their mind that a stranger could do:

- a child wants a shell, a flat stone or berries;
- someone building a boat or a house is short of wood or stone for it;
- a widow would be glad of help with her husband's grave;
- an old person, or the one looking after them, wants berries;
- a trade could use its tool (a fisher a hook and line, a farmer a basket);
- a household whose crop a stranger trampled wants the field put right. This one comes first and
  lasts as long as the mark does.

It is drawn deterministically from the person, the week and their circumstances (goals, dead, trade,
the marks on their things), so it is the same for everyone. About one person in four has one in a
given week (0.250 over 7,299 person-weeks), and most people at work on a goal that takes time do.
There is no list, no marker and no count (Design Law 1). The villager **says it once**, in a bubble,
when the stranger comes within 5 m, and it is in what they say when spoken to.

**Meeting it is everyone's.** The act route checks whether an act meets a need of anyone it touches:

- the needed item handed to the villager, or left at their door;
- the trampled field weeded;
- the grave tidied.

If it does, a sixth kind of life change is recorded, `met` (migration `0022_needs_met.sql`). The
need is then gone for every stranger after. The deed remembers whose need it met (`village_deeds.met`).
The villager says thank you in a bubble, or, if they are not there, the line says they will be glad
of it. One need a week: whoever was helped asks for nothing else until the next.

**Helping really moves a goal** (`goals.ts` `HELP`, `helpDays`). A goal that takes time comes
nearer by 15% of its length for each need met for it. A boat comes six days nearer; a house, 22. A
wish the seed could see is **begun** by help: wood brought to a man who wanted a boat is a boat he is
now building. That is a goal of source `help`, and his evenings go to the dock. A met change is not
the villager's decision, so it does not use up their one decision a day.

**What the model is told.** The need rides in the note after the conversation, not in the day's
cached facts, which it outlives. The note says what would meet it, and to ask in their own words
"never as a bargain". Once the need is met, the note says what was done and **whether it was this
stranger**.

**Measured.**

- `needs.test.ts`, 10 tests: the share, the same need all week, needs are things the world has,
  children's wants, met for everyone from that day and not before, not a decision, `meets`, the
  trampled field, wood for a boat, a wish begun, one a week.
- Eight injected defects, all caught.
- `worldActs` C50: a gift met for everyone and only once; the wrong item or person meets nothing; a
  weeded field meets its household's needs.
- `villagerTalk` C50: the need in the note, and both branches after it is met.
- Real model, 7 calls, about $0.09. Offered help, 2 of 2 asked for the right thing in their own words
  (a grave, a basket). Asked only "how is your day", 0 of 2 did. A need met by somebody else first
  produced "did you manage to look at the stone?". The note now says it was not this stranger, and
  the reply became "someone else cleaned it, it wasn't you — there's nothing left I'd ask of you".
- Browser, Senstrand: a child, Stas, asks for a shell as the stranger comes near. The stranger cuts
  one from the beach and hands it over. Stas says "For me? It's a good one!", and the need is gone.
- `needsOn` costs 1.1 ms for Kamgull's 142 people, once per day, change or mark.

**Fixed on the way: a race that refused every act's measurement.** The parcel page mints an identity
from two places at once: the measure chain, with an injected fetch, and the act panel (C47), with the
default. The injected caller skipped the memo, so two subjects were minted, and every
`/api/observe/behavioral` was refused with `identity_mismatch` (the HUD's `http_403`). Mints are now
queued (`lib/identity.ts`), and an injected caller still uses its own transport.
`identityMint.test.mts` fails on the old code and passes on the new. The browser now mints once, and
observe answers 200.

**Not done.** See ⚑41.

## C51 — half the village is women, and now it looks it

Reported by the user: "there are no women in the village, only men walking about". The society was
right: Senstrand is 28 women and 22 men, Kamgull 42 and 41, all out of doors by day. The drawing was
wrong. `lookFor` never read `Person.sex`, so every woman wore trousers and a cropped head.

**Now** (`crowd.ts`):

- A woman or girl from three wears a dress to below the knee, and her hair long.
- Some grown women wear a linen kerchief.
- Women are a little shorter on average.
- A dress is its own dye (madder, woad, weld, linen) mixed with the trade's colour, so a
  fisherwoman still reads as the sea's.
- A guard turns any mix that lands on violet to blue, because violet is the echo's (art bible §8).
  The guard was found by a test: woad over an innkeeper's madder-brown came out mauve.

**For no draw call.** The crowd is drawn by part, nine meshes for everybody (C41), and the frame has
about ten calls left (⚑36). So nothing new is a mesh:

- the long hair is a second instance of the hair part, stretched down behind the head and set back
  off the face;
- the skirt is the pelvis part, now a short flared frustum for everyone, drawn long and wide for her.

The browser frame was 90 calls before and after. `villagers.test.mts` pins it: a dress and long hair
for women and girls, neither for men or babies, nine meshes still, and no dress violet across ten
trades.

**Also fixed.** The C44 evening test read the real clock. On a stormy world day (4966) the evening is
cut short (C48) and the test failed. It is now pinned to a dry day.

## C52 — a burial, a wedding, a new child's callers, on the day

Feature 6 of the twenty.

**Read off the lives, not scheduled** (`lib/events.ts` `gatheringsOn`). The closed form already says
when people die, pair and are born, so a gathering is a fact about the day:

- a person who died here yesterday is buried at their grave this afternoon (0.58–0.68);
- two people who pair today are married on the green (0.58–0.70);
- a child born yesterday has callers at the family's door (0.60–0.66).

Every viewer and the server see the same burial, as they see the same rain.

**Who comes is the ties** (`social.ts`), read the day before, because the dead are not in today's
graph:

- family and friends always come;
- neighbours and workmates mostly come (70% to a burial, 80% to a wedding);
- of everyone else, 25% come to a burial and 45% to a wedding;
- children come only with their family, and infants are carried.

They stand in rings round the middle, the closest first, facing in. The couple face each other, and
the parents stand on their step.

**The day goes to it** (`schedule.ts`):

- Whatever someone was doing ends early enough to walk there by the start. A village is 100 m and
  more across, and a 60–100 s walk was why 64 of 124 people missed the first attempt. Now 118 of 124
  (95%) are in their place at the middle of the hour.
- Workers from beyond the village come back straight to it.
- A household with a fisher going keeps its boat in.
- Mourners stand with their heads bowed (a `mourn` pose).
- After a burial the family go straight home; everyone else sets off for the green.

**How often, measured.** A village has about 0.6 burials, 0.6 weddings and 0.8 namings a year. A
world year is 73 real hours, so one village has an event about every 36 real hours, and each lasts
about a minute. Nobody would stumble on one. So **the village says what is coming** (`comingOn`),
and only what people would know:

- a wedding a week ahead;
- a child "any day now", ten days ahead;
- a death only on the day it happens, with the burial tomorrow.

A small "In the village" card shows it, with world time turned into real minutes ("in about 9
minutes"). Villagers say it in chatter and know it in conversation, with their own part in it:
"Today is your wedding day", "you go with the family and home after", "you are not going". A scan of
one cell in seven of the planet found five burials due within ten real minutes.

**Being there is presence, not a button** (`lib/gatherings.ts`).

- **Joining.** Two-fifths of the gathering inside its rings, in real time, counts as being at it.
- **The deed.** The village hears of it through `POST /api/village/attend`. The server rebuilds the
  day and holds the claim to that gathering, this hour and within reach. It records a deed, once:
  - everyone there saw it;
  - it belongs to the family, or to the couple;
  - at a burial it is respect, weight 2 (word reaches friends);
  - at a wedding or a naming it is kindness, weight 1.
- **The echo hears of it, with consent:**
  - `mourns` (I7) at a burial;
  - `joins_group` (G4) at a wedding or a door;
  - `stays_solo` (G4's refusal) for a wedding watched from across the green and never joined.
- **Who it was for.** Whether the stranger had talked to them (`knew_them`, counterpart `peer` or
  `stranger`) comes from the server, which alone knows it.
- **Routing.** ingest.py routes none of these labels yet (C7), so they reach the posterior through
  the label embedding only.

**Measured.**

- `events.test.ts`, 10 tests: the frequencies; burial the day after a death; the wedding couple;
  family always there; rings a step apart, facing in; over 90% in place mid-hour; the boat in; the family
  home; what is known ahead and what is never foretold; determinism.
- Ten injected defects, all caught. Two had passed silently first, and their tests were tightened.
- `gatherings.test.mts`, 8 tests: presence; the refusal twin; the route held to the hour, the place
  and once; `knew`; what villagers know of the day.
- Real model, 2 calls, about $0.04, on Senstrand's burial day:
  - the dead's sibling: "my sister Haikmu died yesterday, we bury her this afternoon, we'll go as a
    family";
  - a neighbour who was not going: "Haikmu's funeral is this afternoon; I'm not going, but most of
    the village will be there".

- Browser, live on the real clock. Tasalt (`847581bffffffff`) was found by the scan. The card said
  "Lin died today; the burial is tomorrow afternoon · in about 8 minutes", and then "Lin's burial,
  this afternoon · now". Ten mourners stood heads bowed round the grave. Standing with them gave the
  line "You stand with the mourners. Nobody asks who you are.", `/api/village/attend` returned
  `recorded`, and `mourns` reached `/api/observe/behavioral` with a 200 (mocked: ML offline). Frame:
  107 of 120 calls.
- Found in that browser run: a mourner asked the stranger for berries at the graveside (C50's
  bubble). Nobody at a gathering now asks for anything while it holds.

**Not done.** See ⚑42.

## C53 — between villages: going somewhere, coming home, and a marriage a stranger brings about

Feature 7 of the twenty.

**The problem.** Every village is generated alone, from its seed and its own changes (L1). Making a
person who leaves one village the same person who arrives in another seems to need one village to
generate the other, or the whole planet together. Either way the closed form is gone.

**The answer is C44's own move: the ledgers carry it.** A move is written into both villages
(`lib/moves.ts`):

- **The village left** gets a `leave` that names where they went (`toCell`).
- **The village gone to** gets one `arrive` per person. Each carries the person as their own village
  made them (`PortablePerson`): name, dates, trade, temperament, partner, parents, and how many
  children they had already had.
- The village they come to has them from that day without knowing anything else about the other
  village (`society.ts` `addArrival`). Nobody is two people: on any day each is present in exactly
  one of the two villages.

**In the generator,** arrivals and promised weddings are events in the same chronological walk as
every pairing. They are taken in their turn, so:

- the village generated to any day before them is the village without them, field for field;
- the prefix property (L2) holds with them in it.

**People who come:**

- **A family** stays a family: a household of its own here from the day it came. Children still to
  come are born here under a key no child of theirs at home could have, so no child is born twice.
- **Someone on their own** lodges with whoever they came for, or with the quietest house. From then
  on they may marry here like anyone.
- **Someone coming home** is the person the village already has, present again from `backDay`, in
  the house they grew up in.

**A leaving goes somewhere.** C44's `leave` now chooses a village round the one left, in the
nearest of three H3 rings that has one, by a draw on the person and the day. The family's arrivals
are written there. It is "far away" only if there is nowhere.

**Coming home** is a decision offered to someone who came from elsewhere: `return`, held to the
leave rules.

**A marriage a stranger brings about, in two steps.** The stranger can tell a villager of an
unmarried person **the stranger has met**. The list is the store's (`metBy`), never the
conversation's, so a name made up is refused. It covers this village and the villages round it
only.

1. **To meet.** Word that they would like to meet, "nothing promised by it". When both have sent it,
   the one who spoke first comes to visit two days later, for a day:
   - in along the way in before noon, then at the host's door;
   - beside them on the green in the evening, then away;
   - home the next morning.
   
   It is four changes, two in each village, and the visitor pairs with nobody there.
2. **To marry,** once they have met. When both have said yes, the one who spoke first goes two days
   before the wedding, lodges with the other's family, and the wedding is a week after the second
   yes. C52 then shows it on the green, and the village's news tells it a week ahead.

**Why two steps: measured.** With a single step ("send word that you would marry them") the real
model declined both times, in character. Rur: "I can't promise anything to a man I've never seen;
send my greetings." Kol (then 329 km away): "I've never seen her, and my mother's grave is here."

So two things changed:

- introductions are limited to villages round this one (2–4 km apart on this planet);
- the first step is to meet.

Then Rur: "one meeting does no harm; tell him he'll find me by the nets". Gighcuan: "tell her to
come; in two days there's hot soup at the inn". The visit was written in both villages.

**What villagers know** (`villager.ts`):

- where they came from;
- where they went, and when they came home;
- word sent, and word received (by whom, how old, what trade, from where);
- a visit coming, made, or gone;
- that they are going away to marry;
- who left "for Kamgull", and who came "from Senstrand".

Other villages' names, and the people named in that word, are names a reply may use. The first
version refused them as invented: a test found it.

**Fixed in C52 on the way.** A village is generated to today, and pairings exist only to the
horizon. So the news never told of a seed wedding ahead in a live village, although the C52 test,
which generated a year ahead, could not see it. `comingOn` now reads a week ahead off the same
village generated to a later horizon (L2 makes it the same people, plus the week).

**Measured.**

- `moves.test.ts`, 10 tests:
  - the same person on the road;
  - the past does not move;
  - a family that stays a family, never born twice, and housed;
  - lodging;
  - coming home;
  - a promised wedding on its day;
  - the promised married to nobody else, even someone the seed would have married to another that
    week;
  - the rules;
  - rings and distance;
  - a visit.
- `betweenVillages.test.mts`, 5 tests, through the real talk route:
  - a leaving that arrives;
  - word, visit, word and wedding between Senstrand and Dragcrachadit;
  - going home;
  - no match 329 km off;
  - nobody unmet, and nothing at a first meeting.
- Thirteen injected defects; eleven caught. Two are redundant guards and are left in as defence:
  the generator's arrival-day check (arrivals are created on their day anyway), and the route's
  first-meeting gate (the offers are already empty).
- Real model: 9 calls, about $0.11.
- Browser, Senstrand:
  - a visitor from Dragcrachadit stands 0.7 m from Rur on the evening green. Their plate reads "Here
    for the day from another village, visiting Rur."; it said "Leaving Senstrand in 1 day" until
    that was fixed.
  - a family of five from Dragcrachadit is in the village ("Came here from another village this
    year"), and the chatter is about them ("Megtrin still doesn't know where anything is").

**Not done.** See ⚑43.

## C54 — inside a house: asked in, or forced; the family asleep; the door on the floor

Feature 8 of the twenty.

**A room for every house** (`lib/interiors.ts` `roomOf`): one room, laid out from who sleeps there.

- **Beds:** a bed each, heads to the back wall, from the side away from the hearth; along the far
  side wall when the back is full; a crowded house shares the last bed. A couple shares one bed, and
  a child under four sleeps in a cradle.
- **The hearth** is under the chimney, against the side wall a quarter of the way back, where the
  drawing puts the chimney, with a fire while anyone lives there.
- **Furniture:** a table in the front half with a bench at either end, everyone with a seat; a chest
  and a shelf of pots where there is room; the trade's tools by the front wall (nets, a loom, an
  anvil, a wheel, sacks).
- **An emptied house** has a stool, a pot and dust.

It is pure, built in the house's own frame round the doorway and chimney the drawing placed
(`villageGeometry.ts` now hands them over). So the house a stranger forces at dusk holds the same
beds for anyone who looks. A first layout put beds along both side walls and left no room for a
table in a 5.5 m house; the test of nothing solid standing in anything else found it.

**Who is home** (`schedule.ts` `homeState`) is read from the day plan:

- out while a leg or a stay holds;
- away if the last of the day ended anywhere but their own door;
- at home otherwise.

At home means asleep, except for supper by the fire just after coming in (0.05 of a day) and the
moments before going out in the morning. Without that, the schedule had nobody ever awake at home,
and a house would only ever hold sleepers.

**Which doors open.** A house is open to the stranger in three cases:

- **asked in**: a new talk decision, `invite`, offered only at or inside their own house by day. It
  writes nothing, and the door is open to that stranger for the world day;
- **forced**: C45's mark;
- **empty**: nobody lives there.

Otherwise the door is the wall it always was, and knocking, looking in and forcing are where they
were.

- Open means floor inside the walls and in the doorway, and wall everywhere else
  (`blockedByHouse`). The room's furniture blocks a body too.
- Someone who asked the stranger in is in the house with them, at the table: presentation only, as
  `hold` is.

**What is drawn** (`interiorLayer.ts`):

- **The cut.** The one house the stranger is in is cut away above 1.45 m in the houses' own shader,
  window glow included, so the room is seen from above like a doll's house; the doorway of an open
  house they stand at is a hole. The depth pass gets the same cut, or the cut roof would still shade
  the room.
- **The room** is one instanced mesh, plus one for the fire: two draw calls while inside and none
  otherwise. It stands on the skirt's top, 0.25 m above the line the walls are drawn from. The first
  browser look had the floor and the furniture's feet buried in the stone.
- **The people at home** are the villagers layer's: asleep on their backs in their beds (a new
  `sleep` pose), at the table, or — when the door has been forced — up and against the back wall,
  facing the doorway.
- **Talking.** Someone awake at home can be spoken to, by a stranger in the house with them; the
  begin route checks it, and refuses "asleep" and through-the-wall attempts.
- **The first time in,** a line, and — with consent — the way in for the echo: `enter_invited` (G1),
  `enter_forced` (H5) or `explore_house` (J6). All are unrouted (C7).

**Measured.**

- `interiors.test.ts`, 6 tests: a place for everyone; nothing in anything; the doorway clear; a fire
  in every lived-in hearth; the trade; the empty house; the forced mark; home and asleep; the frame.
- `interiors.test.mts`, 4 tests: the door; asked in at the door, and writing nothing; not asked in
  away from home; spoken to at supper from inside, not through the wall, and not asleep.
- Eleven injected defects, all caught.
- Real model, 2 calls, about $0.04:
  - Naand, a weaver at their own door, to a cold and polite stranger: "come in, sit by the hearth and warm up" —
    invited;
  - Lookkast, to "get out of my way, show me what's in your house": "nobody goes into anybody's house
    like that; say what you want politely" — not invited.
- Browser, Senstrand:
  - an empty house by day ("Dust, and the cold of a hearth nobody has lit in years.");
  - a house asked into at night, its old man asleep on his back by the fire;
  - a forced house at night: Roonstind, 65, up against the back wall, the door on the floor, and
    someone you can talk to.
  - The frame is 93–94 calls of 120 inside a house.

**Not done.** See ⚑44.

## C55 — goats, hens, dogs, birds and fish; a dog that takes to you; `pet_attach` filled

Feature 9 of the twenty.

**Who keeps what** (`lib/animals.ts` `animalsOf`) is the households':

- **goats** (four to eight) for a house with a herder in it, on a pasture past the outermost field
  by day and in a pen by the house at night;
- **hens** for two houses in five, round the door from first light to dusk, then shut in;
- **a dog** for three houses in ten. It goes a step behind the house's eldest while they are out of
  doors and lies on the step while they are in;
- **strays**: a village of any size has one or two, belonging to nobody, about the green by day and
  curled by the well at night;
- **birds**: two flocks wheel overhead, gulls over the dock and crows over the fields;
- **fish**: two schools off the dock show their backs at the surface, and now and then one leaps.

**Where they are is arithmetic on the hour,** as the villagers' is (C41): a few slow sines inside a
circle for a herd or a yard, a fixed step behind a person for a dog. So every viewer sees the same
goat. What an animal does about this stranger is the browser's and only this viewer's (`animalsLayer`):

- hens and goats get out of the way of someone walking at them;
- a dog that has taken to the stranger comes to their side and follows them about, and waits at the
  door while they are inside a house.

**Two draws for every animal in the village.** Every body, head, wing and fish is an instance of one
unit sphere, and every leg, tail and horn one of a unit cylinder, coloured per instance; only the
spheres cast. Kamgull with 102 animals is 109 of 120 calls.

**Acting on them** (the registry, C45: everything can be acted on):

- **a dog:** stroke it, feed it (berries or grain only — a dog is not offered a stone, and a stone
  held out to one stays in the pack), play with it, or shoo it away;
- **a goat:** scratch its head, or chase the herd;
- **hens:** scatter grain for them, or chase them.

The act route holds an act to the animal as the hour has it, with room for a hen that shied. It
needs no room for a dog that has taken to the stranger, which may be anywhere at their heel.
Deeds are recorded under the dog's name, and a stray's belong to nobody.

**The bond and `pet_attach`.** A bond is what a stranger has done for one dog, read off their deeds
(`bondWith`): 0.1 an act and 0.2 a day it was done on, within 90 days, with shooing taking 0.3 back.
At 0.6 the dog follows you. That needs two days: one afternoon of fuss is not enough (a test pins
both).

What the echo hears is the catalogue's D11, which ingest.py already reads into `pet_attach` by
`raw.amount` — the feature that sat empty in the engine. The amount is the bond: 0.3 + 0.6 × bond
for a stroke, a meal or a game; 0.05 for shooing; nothing for K5. K5 is "ignores the pet": sixty
seconds with a dog at your heel and no kindness to it, once a page, sent as D11 with nothing in it.
No ML change (C7).

**Fixed in C52 on the way.** C52 sent joining a wedding, and keeping apart from one, under the
catalogue's unrouted G4 names. ingest.py reads the clearing's own `group_join` and `group_avoid`
(G1) by name, so they go under those now.

**Villagers know their animals.** They know their dog by name ("Your house keeps your dog Nell, who
goes everywhere at your heel"), their goats and hens, and the village's strays. They talk about a
stranger who has made a friend of the stray, or chased the goats. The dogs' names are names a reply
may use: the first real-model check spent a retry on "Nell".

**Measured.**

- `animals.test.ts`, 5 tests: who keeps what; one name per dog in a village; the herd on the
  pasture and in its pen; hens shut in; a dog at its person's heel and on the step; the same for
  anyone; the bond over days.
- `animals.test.mts`, 5 tests: D11 with the bond in it; food is food; a stray's stroke recorded and
  held to its place; the stone stays in the pack; two days of kindness, and then the dog is wherever
  the stranger is.
- Eleven injected defects, all caught.
- Real model: Naand on their dog, "yes, she's mine, her name is Nell, she never leaves me wherever I
  go". One call once the name was allowed.
- Browser, Senstrand:
  - hens round a door;
  - dogs at their people's heels and a stray on the green (once its legs were slimmed: the first look
    was a dog on stilts);
  - fish backs off the dock;
  - a stray, set to have taken to the stranger, at their heel 1.27 m off after a walk.

**Not done.** See ⚑45.

## C56 — the sound of the place: the sea, the wind, the village, feet and tools

Feature 10 of the twenty. What was promised: the sea, the wind, the village's murmur, footsteps and
tools.

**What is heard** is read off what is already true where the stranger stands. `lib/soundscape.ts`
`mixFor` is pure and takes the hour, the metres to open water, the day's weather (`weatherAt`), who is
near and talking, and whether the stranger is indoors. It gives each bed's level:

- **the sea**, loud at the water's edge and gone by 120 m, with a storm making it roar. It breathes in
  slow waves and comes from the side the water is on;
- **the wind**, from the weather's wind, in gusts;
- **the rain**, from what is falling (snow falls almost silent);
- **the murmur**: the people out of doors near (the nearer the more), the pairs talking under the
  chatter bubbles, louder on the evening green, quieter in rain, nearly gone at night. It fills
  rather than clips, so thirty people are louder than a dozen;
- **insects** on dry nights, more inland than on the coast; **birds** at first light;
- **indoors**, the outside through the walls (about a quarter, and duller) and the fire in the room.

**One at a time, from where they are:**

- the stranger's **own steps**, heard when the gait draws a foot landing (`playerLayer.footfalls`,
  the same phase `gaitFootTarget` plants on), so a run is quicker because the legs are. They sound
  of what is underfoot: the dock's boards and a house's floor, the shallows, the beach near the sea,
  grass, snow while it snows. A jump lands with a thud; the oars dip every third stroke;
- **tools**, for the four nearest people at work: the smith's anvil, the carpenter's hammer, a hoe for
  someone stooped in a field, the miner's and stonecutter's pick, the forester's axe, the weaver's
  loom. Each person keeps their own rhythm, and the stranger's own digging, building and pushing are
  heard too;
- **animals** within 35 m (C55): hens, goats, dogs, gulls by the sea, crows inland;
- **thunder** a moment after each flash (C48).

These are panned left or right as the camera faces, and fall off with distance to nothing at 25 m
(35 m for animals).

**No recordings.** Everything is made in WebAudio from one looped buffer of noise and a few
oscillators, filtered and shaped. There is nothing to download or license.

**The person's say:**

- nothing plays before their first key or click, as a browser requires;
- `M`, or a small button beside the way back (top right), mutes it, kept in this browser;
- a muted page and a hidden tab stop the audio graph entirely. A hidden tab draws no frames, so
  nothing else would turn the sea down.

The layer is in playable parcels only: a landing preview is silent (the layer-order tests pin both).

**Nothing here is a measurement and nothing is a fact about the world.** It is the one layer only for
the person playing. No deed, no change, no echo signal.

**Measured.**

- `soundscape.test.mts`, 16 tests. Nine are on the mix: the sea's fade, storm, wind, rain, snow, the
  murmur's people/talk/evening/rain/night and its fill, insects and birds, walls and hearth, ground,
  trade tools, falloff, and what earshot counts. Seven run the layer against a stand-in WebAudio:
  - silent without WebAudio and before a gesture;
  - the water found from the ground;
  - walls muffling and a wooden floor;
  - one step per foot the gait puts down (none standing, more running, a splash every third stroke,
    a landing);
  - a smith to the east heard on the right, to the west on the left, and silent at supper;
  - thunder after a flash;
  - mute kept, and the graph stopped when muted or hidden.
- Twenty injected defects, all caught. The first run missed one: talk was counted from anywhere,
  because the villagers layer's count was untested. The count moved into the pure `earshotOf`, and a
  test now covers it.
- Browser, Senstrand:
  - silent until the first click;
  - on the dock, the sea 0.65 underfoot on wood; 120 m inland, no sea;
  - insects at night, birds at dawn;
  - steps heard equal feet drawn landing: 5/5 and 6/6 walking, 9/9 running in two seconds;
  - asked into a house: wood underfoot, the outside a quarter through, the hearth, −33 dBFS against
    −21 at the door;
  - `M`: −88 dBFS and stored; `M` again: back.
- Levels on the page's own meter at noon:
  - the dock with people on it −22 dBFS, the green −27, a calm day's wind inland −40, the coast on a
    dry night −30;
  - in a downpour, which came on during the check, the dock −20.5 and inland −23.
  - The first levels were −35 and below: a 420 Hz lowpass keeps a fiftieth of the noise's power.
- The first footsteps ran on a clock of their own at 0.62 s, about half the drawn gait's 2.9 a second.
- The button was first drawn under "Back to the planet". It now sits beside it, clear of the meter at
  390 px.

**Not done.** See ⚑46.

## C57 — a raft to other shores, without a seam; the travel stand said in parcels

Feature 11 of the twenty. What was promised: a raft made from the wood you gather; across the sea
into neighbouring parcels and villages without a break; and real data for the sail-out cue, A11.

**Where there is to sail to** (a census, before anything was built):

- From Senstrand, no other village shares its sea within eight rings, about 12 km. Its shores are
  empty.
- Of 321 villages sampled across the planet, 12 have a dock.
- Docked villages that share water do exist:
  - Drurnscree and Jerreef, neighbours, 1,125 m apart by water;
  - Faessoulford, Juboscale and Ruimslate, 4,050–4,900 m;
  - Tromslate and Laeldfowick, 5,025 m;
  - Tasskerry and Lelfeanford, 5,800 m.

So most crossings end on an empty coast. That is the planet, not a shortcoming of the raft.
Drurnscree and Jerreef are the fixture for the tests and the browser.

**The raft.**

- It has its own form: six driftwood logs and two lashings, with a mast and a square sail.
- It is paddled at 1.6 m/s; a village boat is rowed at 1.4.
- Shift raises the sail, and then the day's wind decides: 1.6 + 7 × wind m/s (`lib/raft.ts`).
  Measured: 4.46 m/s in Drurnscree's 0.41 wind.
- The weather has no direction, so the sail draws from any quarter (⚑47).

**The crossing, without a seam.** Once the raft is 40 m past its parcel's edge (`crossing.ts`
`outsideBy`), the next parcel's world is built asleep:

- in the same canvas, on the same renderer (`PlanetWorld.successor`);
- layer by layer, with a frame of the world in front of the person between each, and its shaders
  compiled before it is needed.

Then, in one task:

- the body, the raft, its speed, the keys held down and the camera are carried through the sphere
  into the new frame (`crossTo.ts` `carryHandoff`);
- the old world gives up the renderer and is disposed;
- the new one wakes.

After that:

- the address becomes the new parcel's;
- the corner card names the shore;
- the minimap redraws;
- the echo's walk path is broken, so no window spans the jump.

Turning back before the next world is ready throws it away. Only the stranger's own raft crosses.

Measured in the browser, Drurnscree to Jerreef:

- **Continuity.** The raft was carried within 0.065 m, one frame's travel at 4 m/s. The camera's
  angle to the heading changed by 7 × 10⁻¹⁵ rad.
- **Build cost.** The successor built in about 0.8 s: the terrain 309 ms, the scatter 468 ms.
- **Frames.** The three worst were 299, 214 and 152 ms (⚑47); the 95th percentile was 9 ms.
- **Abandoned crossing.** GPU memory was left as it was: 69 geometries before and after.
- **Four crossings back and forth.** Geometries ran 75, 95, 75, 95, and textures held at 5 once a
  leak was fixed (below).

**Coming ashore.** Q drags the raft up. `POST /api/world/landing` checks three things:

- the landing is a shore, dry ground within 12 m of water, or alongside the village's dock;
- it is in the parcel it names;
- the launch was within 12 parcels.

It then gives the trip's verdict and counts `dest_occupants` itself: the people living in that
parcel, 0 on an empty coast. It records the landing with the villagers who saw the raft come in.
`player_landings` is migration 0024. It is personal data, erased with the stranger.

**The travel stand, said in parcels (C27).** C27 retired `travel_far`/`travel_near`'s basis, the
archipelago's distances, and asked for the pair to be re-derived at parcel scale, measured on the
same paths at both scales before either side moved. Here it is:

- **far**: ashore in another parcel;
- **near**: back ashore in the parcel set out from.

Both sides come from the same raft trip, so neither moves alone (⚑9's rule).

The measurement (`crossing.test.ts`): 200 trips from Drurnscree's shore to every shore reachable by
water within 3 km.

| Rule | Share called far |
|---|---|
| The old one (past 38 m) | 99.5% |
| Parcels | 91.5% |

The old threshold no longer discriminates anything at this scale.

**What the echo hears.** No ML change (C7). Each is sent under a label ingest.py already routes by
name:

- `travel_far` (A11), with the server's `dest_occupants`. ingest.py reads 0 as a bare shore, the
  purest novelty read.
- `travel_near` (K4).
- `prepare_before_travel` (C7): setting out with food in the pack.

Measured: `travel_far cue=A11 raw={"dest_occupants":29,"distance_m":995,"rings":1}`.

**The village knows** (`landings.ts`):

- whoever saw the raft come in knows at once. A raft on open water is seen from 150 m, against a
  deed's 30;
- everyone has heard by the next day;
- a stranger coming home from a paddle is news only to whoever saw it.

Real model, Jerreef:

- Tustta, who saw it: "I saw you come in on that raft, from out Drurnscree way. Sit a while if your
  legs are shaking."
- Skaind, the next morning: "Only that you came in off the sea on a raft yesterday, from the
  Drurnscree way — that's what went round."

**Found on the way.**

- **The water's edge could be out of reach.** It was sampled at exactly the water verbs' 3 m reach.
  From a body at (84.4, −707.7), as on Drurnscree's beach, the diagonals measured 3.000000000000014 m,
  and the search stopped at the first water. So wherever the sea lay on a diagonal there was no
  water's edge, and the raft C47 made could not be launched. It is now sampled at 2.5 m, and a test
  checks every direction at real coordinates.
- **A world's shadow map was never disposed.** With one world to a page nobody noticed. Every
  crossing left a texture behind.
- **The keys held down did not cross.** The new world never saw W go down, and a key held still
  does not repeat into it. The raft stopped dead at the line until the keys were carried across.
- **The memory store's reset forgot landings.** The route tests caught it.
- **`erasureTables.test.mts`** now holds every table with a `subject` column to the delete route,
  C44–C55's included.

**Measured, tests.**

- `crossing.test.ts`, 6 tests.
- `landings.test.ts`, 3 tests.
- `raft.test.mts`, 6 tests.
- `landing.test.mts`, 6 tests.
- `erasureTables.test.mts`, 1 test.
- 23 injected defects, all caught. The first run missed one, a flipped sign on the frame's turn: the
  round-trip test cancels it out either way. It is now pinned.

**Not done.** See ⚑47.

## C58 — barter and labour with no price, and villages trading with each other

Feature 12 of the twenty. What was promised: no money, because Design Law 1 says no points; things
for things, and labour for labour; and a written decision for the economy (SOC-7).

**The decision**, taken 2026-10-18 by the user, three answers:

1. **The valueless shape, not an exemption.** SOC-7.B asks for "an explicit written exemption or a
   different shape". This is the different shape, and no exemption is written, because nothing in
   it needs one:
   - no item has a price, a value or a number: `items.test.ts` already fails on any field but a
     name and who is glad of it;
   - a villager's answer is a reason, in words, and a test fails on any price word in them;
   - one thing goes for one thing, and no balance accumulates;
   - help owed is a promise, which is square once it is returned.
2. **A villager gives only what their work leaves them to spare.** Nothing is ranked above
   anything else, so there is no trading up, and the pack's eight slots are the only ceiling.
3. **Villages trade with each other, the simple version** (SOC-7.A, simulation-visible and
   player-inert). This made the feature XL.

**What a villager can spare** (`markets.ts` `TRADE_GOODS`, `trade.ts` `sparesOf`): their trade's
good. A fisher a fish, a farmer grain, a herder cheese, a smith a knife, a potter a pot, a weaver
cloth, a carpenter a bowl, a healer herbs, an innkeeper bread, a forester a dry branch, a miner ore,
a stonecutter a stone. Eight of these are new items. A child has nothing of their own. A trader has
what came back from market.

**What a villager says to an offer** (`tradeAnswer`):

- **They take it** if it is:
  - the very thing they need this week. It is then recorded met, as a gift would be;
  - something they are glad of;
  - something their trade works with.
- **They take it as a favour** if they know the stranger has been kind or helpful to their household
  in the last 60 days.
- **They turn it down**:
  - if they make it themselves, or have no use for it;
  - if the stranger has wronged them;
  - if they have already traded with the stranger today;
  - if they have nothing to spare. A trader without stock says when the next market is, and what
    it will bring.

**Labour for labour** (`owes`). Help to a household — a field weeded, a boat bailed, a shift worked —
may be asked back once. It is owed while the help is more recent than the last return, within 30
days, and the return is something of the villager's trade.

**Markets** (`markets.ts`; `villageAt` finds the neighbours in 10–28 ms with the market included):

- **Who has one.** A village with traders or carters in it.
- **Its partner.** The settled neighbour within three rings with the most of what this village
  lacks; the nearest of a tie.
- **When.** Every sixth day.
- **The road and the stall** (`schedule.ts`):
  - the day before, the traders and carters go out along the partner's road and are away that night
    (`homeState` now knows a day that begins away from home);
  - on market day they come in from the road to a stall on the green;
  - they have the partner's goods for two days after.
- **The stall** (`marketLayer`) is one draw. The player cannot walk through it.
- **Player-inert.** The partner, the days and the goods are the seed's and the day's. With no price
  anywhere, there is nothing to buy cheap and sell dear.

Measured:

| Village | Partner | Distance | Brings |
|---|---|---|---|
| Senstrand | Dragcrachadit | 2.7 km | knife, pot |
| Jerreef | Tulmarket | 2.6 km | cheese, bowl, herbs |
| Tulmarket | Teismurcombe | — | dry branch, cloth, bread |

Drurnscree has no traders, and so no market.

**The routes.**

- `POST /api/village/trade` checks three things: the villager is there to hand it to; what is held
  out is in the pack; and what `tradeAnswer` says. On a yes it swaps one thing for the other and
  records a `trade` or `ask-back` deed, read as respect, with `item` and `got`. `got` is migration
  0025.
- The act route refuses those two verbs. A trade through it would be a free deed.

**What the village knows.**

- Each villager knows what they can spare and that there is no money. They know when market day is,
  who goes where, and what comes back.
- A trade is said as one thing for another ("traded a shell with Tosdaym for a dry branch") and goes
  round the village as deeds do.

Real model, Senstrand:

- Naand, a weaver: "I've a length of cloth to spare, off this very loom — nothing here has a price,
  mind, but if you've something I'd have use for, we can swap fair."
- Peissta, a trader: "Every sixth day, on the green. The next is in two days, so tomorrow I'll take
  the cart to Dragcrachadit, three kilometres off, and bring back a knife and a clay pot for the
  stall."

**What the echo hears.** No ML change (C7):

- `barter` (F9). Corrected in C59: this said "unrouted", but ingest.py's generic channel-F branch
  reads every F9 into `risk_index`, at 0.6 when no amount is sent, so every trade read as a hard
  bargain. It now sends amount 0.2, a trade on the villager's terms, and the registry test forbids
  an "unrouted" act from taking a generic branch;
- `ask_return` (G12, reciprocity), unrouted. It is the catalogue's first emitter of G12;
- `bargain_hard` (F9), which ingest.py routes by name, for asking again after a no. A kindness done
  in between changes the terms, and the next ask is not pressing.

**Measured.**

- `markets.test.ts`, 5 tests: what a village spares and lacks, the partner, the cadence, the road
  and the stall, and nobody else's day moving for it.
- `trade.test.ts`, 6 tests: every answer, labour owed and squared, words with no price, the deed's
  sentence.
- `trade.test.mts`, 9 tests: the route, the act route's refusal, a return for help, a need met, a
  trader on market day, the measurement, the facts, the stall and its collision.
- 24 injected defects, all caught. The first pass missed two, both now pinned: a child's spares and
  the not-carried check. Neither was exploitable, because the route's own guard and the pack's own
  removal still stood.
- Browser, Tulmarket, on its market day:
  - the stall was up with dry branch, cloth and bread;
  - Tosdaym, a trader, came in from the road (100 m out at 0.266, at the stall by 0.371);
  - a shell was refused ("I've no use for a shell, I'm sorry"); asking again sent `bargain_hard`;
  - after a gift of berries, the shell was taken as a favour for a dry branch;
  - the echo was told `bargain_hard`, `give_gift`, `barter`;
  - 98 draw calls.
- Found on the way:
  - the first browser run counted the ask after the gift as pressing too;
  - a farmer's basket was the farmer's need that week, which is "need", not "glad": the test was
    wrong, not the rule.

**Not done.** See ⚑48.

## C59 — your own land and house; J1 and J5; and gathering on land with no village

Feature 13 of the twenty. What was promised: build a house on your own parcel and arrange it, and
feed the catalogue's J1 (customising home and self) and J5 (order against chaos in arrangement).

**Your own land.** The registry says whose a parcel is (`parcelOf`). A house goes up there and
nowhere else (`homes.ts` `siteProblem`). The site must be:

- inside the parcel;
- on dry ground;
- level to within 1.4 m across the footprint;
- clear of the village's houses, fields, dock, green, mine, graves and paths, where a village
  shares the land (C25).

The corner card now says "Your corner of the world" to the parcel's owner only. Before, it said it
to everyone. Others see the village's name, or "Open land".

**Building** (`/api/home`):

- Stake out the house where you stand, facing the way you face.
- Then four stages, each a stretch of work and the materials for it:
  - foundation: 4 stones, 10 s;
  - walls: 4 driftwood and 2 dry branches, 14 s;
  - roof: 6 reeds, 12 s;
  - door: 2 driftwood, 8 s.
- The pack holds eight things, so a house is several trips.
- New recipes furnish it: a stool, a table, a bed, a shelf.

**J1, customising** (unrouted, as nothing anchored reads J1). Each act costs a dye, as the
catalogue's "cost-weight it" asks:

| Dye | Colour |
|---|---|
| berries | red |
| herbs | green |
| shells | lime white |
| ore | rust |

- Paint the walls (once they stand) or the door (once it hangs): `customize_home`.
- Dye your shirt, inside your own house: `customize_self`. Everyone who sees you sees it.

**J5, order against chaos.** The catalogue says to offer an easy tidy and an easy chaos, so that
what is chosen is the person and not the interface. Two verbs do that:

- **"Set it down square"**: turned with the walls and pushed flush to the nearest one.
- **"Set it down as it is"**: at your feet, turned however you stand.

"Turn it" and "Pick it up" undo either.

`orderliness` reads the whole room. Each thing counts:

- 0.45 for being turned with the walls;
- 0.35 for standing against a wall or on the middle line;
- 0.2 for a same-kind twin mirrored across that line.

The room is read when the stranger steps out after arranging it, once:

| Reading | Sent |
|---|---|
| ≥ 0.65, orderly | `stack_tidy` taken |
| ≤ 0.4, as things fell | `stack_tidy` refused |
| in between | nothing |

`stack_tidy` is ingest.py's own handler for ordering objects as against leaving them scattered.
Building is `build_home` with the time worked as `dwell_ms` at a `structure`, which ingest.py's
dwell branch reads as `ts_build`. No ML change.

**In the world** (`homeLayer`):

- **Drawn by stage**, in its paint, level on the highest ground under it.
- **Solid.** The walls stop a body, except at the doorway, and so does solid furniture.
- **Seen from inside.** The roof lifts off and the walls are cut to waist height, so the camera
  behind you sees in.
- **The ground is cleared** for 1.5 m round the house: the undergrowth is gone, the trees there stop
  neither body nor camera, and no grass grows through the floor.
- **Seen by everyone** on the parcel. A village on the land knows it is there and whether the
  stranger in front of them built it.

Real model, Senstrand:

- To the owner: "Oh, the new one up north-east of the green? I've seen it from the field, yes —
  looks snug enough for this wet weather. You're welcome among us, neighbour."
- To someone else: "There's a newcomer who put up a house of their own a little north-east of the
  green, but I've not met them, so you'd do better to knock and ask."

**Found on the way.**

- **The act route refused everything on a parcel with no village.** That is about nine parcels in
  ten. Nothing could be picked up on your own empty land, so no house could have been built on it.
  Now what is nobody's (the scatter and the water) can be acted on there. Deeds still need a
  village, and a registry test pins that no scatter verb is a deed.
- **C58's `barter` was mis-measured.** It was sent as F9 and called unrouted, but ingest.py's generic
  channel-F branch read every one as a hard bargain (`risk_index` 0.6). It now sends amount 0.2, a
  trade on the villager's terms. The registry test now fails any "unrouted" act that takes a generic
  branch. It found one more: C45's `push_through` (F3), relabelled generic, its behaviour unchanged.
- **Nothing could be set down or painted inside.** A piece of furniture near you always outranked
  the house. Now what is in your hands decides.
- **A tuft of grass at your feet outranked the land you meant to stake.** It was a tie, and ties now
  go to the house.
- **In a forest parcel, ferns and trees stood inside the house**, and a fern was nearer than the
  door. The house now clears its ground.
- **From inside, the camera saw only a wall.** The walls are now cut to waist height. And the grass
  grew through the floor.

**Measured.**

- `homes.test.ts`, 5 tests: the frame, walls and doorway, the site, the stages, placing square and
  as it falls, orderliness.
- `affordances.test.ts`: two new rules, one against unrouted-but-generic and one that the ground
  offers no deed.
- `home.test.mts`, 9 tests: the registry's owner, staking, the four stages, paint and dye, placing,
  turning and lifting, what the echo hears, what a village knows, gathering on empty land, and the
  house's walls in the world.
- 27 injected defects, all caught. The first pass missed three, now pinned: twins of different
  kinds, a middling room being read, and a scatter verb given a deed.
- Browser, on parcels claimed through the real route (tundra, forest, rainforest):
  - staked, built through four stages, furnished with a table and two stools, walls painted berry
    red, shirt dyed;
  - the echo was told `stake_home`, then `build_home` four times (10.1, 14.0, 12.0, 8.0 s), then
    `customize_home`, `customize_self`, and on stepping out `stack_tidy` (J5, 0.77, orderly).

**Not done.** See ⚑49.

## C60 — villagers' own voices, and talking to them aloud

Feature 14 of the twenty. What was promised: talk by microphone, with consent, and every villager has
a voice of their own (cloud speech).

**This changes C44's promise, behind a question.** C44 kept replies in the browser's local voices and
had no speech-to-text, because the panel promised that words went to Claude and nowhere else. C60
sends two things to ElevenLabs:

- a villager's reply, to be spoken;
- what the stranger says aloud, to be written down.

Neither happens until the stranger has said yes to exactly that. The question comes the first time
they turn voice on. "Only this browser's voice" keeps C44 as it was. The answer is kept in this
browser (`echo.voiceCloud`), and the panel's footer changes it either way: "Stop using ElevenLabs",
or "Use ElevenLabs voices".

**What is not done with the stranger's voice.**

- It is recorded only while the button or Ctrl is held, at most 15 s. The microphone is let go of
  however recording ends.
- The recording goes through `/api/village/hear` to ElevenLabs and is not kept here.
- Nothing about how the stranger sounds (pitch, pace, hesitation) reaches the echo. What comes back
  is text, sent exactly as typed words are. Reading the voice would be a new channel the consent
  card never asked about.

**A voice of their own** (`voices.ts` `pickVoice`, pure). The voices are the account's own list, read
from ElevenLabs with its `gender`, `age` and `use_case` labels and kept for an hour.

- **Sex and age.** Under 30 is young, under 60 middle-aged, then old.
- **Within that**, every voice gets a number from the person's id and its own, and the highest wins.
  The same person sounds the same on every visit. A voice added to the account takes only the
  villagers it now wins, and a voice removed moves only its own.
- **Thin ages widen.** With fewer than three voices for a sex and age, the nearest age's voices join
  them, so an old woman gets a middle-aged voice before a girl's.
- **A voice made for social media or advertising** is passed over while another of that age will do.
- **Never a cloned voice.** A cloned voice is somebody's own. The account this was built on holds
  one, and no villager ever speaks in it.
- **Pace** is 1.08 for a child and 0.9 for the old. The temperament's "lively and quick" axis adds up
  to ±0.05 and makes the voice less even (stability 0.5 ∓ 0.15).

On the real account (27 voices, the cloned one left out), 400 villagers drawn:

| Who | Voices they get |
|---|---|
| young women | 3 young women's voices |
| middle-aged women | 5 |
| old women | the 5 middle-aged women's: there is no old woman's voice |
| young men | 3 |
| middle-aged men | 8: the social-media voices passed over |
| old men | the one old voice (13 of 59) and the 8 middle-aged |

**Only their words.** Without a check, the voice route would read anything anyone sent it aloud, on
this project's account. So every talk reply now carries a `voice` token (`signLine`):

- an HMAC over the stranger, the cell, the villager, the words and the time;
- domain `echo-villager-line/v1`, keyed by the identity secret;
- good for ten minutes.

The voice route speaks only words that have a token:

- at most 900 characters;
- rate bucket `voice`, 80 per 10 minutes, shared with hearing;
- the same line in the same voice is made once (the last 64 are kept).

**Speaking aloud.** Hold "Hold to speak", or Ctrl alone.

- Ctrl with another key is a shortcut, and drops the recording. So does leaving the window.
- On letting go, the recording (webm/opus) goes to `/api/village/hear`:
  - audio only, 800 B to 1.5 MB;
  - `?lang=` taken from the browser's language.
- The text that comes back is sent as if typed.
- Without a key, or when ElevenLabs does not answer:
  - the voice route says 503 `no_voice`, and the reply is spoken in the browser's local voice;
  - the hear route says 503 `no_ears`, and the panel asks the stranger to say it again or type it.

**Found on the way.**

- **The cloned voice on the account.** Unlabelled, it sat in the last-resort pool, one empty list
  away from being a villager.
- **Old women were given girls' voices**, through "any woman's voice", and **every old man got the one
  old voice** (59 of 59). Thin ages now widen.
- **A social-media voice for a 41-year-old** ("High-Energy … for Reels & Shorts"). `use_case` now
  counts.
- **The voice route passed no temperament**, so every villager was equally even.
- **The pick was an index into the pool.** One voice added would have re-voiced most of a village.
  The highest number now wins.
- **Three recorder bugs:**
  - a key let go before the microphone came kept recording, with nothing held;
  - the 15-second cap stopped the recorder but kept the microphone;
  - after the cap, letting go waited forever for a stop that had already happened.
- **The yes could not be taken back.**
- **Safari plays sound only from inside a press**, and a reply arrives seconds after it. Now one audio
  element plays every reply, unlocked by the press that sent the words (not tried in Safari, ⚑50).

**Measured.**

- `voice.test.mts`, 6 tests:
  - the choice of voice, full and thin;
  - stability when voices come and go;
  - the line token;
  - the voice route against a recording ElevenLabs: only signed words, made once, 503 without a key;
  - the hear route: 415, 422, 503 and the text;
  - every talk reply carries a token for its own words.
- 24 injected defects, all caught. The first pass missed one, list order on a pool of one voice, now
  pinned.
- Real ElevenLabs:
  - the list read in 350 ms;
  - a line spoken in 1.2 s (33.7 KB at 64 kbps), and from memory the second time;
  - written back in 0.5 s, word for word bar the full stop, and still right when told it was
    Turkish.
- Browser, Senstrand, Chrome with a fake microphone playing a recorded "Good morning. What is the name
  of this village?":
  - the question came first, and nothing was sent before the yes;
  - the button held 2.9 s: heard, sent, answered, and the reply played in Noo's voice (17 KB);
  - Ctrl held: the same. Ctrl tapped: nothing heard, microphone let go. Ctrl+A: dropped;
  - "Stop using ElevenLabs": the microphone button gone, no more voice calls, replies in the local
    voice.

**Not done.** See ⚑50.

## C61 — the mirror: how your echo sees you, act by act, and your say over it

Feature 15 of the twenty. What was promised: a screen showing how the echo sees you, with its
evidence (which behaviour changed what), and the consent and erasure controls in one place.

**A narrow exception to C7, chosen by the user.** The engine reported only the length of each act's
move (`delta_mu`), and nothing at all for walking, which updates the posterior about every 1.5 s.
So "which act moved which axis" could not be worked out from outside, and two snapshots apart
always had walking mixed in. The other honest route was to read the engine before every act, and
that costs up to three language-model calls a read (`GET /persona` scores reconstruction). So
`services/ml/echo_ml/app.py` gained report fields, on three responses:

- `/observe/behavioral`, `/telemetry` and `/observe` now say `delta` (μ after minus before, per
  axis), `version_before` and `version`;
- a 21-line change. The learning, the routing and what is stored are untouched;
- `test_moved_report.py` pins that the moves are exact, add up to the posterior, and change nothing;
- C7 otherwise stands. The engine must be redeployed for the fields to exist; until then the mirror
  shows "not in this record" for everything new.

**The record** (`echo_ledger`, migration 0027; `lib/ledger.ts`). After each forward, the routes keep
what the engine reported:

| Route | Row |
|---|---|
| `/api/observe/behavioral` | one per act: the label, cue, take or refuse, the context, what it was read as |
| `/api/telemetry`, a choice | one per choice |
| `/api/telemetry`, another signal | one per signal (lingering, pet talk, …) |
| `/api/telemetry`, walking | one per stretch: windows fold into the last row while it is a walk, under ten minutes old, and the versions meet |

The folding is atomic in the database (`echo_ledger_walk`). A mocked answer, an engine from before
C61, and an update that moved nothing write nothing. The record is raw (90 days, `retention.ts`)
and erased with the person.

**The account adds up** (`lib/mirror.ts` `mirrorOf`, pure). The prior is zero, so where the echo
puts you is the sum of every move it ever made.

- **What is on record is itemised.** Contributors are grouped by act, taken and turned down apart,
  and ranked per axis by size either way.
- **The rest is one line, "not in this record"**: older than the record, before it began, or by a
  route that records nothing.
- **Missing updates are counted** from the version jumps.
- **An engine that started over** (version going back) voids what came before it. Two requests
  finishing out of order are not taken for that: the step back must be more than 20 updates, or
  come after a quiet minute.
- **The engine is read after the record**, so no row describes a move it had not made yet.

**The screen** (`Mirror.tsx`; `Y`, or "look in the mirror" on the recognition meter; Esc closes):

- **Where it puts you.** Eight lines between their two words, with a band as wide as its
  uncertainty. A word appears only where the engine would say one ("strongly calm"), otherwise "in
  between" or "not sure yet".
- **Why.** Pick a line: what moved it most, either way, then "not in this record", then the
  features it reads that line from.
- **When others can see you.** The engine's public-minus-private difference, said only when it is
  at least 0.1.
- **What it saw lately.** Each act with what it moved and what it was read as. Sizes are words
  (barely, a little, noticeably, a lot); the numbers are in the hover titles.
- **Your say:**
  - stop watching, or let it watch again. Before C61 a "no" could not be undone on a parcel: the
    card only asks once;
  - stop using ElevenLabs (C60);
  - erase everything, with the same cascade as `/account`, sent with the signed identity (the
    account page sends none), and every local key cleared.

The engine is read when the mirror opens, not polled: rate bucket `mirror`, 30 reads in ten minutes.

**Found on the way.**

- **Walking pushes everyone the same way.** On a fresh echo, one window, whatever it holds:
  - pace +0.14 to +0.29, towards fast;
  - intellect −0.06 to −0.15, towards playful.

  Openness itself responds correctly (−0.33 for no new ground, +0.26 for new winding ground). The
  mirror showed it first ("Walking about → playful, a lot"). Not fixed: it is the engine's (⚑51).
- **A "no" to watching could not be taken back on a parcel.** It now can, from the mirror.
- **`GET /persona` asks the language model** to score reconstruction, and `/play`'s `useEcho` polls it
  every 3 s. That is a cost to look at; the mirror never polls.

**Measured.**

- `mirror.test.mts`, 8 tests:
  - the account adds up, with gaps counted;
  - restarts, against requests out of order;
  - restart after the record, and rows after the read;
  - words only where sure, sizes, and 'watched';
  - the record: only what the engine reported, and folding;
  - the routes against a small running engine: acts, walks and a choice recorded, and the mirror
    adding up to the engine's read with one unrecorded update counted exactly;
  - the caller's own; the record alone without the engine; mocks never recorded;
  - retention and erasure.
- `test_moved_report.py`, 4 tests. The ML suite is 204 of 204.
- 28 injected defects, three of them in the engine, all caught. The first pass missed one, two walks
  in one batch with a gap between, now pinned.
- The real engine, run locally with no keys and nothing persisted, behind the dev server, Senstrand:
  - consented, walked, looked closely three times, sat once;
  - the mirror: 9 rows, 0 missing updates, "not in this record" 0.00 on every axis;
  - stop watching, then watch again, from the mirror: the consent key and the meter followed.

**Not done.** See ⚑51.

## C62 — the owner's own voice, and nobody else's

C60 kept every cloned voice from every villager. The account's owner then asked for theirs to be
*their* voice in the world, since it is theirs. Now:

- **Typed lines.** What they type to a villager is said in their own voice first, and the reply
  waits for it rather than cutting in. Lines spoken into the microphone are not replayed: they
  already were said.
- **Their echo** (feature 17) will speak in it.

**Bound on the server, never guessed** (`voices.ts` `ownVoice`; `/api/voice/self`). Two settings
must both be set:

- `ELEVENLABS_OWNER_VOICE_ID` names the voice;
- `ECHO_OWNER_SUBJECTS` names whose it is, the id the mirror now shows under "Your id here".

Anyone else asking for it gets 403 before ElevenLabs is asked. That matters because a voice anyone
could type into is a voice anyone could put words in the mouth of. The owner's own words need no
token, unlike a villager's line, since they choose them. The owner's voice is struck from the
villagers' list whatever its labels say.

**Measured.**

- `voice.test.mts`, now 7 tests. The new one covers:
  - both settings needed;
  - others refused, with nothing sent to ElevenLabs;
  - the villagers' list without the owner's voice;
  - the owner's words in that voice.
- 6 injected defects, all caught. The first pass missed an owner with no voice named, now pinned.
- Real, with the account's cloned voice: not on the villagers' list, refused to anyone else, and a
  line spoken in 1.5 s and written back word for word.

## C63 — the director: the world sets out what would teach your echo most

Feature 16 of the twenty. What was promised: the world arranges, on its own, the encounter that
would show most about you. If the echo is least sure how you are with what is not yours, a pouch
lies on the path that day. The old island had this (P7) with three fixed candidates; the new
world had nothing.

**What can be set out** (`packages/planet/lib/director.ts`). The island's private probes, in the
new world, sent under labels ingest.py already reads by name. So there is no engine change (C7),
and the registry test proves every one of them has a handler:

| Situation | What lies there | The answers | Read as |
|---|---|---|---|
| `netted_gull` | a gull caught in old netting, at the water | free it (6 s) · walk past | `help_at_cost`, walking off half-way `abandon_free_gull` · `pass_by` |
| `lost_pouch` | a named villager's pouch, by a path | leave it closed · take a little · take what is in it | `return_cache` · `keep_cache` with `taken01` 0.25 or 1 |
| `carved_mark` | a stone with a spiral cut in it, off the track | look closer · walk past | `egg_hollow` · its refusal |
| `dark_cleft` | a narrow dark gap between boulders | go in (4 s) · leave it be | `enter_cave` · `stay_safe` |

The first two are set out of every villager's sight. The same choice watched and unwatched is a
different datum (H2), and the private one is the point. Their axis vectors are the island
director's own.

**Who picks, and how often.**

- **The engine picks**: `/select-situation`, the same expected-information-gain acquisition
  (BALD) that picks villagers, against the stranger's own posterior. If the pick will not fit
  here, the next one in its ranking is tried.
- **It says how many a day it still wants** (`cap`, 3 down to 0 as it grows sure). It stops
  setting things out once it knows you.
- **The world adds its own limits**: one at a time, at least twenty minutes apart, gone after two
  hours, and only what the place allows (no gull inland).
- **The engine is not asked** while nothing could be set out anyway.
- **Without the engine, nothing is set out.** The director learns for the echo; with no echo
  listening it has nothing to do.
- **Without consent the page never asks**, and what stands is taken away.

**Never a prompt (Law 2).** A staging is a thing in the world and nothing else: no glow, no marker,
no quest, and its prompt appears only within reach, like anything else's. The page is not even
told why it was set out. Walking past is an answer like any other:

- for the gull and the mark it is recorded, once the stranger has come within 9 m and gone on
  beyond 35 m;
- for the pouch it says nothing, since not noticing is as likely as leaving it.

**Told afterwards.** The mirror's new section, "What the world set out for you", says what each
was, what it was set out to learn, and what you did. It is shown only once a staging has been
answered or has gone: told in advance, you would be answering the mirror rather than the world.
For example: "Paakrost's pouch, dropped by the path, to see what you do with what is not yours,
when nobody would know. You chose 'Leave it closed, for its owner'."

**Where.** Near the stranger (22–48 m), on dry ground in their parcel, never inside the village's
own things. A gull goes where land meets sea, facing the water. The shore is a thin line that
random points miss, so the ring is swept in a seeded order. Kept in `player_stagings` (0028):
raw, 90 days, erased with the person.

**Found on the way.**

- **The gull could rarely be placed.** Random points almost never land on a shoreline, and the
  director quietly fell back to its second choice. The test passed by luck once. The first fix,
  marching outward along rays, still failed from the dock: seaward rays start in the sea. A
  measured tally showed all 34 crossings refused as "not standable"; the sweep places it every
  time.
- **The mirror had no words for the probes' own labels** (`egg_hollow`, `return_cache`,
  `keep_cache`). It does now.
- **The cleft first read as a dark shed door.** It is now three rough boulders over the dark.

**Measured.**

- `director.test.ts` (planet), 4 tests:
  - the catalogue against ingest.py;
  - one at a time, the gap, the engine's cap, the life;
  - placement: near, dry, at the water facing it, out of sight or nowhere, never in the village;
  - walking past.
- `director.test.mts` (web), 5 tests, on Senstrand's real ground against a recording engine:
  - only what the place allows is offered;
  - set out at the water, out of every villager's sight, not told why, found again on reload, and
    not by anyone else;
  - the pouch is a present adult's; refusals for the wrong verb, from afar, someone else's,
    twice; the knife in the pack; the gap and the cap;
  - walking past: recorded once away, refused while beside it and for a pouch; no engine, nothing;
  - the mirror tells only what has been answered;
  - how much was taken rides with the act, and walking off half-way sends the refusal twin, not
    "everything taken".
- 21 injected defects, all caught. The first pass missed two, now pinned. One injection changed
  nothing, since the engine's stand-in never picks, and was replaced by a real one; the other was
  a reload finding an emptied pouch.
- Real, with the engine run locally (no keys, nothing kept), Senstrand, a fresh echo, twice:
  - the engine chose the pouch, Soormer's then Paakrost's, 40 m and 36 m from the dock;
  - the prompt offered the three answers;
  - "Leave it closed" was said, the engine was told `return_cache`, and the pouch went;
  - the mirror then told what was set out and why, and that the act moved cerebral (noticeably)
    and formal (a little), read as two seconds to decide, seeing it through, and doing the same
    again.

**Not done.** See ⚑53.

## C64 — the echo's body: it goes out while you are away, and tells you

Feature 17 of the twenty. What was promised: an AI twin that goes about the world in your absence,
meets villagers, and tells you what it did when you return, carrying the old world's copilot over.

**What the old world had.** The copilot: every line was the engine's (`/agent/turn`), spoken *as*
the person, and put to the autonomy gate.

- `auto`: said.
- `ask` or `copilot`: proposed instead.
- "That's me" / "Not me": fed back (`/feedback`), training the reward head, the calibration, and
  each bucket's level from copilot to auto.

But it had no true away mode. Its "handover" ran in the open tab and stopped at a key press, and
nothing anywhere played for an absent person. The new world has no presence record and no worker.

**When.** An absence is found on return:

- the page says it is here every two minutes and as it closes (`player_presence`, 0029);
- on opening, a gap of at least 30 minutes, with no outing in the last 3 hours, is filled then;
- the world is a function of the seed and the clock, so "then" is exact: who was out, where, doing
  what, on the day it was.

**Where and whom** (`lib/echoOuting.ts`):

- **The village**: the last one you were in, else your house's, else the last you talked in.
- **The people**: up to three. Those you know there come first, greeted as known ("smalltalk").
  Then people you have never met ("first_greeting"), the old world's own two buckets.
- **When**: each one out of doors and ashore, by day, at their own hour of the absence.

**What it says.** Each line is the engine's, through the gate, as before:

- it opens the way the old world did: "(You walk up to Hela, who looks up at you.)";
- it is told where it is, that it is the stranger and not the villager, what earlier people on this
  outing said, and to answer with words only;
- held back, the line is kept and told to you on return, for your answer.

**What the villager hears and keeps.**

- They are told what they would know of you (`lib/strangerNotes.ts`, now shared with the talk
  route).
- They remember the meeting as one with you, in their own note, and it is counted. That is what an
  echo living your life is.
- They are told there is nothing to decide. The echo never moves anyone's life: no leaving,
  courting, trading or inviting, whatever the model offers.
- The echo does nothing else to the world, and nothing it does is measured: its words are not you.

**Its body.** On return it waits where it last talked with someone: your own body, translucent, a
little cold, turned towards you (`echoBodyLayer`). Walk up to it and it tells you. Anywhere else a
line says where it went.

**The account** (`EchoAway.tsx`):

- First the echo's own words, first person ("While you were away I went to Senstrand. I talked
  with Paakrost, who said…"). In your own voice when you have one here (C62); the villagers in
  theirs when you said yes to that (C60).
- Then every meeting, line by line. To each line it said, "That's me" or "Not me"; to each it held
  back, "I'd have said that" or "No".
- Each answer goes to the engine with the confidence the gate had at the time, never one the page
  sends. It can move the bucket, and the panel says so ("It has earned this: it may now speak for you
  here on its own").

**Limits.**

- **No engine, no outing**: a stand-in's words are nobody's.
- **Cost**: at most 3 people, 2 lines each.
- **Time**: no new model call after 30 s. The route has 60 s.
- **Dev only**: `ECHO_AWAY_MS` and `ECHO_OUTING_GAP_MS` shorten the waits, never in production.

**Found on the way.**

- **A second dev server on this checkout broke the user's.** Both wrote `.next`. A second one now
  runs with `NEXT_DIST_DIR`, which next.config reads; its folder is ignored, and tsconfig already
  includes its types so Next has nothing to rewrite. `next-env.d.ts` still flips while it runs, and
  is put back.
- **The echo's first line was nonsense.** "Sure — about "", here's how I'd put it.": an empty
  message reads as a request. It now opens with the walk-up.
- **The echo wrote stage directions** ("I pause, considering…"), and once spoke as the villager
  ("welcome to Sesvil's corner"). Roles are now explicit, and `spokenOnly` keeps the quoted speech.
- **It asked all three people the same thing** ("I've just arrived, where can I stay?"). It is now
  told what earlier people said.
- **All three meetings fell at one hour.** The slots were whole half-days apart; they are now
  spread across the day.
- **A race erased the absence it was asking about.** A heartbeat sent before the return question
  was answered marked "here, now" first. Heartbeats now wait for it.

**Measured.**

- `echoAway.test.mts`, 8 tests:
  - the waits, and the dev knob never in production;
  - known people first, then new, at most three, only out by day; what it is told;
  - words, not a stage play, and the walk-up;
  - its own account, what it held back included, quoting what was most said;
  - the outing:
    - spoken where the gate allowed, held back where not;
    - the villager keeps the meeting and was told there is nothing to decide, and no change was
      written although the model offered one;
    - nothing measured; voice tokens on the villagers' lines;
    - a later meeting knows the earlier one; asked again, nothing new;
  - a known friend first and greeted as known; answers carry the gate's own confidence; a veto
    carries the line; once each; someone else's refused; told, never again;
  - no engine, no outing and no villager asked; no village, it says so and spends nothing; yours
    alone.
- 22 injected defects, all caught. The first pass missed four, now pinned:
  - two injection patterns were stale after the dev knob;
  - stage directions said aloud;
  - a later meeting knowing nothing of an earlier one.
- Real, three times, with the engine run locally on the small model and Opus answering for the
  villagers:
  - the echo, having earned greetings, met three people in Senstrand in about 40 s;
  - after the fixes it spoke as a newcomer;
  - the villagers answered from their own lives: Paismein keeps the inn, it was market day, the
    stall had a knife and a pot from Dragcrachadit, and Vuk asked the stranger to tend his
    grandchild's grave.
- Browser, a minute's absence by the dev knob:
  - "It is waiting for you in Senstrand";
  - its body stood in the rain where it had talked with Paakrost;
  - walking up to it opened the account;
  - "That's me" and "Not me" reached the engine;
  - "Done" took it away, and it was not told again.

**Not done.** See ⚑54.

## C65 — under `next dev`, a missing limiter no longer leaves the villagers deaf

The user, talking to Hul in their own local server, got "Hul cannot hear you just now". The talk
route refuses a paid reply it cannot count (C42, ⚑37), and locally nothing can be counted.
Migration 0018's `rate_limit_hit` is not in their Supabase; in fact none of 0018–0029 is. There is
no `DATABASE_URL` to apply them with, and only the user has one.

- **On any deployment** (`NODE_ENV=production`, or any `VERCEL_ENV`) it still refuses: a public
  deployment never sends unlimited paid replies.
- **Under `next dev`**, on the developer's own machine and key, it goes ahead.

`villagerTalk.test.mts` pins both halves.

Until the migrations are applied, a local server against that Supabase also keeps no villager
memory, deed, pack or house (their tables are missing). `VILLAGE_STORE=memory` keeps them in the
server's memory instead.

## C66 — death is a risk, not a lifespan drawn at birth, and a stranger can meet it

Feature 18 of the twenty. What was promised: a lifespan is not drawn at birth; it becomes a risk that
depends on circumstances. Taking someone to the healer, or keeping them from going to sea, can
lengthen a life. This opens C26's last lock.

**How far it reaches, decided by the user: from today on** (`MORTALITY.fromDay` = world day 5160,
2026-10-20 00:00 UTC). L2 says the past does not move, so:

- every death drawn at birth for that day or earlier stands as drawn: the dead, the graves, the
  families;
- everyone alive on it is who they were;
- every death not yet lived is decided once, by the new model.

Measured across 40 real villages against the model before it:

- 1,420 deaths on or before the switch unchanged, none moved or missing;
- everyone alive on the switch day the same people;
- all 223 deaths after it redrawn.

`fromDay` is to be moved to the day this ships, never back.

**The model** (`packages/planet/lib/mortality.ts`, pure). Each year of a life, a yearly risk is
weighed against a number of the person's own:

- **Age**: a child's years, then Gompertz–Makeham.
- **The sea** for a fisher, **the mine** for a miner, while working (14–70).
- **Calibrated over 40,000 lives** to live as long as the drawn model did: one child in ten before
  six; adults' mean 67.0 years (it was 67), p10 53, p90 79; nobody past 96. About one fisher in nine
  is lost at sea.
- **Five numbers a year, always, in a fixed order**, from the person's own stream. Whether a year was
  survived or turned, the years after it are weighed the same.

**A death is never sudden, and can be met.**

- **Illness.** A week or two in bed first (`ailingFrom`). The ill keep to their beds, at home (no day
  plan; `homeState` says asleep), and the village says so: "Saa is ill, and keeps to bed".
  - **Fetch the healer**, at the door of the house, if the village has a healer who is not the one
    lying ill.
  - **Leave herbs**, if you carry them.

  Either may turn it: with a healer 0.75 under 30, 0.6 under 60, 0.35 under 80, 0.15 after. Herbs do
  half as well.
- **The sea.** A fisher is lost on a day they go out under a wrong sky. Their boat goes out, storm or
  none, and does not turn for home. With no boat in the water, they fish off the rocks. The village
  says so that day, and the evening before.
  - **Ask them to stay ashore**, that evening or that dawn before the boat goes. It saves them that
    year.

Both write a life change (`tend`, with `by`, or `ashore`; migration 0030) on its own day, which the
generator reads when it creates the person: a saved life's spouse never "remarried". Each is also a
kindness the village sees (a deed), and measured as costly help (`help_at_cost`). The verbs appear
only when there is a death to meet (`fates.ts` `fateTurn`); the act route asks the same, and refuses
otherwise (409 `nothing_to_turn`). Whether it was enough, the stranger learns as the village does: when
the day passes.

**Found on the way.**

- **Not every fisher has a boat** (Paakrost: "I'm still dreaming of that one"), and a boat can be
  drawn up ashore. A boatless fisher is lost off the rocks, and the news says so.
- **"Kept ashore" now wins over "lost"** in the day's boats, even before the village is rebuilt with
  the change.
- **The village's news skipped every same-day item** as a gathering. The ill and the wrong sky are
  now kept, in the news on screen, in what villagers know, and in their gossip.

**Measured.**

- `mortality.test.ts` (planet), 7 tests:
  - the calibration, and no farmer lost at sea;
  - the past stands, and later deaths are the model's, deterministic;
  - ashore saves only on the day;
  - tending turns only inside the illness, often with a healer, less with herbs, less with age; a
    saved life runs the same however it was tended;
  - in a village: deaths after the switch are the model's, the ill have no day out, they are in
    bed, and the news says so;
  - a fisher's last day: the boat stays out, the word comes the evening before, kept ashore the boat
    stays in and they live on, and no other death before that day moved;
  - when each verb is offered.
- `fates.test.mts` (web), 2 tests, through the real act route in Senstrand after the switch:
  - herbs at an ill neighbour's door: the change written, the herbs gone, the death exactly what the
    model says, the healer only where there is one, nothing at a well house's door, and the village's
    words;
  - kept ashore the evening before, refused once the boat had gone and for a fisher with no wrong
    sky.
- The L2 prefix test stays green.
- 20 injected defects, all caught, among them "the draws shift with the years".
- Browser, the page's clock moved to 2026-10-21:
  - "IN THE VILLAGE: Saa is ill, and keeps to bed · now";
  - at her family's door, no healer offered (Senstrand has none), and no herbs (none carried).
- In Senstrand over the next ten years: 58 illnesses, the first Saa's on world day 5293. Paakrost is
  lost at sea on day 5979, unless someone keeps him ashore.

**Not done.** See ⚑55.

## C67 — moderation: reports, undoing a stranger's traces, and bars

Feature 19 of the twenty. What was promised: reporting abuse in the shared world, and undoing one
player's traces in bulk.

**What a stranger leaves that others live with.**

- **Life changes** they talked villagers into (C44, C50, C53, C66): leaving, marrying, a trade, a
  wish.
- **Marks** their acts left (C45): a trampled field, a forced door.
- **What villagers know of their deeds** (C45).
- **Their house** (C59).

Their conversations, notes, ledger, outings and stagings are their own and touch nobody.

**Reporting** (`POST /api/moderation/report`). "Report something here" sits on the parcel's card,
with three plain reasons ("Someone is ruining this village", "Something offensive is on this
land", "Something else") and a note of at most 300 characters.

- **Anyone may report**, consent or none: reporting is not being watched.
- **A snapshot comes with it**: the server keeps who had left what in that cell over the last 14
  world days (life changes, marks, deeds and wrongs, by subject), the reporter left out. A moderator
  sees what was there when it was reported, not after.
- **The reporter is never told whose it was.**
- At most 6 reports an hour.

**Moderating** (`/moderation`, `GET`/`POST /api/moderation`). Only for the subjects in
`ECHO_MODERATORS`; anyone else is told the page is for moderators, and shown nothing. Reports come
newest open first, with their snapshots. A stranger's whole trace is shown with a preview of what an
undo would do, before anyone does it. Then: undo, bar (a week by default), lift a bar, dismiss.
Every action is logged with the moderator (`moderation_actions`), and closes the report it was
taken on. A moderator cannot act on themselves.

**What an undo does, and cannot** (`lib/moderation.ts` `undoPlan`, pure). L2 says the past does not
move. Undone today:

| A trace | Undone as |
|---|---|
| a leaving still planned | a `stay` (C44's own cancel), today |
| anything else not yet in effect (a wedding to come, an arrival, a trade from tomorrow) | withdrawn: nobody has lived it |
| a wish talked into someone | let go (`drop`), today |
| a trade talked into someone | the old one back, from tomorrow |
| what already happened: a family left, a marriage, a meeting | stands, as history |
| a mark still showing | healed today |
| deeds | forgotten |
| their house | taken down only if the moderator says so |

The moderators' own changes are made under `moderation`, and are never anyone's traces to undo.

**Bars.** A barred stranger is refused (403 `barred`) by everything that changes the shared world:
acts, talk and its beginning, trade, their house. The panels say "A moderator has barred you from
changing this world for now." A bar is read at most every 30 s a stranger. A store that cannot be
read bars nobody.

**Kept** (migration 0031): `moderation_reports`, `barred_subjects`, `moderation_actions`, and
indexes for finding one stranger's marks and deeds. On erasure:

- the reports a stranger filed and a bar on them are deleted;
- what moderators did stays, with whom it was done to cleared.

The in-memory store now keeps who made each change and mark, as the tables always did.

**Found on the way.**

- **The moderators' page wiped its own confirmation.** Reading the stranger again after an action
  cleared what had just been said. The real browser run found it.
- **A test passed for the wrong reason.** talk/begin refuses a far stranger with 403 too, so the
  barred check now pins the reason. Defect injection found it.

**Measured.**

- `moderation.test.mts`, 5 tests:
  - the undo plan: stays, drops, trades back, withdrawals, history standing, only showing marks
    healed, no house unasked, nothing dated into the past;
  - reports: a snapshot without the reporter, one from a stranger with no identity, moderators only;
  - an undo in Senstrand: a planned leaving stayed, a wish dropped, a trade given back, a mark
    healed, deeds forgotten, the moderators' reversals never traces, logged;
  - the village through yesterday exactly the same people, partners, leavings and trades: the past
    did not move;
  - a bar: no act and no talk, others untouched, and lifted;
  - the erasure lists.
- 16 injected defects, all caught. The first pass missed one (the talk route barred for the wrong
  reason), now pinned.
- Browser:
  - a griefer trampled three of Senstrand's fields while eight villagers watched;
  - a reporter filed "Someone is trampling every field on the green side";
  - someone else was turned away from `/moderation`;
  - the moderator saw the report with the griefer's marks, deeds and three wrongs, previewed, undid
    (three marks healed, deeds forgotten) and barred for a week;
  - the griefer's next trample came back 403 `barred`.

**Not done.** See ⚑56.

## C68 — the world's screen, simplified: one HUD, one palette, a lighter phone

Feature 20 of the twenty, first half. What was promised: the phone, performance, and Turkish. The
owner asked for more on the way: "the interface should be simpler; the landing's colours are
mismatched, it goes from green to purple; and in the world there is an information card everywhere,
it is not playable, and the cards are very AI slop. Add taste. Keep everything needed, but simplify."

**What was on screen on arriving in a village** (screenshots before, at 1440×900 and on an iPhone 13):

- the meter's banner top centre: a header, a badge, a dashed rule and the line
  `demo values · ml_forward_failed`;
- the frame readout under it: fps, triangles and calls, in development, always;
- the village news card top left;
- the place card bottom left: the name, the cell's code, "Report something here", two lines of keys;
- the sound pill and "Back to the planet" top right, and under them the minimap with a globe and
  coordinates;
- on a phone, the touch controls' third round button, labelled with a backtick.

On a phone the meter, the readout, the place card and the minimap covered the top half of the screen.

**What is there now** (`components/world/WorldHud.tsx`):

- **top left, on the world rather than in a box**: the place's name, which steps back to 60% after
  six seconds; under it the meter, now a small chip of eight dots and a thin line; under that, the
  village's news, two or three lines (one on a phone);
- **top right**: three buttons, the map, the menu, and "‹ Planet";
- **the menu**: sound (M), how your echo sees you (Y), what is being measured (`), controls, report
  something here, the language, and the cell's code at the foot;
- **the controls**: said once, on a first visit, after the consent question, for nine seconds; again
  from the menu;
- **the map**: folded until asked for, and the choice kept.

Nothing that was reachable is unreachable: every key still works, and everything a key does has a
line in the menu for a thumb.

**The meter says less, and in plain words** (`recognitionReading.ts` `headline`). Its words are on
hover or a tap. "demo values · ml_forward_failed" became "your echo cannot hear you just now"; the
reason is the inspector's to show, as it already did beside the posterior. The mirror does the same.
The measured sentence is unchanged ("98% sure · names 2 of 8 · 25+ windows"); its states, its
numbers and the rule that only one state has a percentage are what the tests pin, and they hold.

**One register for everything over the world** (`globals.css`):

- `.hud-pop` is the one surface for the menu, popovers, the consent card, the report form, the pack,
  the talk panel, the mirror and the echo's report;
- `.hud-btn` is the one button;
- `.hud-shadow` is for text set on the world.

The pixel face is gone from the world's chrome: serif for names and titles, sans for everything
read. Keycaps are small outlined marks. The talk panel's privacy paragraph is one line ("Not
stored, and not read into your echo. How this works"); every promise it made is behind the link,
word for word. The consent card makes the same three promises in fewer words.

**The palette.**

- The theme gained `ink-deep`, `echo-soft`, `ember` and `danger`.
- 25 files' green and stray hexes (#16241f, #e2edc8, #101c19, #c4d5b3…) now map to them.
- The landing's hero lost its green gradient and stands on the page's own ink.
- The globe clears to that ink.
- "learns you." is set in the echo's violet.
- The lower sections set sentences and form fields in sans, keeping pixel for headings.

**The frame readout** is drawn only when the URL asks (`?debug=render`, `?debug=layers`, in any build).
Development still measures and writes the `data-world-*` attributes the browser tests read.

**A lighter phone** (`terrainChunks.ts`). On a coarse pointer the shadow map is 1024 on a side, not
2048: a quarter of the texels, nothing else changed. Plain PCF was tried as well and dropped: it drew
stair-stepped shadows across a house wall at 390 px; the soft filter hides the coarser texel. The pixel
ratio cap and multisampling were already lean (C23).

**Found on the way.**

- **The entrance animation undid the centring.** `hud-in` animated `transform`, which replaced
  Tailwind's `-translate-x-1/2` on every centred element, so the controls line sat off to the right.
  It animates `translate` now, and a test reads the keyframes.
- **The dev server had not seen the new colours.** A Tailwind config change needs a restart. The
  first screenshots had no `ink-deep`, which is why the meter's dots vanished against a bright sky.
  Re-shot after a restart.
- **A test stubs `window` without `matchMedia`.** The pointer check now asks whether it exists.

**Measured.**

- `worldHud.test.mts`, 4 tests:
  - arriving: name, mark, three buttons, and no menu, hint, news box, open map or readout;
  - the three names for land;
  - every old affordance is a menu line;
  - the keyframes.
- `renderDebug.test.mts` +1 (the readout only when asked).
- `recognitionMeter.test.mts` +1 and one changed (the plain offline line, no route code).
- `scatterSplit.test.mts` +1 (the shadow pad still covers a phone texel).
- 17 injected defects across C68 and C69, all caught.
- Web 449/449. Planet 313 plus the known flaky lattice timing test. Typecheck clean.
- Browser specs:
  - against my own server: minimap, touch, recognitionMeter, consentRevoke, stations, renderDebug and
    smoke, 17/17;
  - the minimap spec now opens the map, and the touch spec opens the menu for the inspector.
- Screenshots before and after, desktop and phone, in English and Turkish.

**Not done.** See ⚑57.

## C69 — the world's chrome in Turkish

Feature 20, second half.

**What** (`lib/i18n.ts`). English and Turkish for everything the page itself says:

- the HUD and the menu, the consent card and the controls;
- the meter's words; Turkish sets the sign first: "%98 emin";
- the prompts beside a thing, the pack line and panel, and the report form;
- the echo's "while you were away" line;
- the talk panel's chrome;
- the build and failure line;
- the three gathering beats, and the news's times ("yaklaşık 20 dakika sonra", "yarın").

Every verb a thing offers, every recipe and every house stage has a Turkish label. The labels are
keyed by their English text, because one verb id names different acts on different things (`play`
is a snowball, a pebble and a dog). A test walks the registry and fails on any missing; it found
five on the first run.

**Which language.** The person's choice, from the menu, kept in this browser. Before any choice, the
browser's first language if it is Turkish, else English. The server renders English and the page
switches on the client, so hydration never disagrees. The document's `lang` follows.

**The villagers.** Their prompt already says "answer in the language the stranger writes in", so a
stranger who writes Turkish is answered in Turkish. Nothing changed there.

**Measured.**

- `i18n.test.mts`, 3 tests: verb coverage, detection, filling.
- The Turkish meter line is in `recognitionMeter.test.mts`.
- Browser:
  - with `tr-TR`, the parcel opened in Turkish: consent card, "‹ Gezegen", menu;
  - the language toggle switched in place.

**Not done.** See ⚑58.

## C70 — two defects only a real Postgres showed, and a gate for them

0018–0031 had never run on a real Postgres. The owner wanted them in one SQL file for the Supabase
editor, so a combined file was built: every migration byte for byte, its `schema_migrations` row
with the runner's checksum, and all of it in one transaction. It was dry-run first on a throwaway
Postgres 16 with pgvector, brought to 0017 by the runner:

- the schema came out identical to the runner's (pg_dump diff);
- the ledger rows were identical, and the runner reported 0 pending with no drift;
- a second run refused and changed nothing;
- with a failure injected half-way, nothing was left behind.

The owner then applied it to Supabase. The dry run showed two defects that every test had missed.
The tests run on the in-process store, which enforces no check and builds no index.

1. **A mark made today could not be healed today.**
   - 0020 has `check (until_day > day)` on `world_effects`.
   - C67's undo heals a mark by setting `until_day` to today. For a mark made today that is
     `until_day = day`, and Postgres refused it: `violates check constraint "world_effects_check"`.
   - The newest marks, which an undo is most often for, would have stayed for their whole term.
   - Every read already shows a mark only while `until_day > day`, so the check is now
     `until_day >= day`.
   - Marks are still written with at least a day to run: the act route records an effect only when
     `lastsDays > 0`. The one zero (the boat taken) is never stored.
2. **The newest-first index 0023 asked for was never built.**
   - 0023's `create index if not exists villager_memories_subject_idx … (subject, updated_at desc)`
     reused the name 0019 had given a `(subject)` index.
   - `if not exists` checks the name and nothing else, so Postgres skipped it with a notice.
   - On 60,000 memories, `metBy` was a sort over a bitmap scan. With 0032's
     `villager_memories_subject_recent_idx` it reads the index in order, with no sort.

**0032** (`db/migrations/0032_heal_today_and_recent_index.sql`) fixes both, forward-only: the check
is replaced by name, and the index is built under its own name; 0019's index stays. It is re-runnable
(run twice, exit 0). The owner applies it with a one-file SQL, like the first.

**So it does not happen again.**

- **A CI gate** (`gate — the schema takes what the code writes`), in the gates job after the RLS gate,
  on the schema `db:migrate:apply` just built:
  - it inserts a same-day-healed mark, rolled back;
  - it requires a `(subject, updated_at desc)` index on `villager_memories`.
  - Run against a database at 0031 it is red on both counts; at 0032 it is green, whether 0032 went
    in by the runner or by the one-file SQL.
- **`apps/web/tests/migrations.test.mts`** reads `db/migrations` as text and pins three things:
  - no index name is declared twice with different definitions. The 0019/0023 clash is listed, with
    what superseded it;
  - the newest-first index is built under a name of its own;
  - the last word on `world_effects`' days allows `until_day = day`.
  - Without 0032 all three are red.

**Measured.**

- Web 452/452.
- Things that went right that day: 50 index statements in the folder; one other name is declared
  twice (`world_effects_subject_idx`, 0020 and 0031), identically, which is harmless. Every column the
  Supabase store reads and writes exists. Every `check (… in (…))` list matches the union the code
  writes (change kinds, effect kinds, deed readings).

**Not done.** See ⚑59.

## C71 — two echoes meeting while their people are away

What the owner asked for, after asking what would be the most "wow" and most absurd thing an
investor could see: your echo and a friend's echo meet in a village while you are both away. They
talk in your own voices, the village sees them, and each of you is shown the scene when you come
back.

**Who.** Only two people who have both said yes (`/api/echo/pair`). One makes a code: single use, a
day long, with the name the other knows them by. The other types it in with theirs. Either can stop
it. Nobody's echo meets a stranger's.

**When.** There is still no worker, as with the outings (C64). An absence is found when someone comes
back.

- **Planned on return.** When someone comes back (`/api/echo/away`, `back`), a meeting is planned for
  each pair whose two absences overlap by an absence's length (30 minutes).
  - It is planned before the return is recorded, so two people coming back in the same moment still
    find each other away.
  - Its id is the pair plus the overlap's start, which both compute alike, and it is written only if
    nobody has written it.
  - Planning calls no model.
- **Filled afterwards.** The page then asks `/api/echo/meet`, and the meeting is filled.
  - A fill is taken by exactly one caller, and one that died is taken over after two minutes.
  - One meeting per pair per outing gap (three hours).
- **Where.** On the green of a village one of them was last in, at a daytime hour inside the overlap.

**What is said.** Up to six lines, taking turns, each its own echo's.

- **The engine writes them.** Each line comes from `/agent/turn`, from that person's posterior and
  past, and goes through that person's gate.
- **The same buckets as the outings** (a first greeting, then small talk), so trust earned with
  villagers holds here, and an answer here trains what the echo may say there.
- **What each echo is told:**
  - where and when;
  - whom it has run into;
  - what the village is talking about that day;
  - what has been said so far.
- **What each echo is never told:** any villager memory, deed or conversation of either person. A
  test seeds both and checks every context sent to the engine.
- **Nothing it says** changes anything or is measured.

**The gate is kept, and that decides what a meeting is.**

- **Said aloud.** A line its gate lets through is said in the village. The villagers nearby see the
  two talk, and may mention it later to either person, with what was said aloud
  (`strangerNotes` → `seenTalking`).
- **Held back.** A line the gate holds back is only what that echo would have said. Its own person
  sees it, marked. **The friend never sees it.** The gate holds a line back so that nobody is
  misrepresented by it, and the person it would mislead most is the friend it was meant for. So the
  friend sees "held something back", not the words. The other echo still answers the draft, so the
  conversation runs on.
- **Untrained echoes rehearse.** Two echoes nobody has trained hold back every line. Their first
  meeting is a rehearsal, seen by no villager, and each person sees their own half of it. Each person's
  answers are what lets the next meeting be said.

**Answers and voices** (`/api/echo/meet`).

- **Answers.** Each person answers only their own echo's lines, once. The answer reaches the engine
  with the confidence the gate had then, and trains that person's own bucket. Each side's answers and
  read mark have their own column, so two people answering at once lose nothing.
- **Voices.** A line can be heard in its speaker's own voice. That is the owner's (C62), or anyone's
  bound in `ECHO_VOICES` (`subject=voiceId,…`). Only the two people in the meeting can hear it; only
  their own lines or lines said aloud; and only the stored words, so nobody can make another person's
  voice say anything. Every bound voice is kept out of the villagers' pool. With no voice, the page
  speaks in two different browser voices.

**On the page.**

- **The menu** gains "Let a friend's echo meet yours".
- **On return**, a line says the echo met the friend's.
- **In the world.** If the meeting was here, the two bodies stand faint on the green, yours cool and
  your friend's warm, turned to each other (`echoMeetingLayer`). Walk up and they say it again, a
  bubble over whoever speaks, while the voices play. Then the account opens with "That's me / Not me"
  under your own lines.
- **In Turkish** as well (C69). Turkish strings use "ile" rather than inflecting a name the page
  cannot predict.

**Kept** (migration 0033): `echo_invites`, `echo_pairs` (one per two people, whichever asked) and
`echo_meetings`, all RLS-on with no policies.

- An erasure takes the person's codes and pairs, and every meeting their echo was in, on either side.
- Meetings and codes are raw, swept at 90 days.

**Found on the way.**

- **The friend's held-back words** would have been shown to them, defeating the gate. Found in
  design, before any code shipped.
- **Two returns in the same moment** each recorded themselves before planning, so each saw the other
  back and neither planned. Fixed by planning first, with an id from the overlap.
- **Answers raced** when written as one row. They now have a column per person.
- **An import cycle** (outings → villagers' notes → meetings → outings) would have read a constant
  half-initialised. The pure parts moved to `meetingWords.ts`.
- **Mutation testing found a redundant check:** "the other is away" is implied by the overlap. It
  also found an untested case: an absence that ended earlier. The check is gone; the case is tested.
- **The bubbles sat 1.6× too high** (`tileM` instead of `tileM / 1.6`), seen in the browser check.
- **The villagers' name plate** kept C68's last green (an inline style). It is ink now.

**Measured.**

- `echoMeeting.test.mts`, 16 tests:
  - pairing and its refusals;
  - planning, including no pair, the other here, a pause, the gap, an ended absence, two returns at
    once through the planner and through the route;
  - filling: turns, gates, buckets, answered drafts, witnesses equal to `witnessesOf`, a rehearsal
    seen by nobody, the privacy of the contexts, take-once, stale takeover, no engine;
  - showing, answers, voices, witnesses' words, erasure.
- 32 injected defects, all caught.
- Web 468/468. Typecheck clean.
- **Real engine** (`services/ml` local with its Anthropic key, two test identities):
  - Artun was given a sociable past and a trained gate; Deniz a quiet past and a fresh gate.
  - Artun's echo spoke aloud ("been too busy running around the market making friends with
    everyone"). Deniz's held back every line ("Been sitting by the water mostly, watching things").
  - Twelve villagers saw it. The fill took 21 s.
- **Browser**, as both people:
  - the two bodies on the green with bubbles as they spoke;
  - Artun's account showing "Deniz's echo held something back" three times;
  - Deniz's account showing their own three drafts with "I'd have said that" under each.
- **Postgres 16:** 0033 by the runner and by the one-file SQL gave identical schemas. Every table has
  RLS. A pair is unique either way round. A claim returns the meeting once, and a fill is taken once.

**Not done.** See ⚑60.

## C72 — five minutes to you

What the owner asked for next: the most wow, absurd, investor-pleasing thing. The answer was the
investor as the protagonist. They walk the world for five minutes, read three sentences aloud, and
their echo meets the owner's on the green, in their own voice. Then everything is erased with one
button.

**Off unless switched on.** The demo needs three settings: `ECHO_DEMO=1`, `ECHO_DEMO_HOST` (the
owner's subject, as the mirror shows it under "Your id here") and `ECHO_DEMO_HOST_NAME`.
`ECHO_DEMO_CELL` is optional and defaults to Senstrand. Without all three there is no `/you` page and
every `/api/demo` call answers 404, so no ordinary visitor reaches it. It runs on the owner's laptop
or on any deployment with the settings, and nowhere else.

**A visit** (`/you`, `components/demo`, `lib/demo.ts`, `/api/demo`).

- **The first screen** asks, in plain words:
  - whether the world may learn from how they move for these five minutes (that is the visit);
  - separately and unticked, whether their voice may be copied from three sentences, to speak only
    their own echo's lines, here, for a day.
- **A fresh person.** Every visitor gets a new identity; nobody's is carried over from the last
  visitor on that machine.
- **The world.** Then comes the world itself, at Senstrand, with:
  - a clock;
  - the director at a demo's pace, for this visitor only: one encounter every 40 s instead of every
    20 minutes, up to six (`mayStage` takes the gap);
  - their voice after the first minute, if they said yes;
  - after two minutes, "Let my echo meet Artun's", which happens by itself at five.
- **The meeting is C71's own,** with no absence to wait for. The host said yes by being set as host.
  - It is made on the spot and handed to the meeting component, which puts the two on the green and
    offers "Take me there".
  - A five-minute echo has earned nothing, so its lines are what it would have said, and the visitor
    hears them in their own voice.
  - The owner's echo, trained, speaks aloud.
- **The end.** "That was you, five minutes in", and one button to erase everything now.

**Their voice: only with a yes, and for a day.**

- **The clone.** The recording is sent to ElevenLabs (instant voice cloning) only with
  `x-voice-consent: yes`, from a real recording of at least 8 KB.
- **Where it speaks.** It speaks only that person's echo's lines, for them and the host. It is found
  by `personVoice` (the C62/C71 bindings first, then a visit's voice in its day). Every caller that
  spoke the owner's voice now asks `personVoice`.
- **A second reading** deletes the first voice before the new one exists.
- **Lifetime.** It is deleted at ElevenLabs within a day by a sweep that runs on every demo request
  and on the daily cron. On erase it is deleted at once, and the erasure fails if it would not go.

**And the rest of the visit, within a day too.**

- **One erasure path.** Erasure goes through `/api/account/delete`, called as the visitor with a
  token the server signs. The migrations README asks for one erasure path, and this is that path.
- **The visit row is the mark that an erasure is still owed.** It is removed last, and only when
  everything else is gone. Otherwise it stays, and the sweep comes back for it.
- **The page's erase** is the demo's own (the voice, at once) followed by the account erasure. If not
  everything could be erased, it says so and offers to try again.
- **Local erasure is real.** The in-process store gained `forgetSubject`, so erasing on a laptop with
  `VILLAGE_STORE=memory` erases there too. The account route calls it as well.

**Found on the way.**

- **The first erase design took the mark with it.** A half-finished erasure (the engine down, say)
  would have been forgotten, and "erased within a day" would have been false. The visit is now the
  last thing deleted, and a test proves the sweep finishes a half-done erasure a day later.
- **A click before hydration did nothing.** The intro is server-rendered. It now says when it is
  live, and Begin waits for it.
- **The recorder stopped at 15 s.** It now takes a limit, and the voice step uses 30 s.

**Measured.**

- `demo.test.mts`, 11 tests:
  - off without the switch or a host;
  - a visit, its pair, the host refused as a visitor, a fresh name cleaned;
  - the meeting: too soon, then made once, the host speaking and the visitor's lines held;
  - the voice: no yes means nothing sent; bad types and clicks refused; replaced cleanly;
    `voice/self` says it is theirs;
  - the sweep: due voices deleted once;
  - erasure: a voice that would not go keeps the mark; the full erase takes it all, from both sides;
    a half-done erasure is finished by the sweep; the demo erase takes only the voice;
  - visits erased after a day;
  - the director's demo pace for visitors only.
- 29 injected defects: 28 caught, and one equivalent (a shortcut the claim already covers).
- Web 479/479. Planet 313, plus the known flaky timing test.
- **A real run**, in a browser with a microphone fed a recording (macOS `say`), against the local
  engine with its key and a host trained the way a person trains one:
  - the world at 7–9 s;
  - the voice card at 64 s;
  - a real ElevenLabs clone at 78 s;
  - the meeting at 105 s, with the host speaking ("Hey Deniz! What're you doing out here in
    Senstrand?") and the visitor's would-be lines played in the cloned voice;
  - then erase.
  - Afterwards ElevenLabs listed one cloned voice, the owner's, as before.
  - The account erasure honestly said not everything was erased: the owner's Supabase lacks 0033 and
    0034, so those six table deletes returned 404.
- **Postgres 16:** 0034 by the runner and by the one-file SQL gave identical schemas. Every table has
  RLS. The sweep's query returns exactly the voices past their day.

**Not done.** See ⚑61.

## C73 — the echo hears only what it measured

**How it was found.** The owner tried the echo on themselves first, 2026-10-28. They used a fresh
identity and played for ten minutes, with their own eight-axis rating sealed beforehand (SHA-256
98ed3026…).
- The echo saw 60 walking windows and 3 acts. It sat within ±0.16 of the prior on every axis but pace,
  while the meter said 98%.
- Its profile correlation with the owner's rating was −0.14. On the five axes that can tell knowing
  from not knowing it did worse than the prior: mean error 0.53 against 0.47.
- It was indistinguishable from an echo built from anyone's walk, at a mean difference of 0.06.

Replaying the trial with the engine's own code found two defects.

**1. What was not measured counted as average.**
- `featurize_raw` fills all 66 features, and one nobody measured comes out as 0. The update
  conditioned on all of them. A walking window, which measures two things, also "measured" the other
  64 as average.
- Sixty windows put every axis at sd 0.141: as sure of warmth as of pace. After that, an approach act
  moved warmth by +0.07. This is the root of ⚑51's walking bias and of the meter's "97% after 12 s".
- **The fix.** `persona.observed_mask(text, telemetry)` marks what was measured:
  - the text block only when there is text;
  - a telemetry feature only when its key arrived and is not None.

  `observe` then conditions on the same model's marginal over those features: their rows of Wᵀ, their
  block of Ψ.
- **What follows from it:**
  - `has_latency`, the old presence flag, is never a measurement on its own, since presence is the
    mask now.
  - A behavior that measured nothing is no update. It is still recorded in the behavior index, and
    the version does not advance.
  - Without text the embedding is not computed, which removes one embed call per walking window.

**2. Our words were read as theirs.**
- `/observe/behavioral` passed the cue's name (`approach_distant_lone`) as the text, and `/observe`
  passed the web's sentence about a choice. Since L3, nothing the engine receives as text is the
  person's own words.
- W reads intellect almost entirely from mean word length (loading 0.99). Three identical approach
  acts gave intellect −0.22 with no text and +0.85 with that name.
- The trial's three acts made its context bucket "calm, formal, cerebral, reserved": r = −0.85 with
  the owner's rating.
- **The fix.** Both endpoints update the persona from the telemetry alone. The name and the sentence
  still go to the behavior index, where retrieval reads them.

**Approval.** C7 stands. The owner approved exactly these two changes on 2026-10-28.

**Measured, the same 60 windows from the prior:**

| | Before | After |
|---|---|---|
| sd after the walk | 0.14 on every axis | openness 0.58, energy 0.73, affect 0.81, warmth 0.95, the rest ≥ 0.98 |
| Meter certainty | 98% | 21% |
| Warmth after one approach act | +0.07 | +0.73 |

**What it exposed: ⚑62.**
- Walking now pushes the mean too far: openness +0.88, energy +1.00. The false average used to hide
  this.
- Some cues move nothing, because they only ever moved through their names:
  - `take_marked_path`;
  - `conform_custom` and `travel_near` (⚑23);
  - E1 `first_contact`.

  The flow-0, flow-3 and travel walkthroughs now pin them silent. The race test's event carries its
  decision latency, since it counts updates.

**Tests.** `services/ml/tests/test_observed_only.py` has 8 tests:
- the mask is what arrived;
- measuring nothing is no update;
- an absent key is not average, while an explicit 0 is a measurement;
- a walk sharpens only what it measures;
- after a walk, an act still moves the echo;
- the cue's name is not read, for the pooled posterior and the bucket;
- our sentence about a choice is not their style;
- an event that measures nothing is recorded but is no update.

Undoing each part of the fix, eight mutations in all, fails at least one of them. The engine passes
212/212; `brs_eval` and `individuation_eval` pass.

## C74 — a session's walk is one measurement

**Why.** C73 stopped counting what a walk does not see as average, and that showed what the false
average had hidden (⚑62).
- **What happened.** Sixty walking windows from a fresh echo gave openness +0.88, energy +1.00 and
  warmth −0.45.
- **First cause: the synthetic W.** It loads the two walking features almost alike, with a small Ψ, so
  the model explains their small difference by inflating energy, an axis neither loads much.
- **Second cause: independent windows.** Each window counted as an independent measurement. A
  session's walking is one way of walking, measured sixty times.

**What changed** (owner's approval under C7, 2026-11-02):
- **The weight.** `persona.observe(..., weight)` takes how much of one measurement a behavior is,
  between 0 and 1, and its noise becomes Ψ / weight. N updates at weight 1/N carry what one update
  carries, on the learned path and on the heuristic one. Any other weight raises an error.
- **The session rule.** `/telemetry` gives a walking window `1/HYPER.walk_windows_per_measurement`
  (60) of a measurement, and a session's walking stops at one (`app._walk_share`). The count lives in
  `UserState.walk_session_at` and `walk_session_windows`, in memory like `locomotion`.
- **Session boundaries.** A session ends after `HYPER.walk_session_gap_s` (30 minutes) without a
  walking window. The 60 is what ten minutes of walking sent in the first self-trial.
- **What still counts in full.** Acts, choices and every other telemetry signal keep weight 1. A
  window that measured neither walking feature spends nothing.

**Measured through the engine, the same walk:**
- 60, 150 and 400 windows in one session all give openness +0.29, affect +0.15, warmth −0.11 and
  energy +0.04.
- Openness sd is 0.82 and the meter reads 7%.
- An approach act after the walk still moves warmth by more than 0.3.

**Tests.** `services/ml/tests/test_walk_session.py` has 9 tests:
- N windows at 1/N carry what one carries;
- a weight outside (0, 1] is refused;
- a session's walk stops at one measurement, while every window is still recorded;
- a pause starts a new session;
- a whole day of walking makes nobody open and energetic;
- an act after the walk still counts in full;
- the weight holds without a learned model too;
- other signals count in full;
- a window that measured nothing spends nothing.

Undoing each part of the change, eight mutations in all, fails at least one of them. The engine
passes 221/221; `brs_eval` and `individuation_eval` pass.

**What it leaves: ⚑63.**
- The session lives in memory.
- A session is a pause, not a visit.
- A session's first ten minutes speak for it, and the 60 comes from one trial.
- Sessions still add up, so the real fix stays re-fitting W on real people.

## C75 — the pilot village

What the owner asked for: integrate six classic paradigms into the world and build a pilot place to
put all their friends into. They also said it should not be "only money": the stakes must be real, but
the world's own. Their friends are the participants, unpaid, and there is no academic partner yet: the
owner wants to arrive at one with something in hand.

**Off unless switched on.**
- The pilot needs `ECHO_PILOT=1` and `ECHO_PILOT_CODE`, the code the owner gives their friends, at
  least four characters.
- `ECHO_PILOT_CELL` picks the village; Senstrand by default, by the sea.
- `ECHO_PILOT_ADMIN` (at least twelve characters) opens the export.
- Without the first two there is no `/pilot` page, and `/api/pilot` answers 404.

**The six.** A classic paradigm each, as something that happens to you (`director.ts`,
`affordances.ts`, `pilot.ts` in `@echo/planet`):

| Situation | Paradigm | What you can do | Read by the engine as |
|---|---|---|---|
| A thin stranger by the path, looking at your bread | Dictator game | Give 1, 2 or all 3 loaves; walking past gives none | F7 `give_gift`, `amount` a third, two thirds or all |
| Someone at the water with nets and no boat | Trust game | Lend your raft, or say no | G16 `lend_raft` / `keep_raft`, **unrouted** |
| A fisher with a basket and a bet on the tide | Risk, mean held at 2 fish | Two fish sure; three or one; four or none | F3 `tide_wager`, `variance` 0, 0.25, 1 |
| A farmer's child holding out seed | Delay discounting | A handful of grain now, or plant it for three tomorrow | F1 `eat_now` / `plant_seed` |
| An overgrown path into the trees | Exploration | Follow it, or keep to the way | I3 `enter_unmarked` |
| A traveller alone by a small fire | Approaching a stranger | Go and say hello, or walk on | G1 `initiate`, approach |

- **No money.** Every stake is the world's:
  - bread you will want on the water;
  - a raft you will not have while it is lent, and that one time in four does not come back;
  - fish that land in the pack;
  - a crop that is there a day later;
  - and a village your friends share.
- **The engine reads five of the six** by routes ingest.py already has, so there is no engine change
  (C7). Trust has no route and no W direction. It is recorded, moves nothing, and says so: cue-catalog
  gains G16. G16 rather than an F1x or H1x line because ingest reads cues by prefix: F10–F13 would
  be read as F1 (save), and H10 onwards as H1 (queue) (⚑64).
- **An unrouted act carries no distance.** `acts.ts` and the director's pass emission add one only
  for a route that reads it, so the G branch cannot take a lent raft for an approach.

**A visit.**
- **Joining comes first** (`components/pilot/PilotFlow.tsx`). Before anything, the friend gives:
  - a research consent of its own;
  - the group's code;
  - a nickname the group knows;
  - where they place themselves on the eight axes (1–7);
  - what they say they would do in each of the six, before they meet any. These are the words to
    set against the actions.
- **A fresh identity.** A first join starts a new person in that browser; a returning friend is
  recognised by the same browser.
- **Two visits of 25 minutes**, the second at least 20 hours after the first began. That is the retest,
  and it is when the seed is up. Each visit starts with the pack topped up to three loaves and a raft.
- **In the world** (`ParcelCanvas` `pilot`):
  - the director runs at the pilot's pace;
  - a clock and "End visit" sit at the top centre;
  - one line says to walk the village and the shore, and that what you do is up to you;
  - nothing shows how the echo reads you while you play: no meter, mirror, inspector or meetings.
- **The director in a visit** (`pilotAsk`):
  - the six come one at a time, in an order fixed per person and visit (`pilotOrder`, counterbalanced
    across a group);
  - the first comes 20 s after arriving, and each next 30 s after the last was answered or gone;
  - they are set 10–22 m away on land and 14–40 m at the shore;
  - one left unmet for 4 minutes is gone, marked `unmet`;
  - bread and a raft must be in the pack for the two that ask for them, and the shore two wait for a
    shore;
  - no engine is asked;
  - the world's own director never sets the six out, and the six never hold it up.
- **The people are people.** They use the world's own body, sit on a log or a stone, and carry a
  basket, nets or a fire. One standing turns to you as you come near; one sitting turns their head.
- **Afterwards** the world says, in your language, if a lent raft came back. A planted seed is
  settled when you next look, a day on.
- **After a visit**, each friend places the others they know: how well they know them (0–3), then the
  eight axes. Rating someone they do not know at all is refused.

**The record.**
- The six as set out and answered are in `player_stagings`, the events in `behavioral_events`, and
  the people and ratings in the new `pilot_people` and `pilot_ratings` (migration 0035, which also
  adds the six to the stagings check).
- `GET /api/pilot?op=export` with `x-pilot-admin` returns everything for the analysis, including each
  echo as the engine holds it then.
- The one erasure takes the person and every rating either way. The pilot tables are not swept by
  retention.

**Tests.**
- `packages/planet/tests/pilot.test.ts` (7):
  - the catalogue;
  - the routes;
  - the dictator's thirds;
  - the tide's held mean;
  - the raft's three in four;
  - the counterbalanced order;
  - the nearer rings.
- `apps/web/tests/pilot.test.mts` (13):
  - off unless on;
  - joining;
  - two visits and the top-up;
  - the order, pace, unmet and no engine;
  - the world's director never sets out the six;
  - spending from the pack;
  - the tide's payout and a full pack;
  - the raft and the crop settled once;
  - no distance on an unrouted act;
  - ratings;
  - the export;
  - the erasure;
  - the Turkish.

Breaking the code in 15 places, each fails a test.

**Checks.** Web 492/492, planet 321 passing with none failing, engine 221/221. All migrations
0001–0035 were applied on a local Postgres 16; the one-file `apply_0035.sql` applies on a 0034
database and records the runner's checksum.

**In a browser** (headless, Turkish, desktop and phone):
- the flow from the first screen to the world;
- the child with the seed, 20 m away;
- walked up to it;
- ending the visit;
- the friends page.

## C76 — friends guess what friends would do

What the owner asked for: a validation fit for a paper, built from what the pilot already has, with
positive findings rather than a list of what could not be found. A study of who knows a person best
needs a third witness beside the person's own words and the world. In the self–other knowledge
literature (Vazire 2010) that witness is the person's friends.

**What a rating asks now.**
- After the axes, a rating asks "what would {name} do?" for each of the six:
  - the same questions as the person's own, by the friend's nickname (`pilot.fq*`);
  - in Turkish the name stays unsuffixed: "Üç ekmeği var… {name} kaç ekmek verir?".
- "No idea" is allowed.
- Someone the rater does not know (0) is never guessed at: `validRating` refuses a guess with
  `know: 0`, as it refuses axes.
- The guess has the shape of the person's own (`PilotStated`). It is stored in
  `pilot_ratings.predicted` (jsonb, migration 0036), and null where there is no guess.

**The record.** The export carries the guess with each rating. The erasure is unchanged: it takes the
person's ratings either way, guesses included.

**Migration.**
- `0036_pilot_predictions.sql` adds the column.
- `~/Desktop/apply_0036.sql` is the one-file form, with the runner's checksum a49a1a79….
  - It refuses if 0036 is recorded already, and if 0035 is not.
  - Dry run on a local Postgres 16 brought to 0035 by the runner: it applies, the runner then reports
    0 pending and no drift, a second run refuses, and run against 0034 it refuses and records nothing.
- The supabase store writes and reads the column. **Ratings fail to save on a database without 0036**:
  apply 0035 and 0036 before the pilot.

**Tests.** `apps/web/tests/pilot.test.mts`, ratings:
- a guess at someone not known is refused;
- a malformed guess is refused;
- a guess is stored and read back whole.

## C77 — who knows you best: the pilot's analysis, and a second layer for the echo

What the owner asked for: about eight hours of autonomous work while they slept. They wanted
something creative and paper-worthy, a step closer to the paper, every part of it tested.

The pilot (C75, C76) collects three witnesses to each choice: the person's own words, their friends'
guesses, and the world. This decision is everything that turns those into a study:
- the analysis;
- what it found about echoes;
- a simulation built to published ranges;
- power;
- a report;
- a paper draft and a pre-registration.

It is all research code. **services/ml is not touched (C7).** The engine is used as a library: its
own endpoints in-process for real data, and the same library calls for simulation, held to each other
bit for bit.

**Where.**
- `research/pilot/` (Python, run with the engine's virtualenv):
  - `analyze.py`: an export, or `--simulate`;
  - `power.py`, `study.py`, `sensitivity.py`;
  - the package `echo_pilot/`;
  - `tests/`.
- `research/paper/`:
  - `draft.template.md` and `preregistration.template.md`;
  - `build.py`, which fills every number from the runs' JSON (so `draft.md` is never edited by hand);
  - `page.py`, which typesets the draft.
- The runs the draft rests on are kept: `runs/power.json`, `runs/study-16.json`, `runs/sensitivity.json`.

**The question.** Each choice is predicted by eight witnesses:

| Witness | What it is |
|---|---|
| self | the person's own words |
| friends | the median of their friends' guesses |
| echo | the engine as built |
| echo_axes | one layer, fitted on the group |
| echo_2l | two layers |
| traits | a questionnaire twin: the rated axes through the fitted model |
| twin | ridge regression on the person's other choices |
| together | the median of self, friends and echo_2l |

They are asked in two settings:
- **again**: the second visit predicted from the first;
- **elsewhere**: a paradigm never seen, on either visit.

**Scoring.**
- Skill is 1 − MAE/MAE_bar. The bar is everyone else's median choice. A silent witness is scored as
  the bar.
- The curve gives the echoes' skill after the first t minutes of the first visit.
- In simulation, two oracles mark the ceilings: the person's traits known exactly, and the person
  known exactly.

**The finding: a second layer.** A persona model with one layer, traits plus noise, has nowhere to
keep what is steady about a person's choices but unexplained by traits: personality psychology's
nuances, a latent state–trait model's specific variance. So it under-reacts to what it sees. It
catches up only by bending the person's traits to fit one kind of choice, which moves every other
prediction too.

The two-layer echo adds one person-specific number per feature to the state, [z; u], under the
engine's own Kalman step (Joseph form). With τ = 0 it is exactly one layer, so the ablation is exact.

It is fitted on everyone but the person predicted, by variance components:
- the day's noise, from how far a person's two visits differ;
- the steady part, from how far people differ beyond that;
- the traits' share, from what self- and friends' ratings predict of people's means out of sample
  (leave-one-out ridge, its direction scaled to that share).

**Closed forms** (`theory.py`, held to a Monte Carlo of the model):

| Predictor | Skill (1 − MSE/var) |
|---|---|
| Traits known exactly | h² |
| Copying the last choice | 2ρ − 1 |
| Two layers after n looks | nρ²/(nρ + ε) |
| One layer after n looks | 2cρ − c²(ρ + ε/n), with c = h²/(h² + (ν + ε)/n) |

Two consequences follow:
- One look beats perfect trait knowledge whenever ρ² > h².
- A person's retest agreement is a yardstick, not a ceiling. Simile's normalised accuracy can pass
  100% in principle.

**Simulation, 200 groups of 16** (medians [middle half]):

| Witness | again | elsewhere |
|---|---|---|
| two layers | +.29 [.17, .41] | +.00 |
| pooled | +.33 | |
| own words | +.26 | +.25 |
| friends | +.25 | +.24 |
| one layer | +.04 | +.00 |
| traits known exactly | +.21 | |
| engine as built | −.05 | −.19 |
| own other visit | +.34 | |
| person known exactly | +.57 | |

- In *again*, the two-layer echo reaches the friends after a median of 7 minutes of play, and does
  so within the visit in 68% of groups.
- In *elsewhere*, nobody beats the person's own words and their friends.

**Power** (200 groups per size, one-sided sign-flip):
- The central test, two layers > one, has .58 at 16 people, .66 at 20 and .81 at 40.
- The echo against the bar has .63 at 16.
- Echo against friends sits near .1 to .2 at every size: it is an estimate, not a test.
- A circle of friends is a pilot in the proper sense. The confirmatory study needs about 40.

Two variants were tried and set aside; both are reported:
- RPS scoring gives the central test less power (.35 against .57), because at pilot size the two-layer
  echo's probabilities are not yet calibrated.
- Predicting each visit from the other gives little more (.57 to .60), because both directions rest
  on the same pairs.

**No witness sees what it predicts.** The tests change, to the last float:
- a person's second visit;
- an unseen paradigm;
- the curve's later minutes;
- the person's own ratings.

They check that nothing predicted without these moves. Twelve leaks were planted, in the echoes, the
bar, the twin, the fit and the anchors' scale. All twelve are caught. An earlier version that compared
only the medians caught 2 of 8; floats are the test.

**Also checked.**
- The exact path through the engine's endpoints gives every prediction and every echo of the library
  path, end to end, on a 10-person export (87 s against 5 s).
- Each option's telemetry is what ingest really makes of it.
- The research code reads verbs, passing and the export as the TypeScript sources write them.

**Found in the engine, for the owner to decide (C7).**
- Every act's noise is multiplied by 7: `reliability_noise_scale("")`, a heuristic for short chat
  messages, applied to acts. Removing it alone barely moves the engine echo (−0.02 → +0.01); the one
  layer and the synthetic W are what hold it back.
- Trust is unrouted (⚑64).
- The engine has one layer.
- The proposal, none of it done: a person layer per feature in the engine's state; W re-fit on the
  pilot's own data; a route for G16.

**The report**, `report.py`:
- One self-contained page with inline SVG, light and dark.
- Every headline follows the numbers, so the same page will carry the pilot's data.
- Simulated pages say so at the top.
- It includes the theory as a live explorer (h² and ν sliders) and the assumptions moved one at a time.

**Tests.**
- `research/pilot/tests`: 37 passing, run with `-W error`. They cover contracts, the engine path,
  the two-layer model, the theory, stats, the simulation, the analysis and its no-peeking guarantees,
  the report and power.
- Engine 221/221. Web 492/492. tsc clean.
- Planet 321 passing, none failing. Its region-build budget test fails only while the power run holds
  ten cores; it is unchanged since C75.

**Published, private to the owner:**
- the simulated report: https://claude.ai/artifact/SKG7wYWpE66toBLkf1DTWp;
- the draft as a page: https://claude.ai/artifact/WEU3sbbnrTd3SdZqCAt7Gi.

What it leaves is ⚑65.

## C78 — a third visit, on the owner's switch

What it answers: the power run (C77) put the central test, two layers against one, at .58 with 16
friends and .66 with 20. It reaches .8 only near 40, more than a circle of friends. The cheaper lever
is time rather than people. Asked to come three times, the same friends give the echo a second look,
and the study gets twice the choices to predict. The third visit is predicted from the first two.

**What the simulation says** (`research/pilot/visits.py`, 200 groups per size, `runs/power-3visits.json`):

| Test | 16 friends: 2 → 3 visits | 20 friends: 2 → 3 visits |
|---|---|---|
| two layers > one | .58 → .64 | .66 → .815 |
| the echo > the bar | .63 → .745 | .695 → .87 |

So 20 friends with three visits reach the conventional .8 for the central test.

**The switch.**
- `ECHO_PILOT_VISITS=3` asks each friend for three visits. Anything else, or nothing, is two, exactly as
  before.
- Each next visit opens a day after the last began. It used to count from the first; with two visits
  that is the same moment.
- The status reports the number (`sessions`). The flow says "come back twice more, a day apart", "your
  third visit", "visit 3 of 3" and "all three visits are done", in English and Turkish.
- Nothing else changes. The six, the pack's top-up at each visit's start, the ratings and the export
  are the same; the analysis already predicts each visit from all before it (C77).
- **It is the owner's choice, made before the first friend's first visit**, since it changes what
  friends are asked for. It goes into the pre-registration either way.

**Tests.** `apps/web/tests/pilot.test.mts`:
- three visits only when switched on, each a day after the last began, then done;
- anything but "3" is two;
- the third visit's words exist in both languages.

Three planted faults, each caught: the day counted from the first visit, the switch ignored, and any
value switching it on.

**Checks.**
- Web 494/494, tsc clean.
- In a browser at phone width, in Turkish, with the switch on: the intro says "birer gün arayla iki kez
  daha" and the status reports three.

## C79 — the echo pools the choices' stability

What it answers: in C77's runs, copying a person's first-visit choice (+.34 at 16 people) beat the
two-layer echo (+.29). Copying is the second layer's special case: the echo copies when it trusts
what it saw. So the gap could only come from how far it trusted it. It learns that from the group:
each choice's stability, τ²/(τ² + σ²), estimated from about a dozen pairs of visits each, which is
noisy. Where a choice's τ² came out near zero, the echo stopped copying it.

**The change** (`research/pilot/echo_pilot/layers.py`, `POOL_PAIRS = 10`):
- Each choice's stability is shrunk toward the pairs-weighted mean of the six, by a prior worth ten
  pairs of visits (about what each choice has at sixteen people).
- Its residual variance τ² + σ² is kept; only the split moves.
- Walking and decision time are not pooled.
- `POOL_PAIRS = 0` gives C77's model back.

**Chosen on simulation, before any real data, and not on the simulation's terms alone**
(`experiments/pooling.py`, `runs/pooling.json`). Sixty groups of 16 were run with the stability equal
for all six (the simulation as assumed), and again with it unequal, from .3 for the tide to .9 for
bread:

| Stability | Pooling | Two layers | Echo − copying (median) | H1 power |
|---|---|---|---|---|
| equal | none | +.313 | −.058 | .57 |
| equal | 10 pairs | +.336 | −.015 | .60 |
| unequal | none | +.313 | −.022 | .63 |
| unequal | 10 pairs | +.338 | −.018 | .62 |

Pooling helps where the six are alike and does no harm where they are not. Thirty pairs was no better
with equal stability (+.334) and somewhat better with unequal (+.354). Ten is the moderate choice.

**Everything rerun with it**: power, the many-group study, sensitivity and the third visit. The
report, the draft and the pre-registration draw their numbers from the new runs.

**The pooled runs.** The machine's idle sleep had been throttling the first attempt (see below), so they
were rerun with 120 groups per size instead of 200.

At 16 people:

| Witness | again |
|---|---|
| two layers | +.342 [.20, .44] |
| copying the first visit | +.338 |
| self, friends and echo pooled | +.358 |
| own words | +.260 |
| friends | +.256 |
| one layer | +.026 |
| traits known exactly | +.221 |

- The two-layer echo now matches copying. Copying still agrees exactly a little more often: 64%
  against 62%, against 47% for the bar.
- It reaches the friends after a median of 7 minutes, within the visit in 73% of groups.
- Elsewhere is unchanged: own words +.257, friends +.235, the echo +.000.

Power for the central test: .65 at 16 people (.58 without pooling), .675 at 20 and .86 at 40.
Sensitivity (40 groups per assumption): two layers beat one under all six assumptions.

**A third visit, pooled** (100 groups per size, `runs/power-3visits.json`): two layers > one goes 0.65 → 0.67 at 16, 0.675 → 0.82 at 20; the echo > the bar 0.65 → 0.82 at 16, 0.7 → 0.88 at 20. Twenty friends with three visits still reach .8.

**A note on the runs, for whoever reruns them.** This Mac is set to idle-sleep after one minute
(`pmset sleep 1`) and stays up only on other processes' assertions. Overnight it slept between them, and
a power run that takes 42 minutes awake had done a fraction of its work after 80. Long runs now go under
`caffeinate -i -s -w <pid>`, and with one matrix thread per worker (`VECLIB_MAXIMUM_THREADS=1`). The
scripts take their worker count from `ECHO_RESEARCH_WORKERS`.

## C80 — who knew you best: the pilot's debrief

What it answers: the pilot asks friends for an hour of their time and gives nothing back. The study's
own question is the thing they would most like to see answered. After a person's last visit, this
shows them who knew them best:
- their own words, given before they began;
- their friends' guesses;
- their echo, guessing the last visit from the ones before;
- what they did.

It is the research made into a moment the person keeps, and the shape of the product's loop (C81).

**What it shows** (`lib/pilotReveal.ts`, `components/pilot/PilotReveal.tsx`, `GET /api/pilot?op=reveal`):
- For each of the six, the four answers in the six's own words. The closest guess is marked; a tie
  marks each.
- Then how many each was closest on.
- Then what the echo now knows. That is nρ / (nρ + 1 − ρ) after n looks: the share of what is knowable
  without knowing the day (research/deeds, the paper's §2). With ρ = .6 that is 60% after one look,
  75% after two, 82% after three.

**The echo here** is the two-layer echo in its one-kind form. It starts from the crowd and moves towards
the person's own mean by κ = nρ / (nρ + 1 − ρ).
- The crowd is the others' first visits once there are three of them; until then, one half.
- ρ = .6 is the pilot's assumed steadiness of one choice (C77's .5–.7, taken in the middle).
- It does not read the self-rating. On public data, what people say about themselves adds next to
  nothing to a choice (C81).
- It is the debrief's own reading, not the engine's (C7 untouched). The analysis remains the research
  code's.

**What protects the study and the friends:**
- **Only after the last visit.** Nothing a person sees can change what they do in the study.
- **Only with the owner's switch,** `ECHO_PILOT_REVEAL=1`. Without it the operation answers 404 and the
  flow shows no button. It belongs in the pre-registration: friends who have finished may talk to
  friends who have not.
- **Friends only as a median, and only once two have guessed.** One friend's guess would be readable.
  A person's rating of themselves is never a friend's.
- **Only the person's own page.** Someone who has not played sees `{ ready: false }`.

**Codes are the research's.** `paradigms.py`'s action and stated codes, and `analysis.py`'s "the visit
it was set out in" (a minute early to ten late), are mirrored. A test reads `paradigms.py` itself, so the
two cannot drift apart unnoticed.

**Tests.**
- `apps/web/tests/pilotReveal.test.mts` (5 tests):
  - the codes;
  - visit boundaries;
  - κ against the paper's closed form;
  - one friend hidden, ties for each;
  - the crowd from three others.
- `apps/web/tests/pilot.test.mts` (C80):
  - off without the switch;
  - `{ ready: false }` before and between visits;
  - after two real visits through the director: the words, the act, the echo's exact value, one
    friend hidden, two friends' median;
  - nothing for someone who has not played.

**Checks.**
- tsc clean; pilot 16/16.
- A dev-only preview at `/dev/pilot-reveal`, made-up answers, nothing in production. Looked at in
  English at desktop width, in Turkish, and at phone width.

## C81 — what public data say: the crowd, the persona and one look

What it answers: the pilot (C75–C80) is a promise about friends who have not yet played. Before any of
them do, two public datasets can test the theory it rests on: what can be known about a person's next
choice, and who knows it. Both analyses were pre-registered and committed before any model was fitted:
`research/deeds/PREREG.md` (63757d0) and `PREREG-BBRS.md` (dfc8349). The code is `research/deeds/`.
The paper is `research/paper/draft.md`, Studies 1 and 2.

**Study 1: Twin-2K-500** (2,058 US adults; 17 tasks retested after two weeks; the authors' released
LLM twins). The authors' metric and the released twins' own predictions were used, reproduced to the
digit (retest 0.8173 against the paper's 0.8172).

- **The crowd beats every twin.** The crowd's median answer knows nobody, yet it is more accurate
  than all 13 released twin specifications, by 3.6–8.2 points. By the field's yardstick it scores 93%
  of the retest; the headline twin scores 89%.
- **A regression knows individuals better.** Ridge on the same persona knows individuals about twice
  as well (r .14 against .07).
- **One earlier answer to the same question knows them best:** r .49, on all 17 tasks.
- **The two-layer echo beats the retest:** 0.822 against 0.817. In its simplest form, the crowd's own
  transitions, it scores 0.827, the latent model's predicted one-look optimum. The knowable ceiling is
  0.869.
- **Copying beats the crowd only where a task is more than half steady.** That is the theory's
  2ρ − 1, and it holds on 15 of 17 tasks.

**Study 2: the Basel–Berlin Risk Study** (incentivised risk tasks; 170 people retested after six
months).

- **Copying loses to the crowd.** It does on all five tasks below ρ = ½, and its skill tracks 2ρ − 1
  (r .99).
- **The same observation, read by the echo, is the best witness** (+.17).
- **Words barely register** (+.02), though they are themselves reliable (retest .67–.84).

**What it changes for ECHO.**
- **The thesis has evidence before the pilot.** Knowing a person takes watching them again in the
  situation of interest. A persona does not get there, whether self-descriptions or other tasks, read
  by a language model or a regression. That is what a world people come back to is for.
- **The second layer (C77) is the part that matters.** It is what turns one look into knowledge rather
  than noise. Engine change stays the owner's call (C7). The evidence for the proposal is now public
  data, not only simulation.
- **The debrief's echo ignores the self-rating** (C80). On this evidence the self-rating adds next to
  nothing to a choice.
- **The echo composes with LLM twins.** Laid on the released twins it scores 0.8225, from their 0.72.
  So it can be sold as a layer on top of someone else's twin, not only as a twin.

**Deviations from the registrations**, all reported in `research/deeds/README.md` and the paper:
- **Specification count.** The release has 13 distinct twin specifications, not the 11 the
  registration counted. All are used.
- **Partial coverage.** Twins that answered only some people are also scored on those people. The
  registered rule, which fills a silent twin with the crowd, favours them; the conclusion is the same
  either way.
- **Exploratory analyses.** The crowd-transition echo and the per-task ρ > ½ test are exploratory.
- **The authors' own direction.** There the registered persona echo does not beat the retest
  (+.0005, p .21). The transition echo does.
- **Study 2's one miss.** The echo is above zero on six of seven tasks. The exception is a task with no
  reliability at all (ρ = .004).

**Guarantees.**
- **Nothing sees what it predicts.** A person's own truth moves none of their guesses. Six planted
  leaks are each caught, including two rounding leaks that the first version of the test missed: they
  were inert in this data, and the test was sharpened until it caught them.
- **The theory holds to its model.** The closed forms match a Monte Carlo, and the ordered latent
  ceiling matches a simulation.
- **The data.** `fetch.py` re-downloads both datasets; the Basel–Berlin files match the literature
  agent's copies byte for byte.

## C82 — how fast a person becomes knowable: the Moral Machine (Study 2c)

What it answers: Studies 1, 2 and 2b (C81) saw each person at most twice, so everything the theory says
about the second, third and twentieth look was a model. The Moral Machine (Awad et al., 2018; OSF 3hvt2,
CC BY 4.0) saw people again and again. Each session sets two dilemmas on each of six contrasts of
character, and many browsers came back. The analysis was registered before the response files were
opened (`research/deeds/PREREG-MM.md`, 3748247). The code was committed before the real run (9779af6),
after a synthetic test caught an indexing bug in the pair correlation. The results are in 92168e7.

**Data.** 31,517,766 dilemmas from 2,093,956 browsers in 3,534,594 sessions. A look is one visit's share
of its two dilemmas on a contrast. The crowd is the mean choice in the dilemma's situation, fitted on
other people.

- **Copying is 2ρ − 1, and one look is ρ², in all six contrasts** (M2, registered: 6 of 6). There are
  22,202–311,536 people per contrast. ρ̂ is .08–.16 for the five contrasts of character and .40 for
  humans against pets, so copying loses badly to the crowd (−.21 to −.85). It matches 2ρ̂ − 1 in the
  third decimal, and the echo after one look matches ρ̂² in the fourth.
- **One visit knows more than the whole survey** (M3, registered: 6 of 6). The survey covers age,
  gender, education, income, politics, religion and country. The mean gap is .037 (.035–.039). The
  survey knows most about humans against pets (.086); one visit knows .232 there.
- **The looks curve holds as registered** (M1: r .992, mean gap .0019, against > .95 and < .01). The
  registered panel is a weak test, and the paper says so. Browsers with 21 or more visits are barely
  self-consistent (ρ̂ .008–.07, plausibly shared machines), so five curves hug zero. Humans against
  pets carries signal: there, the curve measured out to twenty visits lands on the theory drawn from
  pairs alone (.0388 against .0408).
- **Exploratory panels** (not registered): everyone with more than K visits, for K = 3, 6 and 10.
  - **Four visits or more** (4,826–52,263 browsers per contrast): all 18 predicted points lie within
    their measured 95% intervals (r .99996).
  - **Humans against pets** lands at every point of every panel: 3/3, 6/6, 10/10 and 20/20.
  - **Heavier panels miss** where ρ̂ is near zero and noisy (29/36 at K = 6, 15/60 at K = 10).
  - **The more a browser played, the less it is one person.** ρ̂ for humans against pets falls from
    .40 (two visits or more) to .07 (21 or more).
- **Is a browser one person?** (Exploratory.) Among 24,478 browsers that took the survey twice, 27%
  report a different person at some point. That share rises only from 25% to about 32% with
  sessions, so shared machines do not by themselves explain the fall in ρ̂. Where the stated person
  never changes (17,913 browsers), ρ̂ for humans against pets is .54, above one half. There copying
  beats the crowd (+.072), as 2ρ̂ − 1 says (+.074): the copy law's sign turns where the theory says.
- **The visit is a unit** (M4). Two dilemmas in one visit agree about twice as much as two from
  different visits. Part of that is mixed browsers. Among single-person browsers the ratio is
  1.2–1.5, against 1.6–3.1 where the stated person changes.
- **Again against elsewhere** (exploratory). For humans against pets, the same choice in another visit
  knows .158, and that visit's five other choices know .014. For the five contrasts of character
  (ρ̂ ≈ .1), the other choices know a good part of what the same choice knows, and most of it comes
  from the same visit. Watching again in the situation matters in proportion to how much people
  differ in it.
- **Country knows little.** A country-aware crowd gains .002–.020, between an eighth and about half of
  one visit.

**What it changes for ECHO.**
- **Looks are worth more spread over visits** than packed into one. That is the pilot's design (C75,
  C78) and circles' (C83).
- **The theory's two cheap laws are now confirmed on two million people.** Those laws are copying's
  2ρ − 1 and one look's ρ². The debrief's "share of the knowable" (C80) stands on them.
- **How knowable a person is depends on the situation** (ρ .08 to .40 here). A product promising "three
  visits" must pick situations where ρ is not tiny. The pilot's simulation assumed retest reliabilities
  of .5–.7 for its six, from the literature; the pilot will measure them.

## C83 — circles: "who knows you best" for any group of friends (built on `feat/circles`, awaiting the owner's yes)

What it answers: the debrief (C80) is the moment people keep. Until now only the owner's study could
reach it, because the pilot is one group with one code. The market map's warning is that friend-guessing
loops die without a cadence. The study's evidence (C81, C82) says the cadence is the method: the same
situations again, a visit apart. Circles let anyone start a group, so the loop can run without the owner
in it. The proposal was `docs/company/circles.md`; this is it built, on a branch, because it changes
who the pilot village is for and needs migration 0037.

- **A circle** (`lib/pilotCircles.ts`) has an id and a code to give friends. The code is 8 characters
  from 31 letters and digits without look-alikes, and the store keeps only its SHA-256. A circle also has
  a number of visits (3 by default), who started it, and `research` (false for all today).
- **The study is the circle "study."** Its code, visits and debrief switch are the owner's
  (`ECHO_PILOT_CODE`, `ECHO_PILOT_VISITS`, `ECHO_PILOT_REVEAL`), and it alone is in the export.
- **Everything stays inside the circle:** nicknames (unique per circle), the group a person rates,
  ratings, and the debrief's crowd. A circle's debrief needs no switch, since a circle is not the study.
- **Consent.**
  - Joining a circle asks a yes to play, with an age statement (18 or older).
  - A yes to research is separate and optional (`research_at`).
  - In the study the one yes covers both, as before.
- **Off unless switched on** (`ECHO_CIRCLES=1`, beside `ECHO_PILOT=1`). Off, the Supabase store reads
  and writes exactly the columns it did before 0037, so the study runs whether or not 0037 is applied.
  The code is safe before the migration, and the migration is safe before the code.
- **Limits.** Five new circles a day per address, and sixty code checks per ten minutes. The join page
  asks what a code opens before anyone agrees to anything.
- **Erasure.** A circle stays for its friends, and the person who started it is cleared from it
  (`pilot_circles.created_by` is nulled; a missing table before 0037 is not a failure).
- **Migration 0037.** It was dry-run on a copy at 0036 with a study in it: it applies, the study's
  people become circle "study" with their research yes filled, a second run refuses, and the ledger
  matches. The one-file SQL is `~/Desktop/apply_0037.sql`.
- **Tests.** `apps/web/tests/circles.test.mts` has 7 tests. The pilot's own tests pass, and the whole
  suite is 507/507.

- **A share card** for a circle's debrief (`lib/shareCard.ts`). It carries the tally and the way to
  start a circle, never a choice, a guess or a name. The study's debrief has none, so a card cannot reach
  a friend still playing.

**Not built:** reporting a nickname, the funnel's numbers beyond the tables, and a per-circle research
export.

**The owner's call.** Merge `feat/circles`, apply 0037 after 0036, and set `ECHO_CIRCLES=1`, or delete
the branch and the file. Nothing is merged, pushed or applied.

## C84 — a village that lives: evenings, nights, gestures, and animals that stay on the ground

What it answers: the owner played Senstrand before sending it to friends. A dog sank into the ground and
came back out, people walked about with nothing in it, the evening green was a crowd standing still, and
for about a third of every visit the village was dark and empty. A visit is 25 minutes (C75). A village
that looks dead bores people, and the echo learns nothing from people who are bored.

- **Animals** (`packages/planet/lib/animals.ts`). A stray, a goat and a hen walk and rest in bouts, and
  resting, they stay where they stopped. The old code laid a dog down while it was still sliding, which
  is what looked like sinking. In the layer, lying down and getting up take a moment, and the legs fold
  with the body. The dog at the stranger's heel stands when it catches up, lies after five seconds, and
  stays down until the stranger is a stride off.
- **Evenings** (`schedule.ts`). A circle of friends meets on four evenings in five, and most of its
  friends come. Others keep at a chore by their door, walk out to look at the sea first, or sit on their
  step. Each circle stands somewhere of its own inside the green, clear of the well and the benches.
- **Late round the well.** About a third of the young (16 to 45) sit by the well after the green
  empties, until about ten, talking, with their lanterns on the ground.
- **The night watch** (`watchOn`). One adult (two where more than 24 can watch) goes round the houses
  with a lantern, from the end of their evening until first light. The round passes the lane before a
  house in every few, the way in and the dock, and goes on across midnight without a jump: both days'
  plans put the watch at the same spot by the well at midnight. Whoever watched sleeps the morning and
  is up at midday. Not a fisher, a market goer on the road, a visitor or the ill.
- **Lanterns** (`villagersLayer.ts`). After dark the watch and anyone walking carry one; whoever sits
  out late has it on the ground beside them. Each has a glow, and one warm light follows whichever is
  nearest the stranger. The light is always in the scene, so turning it up never recompiles a material.
- **Gestures** (`crowd.ts`). Presentation only, for this viewer; the schedule everyone sees is unchanged.
  - Standing still, the weight shifts and the head wanders.
  - Standing with someone, the talk goes back and forth: the hands move and the head nods. Nobody alone
    talks to the air.
  - Whoever says a line moves their hands.
  - Anyone standing, sitting or at work near the stranger turns their head to them.
  - Standing or sitting, they wave the first time the stranger comes close, and not again for a minute.
- **Tests.**
  - Animals: a resting animal does not slide, and nothing jumps.
  - The watch: it walks all night, crosses midnight within 5 cm, and sleeps the morning after.
  - Midnight and the home state now allow the watch out.
  - Planet 323/323, web 509/509.
- **Seen.** Filmed headless at 16:48, 20:00, 23:00 and 01:00 in Senstrand: the circles talk and turn to
  the stranger, the well has its sitters and their lanterns, and two lanterns go round the houses at night.

**Not built:** a night that passes faster than the day; a guide on arrival (the controls line and the
chips over what is near are what there is); requests from villagers more often than C50's.

## C85 — the owner's groups: a link per group of friends, and the owner's yes to let each person in

What it answers: the owner's friends come in groups that do not know each other (one group from an
entrepreneurship foundation, another from elsewhere). With a single study code, everyone would be in one
group, rating people they have never met. The owner asked for a group of their own naming for each set
of friends, with one link each. Whoever opens a link asks to join, and the owner lets them in.

- **A group** is a row of `pilot_circles` made by the owner (`owner`), with a `name` and `approval` on.
  It keeps its `code` beside the hash, so the owner's page can show the link again. A leaked code lets
  nobody in; it only lets someone ask.
- **Waiting.** Joining a group saves the person with `waiting_since`. Until the owner says yes, they
  cannot begin a visit, rate anyone, be rated, or be seen in the group. Their page asks every fifteen
  seconds and opens by itself when the yes comes. A no deletes the request, and they may ask again. A
  person who is in is never removed this way.
- **Part of the study.**
  - The one yes covers the research, as in the study.
  - The debrief is the owner's switch (`ECHO_PILOT_REVEAL`), and there is no card to pass on.
  - The export carries the study's people and every group's, each with its `circle`, plus a `groups`
    list. Nobody still waiting is in it, and no friend's circle (C83) is.
  - All groups play the same village (`ECHO_PILOT_CELL`, Senstrand by default), so the conditions are
    the same for everyone. Ratings stay inside each group.
- **The owner's page,** `/pilot/admin`. It asks for `ECHO_PILOT_ADMIN` once and keeps it on that device.
  It shows each group's link with a copy button, who is waiting (let in, or say no) and who is in, with
  their visits. A new group is a name and two or three visits. The page asks again every twenty seconds.
- **Switched on by `ECHO_GROUPS=1`,** apart from circles (`ECHO_CIRCLES`). The owner can have groups
  without anyone else starting circles. A circle's code opens nothing with circles off, and a group's
  nothing with groups off.
- **Migration 0038** adds `name`, `code`, `owner` and `approval` to `pilot_circles`, and `waiting_since`
  to `pilot_people`. Either switch needs 0037 and 0038. It was dry-run on a local Postgres at 0036:
  - 0038 before 0037 refuses, and a second run refuses;
  - the raw file re-runs without error;
  - a name over 40 characters is refused;
  - a decline deletes only someone waiting;
  - the runner reports no drift.

  The one-file SQL is `~/Desktop/apply_0038.sql`.
- **Tests.** `apps/web/tests/groups.test.mts` has 6 tests. The C83 store test now holds the 0038
  columns to the same rule. Web 515/515, and a production build passes.

**Not built:** a message to the owner when someone asks (the page shows it on its next look), renaming
or closing a group, and moving someone between groups.

## C86 — moments and hidden things: something to do near the stranger all visit long

What it answers: the owner asked whether 25 minutes in the village are worth playing, or mostly walking.
A bot played a whole pilot visit, as a curious person would: it went to whatever was set out, walked up
to people and animals, tried what was near, and wandered. Every 3 s it wrote down what was around it.
Before this decision, 30% of the visit had something worth doing within reach or happening within
15 m. The longest empty stretch was 150 s. The pilot's six were over by minute 6.6. In the 18.7 minutes
after them, only 25% of the time had anything near, and the most frequent act was wading in or skipping
stones.

- **Moments** (`packages/planet/lib/moments.ts`, `apps/web/src/game/world/momentsLayer.ts`). About once a
  minute, while nothing the director set out stands, something small happens 6.5–10 m ahead of the
  stranger. Its people walk in from the side, and walk off when it is over, whatever the stranger did.
  Each is a classic paradigm, read under a label ingest.py already has (C7: `services/ml` untouched):
  - a woman's apples spill across the path: `help_at_cost`, or walking past, `pass_by` (H9);
  - a handcart sticks fast, and the carter strains at it: `help_at_cost`, held as long as you push (H9);
  - children's ball comes to your feet, and one of them is always left out: `include_marginal` /
    `ignore_marginal` (G2, Cyberball);
  - a child's throw goes wide and hits you: `forgive` / `retaliate`, or walking off, `withdraw` (G10);
  - people passing the well touch its rim and bow: `conform_custom`, or passing it untouched,
    `deviate_custom` (H4);
  - a line at the well: `wait_in_queue` / `cut_queue` (H1);
  - in the evening a ring dance on the green: `group_join` / `group_observe`, or walking off,
    `group_avoid` (G4).

  The night is about 40% of a world day (twelve real minutes), so it has moments of its own:
  - a woman with a lantern chasing a hen that got out: `help_at_cost`, or walking past, `pass_by` (H9);
  - stars falling over the sea: `gaze_reflection`, held as long as you watch (J2);
  - a lived-in house's door banging in the wind: pulling it shut, `stack_tidy` (J5).
- **Order and place.** Each stranger meets every moment once before any comes twice, in an order of
  their own (the same on a reload). A moment happens only in its hours and its place: no apples at two
  in the morning, no line at the well far from the well. Nothing begins indoors, at sea, or while the
  stranger is within 40 m of something the director set out (they may yet go to it). Walking away from
  one frees them of it, so one left standing for its four minutes (C75) does not hold every moment back.
  A moment is never set within 14 m of one. None is one of the pilot's six: no bread, lending, bet,
  seed, path or lone stranger, and no label of theirs.
- **What is near.** Within reach, what was set out, what is happening and what is hidden come before the
  ground's own things (`interactLayer.ts`). A tuft of grass at your feet no longer stands between you and
  a hollow stump, or the gull (C63). Names, choices and lines are in Turkish as well as English.
- **Hidden things**, the same for everyone in a village and found once by each stranger (kept on the
  device):
  - three hollow stumps with something carved inside (`egg_hollow`, I3);
  - bottles on the shore with a note (`study_marker`, J6);
  - a still pool (`egg_reflection`, J2);
  - a lookout rock on the highest ground near the village (`egg_horizon_seen`, I3, and sitting there,
    `gaze_reflection`, J2);
  - a box someone buried (`dig_cache`, C7).

  They are placed outside the village's own things, apart, each on the ground it needs. Each says what
  was found, in English or Turkish.
- **Never a prompt** (Law 2, as the director's): people doing something, nothing that says it is for
  you. Leaving it is an answer and never a penalty. Walking past one is measured by the page, as a
  staging's is.
- **Measured.** After this decision, the same bot over the same 25 minutes:

  | | Before | After |
  |---|---|---|
  | Something worth doing near | 30% | 54% |
  | The same, after the pilot's six (about 18 minutes) | 25% | 52% |
  | Longest empty stretch | 150 s | 57 s |
  | Moments met | 0 | 17 (about one every 1.5 minutes) |
  | Acts after the six | 15 | 25 |

  "Near" means within reach (about 3 m) for things, and within 15 m for something happening. Both runs
  were against frozen production builds, so nothing changed under them. The banging door came after
  the measured build; it adds variety at night, not more of it.
- **Tests.**
  - `packages/planet/tests/moments.test.ts` (7): the rotation, hours and places (over midnight too), the
    spot ahead, the door that bangs, walking past, the labels against ingest.py and the catalogue, and
    the hidden things' ground.
  - `apps/web/tests/moments.test.mts` (5): the layer on a held clock. A moment begins, is acted on and
    plays out, and the next comes. Walking past is reported once. Nothing begins near a staging, and
    one walked away from holds nothing back. A hidden thing is found once. Every choice, line and name
    has its Turkish.
  - The registry test covers the fifteen new kinds.
  - Planet 330/330, web 520/520.

**Not built:** moments for two strangers at once (each sees their own); a moment that remembers you
from yesterday; promise-keeping (H6), which needs a moment that spans visits.

## C87 — a village that is never empty: three streams of moments, each a published experiment

What it answers: the owner asked for the empty walking to go, and for the gaps to be filled with
experiments from the literature that really show how people behave. They should fit village life, and
be tied to the experiments themselves. After C86, 46% of a played visit still had nothing near, and
moments were 40–50 s of walking apart.

- **A literature review came first.** Three reviewers covered 71 paradigms: prosocial and moral field
  experiments, social and group behaviour, and individual differences. They checked 420 DOIs against
  Crossref. For each paradigm they gave:
  - a robustness grade (robust / mixed / weak);
  - the manipulation that makes it an experiment;
  - a village version;
  - the label that fits.

  `docs/world-design/village-experiments.md` names the paradigm behind every moment, with its evidence,
  its arm and its label, and the references.
- **Three streams at once** (`MomentLane` in `packages/planet/lib/moments.ts`;
  `apps/web/src/game/world/momentsLayer.ts`):
  - **people.** Something happens a few strides ahead. The next begins 3–7 s after the last (C86 waited
    20–34 s). A moment the stranger walks 25 m away from is over, so the next can begin ahead of them.
  - **passer.** Every 12–24 s, someone comes along the way, stops to meet the stranger (a greeting, a
    question, a curse) and goes on past.
  - **wayside.** Something lies by the way ahead, with nobody about. There are two at most, and one is
    always somewhere ahead.
- **Thirty new moments** (`MOMENTS[kind].paradigm` cites each). Every label is one ingest.py reads by
  name (C7), and none is a label of the pilot's six.
  - **Ahead:**
    - an old man fallen, with two onlookers or none (bystander effect);
    - fishers sure the shorter boat is the longer, unanimous or with a dissenter (Asch);
    - people stopped looking up, one or five (Milgram, Bickman & Berkowitz);
    - boys teasing a smaller one (participant roles);
    - a field wall to rebuild, one old man or a crew of four (imece; social loafing);
    - a net to haul, one fisher or three (social loafing);
    - an old man playing the kaval (aesthetic dwell);
    - a fishwife holding out a basket meant for someone else (excess change);
    - an old woman's tea on her step (answering a bid);
    - a hopelessly tangled net (persistence);
    - a loaf to take to someone's mother, in a hurry or not (promises; Darley & Batson);
    - at night, a man lying on the path with a cane or a bottle (Piliavin);
    - a fire with stories round it (group affiliation);
    - a young woman crying, on the way or off it (Batson's ease of escape);
    - dolphins in the bay (awe);
    - someone at one end of a bench, an elder or a peer (personal space);
    - an old man who stops a Nasreddin Hoca tale before its end, for 20 s or 45 s (curiosity);
    - children with a knucklebone, the throw seen or under the cup (lying for gain);
    - and C86's stray ball, now with a child who says sorry or does not (apology).
  - **Coming along:**
    - a greeting from the headman, a water-carrier or anybody (courtesy across status);
    - a man who knocks into you and swears (insult);
    - someone on a narrow path, an elder or a girl with jugs (giving way);
    - a pedlar asking the way;
    - an old woman with heavy jugs;
    - at night, a woman whose lantern went out.
  - **By the way:**
    - a purse with two coins or nine (Cohn et al.);
    - a field gate left open;
    - rubbish, one piece or seven (Cialdini);
    - a lamb caught in a fence;
    - a fallen woodpile;
    - an honesty stall with a nazar charm or without (watching eyes).
- **Experiments, not events.**
  - Where a paradigm has a manipulation, the moment has arms. Each stranger meets one arm first,
    counterbalanced across strangers, then the others in turn (`armOf`). Meetings are counted per village
    on the device, so the rotation carries over between visits.
  - The act carries its arm (`Thing.arm`, `lib/acts.ts`). Raw signals get `arm` and the arm's values.
    The context gets the arm's onlookers added to `audience_size`, plus `counterpart_status`,
    `time_pressure`, `stakes` and privacy. That is everything ingest.py conditions on, and ingest.py is
    untouched.
  - While a loaf is carried in a hurry, a helping moment met on the way is read under time pressure.
- **Errands.**
  - Taking the loaf is `promise_made`. Handing it over at her mother's door is `promise_kept`. If it is
    not brought within five minutes, that is `promise_broken`, sent once. H6 is measured at last.
  - Carrying a jug for an old woman, or walking a woman home in the dark, is `help_at_cost`, and she
    walks home beside you. The pedlar follows you to the harbour.
- **Kept apart from the study.**
  - No moment uses a label of the six, and none begins within 40 m of a staging.
  - Awe raises generosity (Piff et al. 2015), so the dolphins, the falling stars and the kaval wait
    eight minutes into a visit, by which time the six are over.
  - The reviewers found that dividing a catch as the proposer is too close to the dictator item, so it
    was removed before release.
- **Villagers who speak.** A pedlar asks the way; a woman asks for a loaf to be taken. This is the world,
  not a prompt (Law 2): it is what they would say to anyone. Nothing marks it as a task, nothing waits on
  an answer, and leaving it is never a penalty. Their lines are in English and Turkish.
- **Tested against no real data.**
  - The frozen copy ran with no Supabase, no ML and no Claude key.
  - Found while setting it up: on 2026-11-09, local machines wrote about 1.2k rows to `behavioral_events`
    in the owner's Supabase. Production could not write (identity was unconfigured), so these came from
    the owner's dev server and C86's bot runs. Reported to the owner; not deleted.
- **Measured.** The same bot played the same 25-minute pilot visit against a frozen production copy (with
  no Supabase, no ML and no Claude key):

  | | Before C86 | C86 | C87 |
  |---|---|---|---|
  | Something worth doing near | 30% | 54% | 92% |
  | The same, after the pilot's six | 25% | 52% | 95% |
  | Longest empty stretch | 150 s | 57 s | 24 s |
  | Moments met | 0 | 17 | 64 |
  | Kinds met | 0 | 8 | 27 |

  - **What the 64 were:** 24 moments ahead, 27 people coming along (19 of them greetings, about one every
    80 s) and 13 things by the way.
  - **The night** was 42% of the visit, and 91% of it had something near.
  - **Without the escort:** not counting a pedlar walking beside the stranger as "near", the share is 89%.
  - **Arms on the wire:** 23 of the 51 measurements sent carried an arm. The captured events show each in
    its context:
    - a lie the children saw went out as public;
    - the headman's greeting went out with `counterpart_status: high`.
  - **Changes after the measured build:**
    - the hold round a staging went from 40 m to 60 m; this changes only the minutes the six are out;
    - the loaf's door is now fixed when the moment begins;
    - someone with no door to be walked to goes on their way.
- **Tests.**
  - `packages/planet/tests/moments.test.ts` (11):
    - every stream's rotation;
    - arms counterbalanced across strangers and met in turn by one;
    - every moment citing its paradigm, and errands that can end;
    - the shore, the sea, a house's side, a field's edge;
    - a thing by the way set ahead and apart;
    - a passer passing a stride to the side;
    - an errand's door;
    - plus C86's, updated for the night's new kinds.
  - `apps/web/tests/moments.test.mts` (10):
    - three streams at once in a four-minute stroll, with something near at least 80% of the time and no
      gap over 25 s;
    - a passer who stops, speaks, and is reported once with their arm when let go unanswered;
    - the loaf kept at the door, or broken once after five minutes;
    - the tale stopped before its end and finished for whoever waits;
    - the knucklebone answerable only once thrown, with a seen lie known;
    - every line in Turkish.
  - The registry test covers the 31 new kinds (thirty moments and the mother at her door).
  - Planet 334/334 (4 skipped) with `ECHO_PERF_BUDGETS=0`. The scene build's wall-clock budget fails at
    load average 13–20, as recorded before. Web 525/525.

**Not built (next):**
- "Keep an eye on my basket?" and a thief (commitment and intervention; Moriarty 1975);
- helping someone who just littered (indirect punishment);
- self-disclosure that deepens over the three visits;
- a promise that spans visits.

## C88 — the moments as research: who met what, an analysis, the registration and the paper

What it answers: the owner asked whether C87's moments are recorded in a way the paper can use, whether
their effect on behaviour is noted, and whether the paper now covers them. The answer was "partly":

- every act and every measured walk-past was stored with its arm and exported;
- the engine echo, which the registration's "echo" witness replays from every event, already learned from
  them;
- but nothing recorded a moment seen and left alone, so no arm's share had a denominator;
- and neither the paper, nor the registration, nor the debrief, nor the ethics text mentioned them.

This decision adds the missing parts.

- **Who met what** (`momentsLayer.ts` `onSeen`, `Moments.tsx`, `POST /api/pilot?op=moments`, migration
  `0039_pilot_moments.sql`).
  - **What a moment is in the record.** Every moment the stranger saw is reported once, when it is over.
    "Seen" means within 12 m and within 60° of the view for at least 1 s. The report gives:
    - the kind and the arm met;
    - how long the moment was in view;
    - the nearest the stranger came;
    - the outcome: the verb chosen, `passed`, `left`, `expired`, `told`, `none`, or how an errand ended.
  - **Sending.** Only in a pilot visit, the page batches the reports every 20 s, and once more as it
    closes (`keepalive`).
  - **Storing.** The route takes them only from someone in the study who said yes to research, in a visit
    or just out of one. It checks each row (`validMoment`) and writes it once by its reference.
  - **Never the engine's.** The record lives in its own table, so the ML's behaviour index and the echo
    ledger see none of it.
  - **Export and erasure.** It is in the export (`byPerson[s].moments`, null where unreadable) and erased
    with the person.
  - **The tale.** It now ends `told` only for someone who stayed to hear it, and `left` otherwise.
- **The analysis** (`research/pilot/echo_pilot/moments.py`, `analysis.py`).
  - **RQ6, the contrasts.** Each experiment's registered contrast is the share doing the act in one arm
    against the other. The denominator is everyone who saw it, or, for a decision, those who chose. Each
    contrast has a Wilson interval per arm and a people bootstrap for the difference. Effort held in the
    two communal-work moments is read from the act's own event. Help under a loaf's time pressure is
    compared with help otherwise.
  - **RQ7, consistency.** Per family (help, honesty, courtesy, conformity, order, curiosity): test–retest
    from visit to visit, and split-half across the family's kinds.
  - **RQ8, what the village adds.** In *elsewhere*, the engine echo is set against the same echo never
    shown a moment (`village_echo`).
  - **Where it runs.** `analyze.py` writes the village analysis into the results.
- **The registration** (`preregistration.template.md`).
  - The village's design and its arms go in §2, beside the six. The six stay unmanipulated.
  - RQ6–RQ8 and H6–H8 are added as estimation only: exploratory at pilot size, with no tests and no
    correction. The registered directions are tabled.
  - The moments' variables are defined, including the seen rule and the denominators.
  - The ethics section names the mild deceptions.
  - H1–H5, the power and the analysis of the six are untouched.
- **The paper** (`draft.template.md`).
  - Study 3 gains "The village around the six", ending in the question the moments let it ask: can many
    looks at other situations stand in for one look at the situation itself?
  - The Supplementary Information gains S5, a table of the thirty moments with their paradigm, arm, label
    and grade.
  - The references grow from 27 to 70.
  - Rebuilt by `build.py`; no registered number changed.
- **The debrief** (`PilotReveal.tsx`, `pilot.reveal.moments`, English and Turkish). After the last visit it
  says that the everyday moments were small experiments, that a few took the person for someone they were
  not, and that nothing was right or wrong.
- **The ethics text** (`research/paper/ethics-moments.md`) is for the application. It covers what
  participants meet, the mild deceptions, the emotional content, what is recorded and where, the debrief,
  erasure, and how the moments stay apart from the six.
- **One file for Supabase.** `~/Desktop/echo-supabase-0032-0039.sql`, verified on PG16:
  - the schema and the ledger are identical to the runner's;
  - a re-run refuses;
  - an injected failure leaves 0031.

  If 0032–0038 has already been applied, use `echo-supabase-0039.sql` instead.
- **Tests.**
  - Web `moments.test.mts` (+2): a moment seen is reported once with its arm and its outcome, and one
    never seen is not.
  - Web `pilot.test.mts` (+1): only in a visit, only moments, once each, in the export, erased.
  - Research `test_moments.py` (7): shares with their denominators, contrasts, effort, time pressure,
    consistency, an unreadable person, and the echo with and without moments.
  - Research `test_contract.py`: the export carries what the analysis reads.
  - Web 528/528, research 53/53.

**Not decided here:** whether the moments become a study of their own, powered on the open world's numbers
rather than twenty friends.

## C89 — the envelopes: the echo calls each moment before you meet it, and you open them

What it answers: the owner asked for a leap, not features: whether the game plays well enough, what is
missing, and what would make a stranger (or an investor) stop. Looked at cold, on 2026-11-12:

- **A visit ended with nothing.** No summary, no takeaway, no reason to return. The echo learned in
  silence; the only place it ever said what it expected of a person was the pilot's debrief, three visits
  in, behind four switches.
- **The landing asked a stranger to wait for a world that was already open.** Its one button was the
  waitlist. About nine globe clicks in ten land on empty land (C15). The village with everything in it was
  reachable only through two gated routes.
- **Production records nothing.** Measured the same night: the identity mint answers 503
  `identity_unconfigured`, `/pilot` and `/api/pilot` answer 404, and the engine's host answers 503
  `suspend-by-user`. Everything a visitor could be shown of their echo needed all three.
- **The thesis was nowhere a visitor could feel it.** The paper says one look at what a person did beats
  everything they say. Nothing in the world let a person see that about themselves.

This decision makes the paper's claim on the visitor, in one visit, with nothing behind the page.

- **A call before every moment** (`apps/web/src/lib/knowable/calls.ts`). The village's moments (C86, C87)
  each end in one of a few ways: one of the moment's verbs, or walking on. As a moment begins, before the
  stranger can have seen it, the echo says which. It knows three things, each shrunk toward the one before:
  - how often this person does anything at all at a moment they saw;
  - how often at moments of the same family (help, honesty, courtesy, conformity, order, curiosity: the
    registered analysis's families, held to `research/pilot/echo_pilot/moments.py` by a test), and, where
    the family's moments are decisions, which way they go;
  - what they did the times they met this very moment.

  The shrinkage is the debrief's (`pilotReveal.echoGuess`, C80): after n looks with stability ρ the echo
  moves nρ / (nρ + 1 − ρ) of the way.
- **What is assumed** (L6). The stabilities are not measured: 0.6 for the same moment again is the
  debrief's registered value; one third for "anywhere" is Laplace's rule of succession (a uniform prior on
  a person's share is worth two looks); one half for the family sits between. The pilot's RQ7 measures the
  family's. They set how fast the echo trusts what it saw, never what it saw.
- **Sealed** (`seal.ts`). Each call is hashed with the hash before it (SHA-256 over a fixed spelling of its
  fields: the moment, the arm met, the call, how sure, what the person's own words said, the looks behind
  it, the time). Changing a call afterwards, dropping a miss or moving an hour breaks every seal after it,
  and the panel's "check the seals" says where. The chain shows the record is whole. It does not show
  when it was written: it lives in the visitor's browser (⚑67).
- **Settled only if seen** (`envelopes.ts`). The layer's rule (C88: near and in view for a second) decides.
  A moment never seen leaves its envelope sealed for good and is never shown. The record is also the
  echo's whole memory here: the next call is made from envelopes already settled, so nothing is counted
  that was not first sealed.
- **Opened by the visitor** (`components/world/Envelopes.tsx`): a small envelope under the meter that counts
  only moments already over, `O`, a line in the menu, or the way out (leaving with three or more unopened
  asks once). Each envelope says what the echo said, what they did, and what stood behind the call ("its
  first time at this: a coin's guess", "it had seen you here twice"). Then:
  - how many right, and what a guess that knows nothing would expect (one in however many ways each could
    end);
  - its first time at a moment against moments it had seen them at before: the research's claim, on the
    reader;
  - everything so far, across visits.
- **The person's own words.** Six lines, one a family ("When someone near me is in trouble, I stop": yes,
  no, it depends). Once given they are sealed beside each later call and opened with it, and the count
  holds words and echo to the same moments and the same question (did they do the family's act). Words
  given after a call cannot reach back into its seal. They are asked for at the first opening, not at the
  door: arriving stays one question long.
- **A friend guesses** (`guessLink.ts`, `/guess`). One button makes a link. Its fragment (the part after
  `#`, which no server receives) carries up to eight of the visitor's moments, one of each kind, with the
  arm met, the echo's call and what was done. Whoever opens it guesses each, then sees their count beside
  the echo's, and is offered the village. Friends are the human bar the research needs (C76) and the way a
  second person arrives; here neither needs an account or a server.
- **Never a prompt** (Law 2). Nothing marks a moment as it begins: the seal is silent, and nothing on the
  screen changes until a moment is over. The page speaks of the envelopes unasked twice: a line at the
  foot once four are waiting, and on the way out.
- **Not in the study** (C75). A pilot visit seals nothing and shows nothing. The six stay unmanipulated,
  and what a participant sees of themselves afterwards cannot shape what they did before.
- **Nothing leaves the browser.** Calls, outcomes and words are in localStorage (`echo.calls`), erased
  from the panel, and erased with everything else from the mirror. So the whole loop works with the engine
  down, the store down and no identity secret: it is what a visitor gets today, on production as it stands.
- **The consent card says so.** One sentence added, every earlier promise kept word for word: "Before each
  thing you meet, it seals a guess about what you will do, for you to open later."
- **The way in** (`lib/openVillage.ts`, `app/page.tsx`, `_landing/HowItGoes.tsx`).
  - The landing's first button is "Walk in", into Drurnscree (`84dcee5ffffffff`): a fishing village with
    the sea beside it and another shore a raft can reach (C57's fixture). Not Senstrand: that is the
    pilot's, and a village remembers what strangers do in it (C44, C45).
  - A section says what happens in there in three steps, then the one finding it rests on, with the count
    of twins read from the audit's own record.
  - The waitlist is the second thing offered. Its confirmation and its email no longer say the island is
    not open.
  - The splash plays once a tab, and no longer waits on a 770 KB picture the hero stopped showing.
- **The demo's end** (C72) opens the envelopes instead of saying "your echo learned this much" beside
  nothing.
- **A rehearsal, not a result.** On simulated strangers (400 each, 30 moments; a share for doing something
  at each family's moments), how often the sealed call was right, by the looks behind it:

  | Strangers | No look | 1–2 | 3–5 | 6 or more | A know-nothing guess |
  |---|---|---|---|---|---|
  | Steady (each family .12 or .88) | .54 | .69 | .75 | .82 | .41–.48 |
  | Mild (.35 or .65) | .49 | .48 | .51 | .55 | .41–.48 |
  | Coins (.5 everywhere) | .49 | .44 | .46 | .49 | .41–.48 |

  It learns where there is something to learn and not where there is not. What real people are, nobody has
  measured.
- **Seen in the browser** (the open village in daylight, a bot meeting moments for 150 s on a development
  build): eight calls sealed, five settled, the chip counted them, the panel opened them, "all 8 seals are
  whole", six lines said and kept, a link made, and the friend's page counted its guesses against the echo.
- **Tests.**
  - `apps/web/tests/calls.test.mts` (14): the families against the Python, verb for verb; every ending read;
    a coin's call with nothing seen; one look moving ρ of the way; a family's looks carrying to a moment
    never met; a decision's direction learned; the rehearsal's bounds; words; the count; a chain broken
    where it was changed (the call, the crowd's, the hour, a miss dropped, a false start) and whole from the
    first seal kept; an envelope's life; the record kept, survived and forgotten.
  - `apps/web/tests/envelopes.test.mts` (9): the chip, the panel closed, empty, unwatched and opened, the
    asides, every arm's words and every ending in both languages, the link whole and refused, the open
    village a village and not the study's.
  - Proved to fail when the defect returns: a seal that leaves the call out; an envelope settled twice; a
    family's act changed on one side only.

**Not decided here:** whether the stagings of the director (C63) get envelopes too; whether a call's time
should be witnessed by the server once it has a key; and what the envelopes mean for the study, where
they are off.

## C90 — the twin audit as a page and a tool: `/bench`, `/audit`, one request

What it answers: the first thing ECHO can sell is an audit of someone else's twins (C81), and it was a
command-line script (⚑66: "a concierge product with no web upload"). A twin company could not try it, and
the result it rests on was in a paper under review and nowhere a buyer could look.

- **`/bench`: the result, on a page.** The thirteen twins released with Twin-2K-500 on one axis, with the
  crowd at zero and the ceiling at a hundred: thirteen of thirteen below the crowd (−77% to −33% of the
  knowable), and each of them at 54–58% once given one earlier answer per person, above the person's own
  retest (52%). Then the same laws on the other three datasets, the looks curve, the way to the tool, and
  what it does and does not show.
- **Every number is the research's own.** The page reads two files and types none: a byte-for-byte copy of
  `research/deeds/runs/twin2k-audit.json`, and the handful of `facts.json` values it quotes
  (`apps/web/scripts/knowable-facts.mjs` writes them). A test fails if either drifts from the research
  record.
- **`/audit`: the same audit on anyone's panel, in their browser.** Three files (items, the earlier answers,
  the later ones) and one or more twins' predictions, or a synthetic panel to see it run. The audit is
  computed on the page: with the connection cut it still runs, and made no request (checked in a browser).
  It gives the same table as `/bench`, the ceiling by group, and a report to save. A synthetic panel is
  marked synthetic wherever it appears, including when its template files are dropped back in.
- **The arithmetic is the paper's** (`apps/web/src/lib/knowable/{stats,theory,ceiling,audit}.ts`), ported
  from `research/deeds/audit.py` and held to it: on a fixture written by the Python with numpy's own folds,
  every point estimate agrees within 1e-9.
- **One request** (`POST /api/v1/audit`): the same audit for a script, JSON or CSV text in, the audit out.
  Nothing is stored and no body is logged. It refuses more than 4 MB, 5,000 people, 400 items or 20 twins.
- **What it says about itself** (after a check of what others had published, 2026-11-12):
  - The floor-and-ceiling form is not ours: Netzer & Sambandam (arXiv:2609.13995, September 2026) write
    it with a modal-answer floor and a retest ceiling. Ours takes the crowd's out-of-fold median as the
    floor, and as the ceiling the best any guess could do given each item's reliability, which is why a
    person's own retest sits near the middle and not at the top. Park et al. and Toubia et al. divided by
    the retest alone.
  - Others have reported simple baselines matching or beating twins for individuals (Peng, Toubia et al.;
    Chen, Zhu & Zheng). The page says what was measured, and never "first".
  - It is about knowing individuals. It says nothing against a panel's accuracy on population averages,
    and no product was measured but the dataset authors' released twins.
  - ECHO builds twins from behaviour and has a stake in the result; the page says so. It is not called a
    standard, a certification or independent, and not "ECHO Index" (a research firm has one).
  - The analysis plans were committed before each analysis, not registered with anyone.
- **Measured.** A 2,000 × 120 panel with three twins audits in 0.64–0.72 s in a headless browser on a
  development build, about 1.1 s from the press to the table. No horizontal scroll from 320 to 1,440 px.
  The public repository and the three files the page points to answered 200 without signing in.
- **A check that could not fail, caught.** The first planted leak (the crowd reading its own fold) passed
  every test: a median over three hundred people barely moves. A knife-edge item was added to the fixture
  and a test of the crowd cell by cell; planted again, three tests fail.
- **Tests** (`apps/web/tests/knowable.test.mts`, 25): the theory's landmarks; the normal curve and its
  inverse; the quadrature exact on x² and x⁴; the ceiling and the whole audit against the Python; the
  Python tests' own assertions (the crowd as a twin knows nothing, the truth scores one, the retest equals
  itself and one look beats it); the two files against the research record; the CSV reader; the request's
  limits.

**Not decided here:** a price; whether a vendor's result may be shown beside the thirteen, and on whose
say; and a limit on how often the request may be made (it has caps on size, and none on rate).

## C91 — the village's count: what people do here, as the echo's starting point and its bar

What it answers: the paper's first finding is that a guess which knows nobody, the crowd's typical answer,
beats every twin built from words. So the crowd is the bar a watching echo must clear. The open world had
no crowd: a first call was a coin's, and the opening could only say what chance would expect. And nothing
a visitor did in the open world reached anywhere it could add up.

- **Off until the owner switches it on.** `ECHO_OPEN_CROWD=1` and migration 0040. Without both,
  `GET /api/calls` says `on: false`, nothing is sent, and every call is made as in C89. The switch is the
  owner's yes to the sentence below; it was built, not decided.
- **What a row is** (`db/migrations/0040_open_moments.sql`, `lib/knowable/crowd.ts`). One settled envelope:
  the moment, the arm met, the echo's call, what was done, the looks behind the call, when it was sealed.
  It is kept under a random id the browser makes for the count alone: not the echo's subject, in no other
  table and no other request. The seal is the envelope's own hash, so a row is written once.
- **Who adds.** Only someone who said yes to words that name it. Where the count is on, the consent card
  gains its own sentence ("With no name on it, what you choose is also added to the count of what people
  do here"), and a yes given to that card covers it. Someone who said yes before the count was on is
  asked in the panel instead. "Stop, and remove mine" deletes their rows and the id.
- **What the page is given.** For each moment, pooled over its arms and for each arm: how often it ended
  each way, and among how many people. A cell fewer than ten people have met says nothing (`CROWD_MIN`).
  Read at most every five minutes.
- **Where a call starts** (`callFor`'s third argument). From what people do at that moment (how often
  anything, and which thing), read by the arm about to be met. The echo then moves by how this person has
  DIFFERED from people so far: anywhere, in the family, here. This is the paper's echo, crowd + κ(own −
  crowd), three times over. Helping where few help says more than doing what everyone does. With no count
  it is exactly C89's arithmetic (a test holds the two equal).
- **The bar.** What most people did there is sealed beside the echo's call, as the count stood, and opened
  with it: "where enough people have been before you: what most people do was right 6 times, your echo 7".
- **Never the engine's, never the study's.** A row moves no echo and is in no export. A pilot visit adds
  nothing. Nothing here is registered.
- **Its first migration did not apply, and only a real Postgres said so** (⚑59's class, again). Every test
  here runs on the in-process store, and all of them passed. On PostgreSQL 16.15 the first
  `0040_open_moments.sql` failed: `subquery uses ungrouped column "m.arm" from outer query` (the view
  grouped by `coalesce(arm, '-')` and counted people in a correlated subquery). It was caught by the
  dry-run before anyone applied it, and the file was corrected in place, since it had never run anywhere.
  As it stands (sha256 `b7aeaacd…c696`), on PostgreSQL 16.15:
  - the schema and the ledger from the one-file SQL are identical to the runner's over 0001–0041;
  - a second run refuses; a failure injected mid-way leaves the ledger at 0031 and neither new table;
  - the count gives the right people per arm, takes a row once, refuses a bad visitor, seal or cell, and
    removes exactly one visitor's rows;
  - with Supabase's default grants emulated, `anon` and `authenticated` read nothing from the table or the
    view. The view's `security_invoker` is what keeps that true: without it `anon` read the counts. It
    needs PostgreSQL 15 or newer.
  - Not run: PostgREST itself, so the service role's reach rests on Supabase's defaults, emulated.
- **One file for Supabase.** `~/Desktop/echo-supabase-0032-0041.sql` (ten migrations; refuses unless 0031
  is recorded and none of 0032–0041 is), and `echo-supabase-0040-0041.sql` for a database already at 0039.
- **Tests** (`apps/web/tests/crowd.test.mts`, 9): a row taken only if every part is real; nothing said of
  a moment until ten people have met it, by arm and pooled; the crowd's call by arm, then by moment, then
  not at all; a call starting from the count and moving by the difference, equal to C89's with no count,
  and a share staying a share however far a person is from people; the crowd's call under the seal; the
  route off, on, taking a row once, keeping an answer five minutes, giving a visitor's rows back, and
  refusing what is not a visitor or not rows; the consent card naming the count only where it is on, with
  every earlier promise still made.

**Not decided here** (the owner's): whether to switch it on, and with which words; whether the open
world's moments become a study of their own (C88 left this open, and it needs its own consent and its own
ethics); and what would make the count trustworthy enough to cite (⚑67).

## C92 — how far people come: a number a day for each step of the way in

What it answers: with a way in and something at the end of it (C89), the first question is how many who
arrive open an envelope, and how many of those bring a friend. Nothing measured it. The only funnel in the
code was the old /play's, kept in localStorage and sent nowhere.

- **What is counted** (`apps/web/src/lib/steps.ts`): a closed list of fourteen steps. The landing opened;
  "Walk in" pressed; the open world arrived in; yes or no to being watched; a first moment met; envelopes
  opened; the six lines given; a friend's link made; a friend's link opened, finished, and walked in from;
  the evidence opened; the audit opened. Running an audit is deliberately not a step: the tool's promise
  is that nothing leaves the page once a panel is in it, and a count sent then would be a request,
  however empty.
- **What is kept** (`db/migrations/0041_steps.sql`): a day, a step's name, a number. No id, no address, no
  agent string, and nothing in the browser. A page counts each step once for as long as it is open, so the
  numbers are page loads that got that far, and a reload counts again: the price of keeping nothing.
- **It cannot break the page.** `POST /api/steps` answers 204 whatever happens, and the page never waits
  for it. Before migration 0041, or with no database, a step is simply not counted.
- **Whose numbers.** `GET /api/steps` gives the last sixty days to whoever holds the pilot's admin token
  (`ECHO_PILOT_ADMIN`, `x-pilot-admin`); to anyone else there is no such page.
- **Not counted:** a pilot visit and a demo visit (they are not the way in), and nothing inside the world
  beyond the steps above. What a person does there is the echo's and the envelopes', under their own
  consent.
- **Tests** (`apps/web/tests/steps.test.mts`, 5): the list closed and storable; 204 for anything sent; the
  owner's door (no token, a short one, a wrong one, the right one with nowhere to read from); a page
  counting a step once, sending only its name and surviving a dead network; the table holding three
  columns and nothing that could say who.

**Not decided here:** whether to add a page that draws the numbers (they are a table of days today), and
what counts as a returning visitor without keeping anything that could say so.

## C93 — a twin from your words: the kind of twin the field sells, built from a paragraph, held against the echo

What it answers: the paper says a twin built from what people say loses to watching. The six lines (C89)
are that twin at its plainest: they take a person at their word. Nobody could try the real thing on
themselves: a language model's twin, made from their own description, the way the products the audit
measures are made.

- **A paragraph, one press** (`apps/web/src/lib/knowable/twin.ts`, `lib/twinModel.ts`, `/api/twin`). Twenty
  to six hundred characters go once to a language model, which picks one ending for each of 58 situations:
  every moment that can begin, once for each arm of its experiment.
- **Only choices come back.** The model answers into a schema of each situation's own endings, and the
  server checks every one again against what that moment can end in (`readTwinCalls`). Anything else is
  dropped. Nothing the model wrote but those ids reaches the page.
- **Sealed and counted like the rest.** The twin's call for a moment is under the seal beside the echo's.
  A twin made mid-visit applies only to envelopes sealed afterwards. The count holds the twin and the echo
  to the same moments: the ones the twin called.
- **A contestant, never an input.** `callFor` does not read it. The friend's link does not carry it.
- **The consent card says the echo notices "never what you type", and that still holds.** The paragraph is
  typed, so the view says above the button where it goes (once, to a language model run by Anthropic),
  that ECHO does not keep it, that only the twin's guesses are kept, in this browser, and that the echo
  never reads it. It is sent on the press and not before. It is not stored, not logged and not returned.
  What Anthropic keeps is theirs to say, and the view does not promise for them.
- **It spends, so it is the owner's to switch on.** A press is a paid call a stranger with no account can
  make. On a deployment there is no twin until `ECHO_TWIN=1`, a key, and a counter to count presses on:
  five an hour from one address, and a press that cannot be counted is refused. A key set for the
  villagers does not, by being there, open a second way to spend it. Under `next dev` a key is enough.
- **The model.** `claude-opus-5-5` at low effort unless `ECHO_TWIN_MODEL` names another: the claim the twin
  is held against is that words lose to watching, and a weak twin would prove nothing.
- **Measured** (2026-11-12, two paragraphs through the route, the repo's own key): 7.8 s and 6.7 s; 58 of 58
  situations answered with a real ending both times; about five cents the first press and under two once
  the unchanging part was read from the cache. A warm, helpful paragraph and a blunt, self-interested one
  differed at 53 of 58: the old man with onlookers (help, walk on), the nine-coin purse (leave it, take
  all), the wrong basket (not mine, take it), the rude man (sorry, answer back).
- **Tests** (`apps/web/tests/twin.test.mts`, 17): every situation and arm asked once with only its real
  endings; unknown situations and endings dropped; the twin's call under the seal; given after, it cannot
  reach back, and it never moves the echo; the count; kept and forgotten with the envelopes and absent
  from a friend's link; the prompt's promises; off without a key; on a deployment, off without the switch
  and off without a counter; the length checked before anything is spent; one call a press; only ids
  back, never the paragraph; a model that refuses or answers in prose makes no twin; the limit; the panel
  silent where no twin can be made, and the sentence above the button in both languages. Proved to fail:
  with the server's check skipped, two tests fail.

**Not decided here** (the owner's): whether to switch it on, and at what cost a press; and whether the
words of visitors who agree should ever be kept for research, which they are not.

## C94 — C89 to C93, read by someone who did not write them: two promises that were not kept, and what changed

What it answers: C89 to C93 were written, tested and browsed in one night by the same hands. A reviewer who
had written none of it read the diff against what the decisions promise, and proved what it found with
small scripts. Two findings broke a promise made to a visitor. Neither was caught by a test, because
nothing tested the place they lived in.

- **Erasing did not erase the envelopes.** The page kept the record in memory and wrote the whole of it to
  the browser after every change. So removing the key from storage (the demo's "erase everything now", the
  mirror's "erase everything") erased nothing: the next moment to begin wrote it all back. The harness
  showed six envelopes back in storage after an erase. And on production as it stands the mirror's erasure
  stops at the server's refusal, before any key is cleared.
  - The keeping is now its own module (`lib/knowable/keeper.ts`), where a test can hold it. An erasure
    anywhere on the page tells it (`echo:envelopes-forget`): the record goes from memory and from the
    browser, and nothing more is sealed, kept or written on that page, though the world goes on.
  - The mirror erases the envelopes whether or not the server answers: they were only ever in the
    browser, and do not wait on it. Its message says so, and says the rest is still to be tried again.
  - "Forget all of this" in the panel is the other thing: the record goes, the echo goes on watching and
    starts again from nothing.
- **After a raft crossing, outcomes settled the wrong envelopes.** A layer numbers its moments from zero
  in every world a page builds, and the page named a moment by the page alone. The second village's first
  moment got no envelope, and its outcome settled the first village's never-seen purse: "a purse lying in
  the grass: answered warmly", with every seal whole. A moment is now named by the page, by which of the
  page's layers it came from, and by the layer's own name (`refOf`).
- **The count said "on" with no table to count in** (the switch set, migration 0040 not applied). The
  consent card then carried the count's sentence, an id was made for rows that could not be added, and an
  erasure refused for want of the table. `GET /api/calls` now says `on: false` whenever the count cannot be
  read.
- **One bad row refused a whole batch, and the page sent the same batch again for ever.** The route takes
  what it can and names what it will not; the page stops offering those.
- **A demo guest added to the count on the machine owner's yes.** A demo visit no longer counts at all.
- **A yes could cover the count's sentence unread.** Whether the count is on is asked of the server, and
  the answer can land a moment before the click. A yes covers the count only if its sentence had been on
  the card two seconds; otherwise the panel asks, in its own words.
- **Switched off after someone added to it, the count hid their rows from them.** The panel now says they
  are still there and offers to remove them, and no longer says "kept in this browser only" beside them.
- **Any site could make its visitors call the routes.** They take no identity on purpose, so a form on
  another site could post to them as `text/plain`, and on `/api/twin` each visitor would spend a paid call
  under their own five an hour. The four routes now hear only a request declared as JSON that a browser
  does not say came from elsewhere (`lib/fromHere.ts`): a browser will not send that across sites without
  permission this site never gives. A script with no browser behind it is still served.
- **A cell that was not a number took 26 seconds to refuse** (`lib/knowable/csv.ts`): a long run of digits
  with a letter at the end made the pattern try every split. Anyone could send one to the audit's endpoint.
  The pattern now reads each character one way; 160 KB is refused in under half a second.
- **Smaller.** A name every object has (`constructor`) passed for a moment's kind and threw further on. At
  an even heat the echo called "walk on" and was recorded as expecting the family's act. Pointing a pedlar
  the way twice read "you walked past both"; the line now says what the family's act is (giving one's
  time). The touch buttons for the pack sat under the walking pad, which takes every tap there. The
  Turkish for "your echo sealed n guesses about you" read as guesses about the echo.
- **The friend's page carried the whole planet.** To name a handful of moments it loaded every string of
  the app and all of `@echo/planet`: 290 kB of script before a friend, often on a phone, could read a
  word. It now reads a small catalogue written out from the same sources and held to them by a test
  (`scripts/moment-catalogue.mjs`, `lib/knowable/guessPage.ts`): 115 kB, of which 103 is shared by every
  page. The old reading of a link and the new agreed on 300,540 made-up links before the old was removed.
  The landing no longer carries the app's strings either (`lib/lang.ts`): 234 kB to 205.
- **Not changed, and said instead.** A twin that answers only some of a panel gets its crowd on its own
  cells and its ceiling from the whole panel, so its share of the knowable is approximate (in a made-up
  case, 68% where 57% was right). The arithmetic is `audit.py`'s, and the paper's numbers are made with
  it; changing it is the research's decision, not a port's. `/bench` now says so where it says what was
  scored (⚑67).
- **Tests that could not fail, replaced or added.**
  - `tests/keeper.test.mts` (5): changes in order; forgetting; an erasure while a seal is under way and
    others wait, and moments after it; a moment named by its layer; a request from our own page.
  - `tests/e2e/envelopes.spec.ts` (+1, 5 in all): a moment that happens on the page is sealed and
    settled under its own name; after an erasure another is met and nothing is written.
  - The count: a route that cannot read; a batch with bad rows; another site's request; the panel with
    rows left behind. The twin and the audit: another site's request. The audit: the interval's width
    held to 95 of 100 (a 90% one fails); eighteen people fitting nothing and sixty fitting; the long cell.
  - Proved to fail when the defect returns: the keeper without its stop; the count answering "on" unread;
    the panel's mount cut (the browser spec says "O reached nothing").
- **Measured after the changes**, on a production build with no secret set and nothing behind it (the live
  site's own state: the identity mint answers 503, `/pilot` 404): from the landing, "Walk in"; twelve calls
  sealed, ten settled, six right where a know-nothing guess would expect four; fourteen seals whole; six
  lines kept; a link made; the friend's page counted three of eight against the echo's five. With the
  count switched on over an in-process store: the sentence on the card, the rows sent, what most people
  did beside each call, and "stop, and remove mine" leaving nothing.

**Not decided here:** whether the audit's share for a twin with partial coverage should use a ceiling on
its own cells (the paper's to decide, with its numbers); and whether these routes should take an identity
after all, once there is one on production to take.

## C95 — the same code read a second time: what an erasure still left behind, and one helper for all of it

What it answers: after C94 a second reviewer, who had written none of it and had not seen the first
reading, read C89 to C94 again. Tests and types were clean. Ten findings; none is live on production as
it stands (the count is off, there is no identity there), one would be the day either is switched on.
Seven of the ten were about erasing. The first reading had fixed two erasing pages; the third was missed
because each page kept its own list of what to clear.

- **`/account` erased a person and left their envelopes** (and their rows in the count). Its list had five
  keys, none of them the envelopes', and the page then said "not even your echo".
  - There is now one helper, `lib/knowable/erase.ts`: the count's rows are removed by their id, the id is
    let go only once they are gone, the page's keeper is told, the keys go. The mirror, `/account`, the
    demo's end and the panel's own "remove mine" all go through it, and a test reads the three pages'
    sources to see that none keeps a list of its own (L5).
  - A demo's end passes `count: false`: a guest on someone else's machine must not remove the owner's rows.
- **An erasure lasted until something happened in another tab.** A village left open in a second tab held
  the whole record in memory and wrote it back at its next moment. The page now listens for the record's
  key going from the browser's store, and ends its keeping as it does for an erasure of its own.
- **On production the mirror could never erase anything.** With no identity configured the delete route
  answers 503, and the mirror stopped there and kept every key, telling the visitor to try again.
  - A refusal for want of a signature, by a browser that holds none, now means what it is: the server
    never took anything under this browser's id, so what there is of the person is here, and is erased
    here (`refusedUnsigned` in `lib/identity.ts`; the same rule on `/account`). A signature the server
    will not take is still a failure, and the id is kept to ask again with.
  - The mirror's sentences were not true ("only ever in this browser" where rows had gone to the count;
    "nothing was cleared" after the envelopes had been). They now say what happened. A failed erasure
    has a way to ask again; one that erased everything but the count's rows stops the watching, says so,
    and offers the way out.
- **A removal that never reached the count hid the rows it had failed to remove.** "Stop, and remove mine"
  stopped the adding, failed to delete, and the panel went back to offering "add mine". The panel now says
  rows are still in the count for as long as the id is kept, whatever the count's switch, and offers to
  remove them. "Forget all of this" erases the record here either way: it was only ever here, and no
  longer waits on a server it never depended on.
- **A demo guest's envelopes could be sent later under the owner's id.** An envelope sealed in a visit
  that does not count is marked (`here`) and never sent, whoever says yes in that browser afterwards.
- **A row went to the count under the village the raft had landed in.** An envelope now carries the parcel
  it was sealed in. Both marks sit beside the seal, not under it, so older records still check whole.
- **An envelope for a moment a later build has dropped threw in the panel.** Such an envelope is neither
  shown, counted nor sent (`known`).
- **After an erasure the page went on saying it seals.** The panel and the meter now say that nothing more
  is sealed on this page.
- **The reveal on the landing never played for anyone running the site locally** (React runs an effect
  twice in development; the first pass set the "seen" key and the second read it).
- **A friend's link arrived in a chat as a bare address.** `robots.txt` disallowed `/guess`, which stops
  the fetch that reads a page's title and picture. The page says `noindex` itself; the disallow is gone.

**Tests.** `tests/erase.test.mts` (7): the helper against a browser made of three fakes (reached, not
reached, never added, a demo's end), the helper and the keeper joined as the page joins them, the three
pages' sources, the refusal rule. `keeper.test.mts` (+1): one number a layer. `envelopes.test.mts` (+3):
where an envelope was sealed and a demo's never sent; a dropped moment; the panel's two new lines. Four
defects put back one at a time each failed exactly one test. In a browser (`tests/e2e/envelopes.spec.ts`):
the erasure tests now wait until a moment has BEGUN after the erasure before they look, since one begun
before it writes nothing when it ends and the old test could pass with the defect in place; a new one
erases from another tab; a new one erases from the mirror with the server answering as production does.

**Not decided here:** two tabs of the village open at once keep one record, the last to write (⚑67); and
whether an erasure in one tab should also end the *watching* in another, which today goes on until that
tab is reloaded.

## C96 — said in words, in one place: one header for the pages, one panel for the echo, a menu in two groups

What it answers: the owner showed the site to people and they understood nothing. "Complicated everywhere",
"getting from one place to another is very hard", "it looks machine-made". Screenshots of every surface,
taken before anything was changed, showed why, and none of it was a missing feature:

- **Five page frames.** The landing, the evidence pages, a friend's link, `/account` and the village each
  had their own header, their own type and their own button. The landing's nav was in the pixel face and
  went to three places on that page; the evidence had two tabs and no way to the village; `/account` was
  a monospace card that offered a way "back to your island", which no longer exists.
- **In the village the main thing was the hardest to find.** Top left, a pill of eight dots over a dashed
  line, with a bare number under it once there was something to open. The menu was seven lines of one
  weight ("What your echo sealed", "How your echo sees you", "What is being measured"…). The envelopes,
  the mirror, the friends' panel and the report had four frames, four places and three ways to close,
  and two could be open at once (the mirror under the inspector). The inspector, which says
  "ML_SERVICE_URL is unset" and cites this file, was a menu line of the same weight as the rest.
  Stopping the watching and erasing everything were the foot of the mirror, under eight empty lines.
  The keys were two lines of text that left after nine seconds; the pack had a key and no line at all.

**Decision: nothing is removed, and everything is said in words, in fewer places.**

- **One header and one footer for every document page** (`components/site/SiteHeader.tsx`,
  `SiteFooter.tsx`): the same five places in the same order (how it works, the story, the evidence, the
  twin audit, the waitlist), the language, and one filled button, "Walk in". Under it on a phone, a sheet
  with the same. The footer lists every place on the site in three short lists.
- **One set of controls** (`globals.css`, `@layer components`): `.btn` with `-primary`, `-ghost`,
  `-danger`; `.field`; `.eyebrow`; `.text-link`. Sans for what is read or pressed, serif for titles, the
  pixel face for the wordmark and for the pages of the legend's book, which is that book's own voice.
- **One answer to "what is open" over the world** (`lib/panels.ts`) and **one frame** for it
  (`components/world/Panel.tsx`). The four that are about the echo are its four pages, under one row of
  tabs: Guesses (the envelopes), How it sees you (the mirror), Friends (two echoes meeting), Privacy.
  Opening one closes the rest; the inspector and the pack close a panel and are closed by one.
  - **Privacy is a page of its own.** Watching on or off, the villagers' cloud voices, erasing
    everything, your id: each a line with its own button. The mirror's page says where they went, and
    the privacy page has the line to the inspector ("what is measured, in detail").
  - Every hook a test or a key used is where it was: `O`, `Y`, `` ` ``, `Esc`, the `echo:*` events, and
    each panel's own `data-` names.
- **The HUD says what things are.** The echo's mark carries its name ("Your echo"); what is waiting says
  what it is ("2 to open"); the three buttons are Map, Menu, Exit.
- **The menu is in two groups under two small headings.** Your echo: its guesses (with how many wait),
  how it sees you, meet a friend's echo, privacy and your data. This place: your pack, sound, how to
  play, report a problem. Then the language, and at the foot, quietly, what is measured in detail and
  the cell's code. A pilot visit has no group for the echo at all (C75).
- **How to play is a small card**, with one sentence for what there is to do here and the keys as keys.
  It is shown once after the consent question, closed by the person, and opened again from the menu.
  It takes no pointer but its one button's, so the world behind it can still be dragged.

**What moved, so it can be found.** Stopping the watching and "erase everything": the mirror's foot →
the echo's Privacy page (menu, "Privacy and your data"). The inspector: a menu line among the others →
the menu's foot and the Privacy page; `` ` `` still opens it. The way back, "Planet" → "Exit". The
evidence pages' two tabs → the site header's "Evidence" and "Twin audit".

**Tests.** `tests/panels.test.mts` (4): one panel at a time and a panel closing only itself by name; the
frame's four tabs and one cross, and the report's title; every panel asking the one answer and wearing
the one frame; the privacy page holding every control the mirror's foot had. `tests/worldHud.test.mts`
(+1): the buttons' names, the two groups and what is under each, the pilot's gate. The chip's test now
reads "4 to open". In a browser, the mirror's erasure tests go by the Privacy tab.

- **The landing, section by section** (done by a second pair of hands, to this design): the hero keeps
  its composition and offers two things, the filled "Walk in" and a link to how it works; every section
  hangs from the header's left edge with its object on the right; the legend's book has one frame, Back
  and Next, and "1 / 8"; the waitlist's form is beside the roster and reachable on a phone without
  scrolling past nine portraits; the demo's button is the quiet one. `/account` is the same page in the
  site's type, with its logic untouched. The card for a parcel picked on the planet is in both
  languages and in the site's buttons.
- **The privacy page is in both languages**; the reading on the page before it is still English (⚑58).

**Not decided here:** the reading's own words in Turkish (⚑58); the villager conversation, the demo's and
the pilot's overlays were looked at and left as they are; `/bench` and `/audit` stay English.


## C97 — the village opens in turns: the waitlist first, a short look, and a landing in one face

**Date:** 2026-11-13. **Asked for by the owner**, in these words: the site should lead a visitor onto the
waitlist, easily; a visitor may walk the village for ten seconds at most and is then sent to the
waitlist, and the landing sends them there too; and the landing "is still AI slop": the typefaces are not
consistent, there are straight lines between everything, and the planet loads late and sits on the text.

**What was there** (photographed first, desktop and phone, before anything was changed):

- **The page's main action walked into the village.** "Walk in" was the one filled button, in the hero,
  in the header and again under the three steps; the waitlist was the fifth link of the header and a
  section four screens down, where a figure had to be picked before two fields appeared.
- **A reveal held the page shut for four seconds** (`Splash`): the wordmark letter by letter, a tagline, a
  second's dwell, a fade.
- **No typeface was the site's.** "Sans" and "serif" were whatever the visitor's machine had (New York
  and San Francisco on a Mac, Cambria and Segoe on Windows, Noto and Roboto on a phone), so no two people
  saw the same page; the headline's second line was italic and violet; every title had a small spaced
  label in capitals over it; the hover card on the planet was in the pixel face, in English only.
- **A hairline over every section**, under the header, over the footer, down the side of the finding and
  between the lines of the phone's menu.
- **The planet filled the hero behind the words.** On a phone the headline was set over a turning sphere.
  Everywhere it appeared all at once, a second or two after the page, because its code was only asked for
  once its numbers had arrived.
- **A Turkish reader was served the English page**, and every word changed when the script arrived.

**Decision: the list is the first thing on the page, the village is a look, and the page is one face.**

- **The waitlist is a name, an email and a button, at the head of the landing**
  (`components/site/WaitlistForm.tsx`). It posts what the roster's form posts, without a figure. Its
  checks are the route's own, made first in the reader's language. The header's filled button is "Join
  the waitlist" on every page. The roster is the optional second step, "Who will you be in the village?"
  (`_landing/CharacterSelect.tsx`): it knows who has just joined above (`lib/waitlistSeat.ts`, kept for
  the page only), does not ask twice, and saves the figure to the place they have. The count of places
  ("1,074,936 of 1,074,942 left") is no longer drawn: true, and of no use to someone deciding.
  - **Someone already on the list keeps their character.** `waitlist_join` writes the source and the
    figure it is handed, so a second signup through a form that says nothing of a figure would have
    cleared the one they chose. The short form sends `keepCharacter`, and the route hands the function
    what the row already holds (`api/waitlist/route.ts`, step 3b). No migration.
- **A visitor without a turn is given a ten-second look** (`lib/preview.ts`, `lib/previewPass.ts`). The
  parcel route asks the server once and hands down one prop (`components/planet/ParcelVisit.tsx`). On a
  look the question about being watched is never asked, so someone who has never said yes is not
  measured and nothing is made or kept; a count runs from the moment the world is on the screen; at its
  end the village is unmounted and the waitlist stands where it was, over the look's last frame
  (`components/world/PreviewGate.tsx`). It is a door for a visitor, not a lock.
  - **Where.** In turns wherever the site is built for visitors (a production build); open as before on a
    development server, where the tests and the day's work are. `ECHO_OPEN=1` opens a production build
    to everyone (the day the turns end; a browser test that plays a production build right through).
    `ECHO_GATE=1`, or `?look=1` on one address, gives a development server a visitor's look.
  - **A turn is a link**, `/in/<code>`, for a code on the deployment's `ECHO_PASS` list (commas between,
    eight characters or more). It leaves a cookie holding a digest of the code and walks into the open
    village. Taking the code off the list ends the turn of everyone who came by it. Until `ECHO_PASS` is
    set there are no turns to give.
  - **Not a look:** the pilot's visit and the five-minute demo (`/pilot`, `/you`) mount the world
    themselves and are as they were.
- **One family** (`app/layout.tsx`): Hanken Grotesk, served by the build with the page, with the Turkish
  letters. `font-serif`, which marks a title in some thirty files, now names the same family at a heavier
  weight (`tailwind.config.ts`, `globals.css`), so the world's chrome and the evidence changed with the
  landing and nothing had to be touched one file at a time. The pixel face is the wordmark's, and the
  legend book's own. No italics, no label in spaced capitals (`.eyebrow` is a small label in the site's
  face on the two pages that still have one).
- **No rules.** Sections are set apart by space (`_landing/Section.tsx`); the finding stands on a surface
  a shade under the page's; the footer is that shade; the header has no line under it, and is opaque
  with a phone's sheet open.
- **The planet has a box of its own**: beside the words from `lg`, under them on a narrow screen. Nothing
  is over it or under it. Its code is asked for beside its numbers, and it comes in over most of a second
  once it has drawn (`.arrive`). It can be pointed at only with a wide screen and a pointer; under the
  words on a phone it is a picture and takes no thumb. Its hover card is in the site's face and both
  languages.
- **The landing is built in both languages and served in the reader's** (`middleware.ts`,
  `lib/langOf.ts`, `app/tr/page.tsx`, `lib/servedLang.tsx`): their own choice (now also kept in a cookie),
  failing that the first language their browser asks for that we have. Both builds are static; `/tr` is
  also an address of its own, with its own title, description and share picture, for a link meant to be
  read in Turkish.
- **In plain words.** The headline is the owner's sentence: "Yaptıklarından seni öğrenen, sonra senin
  gibi davranan bir agent." The three steps say what happens (you walk; it watches what you do; it acts
  like you when you are away) and no longer speak of sealing and envelopes.

**The same night, from the owner trying it.**

- **A place taken is answered with a message.** He joined, and waited for an email that no code sent: one
  went out only once a portrait had been drawn from a photo. Now a first signup is confirmed at once
  (`lib/waitlist-email.ts` `sendJoinedEmail`, `api/waitlist/route.ts` step 6), in the language the form
  was read in, with a text part, nothing remote in it, and one sentence for whoever did not sign up. The
  route waits for the provider's answer (six seconds at most) and says it (`emailed`); the page speaks of
  a message only when one went. A repeat is answered again only if the last signup was more than ten
  minutes ago: that is how someone who saw nothing asks once more, and why a stranger cannot have it sent
  to an address over and over. A provider that refuses costs nobody their place. The portrait's email no
  longer says a village is open.
- **A look is thirty seconds**, not ten (`lib/preview.ts`): ten was too short to see anything in. The
  landing and the footer say the number from the constant.

**What went, and where.** `Splash` and the spring over the scroll wheel (Lenis): gone. The legend's book:
a page of its own, `/story`, in the header and the footer. The trailer and "Walk the demo"
(`_landing/DemoEntry.tsx`): off the landing and out of the tree; the film is of an older world, and its
files are still in `public/`. `/demo` still redirects to the demo parcel, which is a look like any other.
The header's row is three places (how it works, the evidence, the story); the twin audit and your data
are in the footer and in a phone's sheet.

**Counted** (`lib/steps.ts`): `joined`, a place taken, and `gated`, a look that reached its end. `walk_in`
is now the press that begins a look.

**Tests.** `tests/preview.test.mts` (6): where the village is in turns and the two settings that move it;
a turn's cookie being a digest, and a code off the list ending it; the language a page is served in; the
route asking once, a look never being asked the question and ending with the village gone, the pilot and
the demo passing no look; the landing's first action being the form, with no rule, italic or spaced label
in its code. `tests/waitlistShort.test.mts` (4), the route as the real handler: a place with no figure; a
figure and a photo kept on a second signup; the roster still changing the figure; the route's own checks.
In a browser, on a production build: a look on a desktop and on a phone to its gate, the
form's refusals in Turkish, `/in/<code>` right and wrong, a forged cookie.

**Not decided here:** who is given a turn and when (there is no invitation sent by the list yet; a turn
is a link the owner hands out); whether a look should end sooner for someone who has already joined;
`/bench` and `/audit` keep their own rules inside tables and are still English; a friend's page still ends
on "Let an echo watch you", which for a friend without a turn is now a look; the ad film's end card still
says "Walk in".

## C98 — acts that are really done: every act its own motion, the thing in the hand, a seat sat on

**Date:** 2026-11-13. **Asked for by the owner**, in these words: the stall with the jars near the way in
"does not work, then all at once it is spammed"; every job is the same back and forth ("you are told to
draw water with someone, it does its back and forth; you are to take the jars, it does its back and
forth"); "they must all be different, really the job's own"; people sitting beside you still do not sit
in the right place; and "if it says throw the ball back, it really throws the ball again. It does not
show it as if it were done. It really does it."

**What was there.**

- **One motion for everything.** The rig had nine poses and one "work" pump for five of them; 144 verbs
  shared them. The thing acted on did nothing until the bar was full, and then changed all at once: the
  jars went, the ball was somewhere else.
- **Nothing was ever in a hand.** A jar taken, a ball thrown, a bucket drawn: none of them was drawn.
- **The body did the act from where it stood**, up to three metres off, facing the thing.
- **Sitting was a chair's pose wherever one stood.** On a bench the stranger sat in the air in front of
  it, facing it; a moment's sitter was set in front of the plank and turned along it; the old on their
  seats were pushed off them by the stranger coming near; two elders could be given one seat; and by a
  fire or on the sand everyone sat on a chair nobody could see.
- **The villagers at work all did one thing** with their arms, whatever their trade.
- **The stall** (measured in a browser on a copy of the code as it stood, four ways of arriving):
  - E pressed without letting go of W was abandoned within a tenth of a second, with no line and no jar,
    and sent to the echo as a refusal: "it does not work".
  - E held down began the act again the instant it ended, as often as the key repeated: seven acts in
    ten seconds, the last three on sand where the stall had been, each sent to the echo: "spammed".
  - On a look (C97) anything that touches somebody was refused with "Answer the card first", and no
    card is ever shown there.
  - With the card up, the bar and the line were drawn across the card's text.
  - The next thing by the way began on the frame the last was answered, and two could begin a fifth of
    a second apart: the stream's gap ran only from an ending.

**Decision: the registry says what the body does, the rig does it, and the thing moves as far as the
hand has got.**

- **Every verb names its gesture** (`packages/planet/lib/affordances.ts`, `Verb.gesture`, 82 of them in
  `GESTURES`), and what the gesture does with the hand (`GESTURE_HANDS`: takes, leaves, flies). A test
  holds that no gesture carries more than a tenth of the timed verbs.
- **The rig moves each one its own way** (`apps/web/src/game/three/gestures.ts`): a pure function of
  the seconds into the act, with the hands taken to where the thing is by the arm's own two bones
  (`character.ts` `stretchCharacter`), and a report of when the hand closes, when it lets go, and how far
  the act has got. Taking three jars is three reaches; drawing water is hand over hand on a rope;
  throwing winds up and lets go.
- **The body steps up to the thing first** (`game/world/playerLayer.ts`, `lib/actSites.ts`): the act's
  clock, and its bar, start when the feet are there. A body that cannot get there in a second and a half
  does it from where it stands.
- **What is taken is in the hand, and what is thrown crosses the air**
  (`game/world/handThings.ts`): a jar, a coin, a loaf, a log, a ball; an arc, a roll, a skip over water,
  a fall, a spray of grain; a bucket on its rope down the well; rings where a pebble went in.
- **The thing's own layer moves it as far as the body has got** (`momentsLayer.ts`, `mine(l)`): jars
  leave the stall one at a time as the hand closes on them; the children's ball is the stranger's while
  it is in their hand and in the air, lands where it was thrown, and the game goes on from whoever
  caught it; the cart moves with the shoulder; the gate swings with the arm; the logs go onto the pile
  one by one.
- **A seat is sat on** (`packages/planet/lib/village.ts` `BENCH`, `benchSeat`, `benchPlace`;
  `game/world/seats.ts`). A bench is described once and the mesh, the villagers, the moments and the
  stranger all read it. The stranger walks to the seat and is put on the plank, facing out, at the
  plank's height; whoever is on it keeps their place or moves along, and is not pushed off; no two
  elders share a seat. **With nothing to sit on, a body sits on the ground**, knees up, arms round them
  (the stranger and the crowd both). At a tree, a rock or a log one sits with the back to it.
- **Each trade has its own task** (`game/world/crowd.ts` `taskPose`, `TASK_OF_TRADE`, 16 of them),
  **and the thing it is done to** (`game/world/workThings.ts`): the potter's wheel with the pot turning
  between the palms, the loom, the anvil and the hammer that comes down on it, the log and the saw in
  it, the rock and the pick, the net on its rack, the load on its rope, the broom, the mortar and its
  pestle, the table. Where each stands is measured from where that task's hands are. What someone works
  at stays where they left it while they are away.
- **One press is one act** (`components/world/Interact.tsx`): a repeating key is not a press; a moment
  answered is not offered or begun again; walking that was under way when the act began is not a wish
  to stop it (let go and asked again, it is); on a look nothing waits for a card; the bar and the line
  stand clear of the card while it is up.
- **Things by the way come one at a time** (`momentsLayer.ts`): the stream's gap runs from a beginning
  as well as an ending, and nothing begins while one just answered still stands.

**What this changes in what is measured.** An act begun while walking used to be sent as a refusal after
a tenth of a second; it is now the act. A held key used to send the same answer several times; it sends
one. Nothing else about a measurement moved: the verbs, their cues and their lengths are as they were,
and an act's length is still its `holdS`, counted from when the feet arrive.

**Looked at, not only read.** `/dev/gestures` draws any gesture at six moments, `/dev/work` every trade
at its task with its things (dev only, linked from nowhere). In the village itself, filmed in a
browser: three jars taken from the stall one by one; the ball picked up and thrown to the children, and
the game going on; water drawn at the well; sitting down on a bench beside an old man already on it,
who keeps his place, the two a metre apart and facing out; sitting by a rock and under a palm; a held
key and a key pressed while walking each giving one act, and a held key inside a look; a potter, a
weaver and a farmer at their work.

**Tests.** `packages/planet/tests/affordances.test.ts` (every verb has a known gesture; what gives
takes, what throws flies), `packages/planet/tests/bench.test.ts` (3: seats on the plank, facing out,
never shared). `apps/web/tests/gestures.test.mts` (8): the rig moves every gesture the registry names;
no two gestures are one motion; the hand does what the registry says, one reach a jar; a hand that takes
goes to where the thing is; every trade has a task and no two tasks are one motion; the pot is between
the potter's palms, a tool is in the hand all through its stroke, the hammer meets the anvil, the saw is
in the log, and what is left standing has no tool in the air; the press, the repeat, the walk and the
card, as the code has them. `apps/web/tests/moments.test.mts` (+1): things by the way never begin
together, and none begins while one just answered still stands (it fails on the pacing as it was).

**Not decided here, and not done:** a fallen log or a rock is leant on, not sat on (nobody has measured
their tops); the trades' things appear the first time their owner is seen at work, not before; a
moment's own people at a task (the wall, the cart) have the moment's props and no tools of their own;
the stranger's hand holds one thing at a time; on a phone the same rules hold by reading (no key repeats
there), and were not filmed.

## C99 — the world first: the planet at the head of the landing on every screen, pressed with a thumb too, and English as the site's language

**Date:** 2026-11-13. **Asked for by the owner**, in these words: "when the phone opens it the world is
not seen. There is only text, and that looks very AI slop"; "on a computer the world stays below"; "I
want to see the world and it must be clickable"; and "the main language must be English".

**What was there** (the live page photographed first, at seven sizes):

- **Below 1024px the planet was under the words.** On a phone the first screen was a headline, a
  paragraph, two fields and a button; the planet began 700px down. A tablet upright, a computer's window
  at half a screen, and a laptop zoomed in to 150% (960px of width, 520 of height) were all the same
  page: the form, then a scroll, then the world.
- **It answered only a wide screen with a mouse.** Everywhere else it was a picture: C97 had said a
  canvas that answers a thumb takes the thumb meant for the page.
- **A browser set to Turkish was handed the Turkish page** (C97), whoever was reading and whatever they
  wanted. The owner's phone is set to Turkish.

**Decision.**

- **The planet's box is the first thing in the hero, and there is one of it**
  (`app/_landing/Landing.tsx`, `.hero-planet` in `globals.css`): over the words on an upright screen,
  the right half of one wider than it is tall. The stylesheet moves it with one query, by shape as well
  as width (`min-width: 1024px`, or 640px and at least five wide to four tall), because a short wide
  window has room for a planet beside its words and none over them. Two boxes with one hidden, and the
  script that mounted the planet in whichever showed, are gone.
- **On a phone the first screen is the world, a line under it, and the headline.** The form follows;
  the header's "Join the waitlist" is on that screen as on every other.
- **A place can be picked on every screen** (`components/planet/HeroPlanet.tsx`). A tap picks as a click
  does. The planet takes no drag, so a thumb that starts on it still scrolls the page (measured: 221px
  of scroll from a drag begun on the planet, and no card opened). What a pick opens is the same card: in
  the planet's corner where there is room, a sheet at the foot of the screen where there is not
  (`.hero-card`). The close look that follows a pointer is for a pointer; a finger does not get it.
- **One line says what it is and that it can be pressed**: "This is the world. Pick a place on it to
  look at." It goes while a place is picked.
- **How full of its box the planet is, is the stylesheet's to say** (`--globe-fill`, read at every
  resize; `PlanetGlobe` `fill`): nearly full over the words, less beside them where the box is the
  height of the screen.
- **English is the site's language, and Turkish is a choice** (`lib/lang.ts`, `lib/langOf.ts`,
  `middleware.ts`): the header's switch, kept in the browser and in a cookie. The middleware hands `/`
  in Turkish only to a reader who chose Turkish here; nothing reads what the browser is set to. With
  no choice made a page is read in the language it was built in, so `/tr` is still an address for a
  link meant to be read in Turkish. A choice made before today is kept.

**Looked at.** Seven sizes, before and after, in a browser set to Turkish: a phone as Safari shows it
(390 by 664), a small phone, a phone on its side, a tablet upright, a narrow laptop, a laptop, a desk.
A place picked with a thumb on the phone and with a mouse at 1440 and at 960 by 520; the card whole on
each. The page in English with nothing chosen, in Turkish with Turkish chosen, and `/tr` in Turkish.

**Tests.** `tests/preview.test.mts`: the planet's box stands before the headline and there is one
planet; the query that moves it; picking left out on no screen, and no hover card for a finger; a page
served in English, and in Turkish only to a cookie that says so, with the middleware reading nothing
else. `tests/i18n.test.mts`: nothing that decides the language reads the browser's.

**Not decided here, and not done:** the form is not on a phone's first screen (the header's button is);
the pilot's pages, once they are open, will also begin in English for a reader in Turkey; the
villagers' voice still listens in the browser's language, which is a guess at what is spoken and not
what is read; `tests/e2e/globePick.spec.ts` stays in quarantine (it reads a card that C96 reworded).

## C100 — shown, not said: the film on the page, how it works by doing it once, the thirteen twins drawn, and titles in the film's pixels

**Date:** 2026-11-13. **Asked for by the owner**, in these words: "Everything is very AI slop. All this
text, too much text, all of it"; "How it works 1, 2, 3 is a one-prompt job"; under it "13 of 13, I want
more taste there", "this evidence part is important and we do not press it enough, the research", and
"there is a silly thing round it, bad as UX and as UI"; and of the words at the head: "keep the unity,
but not this flat. Write it in pixels a little more, add animation, a character, something. You can
add the video."

**What was there** (photographed first, a computer and a phone, top to bottom): a headline, a
paragraph and a form in one grotesque; three numbered paragraphs under "How it works"; "13 of 13" and two
sentences in a rounded box a shade darker than the page; the roster. Nothing on the page moved but the
planet, and nothing on it could be done but type an address.

**Decision: the page draws and does what it used to describe, in the film's own hand.**

- **Two voices, one job each** (`app/layout.tsx`, `.font-display` in `globals.css`). What says what a
  thing IS, a headline, a section's title, the number that is the point, a line spoken in a pixel
  scene, is the film's pixel face (Jersey 15, served by the build, with the Turkish letters). What is
  read stays the grotesque. This takes back one line of C97 (titles in the grotesque's heavier weight)
  and keeps the rest of it: no italics, no spaced label over a title, no hairlines. The wordmark keeps
  its own face.
- **The headline is the same sentence**, in that face, with the two things it is about in the echo's
  colour and the word again behind each, fainter, a step down and to the right (`.echoed`). The
  paragraph under it is the film's last line: "A small village in your browser. You walk around. It
  learns you." The hero's words come up one after another as the page opens.
- **The film is on the page** (`_landing/Film.tsx`, `public/film/echo-calls-it.html`), first under the
  hero. It is not a video file: the film is drawn live by its own script (56 kB with its sound), so it
  is sharp at any size, wide on a wide screen and tall on a phone. Its frame is asked for only when it
  nears the screen; it opens on its own poster and its own Play; its two faces are served from beside
  it and it asks nobody else for anything; its language is the page's; its last button is the page's
  waitlist. The cut that is shared as a video is unchanged.
- **How it works is done once, not listed** (`_landing/TryOne.tsx`). A pouch of gold in the grass and
  nobody watching: the reader answers. A cloaked figure does what they chose, and its echo, the same
  figure in the echo's colour, does it a beat after. ECHO has seen them once, writes what they will do
  next and seals it where the envelope can be seen. A stall of honey with nobody minding it: the reader
  answers, the envelope opens, and its card says what was written and whether it was so. The three
  sentences that were three paragraphs are three marks over the scene, lit as they happen.
  - **What it does not pretend.** The call is made from the one thing it saw: whoever took the gold is
    called to take three jars, anyone else one. The page says so ("It had seen you once"). It is the
    finding below in miniature and nothing cleverer.
  - **Nothing chosen there is kept, sent or counted.** There is no request in the file.
- **The places are drawn by the film's painter** (`_landing/pixels.ts`, `_landing/PixelScene.tsx`):
  the sky in ordered dither, the moon, the houses and their windows, the grass that leans, the pouch,
  the envelope and its seal, moved here from the film so the page and the film are one place; and the
  stall and the figure, new, in the same hand. A scene is a small canvas enlarged whole by a whole
  number. It moves only while it is on the screen, at half the screen's rate; someone who asked for
  less motion gets one still picture with everything at rest where it would have come to.
- **The finding is a band of the page's own, and the thirteen are drawn** (`_landing/Evidence.tsx`). No
  box. The number as large as the screen takes, the sentence it is the number of, and beside them one
  row a published twin: where it scored as released, the line a guess that knows nobody scores, the
  line of the person asked again, and where the same twin lands after one look at what the person had
  done. The marks start where the twins were and go to where one look put them, once, when the chart is
  first seen. Every number is counted from the audit's record, as at `/bench`.
  - **The chart, by the procedure.** Before and after per item is a dumbbell on one shared axis; two
    series, so a legend; 10px square marks ringed in the surface, 2px lines of no colour of their own;
    the two standing lines named where they stand; words in the text's colours. The two hues were run
    through the validator on the band's surface (#120c19): amber #c9832f and the echo's violet
    #a06cd5 pass the lightness band, the chroma floor, the colour-blind separation and the contrast.
    Each row answers a pointer and the keyboard with its numbers; the same numbers are a table for a
    screen reader and the whole of `/bench`. The axis runs 0.66 to 0.84 and says so: these are places,
    not bars, and from zero thirteen marks are one smear.
- **The page ends where the film ends** (`_landing/Closing.tsx`): the village at dusk, its windows
  coming on one after another when it is first seen, and the list once more.
- **Order:** the hero, the film, try one, the evidence, the roster, the village.

**Looked at.** The whole page before and after on a computer and a phone; the film played to its end
in its frame and its last button pressed; try one played through every way (left and one, took and
one, took and three, looked for the owner and walked past) on a computer, on a phone, and in WebKit as
an iPhone with and without motion; the page in Turkish.

**Tests.** `tests/landingShown.test.mts` (4): the finding's three counts are computed and no count is typed,
every twin is on the side of its line the picture puts it on and inside the axis, the two colours are
the validated pair; trying one talks to nothing and calls by the one rule; the film asks nobody else
for anything, has its four font files, takes the page's language and ends on the waitlist; the page is
in two voices, in its order, and still for whoever asked. `tests/e2e/landing.spec.ts` (4): three ways
through try one with the card each should show and nothing sent, and a row and a table row for every
twin the headline counts.

**Not decided here, and not done:** the roster section is as it was but for its title's face; the film
on the page has no captions beyond its own words on the screen (it has no speech); what a visitor
chooses in try one could be the first thing their echo knows if they then join, and is thrown away;
`/bench`, `/audit` and `/story` have not been moved to the two voices (only what uses `SectionHead`
changed with the landing: the story's title).

## C101 — village rooms: copies of the reference village, entered by a code, with friends drawn as villagers

**Date:** 2026-11-17. **Asked for by the owner**, in these words: "one village, and that village
multiplayer: there will really be NPCs, but your friends can come in too; you can talk to them, but you
will not quite know who is what"; and then: "we choose the room, so everyone is in the same one, maybe on a
different server: copies of our best reference village, like different Minecraft servers; a group of
people who know each other come to the same village, through a room entrance".

**What was there:** the 3D village had no networking at all. Two browsers in Drurnscree did not see each
other; the only realtime code was the old 2D world's `WorldRoom`, built round tiles, an ocean and flows.

**Decision: a room is a copy of the reference village, and a group enters it by a code.**

- **The room** (`apps/realtime/src/VillageRoom.ts`, `villageState.ts`). A second room type in the same
  Colyseus process, matched by `cell` and `code` (`filterBy`), so "join or create" with a code is the whole
  of entering one; it goes when the last person leaves. Only the reference village can be copied
  (`ROOM_VILLAGES`, Drurnscree), and a code must come in the page's own form, or two halves of a group would
  make two copies. Sixteen people at most.
- **What it holds**: the people who came in, and nothing else. The villagers are a closed form of the seed
  and the clock (C27, C43), so every copy has the same people at the same well at the same hour with no
  server moving them.
- **What it trusts.** A page reports its body's pose ten times a second; the room has no ground, so it does
  not walk the body for it. It refuses what no body could do: a pose that is not numbers, outside the
  village, or further than the fastest walk allows is pulled back to where a walk gets (`stepToward`).
  Movement on the planet's own ground, decided by the server, is a later step.
- **No subject on the wire.** A person is a room-scoped session id, the name typed at the door, a look and
  a pose. Their subject stays on the server (⚑27); the look is a digest of it, never it. The identity
  policy both rooms use is one function now (`auth.ts`), lifted out of `WorldRoom.onAuth` unchanged.
- **Friends are drawn as villagers.** Someone who came in is drawn by the crowd (`othersLayer.ts`), with a
  look from the villagers' own trades, ages and dress (`roomLookOf`, `lookFor`), at their gait, with their
  plate ("name, age · trade") at their distance. No colour of its own and no mark. **This departs from the
  art bible's §8**, which kept violet for live humans: the owner's "you will not quite know who is what"
  is the newer word. The page says it once, at the door: "Some of the people you meet are villagers. Nobody
  is marked."
- **Talking.** Enter opens a line, Enter says it to whoever stands within fourteen metres, as a voice
  carries; it shows over the speaker's head as a villager's line does. No line is kept or measured.
- **The door** (`components/world/RoomPanel.tsx`, the menu's "Play with friends"). A name, "Start a new
  room" or a code. The address carries the code (`?room=`), so the link is the invitation; a link opened
  with a name already known goes straight in. A dropped connection comes back within twenty seconds.
- **Who is watching** is not a question the room or the page can answer: neither has the notion. That is
  the ground the later spectator view stands on.

**Checked:** the room headless with real clients and real tokens (`npm run test:village -w
@echo/realtime`): one code one copy, no subject in the synced state, a teleport pulled back, earshot, the
door refusing another cell, a bad code, an empty name and a forged token, and leaving. Then two browsers on
Drurnscree: one starts a room, the other opens the link, each draws the other as a villager with a plate,
a line said by one shows over their head on both screens, and when one closes the tab the other draws
nobody.

**Not decided here, and not done:**
- **The copies share the village's memory.** What anyone does or says to a villager in a room is written
  to the cell's changes, memories and marks (C44, C45), the same ones every other copy and every solo
  visitor reads. A copy with a world of its own is the next step. *(Done in C102.)*
- The plate of someone who came in has no line of a life under it, as a villager's has; the name is the
  one they typed, not a village name.
- No echo takes anyone's place yet, there is no view to watch from, and the realtime server runs nowhere
  but on a laptop.

## C102 — a village room's copy has a world of its own, and keeps it

**Date:** 2026-11-17. **Asked for by the owner** as the second step of C101 ("copies of our best reference
village, like different Minecraft servers"), after C101 named what was missing: every copy wrote what was
done in it into the one village every other copy and every solo visitor reads.

**Decision: a world is the open one or a room's copy, and everything a village remembers is filed under
its world.**

- **The key** (`worldKey`, `packages/shared/src/village.ts`). The open world's key is the cell, as every row
  already has it; a copy's is `cell~CODE`. Neither an H3 cell nor a code can hold `~`.
- **No migration.** The tables that hold what a village remembers (`village_changes`, `villager_memories`,
  `world_effects`, `village_deeds`, the landings) keep the place in a `cell` text column with no format of
  its own, so a copy's rows are filed under its key in the same column. Nothing needs applying before this
  can run, and a deployment with this code and an old database cannot break: the open world's rows are
  read and written exactly as before. Any reading of those tables by cell that should see only the open
  world filters `cell not like '%~%'`.
- **The store decides, the routes do not** (`villageStore(room)`, `lib/villageStore.ts`). A route asks for
  the store of its room and goes on naming cells; the store files under the world. `villageStore()` with no
  room is the open world, so every caller written before rooms existed is unchanged, and the open world's
  "who has this stranger met" leaves the copies out, so an echo's outing or a villager asking after someone
  met elsewhere never reaches into a room. What is filed by subject alone (a pack, a look, a house) is the
  person's own and goes with them from copy to copy.
- **The routes take a room** (`changes`, `deeds`, `memory`, `attend`, `talk/begin`, `talk`, `trade`,
  `world/act`, `world/landing`, `moderation/report`): `room` beside `cell`, refused unless it is a code as the
  page writes it for a village that can be copied (`roomOfRequest`), never quietly answered for the open
  world. A conversation's token names the world, so one begun in a copy goes on only in that copy. A copy's
  courtships and moves to other villages are written to those villages' copies of the same room. A report
  made in a copy names the copy, so the moderator undoes what was done there; the undo reads a trace's
  village from its key (`worldOf`), so a copy's trade is given back from the copy's own village. Read by
  cell, a copy's key had made that preview fail outright, which a test now holds.
- **The page's world is its address** (`worldRoom`, `lib/villageRoom.ts`). `?room=` decides which world
  every request reads and writes and which village the page builds. The door writes it on coming in and
  clears it on leaving, and when it moves the village is built again with that world's changes and marks
  (`revillage`, `setMarks`). Someone who opens a room's link before typing a name is already in that copy,
  alone: the address no longer drops the code on the way in.
- **A copy starts as the seed's village**, with nothing changed: what the open world's visitors did is not
  carried in. **A copy stays** when its last person leaves: the realtime room goes, its world does not, and
  the door lists the rooms this browser has been in ("Your rooms") to go back to.

**Checked:** eight tests (`tests/roomWorlds.test.mts`): a change, a memory, a mark and a deed made in one
copy are in neither the open world nor another; "who has been met" in each; the raw key; the changes,
deeds and memory routes, and a room refused for a bad code and for the pilot's village; a conversation's
token bound to its world. And in `moderation.test.mts`, a stranger's trade and mark in a copy undone in the
copy with the open world untouched (it fails with the undo reading the village by the raw key). In a browser: a room started, a field weeded
in it (the request carried the room), one mark and one deed in the copy and none in the open world; left,
and the village built again for the open world; back in through "Your rooms", and the copy as it was left.

**Not decided here, and not done:**
- Someone already in a copy sees what another person does there (a mark, a change) when they next build
  the village, as in the open world; it is not pushed to them live.
- A copy's world is never thrown away. Who may delete one, and when an unvisited copy is forgotten, is
  not decided.
- Where the echo goes out while its person is away (C64) still reads the open world only.

## C103 — an echo stands in for its person only where it has earned it: the record on the server, and a threshold per kind of situation

**Date:** 2026-11-17. **Asked for by the owner**, for the step where an echo keeps a person's body in a room
when they leave it. To keeping their behaviour on the server: "yes". To the echo talking: "it should be able
to talk, but there must be a threshold. A dynamic threshold. It should be able to replace you differently for
everything: it must not talk at once, it must not replace you at once, but after it passes a certain
threshold it can talk", with talking itself in a later step.

**This entry is the first half** (the record and the thresholds). The body taking over in the room is the
second half, and a later entry.

**Decision: the right to stand in is earned by sealed calls that came true, one kind of situation at a
time, at a bar set by what is at stake, and it moves with every look.**

- **What it is earned from** (`lib/knowable/standing.ts`). The envelopes (C89): the call the echo sealed
  before each moment, and what the person did. Nothing else grants anything: not a profile, not a
  questionnaire, not time spent, not the yes itself.
- **Kinds of situation and their stakes.** The families the calls already read, and talking: courtesy,
  order and curiosity low; help and going along medium; honesty high; talking highest. What each asks for:
  low 6 looks and a lower bound of 0.60 on how often it was right, medium 10 and 0.70, high 16 and 0.80,
  talking 30 and 0.85. Six is the theory's number of looks for a choice of stability 0.6 to be 90% known.
- **Why it is dynamic.** "Sure" is a lower bound (Wilson, one-sided 90%) recomputed on every look, so few
  looks are worth little, and someone inconsistent in a kind of situation never gives their echo the right
  there. The echo may not claim to be surer than it was: its average confidence may exceed its hit rate by
  0.15 at most, judged once there are enough looks to judge it by; an echo right more often than it says is
  only careful. The last looks weigh most, so the right is lost when recent calls start missing. Each "that
  was not me" asks for half as many looks again and 0.05 more (`vetoes`, used once there is a view to say it
  from).
- **Three standings.** `act` (may do it for them), `ask` (close, or the right just lost: it holds back),
  `watch` (still learning them there).
- **The record on the server** (migration `0042_echo_stand_in.sql`: `echo_stand_in`, `echo_looks`;
  `/api/echo/standin`, `/api/echo/looks`). Only on a yes, given at the room's door under "When you leave":
  settled envelopes go a few seconds after they settle, each once, as the moment, the call, how sure, and
  what was done. A no deletes the yes and every row then and there. Both tables are in the erasure (§13).
  Nothing is kept before a yes or after a no (409).
- **What cannot be checked from here**: that a person did not write their own record. The chain is theirs;
  a made-up record would give their own echo a right over their own body, in their own room, and nothing
  more.
- **Talking** has a threshold now and no record yet, so it waits ("comes later").

**Checked:** ten tests of the thresholds (`tests/standing.test.mts`), five of the routes as real handlers
(`tests/standIn.test.mts`), the erasure lists; 703 web tests pass. In a browser with Supabase disconnected:
watching on, the yes given at the door, two envelopes settled as moments came and went and were kept (one
greeting called right, one call of help that missed), the door's list moved to "learning · 5 more right"
for courtesy, and a no left nothing kept.

**Not decided here, and not done:**
- The body taking over (the server walking it, meeting its own moments, acting where it stands at `act`)
  is the next entry.
- Nobody but the person sees where their echo stands.
- The stakes and the numbers are a starting point; the pilot's measured stabilities should replace the
  assumed ones they rest on.

## C104 — your echo keeps your body in a room while you are away, and does there only what it has earned

**Date:** 2026-11-17. **Asked for by the owner**: a multiplayer village where, when you leave, your echo
takes your place, nobody can tell who is who, and the echo must not replace you at once but only past a
dynamic threshold, differently for everything (C103 is that threshold; this is the body). "Geç" to this step.

**Decision: when a person who said yes leaves a room, the room keeps their body and their echo moves it:
along the person's own way, at their pace, meeting the village's moments, doing at each what it says they
would only where it stands at `act`, and holding back everywhere else. From outside it is the same body.**

- **The brief** (`lib/knowable/brief.ts`, `@echo/shared/standin`). With the yes, `/api/echo/standin` answers
  a brief: for every moment kind, the echo's call made from the kept record (C103) and its standing in that
  kind's family; a kind in no family is always `watch`. Signed with the identity secret both services already
  hold, good for two hours, asked for afresh every twenty minutes, carried by the page to the room
  (`setStandInBrief`), taken back with a no. The room keeps it beside the body if, and only if, it verifies
  and names that body's own subject. It is made without the village's count (the server does not read it
  here); where the echo may act its record is long and carries it.
- **The way** (`echoBody.ts`, `Trail`). While the person moves the body, the room keeps a breadcrumb every
  1.5 m of the last ~900 m, the time they stood still at each (sitting or not) and their pace. A jump (back
  from another shore, a page asleep) starts the way again; the water is no way. The echo walks that way back
  and on again, stands where they stood as long as they did (capped at 20 s), and never goes anywhere they
  had not, because the room has no ground of its own and a way already walked is a way a body can walk.
- **The moments.** The three streams at the person's rhythm (`MOMENT.lanes`), from a rotation of the echo's
  own (`echo|<look seed>`), at the world's hour. Only those that come to someone on their way (`where:
  "ahead"`), and no errand: the ones tied to a place (the well, a door, a field, the shore, a bench) and the
  errands wait for the person. Every family has moments that come this way.
- **What it does.** Where it may act, its call: walking on included, and a verb is done where it is met, a
  few strides ahead on the way, for as long as that verb takes (a nod 1.5 s, an old man helped up 9 s), as
  `stand`, `sit` or `work`. Where it may not, the body walks on and what it would have done is kept. Nothing
  it does is the person's: no act is sent, nothing is measured, no mark is left in the village.
- **Nobody can tell.** Who moves a body is server-only (`Walker.echo`); the synced fields of a kept body are
  those of any body; it moves at the pages' own ten poses a second; a body keeps its handle when its person
  comes back on a new connection (the room now seats connections on bodies, `seats`, and says which body is a
  page's own, `WHO`/`YOU`). The count at the door counts it as a person, which it looks like.
- **Coming back.** The same body, where it stands: the page takes its place there, and poses from where the
  page came in are not taken for five seconds so the body is not pulled away first. The door opens on what
  the echo did: each moment, done or held back, and what it would have done. Told once.
- **How long.** `STAND_IN.maxS`, 45 minutes, or until the brief runs out; then the body goes, as a person's
  does. The room stays while it keeps a body, with nobody connected or not, and goes by itself after. Kept
  bodies count toward the room's sixteen.

**Checked:** pure tests of the way and the moments (every pose on the person's way, at their pace, standing
where they stood; acts only where `act`, walking on where `ask`; only moments that come on its way; all three
streams), and the real room with real clients and signed briefs (`src/standIn.test.mts`): the body stays under
the same handle and nothing synced says who moves it; coming back gets the same body, the record once, no pull
toward the door; no brief, one for someone else, one with another key, or a no lets the body go; a room with
only an echo in it stays and then goes. Five brief tests in `@echo/shared`, one more web route test (704 web
tests in all pass). In two browsers with Supabase disconnected: A, with nine greetings called right (courtesy at
`act`), walked, left; B saw one body throughout, walking 67 m of A's way in 70 s; A came back to it, at the
same spot B saw it, and read that its echo stepped aside on the narrow path and greeted someone warmly, and held
back at eight others (an old man fallen, the purse, the honey stall) with what it would have done.

**Not decided here, and not done:**
- Talking: the echo says nothing yet (talking's threshold has no record behind it).
- Watching it from outside without it knowing (the next step), and saying "that was not me" from there (the
  vetoes C103 already counts). What it did is told only to the person, only on coming back, and kept only in
  the room's memory: a room that goes, or a restart, forgets it.
- What it does is a body's pose, as a person's acts are to others in a room today; the moment's own people are
  drawn by each page for itself, so nobody else sees the old man it helps.

## C105 — watching your echo from outside without it knowing, "that was not me", and what it did kept

**Date:** 2026-11-17. **Asked for by the owner**: "when the agent takes your place, we should be able to watch
it from outside, but it must not understand that we are watching; we must be able to see whether it really
behaves like you." "Geç" to this step.

**Decision: a person whose echo keeps their body can watch it from a page of its own, as a connection with no
body that the room tells no one about and the echo is never given; from there they can say "that was not me"
of anything it met, which takes back the right it acted by at once; and what it did is kept with their record.**

- **The page** (`/watch/<cell>?room=<code>`, `WatchVisit.tsx`). The village of the room's world (its changes
  read first, as the room page does), its villagers and animals, the room's bodies, and a camera on the body
  the echo keeps (`watchLayer`: the player layer is there only for its camera; its body is hidden and put
  where the watched body is drawn). No walk, no acts, no moments, no envelopes: nothing on it is measured.
  Beside it, each moment as the echo meets it, done or held back and what it would have done. The door of
  the room offers it (in a tab of its own) once you have left with your echo standing in.
- **The connection** (`watchEcho.ts`; room `watch: true`). Only your own echo, only while it keeps the body,
  or the room refuses. No body, nothing synced, nobody told; the room counts the same people. It is told
  what the echo met so far (`WATCH`), each moment after (`MET`) and when the watching ends, its person back
  or its time up (`WATCH_END`).
- **The echo cannot tell.** The room's whole step for kept bodies is `advanceKept(bodies, now, dt, rand)`:
  no watcher in its arguments and nothing it reads says whether there is one. A watcher hears through
  `newsFor`, which copies and writes nothing. The test runs ten minutes of keeping with a watcher hearing
  every moment exactly as the room tells it and without one: the 6000 poses and the moments are the same byte
  for byte, and hearing leaves the body byte for byte as it was.
- **"That was not me"** (`/api/echo/veto`, `AwayList`). Of a moment in a family (the only moments the echo can
  stand in at), from the watch page, the card on coming back, or the door's last record. Kept once per
  moment, only with the yes. Each raises that family's bar (C103 `needsOf`: half as many looks again and
  0.05), so `/api/echo/standin` reads them; the watch page then hands the room the fresh brief, and the echo
  acts by the new standing from the next moment (two "not me"s take a nine-for-nine courtesy from `act` to
  `ask`).
- **What it did, kept** (`/api/echo/keeping`; 0042 now also has `echo_away` and `echo_vetoes`). When a keeping
  ends the room sends its record to the web app with its signature over the exact body (`signReport`, the
  identity secret both hold, its own domain word; the room needs `ECHO_WEB_URL`). Kept only while the yes
  stands, one per keeping; read back by the person, newest first, and shown at the door as the last time. A
  no, from the door or from outside, deletes it with the vetoes and the rest; a no from outside also lets the
  body go at once and reports nothing. Both tables are in the erasure (§13). 0042 was extended rather than
  followed by 0043 because it has never been applied anywhere; it is still one file to apply.
- **A brief does not outlive its keeping.** Coming back clears the brief a body was kept by, and every page
  hands in its own (or none) on coming in, so a no said elsewhere since is not overridden by an old yes. (A
  test leaves again without handing one in and the body goes.)

**Checked:** in `@echo/realtime`, `src/watch.test.mts`: it cannot tell (above); only your own and only while
kept; a watcher has no body and nothing synced says anyone watches; moments heard as met; a fresh brief from
outside is acted by; the watcher told when its person comes back and when time is up; the report signed, and
refused when changed; a no from outside reports nothing. `src/standIn.test.mts` gains the brief-does-not-outlive
case. In `apps/web`, `tests/keeping.test.mts` (6): only a room's signed report, never a changed one, never one
that could not have been; only with a yes, once per keeping; vetoes once, only in a family, raising the bar in
the standing and the brief; a no and an erasure take it all. 710 web tests pass. In three browser tabs with
Supabase disconnected and the room reporting to the local web app: A (courtesy earned) left; the door offered
to watch; the watch page followed A's body through the village and listed 15 moments as they came (greetings
done, a purse, a man lying on the path, an old man fallen held back), while B saw one body and no more; "not
me" was kept and a fresh brief handed in; A came back, the watch page said so, and the record (15 moments) was
on the server for the door.

**Not decided here, and not done:**
- Friends cannot watch someone else's echo; only its person can. Whether a friend may (with the person's
  leave) is a later question.
- The echo still says nothing (talking's threshold has no record behind it yet).
- The moment's own people are drawn by each page for itself, so the watch page shows the body and the list,
  not the old man it helps up; drawing the echo's moments for its watcher is a later step.
- A dev server compiles `/watch` on first visit slowly; production builds it ahead.

## C106 — the room server ready to be hosted: its image, its stopping, and the one link a friend is sent

Phase 5 of the village rooms (C101–C105) is real friends on the real site. The room server has to be hosted
(Render's `echo-realtime` is suspended by its owner), and three things stood between it and that:

- **The image would not have built.** Since C104 the server imports `@echo/planet` (the moments and the
  clock an echo walks by), and `apps/realtime/Dockerfile` copied only `@echo/shared`. It now copies and builds
  the planet too, on Node 22 (the repo's `engines`). Rehearsed without Docker: the image's steps run in a clean
  folder (`npm ci` from the manifests alone, the three builds), and the shutdown test below run against that
  folder's `dist/index.js` under `NODE_ENV=production`.
- **A deploy would have lost what echoes did, and stranded the people in rooms.** A host stops the process
  with SIGTERM. Two signal handlers ran (Colyseus's own and `index.ts`'s); the second to call
  `gracefullyShutdown` exits at once, before any room has closed. And a room an echo keeps a body in has
  `autoDispose` off, so Colyseus waited on it until the host killed the process. Now `index.ts` alone stops
  the server (`gracefullyShutdown: false` on the Server, one handler, gone in 12 s whatever happens), and
  `VillageRoom.onBeforeShutdown` ends every keeping as its time running out would: the record sent to the web
  app and waited for (5 s at most), the watcher told it is over, then the room closed. The page, finding the
  room gone when it tries to come back, comes into the same code again (`villageRoom.ts` `comeBack`), which
  makes the room anew on the new server; the copy's village was the web app's all along, so nothing is lost
  but the bodies, which their people bring back where they stand. Half a minute of tries (1, 2, 4, 8, 8, 8 s);
  a server that is up and says no is an answer, not a reason to keep trying.
- **A friend had no way past the look.** On the site the village is a thirty-second look until a turn
  (`/in/<code>`, C97), and a room's link is not a turn: a room code made up by anyone must not open the
  village to everyone who reads the address. So a turn may name a room: `/in/<pass>?room=<ROOM>` leaves the
  cookie and walks into that copy with its door open. The owner puts a pass in `ECHO_PASS` and sends one link.

Also: the server says at start what a missing setting means (`ECHO_IDENTITY_SECRET`: every join refused;
`ECHO_WEB_URL`: nothing an echo did is kept). `render.yaml` sets `ECHO_WEB_URL` to the apex domain, which
answers without a redirect (a redirected POST can arrive as a GET), and says why the service must not be on
the free plan (it sleeps after fifteen minutes without traffic, which is a group gone quiet while an echo keeps
a place) and must be one instance (rooms are matched in the process's memory; a second would split a group
between two copies).

**Checked:** `src/shutdown.test.mts` (`npm run test:shutdown`) runs the real entry point as its own process,
stops it with SIGTERM while an echo keeps a body and its person watches: the record arrives signed before the
process is gone, the watcher is told, the person in the room is let go, the process exits by itself (tens of
ms here), and the same code makes the room again on the next server. With `onBeforeShutdown` taken out the
record never arrives, so the test bites. Same test passes on the rehearsed image. `tests/preview.test.mts`
gains the room link (into the copy with a turn; the village without a room or with a bad one; the waitlist and
no cookie without a turn). 711 web tests, every realtime test. In three browser tabs: A (courtesy earned)
left with the echo keeping the place, B and C stayed; the server was stopped and started again; both pages
said "Connection lost. Trying again." and were back in the room together by themselves seven seconds after the
stop, with A's echo gone with the old server and its record (5 moments) kept by the web app.

**Not done here:** hosting it (the owner's account), the site's settings, migration 0042, and the try with
two real devices. A room server of more than one instance, and a cap on rooms per process, wait for more
people than a group of friends.

## C107 — who is who in a room: no name at the door, a visitor's plate, and one way of talking to anyone

Phase 6 of the village rooms. The owner's words were "you can talk to them, but you will not quite know who
is what": a villager, a friend, or someone's echo. After C101–C105 the room still told: someone who came in
wore the name they typed at the door ("Deniz" among "Brannoc Velt"s) and a plate with no line of a life
under it; walking up to a villager offered `T Talk` and a card, walking up to a friend offered nothing; the
only way to speak to a friend was the open line (Enter), and a body an echo kept said nothing to anyone. Each
of these said who someone was before they had done anything.

**Decision: the interface tells nobody apart. Only what someone does can.**

- **No name at the door.** The room carries no name at all (`Walker.name`, `WatchMsg.name` and the join's
  `name` are gone): a body is a handle, a look and a pose. The page names a body from its look's seed in the
  village's own tongue (`@echo/planet` `visitorName`, the settlement's culture), as the village names its own.
  The door, inside, says who you are here ("Here you are Raruik Maunridge, 32, herder. Nobody knows it is you
  unless you say so."); nobody else is told who that is. A link opened by someone who has been through a
  door here before goes straight in; anyone else sees the door first, with the code filled.
- **A look per copy.** `roomLookOf(subject, code)`: the same body and name every time in one copy, another in
  the next. A group that has learned who is who in one copy has to find each other again in the next.
- **A visitor's plate.** Someone who came in wears the villagers' plate (one `fillPlate`, one `PLATE_CSS`,
  so the two cannot drift) and what a real visitor's says, word for word (`visitorLine`, C53): "Here for the
  day from another village, visiting" one of the village's grown people, the same host all day on every page.
  That is what they are. One plate shows, over whoever is nearest, villager or not.
- **One way of talking.** Whoever is nearest is the one `T` talks to (`nearestToTalk`), and at arm's length
  a person has the card a villager has, with the one thing that passes between people here yet: Talk. Both
  open the same panel (`VillagerTalk`), with the same header, words and wait. Only where a line goes differs:
  to a villager, the routes as before; to someone who came in, through the room to them alone
  (`VILLAGE_C2S.TALK` → `VILLAGE_S2C.TOLD`, within earshot, the sender, bystanders and the far told nothing).
  On their screen it shows over the speaker as any line does, and their `T` opens the panel on the speaker
  with that line first; what they say back comes into the asker's panel as a villager's answer does, and is
  spoken in this browser's voice for a body like theirs when voice is on. Nobody who has not answered in 25 s
  has, and the panel says what it says of a villager who cannot hear.
- **A body an echo keeps hears and does not answer.** The echo talks only past its own threshold for talking
  (C103), which nothing measures yet. The room tells the speaker nothing either way, so a body that does not
  answer is a person who did not, or an echo; it changes nothing the echo does. Only its person, watching,
  is shown what was said to it and by whom (`VILLAGE_S2C.HEARD`), under "Said to it", kept nowhere.
- **Nobody walks through a person.** A body that came in stops the player as a villager's does (C46); a step
  that takes a body no closer is never refused, so two who came in at the same spot can part.
- **The door says it.** "Some of the people you meet are villagers, and some may be someone's echo. Nobody is
  marked." It was true since C104 and now says so.

**"Forget me" on someone who came in** says what it says of a villager once their note of you is gone ("…
will not remember you"), and sends nothing: nothing of you is kept for them anywhere. Saying anything else
would be the one place the panel told them apart. It is a line in the village's voice, not a claim about a
person's memory.

**Nothing new is kept or measured.** A line said to one body is not written anywhere and not measured, as no
room line is (C101); opening a conversation with anyone was never measured and is not now.

**Checked:** realtime `test:village` (a line to one body reaches its person alone within earshot; nobody else,
not the speaker; out of earshot, to oneself, to nobody, an empty line: nothing; the answer back), `test:watch`
(a line to a kept body reaches only its watcher, the speaker is told nothing, the echo walks on meeting what it
meets; still byte-for-byte the same with a watcher and without), the other four suites; shared 69, planet
society 23 (`visitorName`), web 715 (`tests/roomTalk.test.mts`). In two browsers, Supabase disconnected:
the door asked no name and said who each was; B, beside A, saw A's plate (A's name, age · trade, visiting a
villager), the card "E Talk", no villager plate; T opened the panel on A; A saw the line over B's head and T
began with it; the answer came into B's panel, with no bubble over A meanwhile; a step into A was refused,
one away was not. Then A left with the echo keeping the body and watched: B's "Still there?" showed on the
watch page as said to it, unanswered, and B's panel said after 25 s that A did not seem to hear.

**Not done, and still telling:** how fast and how someone types (a villager answers in a second); a villager
greets you on opening and remembers you, a person does not; a villager stops and turns to you, a person need
not; giving, trading and asking at arm's length are a villager's alone; with cloud voices on, a villager
speaks in one and a person in the browser's. An echo that talks, past its threshold, is the next step.

## C108 — the echo learns how you talk: your words kept by a yes of their own, and a guess sealed before every answer to a villager

**Asked.** C107 left the body an echo keeps silent: it talks only past its own threshold for talking (C103,
30 looks and a lower bound of 0.85), and nothing measured talking. The owner was asked two things on
2026-11-18 and said yes to both: (1) keep what a person says, to villagers and in rooms, with consent and
erasably, so the echo can learn to talk as they do, by a yes of its own; (2) earn the talking threshold the way
every other kind is earned: before the person answers a villager, the echo guesses the answer and seals it, and
a model says whether what they wrote means the same and sounds the same.

**Decided.**
- **A yes of its own** (`echo_words`, 0043; `/api/echo/words`), under "When you leave", beside the stand-in's
  yes and apart from it and from watching. The card's "never what you type" stays true of watching; the yes
  says so in its own words. A no deletes the yes, every line and every guess, and says so only if it did (⚑26).
  An erasure takes all three tables.
- **What is kept** (`echo_lines`): the lines the person types to villagers, to someone in a room, and aloud
  in one, while the yes stands. Beside a villager line, what the villager had just said. Never what another
  person said: theirs is not this person's to give. The talk route still keeps nothing of what is typed;
  `/api/echo/settle` and `/api/echo/said` do.
- **The guess is sealed before the answer exists.** When a villager's line comes, the panel asks
  `/api/echo/guess` (only inside a conversation begun where the villager stood, checked by its token). Claude,
  shown the person's last 60 lines and the conversation, writes the line they will type and how likely it is
  to be taken for theirs. It comes back in a box the page cannot open (AES-256-GCM under a key drawn from the
  identity secret), and goes back with the answer to `/api/echo/settle`, which opens it. So neither the page
  nor the server can change the guess once the answer is known, and the person never sees it first.
- **The judge is blind.** Claude is shown the villager's line and two replies as A and B, in an order drawn
  per call, and asked whether someone who knows the person would take one for the other: the same point in
  the same manner. It is not told that one is a guess. A refusal, or a verdict that cannot be read, counts as
  nothing either way. The person's answer is kept as a line whatever the verdict.
- **One talk look per settled guess** (`echo_talk_looks`), kept under the hash of what was sealed, so a box
  settled twice counts once. `standingOf` reads them into the "talk" kind with the same Wilson bound, the same
  honesty about how sure (an echo that says 0.95 and is right 70% of the time earns nothing), the same running
  share, and a "not me" of a line it said (kind `talk`) asks half as many again and 0.05 more.
- **Nothing of it shows in the panel.** A sealed mark under a villager's line and not a person's would tell
  them apart in a room (C107). The line under the input says that words are kept, the same line whoever you are
  talking to. The guesses are shown afterwards under "When you leave": what was said to you, what it guessed,
  what you said, and whether they were taken for the same, with the judge's few words.
- **Models.** `claude-opus-5-5` for both, at low effort, structured output, server-side fallback on refusal;
  `ECHO_TALK_MODEL` and `ECHO_JUDGE_MODEL` name others. Guarded like the routes that spend (⚑30): a signed
  subject, the conversation token, caps answered 413 before any call, a rate limit (`echo-guess`) that fails
  closed on a deployment, and on a deployment without a key no guess at all (503 `no_model`). On the
  developer's own machine without a key, the guess is the last line kept and the judge counts shared words,
  marked as such, so the flow can be tried; a record earned that way would not be a record of anything, so it
  is never made where it could count.

**Not yet.** The echo does not talk. "Ready to talk" is what the door says once talking stands at `act`; the
body an echo keeps still hears and does not answer (C107). Guesses are made only for answers to villagers: a
line to a person in a room is kept but not guessed, since the server never sees what the person said first.
A guess the person never answers (they walk away) waits 15 minutes and is gone, counted neither way. The judge's
words are in English whatever the page's language.

**Checked:** web 733 (`tests/talkGuess.test.mts`: the box cannot be read or changed and opens under a key
being rotated out; the guesser is shown the person's own lines, oldest first, never a person's words; talking
needs 30, is denied to an echo surer than it is, allowed to a careful one, and a talk "not me" raises talking
alone. `tests/echoWords.test.mts`: nothing kept or guessed before a yes; a guess only inside a begun
conversation, sealed; one look per box, the answer one line; a box not yours, changed, or 16 minutes old is
refused; lines to people carry nothing of theirs; a deployment without a model guesses nothing; a no and an
erasure take it all. `tests/echoWordsModel.test.mts`, the provider answered in the test: the guess is asked
with the person's lines and the villager's line; the judge sees A and B and never the word "guess"; a refusal
or unreadable verdict is no look). The one-file SQL (`_local/sql/echo-supabase-0042-0043.sql`) on Postgres 16:
schema and ledger identical to the runner's, a second run refuses, an injected failure leaves the database at
0032. In a browser, Supabase and the model disconnected: the yes under "When you leave"; the panel's line
"Kept, so your echo learns how you talk"; three answers to a villager, each guess back (sealed, unreadable)
before the answer it waited for was sent; the door then showed two guesses, one the same and one not, talking
at "learning · 28 more right"; a line said aloud in a room was kept; a no left nothing.

## C109 — the echo talks for you in a room, as far as it has earned it, and you can say "not me" of every line

**Asked.** The owner said "geç" to 7b on 2026-11-18: once the echo has earned talking (C108's sealed guesses,
30 looks and 0.85), the body it keeps answers what is said to it as the person would, with a pause as long as
typing takes; close to the threshold it stays silent but shows the person watching "it would say …" with a
"Say it"; and every line it says can be called "not me", which raises the threshold.

**Decided.**
- **The brief carries talking** (`StandInBrief.talk`, signed with the rest). A brief from before it has no
  word on talking, and the room reads that as silent.
- **The room asks, the web app decides.** When a line is said to a body an echo keeps at `act`, the room
  sends `/api/echo/speak` a signed request (`signSpeak`, a word of its own so no report or brief signature can
  pass for it) with the last eight lines of that conversation. The web app reads the yes to keeping words, the
  settled guesses and the "not me"s again: an answer the room will say by itself needs `act` now, not two hours
  ago; one it will put to the person needs `ask` at least (409 otherwise). Claude writes the line from the
  person's kept lines (`answerLine`, the guesser's own instructions, so what it earned is what it uses), or an
  empty line when they would not answer.
- **What it never says** (in the instructions it answers by): who the person is outside the game, anything that
  binds them (a promise, an arrangement outside the game), anything cruel; and it never claims to be human or
  denies being an echo. Asked, it may decline to say, as anyone in a room may. The door has said since C104 that
  some of the people met may be someone's echo; nobody is told which, and nobody is lied to about it.
- **As long as typing takes.** The line reaches the speaker after 1.4 s plus 55 ms a character, with up to 1.2 s
  of jitter and never more than 12 s, counted from when the line was said. An answer at once would tell an
  echo from a person.
- **One line at a time**, at most `STAND_IN.talkMax` (30) in a keeping. A line said while it is answering is
  not answered on its own and goes into the next request, as a person typing reads two lines and answers once.
- **At `ask`, only with its person watching**, and the web app is not even asked otherwise: the watch page shows
  "It would say …" with "Say it" for 40 s, and only that press sends it (`VILLAGE_C2S.SAY_IT`).
- **Watched or not, the same.** At `act` a line goes out whether or not anyone watches. At `ask` a line exists
  only because its person is watching, and only their own press says it.
- **What is kept.** Each line said goes into what the echo did (`AwayEntry` of kind `talk`, `said` = its line)
  and so into the report and "While you were away", with "not me" beside it. What was said to it never is:
  the request carries it to the model and nothing keeps it, in the room or the web app. A report entry carrying
  anything but the echo's own line is read as just that line.
- **"Not me"** of a line (`/api/echo/veto` with kind `talk`) asks half as many looks again and 0.05 more of
  talking (C103). The watch page hands the room the new brief at once, so an echo at 36 looks, 30 needed, drops
  to `ask` after one "not me" (45 needed) and from then only offers its lines.
- **`echo_lines` has an id of its own** (0043, not applied anywhere yet, so changed in place): keyed on
  `(subject, at)`, two lines kept in the same millisecond collided and the second was silently dropped. The
  combined SQL is regenerated (`_local/sql/echo-supabase-0042-0043.sql`).

**Not yet.** The echo answers only lines said to its body (`T`), not lines said aloud near it. It does not start
a conversation. The answers use the guesser trained on answers to villagers; a person in a room is a different
listener, and the "not me"s are what corrects that.

**Checked:** realtime `test:talk` (typing time; at `act`, a signed request with the conversation, the answer to
the speaker from the body, seen by the watcher in what the echo did; one line at a time, with what was said
meanwhile in the next request; nothing to say, or 409, is silence; the report has the three lines it said and
none of the five said to it; at `ask`, nothing asked unwatched, then the line put to the watcher, said on "Say
it" and only once, never for an id it did not offer; at `watch` or by a brief with no word on talking, nothing
asked or said), the six earlier suites; shared 71 (talk level, speak signature apart from the report's); web 740
(`tests/echoSpeak.test.mts`: only a signed request; requests it could not have sent; standing read here, 29 is
not 30, after a "not me" `ask` and not `act`; a deployment without a model says nothing; the brief carries
talking; a talk "not me" makes it 45; a report keeps the line and not a field of someone else's words.
`tests/echoWordsModel.test.mts`: the model is given the person's lines and the line to answer, under the rules
above; an empty line and a refusal are silence). The SQL dry-run on Postgres 16 again: identical to the runner,
refuses twice, two lines in one millisecond both kept, an injected failure leaves 0032. In three browsers,
Supabase and the model disconnected: A earned talking (36 of 36) and the door said "talks for you"; A left; B
said "hey, where are you off to?" and the body answered after 2.9 to 3.6 s in B's panel, as a person does; A's
watch page showed the line and the answer with "not me"; after "not me" talking stood at `ask` (45 needed),
B's next line got no answer and A saw "It would say … 41 s left · Say it"; pressed, it reached B. Back in the
room, A's door listed both lines said for them, one already called "not me". Under `next dev` only, React's
double mount on a page opened by the room's link joins, leaves and joins again, so the body taken back is let go
and "While you were away" comes from the server's record ("Last time…") instead of opening by itself; the
production build mounts once.

## C110 — nobody told apart by how they answer: the pace, the greeting, the turn, what passes between people, the voice

**Asked.** Phase 8, 2026-11-24: before the rooms open to friends, the five things C107 listed as still telling a
villager from a person had to go. A villager answered in a second; said that they remembered you before you
had spoken; stopped and turned the moment you came up; was the only one you could give something to, trade
with or ask; and spoke in a cloud voice while a person spoke in the browser's.

**Decided.** Everything below holds in a village room only; the open world, where everyone met is a villager,
is as it was.
- **One pace.** A villager's answer waits as long as typing it would take, counted from when the line was said
  (`typingMs`, the echo's own, moved to `@echo/shared` so the room and the page read one formula: 1.4 s plus
  55 ms a character, up to 1.2 s of jitter, never more than 12 s). Measured in a browser: 3.9 and 4.6 s.
- **No line before the first.** The "remembers you" line is not shown in a room; what a villager remembers is
  in what they say, as it is for a person. The panel opens on "{name} is within earshot", the same for anyone.
- **The turn comes with the first line.** A villager in a room stops and turns once you have said something,
  not when the panel opens, as a person who hears you does. Whoever you talk to, your own body turns to them as
  you say it (`playerLayer.face`), so on their screen you turn as a villager would. A body an echo keeps stands
  and turns to whoever it answers while it types, and a moment after (`EchoBody.facing`, set by the room, never
  by a watcher; the watch test's byte-identical run still holds).
- **What passes between people.** The card for someone at arm's length is a villager's: talk, give what you
  carry, offer it in trade, ask for something for your help (a fate's verb stays a villager's alone). An offer
  goes through the room to them alone (`OFFER`); they take it or not, and for a trade or an ask choose what goes
  back from their pack (`OfferCard`, `ANSWER`); the room then asks the web app, signed with a word of its own
  (`signHand`), to move the things (`/api/village/hand`), which checks both packs and room in them, writes both
  and puts the first back if the second fails. Both are told how it ended, each with their own pack
  (`SETTLED`). One open offer per body; 30 s to answer. A no and no answer read the same to the one who offered,
  so an offer to a body an echo keeps (never handed on; it lapses) is not told from a person who would not.
  Nothing of it is measured or recorded as a deed (C107). No migration: packs are a person's already (C47).
- **One voice.** A line handed to one person carries the room's token for it (`signToldVoice`, bound to whom it
  was said, the room, the look of the body that said it, the line and the moment). With the cloud voice on, it
  is read in a voice picked for that look as a villager's is picked for theirs (`/api/village/voice`, room form:
  the look's sex and age, and a liveliness from its seed for a temperament); otherwise in the browser's voice
  for a body like theirs, as before.

**Not yet.** A villager still greets nobody first and a person may; lines said aloud are not voiced; offers made
to a body an echo keeps are not shown to its person watching. A person's typing is still a person's.

**Checked:** realtime `test:offer` (new: a gift reaches only its taker, their yes moves it by a signed request
and both are told with their packs; no unknown thing, no ask holding something out, nothing to oneself or out
of reach, one offer at a time; a no asks nothing; a trade needs something back; a refused hand-over is refused;
an offer lapses, one to a kept body is never handed on, one answered after the offerer walked off is gone; a
line to one person carries a token for its voice), `test:talk` (the token vouches for the line to its listener
only; the answering body stands turned to the speaker) and the other six suites; shared 75 (typing pace, the
facing yaw, the hand-over and voice signatures apart from every other); web 745 (`tests/roomHand.test.mts`: what
each kind is, a hand-over moves what it says or nothing, only a room's fresh signed request, trade and ask both
ways, a full pack and a thing not there move nothing; a room line is voiced only by its token, for its listener,
recent, in its body's look). In two browsers in a room, Supabase and the model disconnected: A picked up
driftwood; B's body walked over; A's card for B was Talk, Give, Offer in trade, Ask; B was offered the driftwood,
took it, and had it in their pack; A asked for something and B gave it back; A, facing away, turned exactly to
B on saying a line; a villager's answer in the room came after 3.9 and 4.6 s, and the panel opened on "within
earshot".

## C111 — close characters, the lantern walk and correcting what an echo learns

**Scope.** 2026-12-18, the shared parcel renderer. The player asked to move away from the
faceted art direction and to improve conversation, movement and first impressions. The world
seed, settlement generation, calendar, body measurements used for interaction and room authority
stay where they were. The old art direction and draw counts in C31, C41 and C55 describe the
fallback and distance bands now. The pilot has no lantern walk or adaptive envelope panel.

**Near and far.** The player uses an animated GLB with an independent pose layer for gestures.
Residents share a pool of skinned actors across village, encounter and visitor draws. Selection
uses the previous frame's nearest ranges and reserves overflow for close or held characters.
Far bodies still use the instanced crowd. The same approach covers dogs, goats and chickens.
Textures have shared leases, foliage is instanced around the viewer, and the drawing buffer
can shrink after sustained slow frames. The approximately 13 MB of local assets are listed
with their sources in `apps/web/public/world/credits.txt`. This is the size on disk. Downloads
depend on the biome and which people and animals come into view.

The terrain relief texture uses the actual triangle split of the height mesh. Depth and shore
foam use this same surface. A second village texture records paths, ambient occlusion,
ground-level light and where vegetation should stop. The pier and its gangway support feet
over water. Walking responds to load and weather. The jump is still a ballistic visual offset
on the horizontal mover. Neither this nor the boat's pitch changes the server's collision model.

**A letter from tomorrow.** In an ordinary village, after the consent question and controls,
press F or tap the bell. Follow the lights to the well, call, then answer three glowing beats.
Misses can be retried. Carry the light to the entrance or to the pier (a bench inland). Each
ending lasts for this visit. Asking for directions searches a bounded local grid and refuses
diagonal shortcuts across solid corners. The story has no reward, telemetry event or training
label of its own. Existing encounters on the way still follow their usual rules.

**What the browser learns.** C89's sealed local forecast now mixes its original full-history
model, the unpersonalised prior, a recent history and a decaying estimate for the same
situation and variant. Relative weights use earlier log scores. Store the component forecasts
before an outcome, outside the existing hash format. The final favourite and confidence remain
under the seal. No answer, unseen event or free text enters its own forecast. The first guess
starts from the village prior when available, otherwise the original neutral prior.

A brief pass (at most 2.5 s seen, never closer than 6 m) defaults to excluded from local
training. This is a heuristic for ambiguous exposure. It is reversible under any opened
envelope, as is exclusion of a deliberate action. Scores still count all opened outcomes.
The setting applies to future guesses in this browser. It does not revise the record, undo
a shared count or train the server on corrections. The reliability view compares the mean
sealed probability with observed hits, reports the binary Brier score of the favourite
and shows matched counts when a village baseline exists. There is no measured population
accuracy claim. An analysis of the prior C89 model in isolation still describes that model.

**Checks.** `lanternAndPredictions.test.mts` covers both destinations, routing, collisions,
pre-outcome sealing, changing choices, different variants, exclusions and scoring. Browser
coverage lives in `lantern.spec.ts` and `envelopes.spec.ts`. On Drurnscree
(`84dcee5ffffffff`), a Chromium replay traversed the 54 m approach and the roughly 42 m
walk from well to pier with the movement key and camera turns. A second traversal ran the
same route. The costs of the full frame still exceed the historical triangle target in
dense areas. No C16 budget or test tolerance was changed.

**Rendering sample.** On an Apple M4 Pro with Chromium using ANGLE Metal, after settling,
5.2 s forward and 1.35 s running gave 393 animation frames at 1280 × 800, DPR 1, in both
Drurnscree and the rainforest at `8482589ffffffff`. The p95 interval was 16.7 and 16.8 ms
respectively. The same host emulating touch at 390 × 844, render DPR 1.5, gave 16.7 ms.
These are short, vsynced local dev samples with API replies stubbed. They exclude startup,
provide no mobile hardware guarantee and do not measure sustained worst-case throughput.
The production build's existing 30 s guest preview remains in place. The local production
smoke used the project's ECHO_OPEN=1 test mode to play beyond that preview.

## C112 — Ground contact, conversations and measuring personalisation

**Movement and the near field.** Distance travelled drives the walk and run phases, with
1.42 m and 2.88 m per cycle. A planted foot keeps a world position during support. A two-bone
solve follows the surface under that foot. The torso leads changes of heading. The house
details preserve the door, threshold and collision footprint. Branches and textured foliage
crossfade around 52 m for the four taller tree types. Textured hens and goats share animated
instances out to 95 m, including the loose hen. The distant representations and asset failure
paths are still available. This keeps play possible during network or decoder failure.

In a second short Drurnscree run on the C111 host with identical resolution and stubbed APIs,
396 frames after warmup gave a p95 interval of 16.8 ms. The end frame used 131 draws and
918,977 triangles including shadows. The high density and startup caveats above still apply.

**Conversations.** Point at a nearby object to see its actions. A villager's nameplate and
the talk action both start the proximity-checked conversation. The room rules of C107 and
C110 still apply. The browser stacks speech above the nameplate using measured text sizes.
The Turkish and English chatter use the same half-hour slots, news and witness checks.

The existing villager_memories key separates the signed player, room, cell and resident.
An optional versioned prefix in the 600-character note holds up to three recent topic names
from a closed vocabulary. Old prose still reads back. The local responder stores these labels
and visit metadata. The model can also leave a short note. Keeping the player's own words
remains a separate C108 choice. Asking how to help and actually helping are distinguished
using the player's recorded deeds for the week. First meetings insert a row. Later updates
compare its timestamp and meeting count, protecting newer meetings and erasure against
delayed replies. The in-process store is temporary. Restart persistence needs the database.

**Evaluating the local forecast.** A fifth model conditions on the time pressure known at
the start of the encounter. Each new seal covers that context and both full distributions,
personalised and baseline, before a choice is known. Old envelopes retain their spelling.
The baseline sees the same village prior without personal history. For valid opened pairs,
compare the summed multiclass Brier losses as 1 minus personal loss divided by baseline
loss. Separate first encounters with a new kind after earlier history from repeat encounters.
Cold starts with no history are counted separately. Hide the comparison below eight pairs
per group or at zero baseline loss. The threshold is a display choice. A change in the score
is descriptive and carries no claim about accuracy on other people. Training exclusions leave
the original audit intact.

Tests in recognition.test.mts cover legacy notes, isolation, erasure races, the deed check,
context, score pairing, seals, geometry and gait. The persistence check also used a temporary
local PostgreSQL instance with the village schema, a restart, a second room and an erasure.

## C113 — The Last Ferry, a friend and a meeting

**Opening.** The first action on both home pages leads to `/first`. See
[the stage plan](company/PRESEED-STAGES.md) for the release checklist. The globe, short visit,
waitlist and the existing long-form pilot keep their own controls. The two-language film is
opt-in. Its inputs are staged examples. No product claims are derived from those scenes.

The four decisions in this story are a local illustration. At most three are scored. A small
recency-weighted rule signs nothing and is independent of the village fit. Each forecast is
hashed with its inputs before the next decision is available. A fresh browser has no saved
voyage until someone chooses to keep it. Local validity is seven days from creation. The return
scene is eligible after 20 hours. Full erasure also clears the story and invitation keys. Ending
a guest demo preserves the owner's browser state. Anonymous C92 step counts carry no decisions.

**Friend.** One saved round has one active invitation key. A public-key fragment carries no
answers. A guest returns three encrypted predictions to the originating browser in a second
fragment. A scorecard contains only scores. Anyone holding the invitation can make a response.
A curtain gives privacy between turns on a shared phone. Neither route authenticates the
player. Changes to the meaning or order of the scenes require a new protocol version.

**Encounter.** Available after a consent choice on a full, solitary visit. The opening reflection
and the village meeting have separate evidence. The village borrows the existing renderer and
pauses the local moment clock while open. Rehearsal writes no new choice. An objection can
exclude evidence from future learning while preserving the original prediction.

**Evidence.** The audit compares correct matching to the exact expected score if each item
were assigned to another eligible person. The [new prospective design](../research/next_choice/README.md)
is offline, separate from existing pilot registration and player flows. It has simulated checks
only. Neither the local game nor an earlier same-item answer establishes transfer to new tasks.

## C114 — An English opening, a local model and voluntary usability tests

The canonical homepage is English. The Turkish version has the explicit address /tr.
The village and its waitlist, roster, short visit and globe now live under /village.
The first four choices use text in both languages. No picture or 3D world is needed.
The visual system uses a white page, black type and Helvetica or Arial.

New games use [model 2](../apps/web/src/lib/first/MODEL.md). Each forecast includes
a scenario-only baseline. Legacy saves retain the original model. A player can inspect
a one-choice counterfactual without changing the sealed history.

[The remote playtest](company/playtest.md) starts fresh. It has its own timer and
is independent of the ordinary step counts and the existing research pilot. The player
can preview a report, opt into a coarse score and decide whether to return a file.
[The review tool](company/FIELD-REVIEW.md) reads reports locally. Remote durations
and recognition questions are kept separate from the moderated test.

## C115 — A parcel held for each person, an email where they are curious, and a picture for every parcel

**The result stays.** Play used to leave for the village the moment the fourth choice was made, and the
score floated over the 3D view and faded. The email box came thirty seconds later. Play now ends on a
plain page: the score, what it read, a parcel, and the email box, all above the fold at 320 × 568. No 3D is
loaded until "Enter the village" is pressed. The fading card in the village is gone. The guesses are
still one press away there and here.

**The parcel is real.** `/parcel/84dcee5ffffffff` is the village everyone walks into, so it cannot be
held for each reader. Each browser is drawn a founding parcel of its own (`lib/parcelHold.ts`), written
down for 48 hours in `parcel_holds` (migration 0044, one row per cell). An email keeps it: the row then
points at the waitlist entry and goes with it. One address keeps at most three. `/claim` never gives out
a promised parcel. Where the row cannot be written, the page promises nothing and shows the plain
waitlist. A hold is two days whoever asks; the page shows the hours left to somebody who returns, and
asks for the same parcel if it lapsed and is still free.

"The first parcels are the largest" is the registry's own rule: when a fifth of a round is left, every
unsold parcel splits into seven. A hold is for a parcel of the first round. If a second round ever opens,
`holdable` has to learn its size, and kept parcels have to be taken out before the split.

**A village that will not open.** A look asks for WebGL 2 before loading anything. Without it, or if the build
fails, the graphics context is lost for four seconds, or the last load took the page down, the visitor gets
the email box and a line about Safari or Chrome. A load over six seconds puts the box up while the village
goes on loading. It leaves by itself unless it has been touched, and the thirty seconds wait for it.

**Counted.** Four steps make the launch's funnel: `play`, `ferry_finished`, `village_ready`, `joined`.
A link can carry `?ref=x`; the tag is kept for the tab and counted beside the step (`step_sources`). It names a
link, never a person. `/playtest/dashboard` shows the table. `village_failed` counts looks that could not open.
Links this site hands out are tagged `friend`, `parcel` and `mail`.

**Every parcel has its own picture.** `/parcel/<cell>/card.png` draws the landing's planet from the same atlas and
the same light, with one spot, the short name and the coordinates. No score and nothing about whoever sent it.
The lettering is Arimo (SIL Open Font License), two weights cut to the letters it needs.

## C116 — The door opens straight into the world

The first button is "Enter the world", and it goes to Drurnscree. There is no survey, no card and no letter in
the way: the cards, the sealed envelopes, the rehearsal and the count are one switch in one file, off by default.
Nothing was deleted. `/echo`, `/echo/first` and `/play` keep their addresses. One card stays, because the law and good
manners want it: yes or no to being learned from, in two sentences. This changes C113 and C114, where the first
button led to the four choices.

## C117 — Ten times a second, on the device, with a yes

While somebody has said yes, the browser writes down ten times a second how the body moves, where the eye rests,
what is near and who it is with, and it goes on while they stand still: a minute of standing is six hundred ticks.
Without the yes no tick is made. The last twenty hours are kept in the browser and nowhere else. The rule that
nothing about a place or a path goes into telemetry stands as it was for everything that leaves the browser; the
record is the exception and it does not leave. There is no name, no place on the planet and no word in a tick, and
other people are only a distance and a direction. Somebody may save their own record as a file by hand.

## C118 — A person is a point

Nothing about a person has a name here. The network is the same for everybody and does not change while somebody
plays. What moves is one point, and every guess is the shared network's guess leant by that point. The space has no
last dimension; what is known of somebody in it is finite, and the page says so. The eight axes and `styleOf` are
not used by the new model. `services/ml` runs as it did.

The point has two halves. One is made of moments: what happened in moments like this one (a Gaussian kernel, at most
512 of them, near ones joined). The other is what C122 adds. "It knows you" is said of a question only when it beats
people in general, a copycat that repeats the last thing done, and the point of somebody else, and only by a bound that
holds at every moment at once (C124).

## C119 — An echo walks as it has learned, not where somebody walked

"Let it play" (the key O, and a button on a phone) hands the body over, and any key of theirs takes it back in that
frame. What to do is drawn from the guess about this person, never the likeliest, or every echo would look alike; the
hands that carry it out are one piece of code on the page, in a room and in the village without a screen. This
changes C104, where an echo only went where its person had been. It may go wherever they could. What it does teaches the point
nothing: a fingerprint of the point is the same before and after.

What is drawn is what the body does when the second is over. The network is asked something nearby, how far a body comes in it,
because that can be read off anybody's record; drawn with as it stood, that made an echo stop a quarter as often as its
person and run half as much. The eye is drawn given the way, since people look where they go; a turn of it is made
once; a body that only goes on keeps its way in the world. Found by laying echoes beside their people, not by reading the code.
That comparison is kept (`packages/sim/scripts/alike.ts`): of two echoes, whose is nearer to somebody's next day? Sixty
invented walkers, twelve minutes watched: their own, 65 times in 100, where luck gives 50 and their own two days give 81.

It does not stand for ever. Left to play for an hour on the page it stood still for six minutes twice. The network is told how
long nobody has touched anything, and there only the echo's steps counted as a touch, not the eye it turned; so every stand
looked like somebody who has gone away, and it stood on. Now what its hand does counts as a hand's doing, as it always has in a
room and in the village without a screen. In thirty-two hours of echoes there, counted the page's old way, 103 stands were longer
than a minute and a half and the longest lasted 22 minutes; counted rightly 8, and 4 minutes 23. For those there is an end too: a
person who touches nothing for ninety seconds is away and is not learned from, so nothing learned of them can mean a longer
stand. After ninety seconds with nothing to do and not seated it sets off; in a room after a time drawn between forty-five and
ninety, so that nobody knows it by that either. Over that first hour its person's point stayed the same to the last digit, and it
was never stuck for longer than 1.4 seconds.

In a room an echo keeps the body by the same rules when its person leaves, if they said yes to that. Their page hands
the room a copy of the point; the web app vouches for the copy without ever having it. The copy is leanings only,
at most 64 KB and at most a hundredth of a nat from the point. For another network, or for a copy nobody vouched
for, the room walks the old way and the page is told. So it does in a third room, when two others of the same server
have a body of theirs that an echo plays: playing is work at every tick, and a body can be left in any number of
rooms. C103 (what it may do), C105 (a run is the same byte for byte with and without a watcher), C107 and C109 (no
name, never denies being an echo) stand.

There is no copy before a minute of somebody has been learned; then a new one every few minutes, and it is wiped when the
keeping ends. What leaves no mark is free in a room as it is on the page: looking, touching, sitting, a drink at the well.
Whatever takes, gives, spends or is done at somebody follows C103. A connection that drops is waited for two to nine seconds,
drawn each time, so that nobody can tell by the wait. Whoever speaks to a body an echo keeps is turned to and looked at for two and a
half seconds at least, also where it may not answer.

Whoever comes back is told where it went, whom it was with, what it did, and what it left because it may not do it. "Not me"
beside a line raises the bar (C105) and moves the point in that person's browser, the only place with the key to the moment. A no
there, or forgetting, ends the keeping at once; from another device it counts when the keeping ends, after forty-five minutes at most.

## C120 — Skill is learned at night, the person is not

While nobody plays, echoes live in villages without a screen, and a small correction is learned that is the same for
everybody: how to get there without pushing on into things or people. Where they head and which act they begin are drawn
from the person and no skill is asked. The correction is held to the person by a leash (KL, four lengths),
begins at nothing, and goes into use only if it passes an exam in villages it was never in: the seconds stood against
something are halved, and the echo is still taken for its own person no more than ten points less often. Otherwise the
old one stays and the reason is written down. The point never moves at night. It runs on the owner's machine.

**The first night, 20 December 2026: nothing new.** Forty minutes of practice with 64 invented people, then the exam: 72
echoes, ten minutes each, in four places none had practised in. Without a skill they stood against something for 7.2 seconds
an hour; with the four leashes, tightest first, for 5.0, 6.0, 10.2 and 8.7. None is half, so the old one stays, which is
none. All four came to where they were going a little more often (97 to 99 in 100 against 96), and whose walking it was was
not seen to be lost. There was little left to win: since the network knows the ways round things by itself (C118), an echo
hardly gets stuck at all.

The exam itself was too weak, in both halves. Twelve hours count forty to ninety such seconds, too few to tell half from
luck, and 72 echoes know a fall of ten points only to within eleven. So from the next night on the seconds are counted over
an hour's walk of each echo, seventy-two hours in all, and whose walking it is is asked of 360 echoes, of their own point and
nine others drawn, as T3 asks it. What it takes to pass stays as it was: half the seconds, and no more than ten points. This
was written before any skill sat the new exam.

**The same skill before the longer exam: no again.** What that night had learned sat the new exam the same morning, as had been
decided before it ran. Without a skill 6.7 seconds an hour; with the leashes, tightest first, 4.7, 8.3, 3.6 and 3.3, where 3.4
passes. The loosest halves the seconds, and is taken for its own person 44 times in 100 instead of 58. The next one misses by a
quarter of a second and costs eight points. So likeness pays for the seconds, and there are only seven of them in an hour to be
won. Nothing was moved to let one through. Another night is not worth running before real people have shown that the point knows
them (T3): that comes first in the owner's document too.

**What that night did teach is to hurry.** With the loosest leash an echo gets to 390 goals in an hour, with the tightest to 210,
and without a skill to 166. Nobody asked for it. The reward pays nothing for speed, as the owner's document has it (11.5), but the
discount next to it does (11.4, γ = 0.99): somewhere reached ten seconds later is worth 18 % less. Before another night there is
no discount within a goal (γ = 1), which needs none, since every story here ends by itself. Whether the hurry is what cost the
likeness was not tried. The intervals are in [MATH.md](MATH.md), 11.

## C121 — The villagers live by the same network

Who lives in a village, what they work at and their day stay functions of the seed and the hour (L2). How they walk
it, where they look, when they stop and whom they greet comes from the network, leant the way of somebody invented for
good. A day is cut into stretches of about half a minute that begin and end on the plan, each with dice of
its own, so everybody who opens the village sees the same people in the same places: two browsers, opened twelve seconds
apart, drew every one of them in the same place to the last bit from the tenth second on. Nobody is more than four metres or
twenty seconds off the plan. No real player's point is ever given to a villager.

Which network they live by is written in one file with the day it begins on (`public/brain/villagers.json`), so that a new one
never changes a day that has begun, and whoever cannot run it sees the plans drawn as before. Every visitor fetches the
network for this, also without a yes to being learned from; nothing about them is recorded by it. Rooms, `/watch` and the small
previews still walk the plans.

## C122 — A place for each question, and who somebody is apart from how they are today

People are not free to differ in every way at once, and the network was taught the ways they do. So beside the half of
the point that is made of moments there is a place for each of four questions: the body and the eye, what they do, where
they head, what happens with people. What is learned of one is never turned into a guess about another.

Anybody is a little different from one day to the next. Each place is the sum of what stays and of today. After four hours
away, as much of today is kept for good as people lie apart next to how far anybody lies from themselves between
two days; the rest is let go. That is Bayes' rule for all the days at once, and a test solves them in one go and
compares.

How fast the half made of moments learns is no longer a setting: it is one step of Bayes' rule for each question.
It had been twenty-five times that, and took the accidents of one day for the person: on a second day it was worse than
people in general at where somebody looks, and is now better.

## C123 — When it may say that it knows somebody

The sentence is said of one question at a time, when the point beats people in general, a copycat that repeats
the last thing done, and somebody else's point, by a bound that holds at every moment at once, so that looking often
does not make it true; at the earliest after ten minutes, and for what they do after twenty.

The test on ten friends asks the point as the FIRST day left it. One that goes on learning is soon right about
whoever the second day belongs to: with the days handed round it passed ten times out of ten. Handed-round
days are kept as the test of the test. What an echo did with somebody's body stands in the same record, and is left out of
it: it walks as the point says, and the point would know itself again. The thresholds of the owner's document were not touched.

## C124 — The village is the free door; a team pays for its senior's answers

Walking in is free, and so is connecting an agent. A person pays for more of their own (Pro, $15). A team pays by its
size and not by the seat: up to 10 people $490 a month, 25 $990, 75 $2,500; up to three pay nothing, and past 75 they write to
us. Thirty days cost $500 once and come off the first month. Two tests are fixed before they begin: ten points better than
a model that only reads the team's rules, and a fifth fewer questions and returned changes. Before any of that anybody can try it on
their own past reviews, on their own computer, for nothing.

No page says that play foretells work, that somebody real has been measured, or that a score comes in a minute. What has been
measured is put on the front page by a script from the runs themselves, with whom it was measured on beside it, and what has not
been shown stands next to it in the same size.

## C125 — An agent may send the echo out, and a game never lowers a bar

Three tools let somebody's own agent send their echo into the village, hear what it did and call it home. They are off until
switched on in Settings, need a permission of their own from each connected app, and need the village open in a tab: the
point lives in that browser, and nothing is queued for later. The recap says where it went, whom it was with by the name
drawn for them in that room, what was done and what was held back. It never says whether somebody was a person, and nothing
anybody said to it is kept.

What an agent may do without asking rests on what somebody answered about such actions. A game that had foretold them well
had been shortening the wait before an offer and leaning on the bar of a permission. Now every bar is put to two readings, with
the game and without it, and the more careful one counts.

## C126 — Whether play says anything about work is asked in the dark

The whole company leans on one thing nobody knows: that how somebody plays tells how they decide. So it is asked in a way that can
come out as no. Whoever switches it on lends a signature of their echo, 64 numbers folded out of what the point says at 256 moments
that are the same for everybody; the point itself stays in the browser. From then on each guess for their agents has two more sealed
beside it: one that knows what all of these people share, and one that has been moved by what their play says. Nobody sees them, and
no answer, bar, letter or page knows of them.

It counts as a yes only where the guess out of play is less surprised than BOTH others, by person, with a one-sided 95% lower bound
above zero and at least ten people with five answers each. Beating today's guess alone proves nothing: on a hundred made-up people
whose play says nothing it did so in 10 of 12 runs, because people who work with agents may all lie to one side. `npm run shadow` says
how it stands. Until it says yes, no page claims it and nothing is moved by it. Even then a person decides what follows, and no
permission is ever made easier by a game (C125).

## C127 — The table where ten friends sit down

Everything that may ever be said of the point hangs on ten real people and two days (C123), and the way there was a list of
commands: save two files from each, make a folder for everybody, type a line. So it became a page, `/ten`, on one's own computer.
Add a name, let them sit down, and after the tenth second day press one button. What the plan asks (docs/paper/ANALYSIS-PLAN.md) the
page holds to by itself: the same two villages, twenty minutes, twelve hours between, no echo on those days, nothing counted
before ten have both, and how often it was counted written into the result.

It stands at `http://127.0.0.1`, while whoever owns the computer plays at `http://localhost`. To a browser these are two places. That
is how everybody can begin there as somebody the village has never met, with everything a visitor leaves erased before and after,
and the owner's own play is never touched.

Nothing is sent: workers in the page read the walks, with the same code as the script (`packages/brain/src/friends.ts`). For ten invented
walkers both gave the same numbers to the last digit. They are invented, and say nothing about people.

**At the table there are no keys.** The computer it stands on may hold the keys of the live village in `apps/web/.env.local`. With them
a friend would walk among what other people left there, the second one in another village than the first, and what they say to a
villager would go to a paid model, while the page says that nothing goes anywhere. The control cannot see it: a changed village is
handed round with the day. So whatever is asked at `127.0.0.1` on one's own computer is answered as if no key had ever been set
(`infra/table.mjs`, `apps/web/src/lib/sealed.ts`): no database, no engine, no model, no voice, and the villagers answer with the lines
they have by themselves. While such a request is answered the server can fetch nothing, whoever wrote the code that tries, and the
browser is told that the page may speak with this computer alone. Tried on a build whose keys led to places that do not exist, with
every lookup of a name written down: at the table neither the browser nor the server reached for one; at `localhost`, the same
minute of play reached for the database and the engine. What was not chosen: a second server without keys (two programs to
start), and telling the owner to play from a copy without the file (nobody remembers).

**All ten with the same thing in the hand.** Who used a mouse and who a touchpad was asked and written down, and not whether all ten
used the same. Five and five, and a point that knows only that is right for five or more of ten about three times in a hundred. So
the table proposes what the first of them used, says when somebody takes the other one, and the result says how many used which.

## C128 — A new shared network has to earn its place with each person

A point is written in the moments of the network it was learned through. Under another network the same numbers stand for other
moments. Until now the moments a point holds were read again through the new one, and what had been learned under the old one was
laid over them, for everybody and from the first minute. Whether that made it better or worse for somebody, nothing would have said.

Now whoever has a point goes on with the network they have, at once. Meanwhile the record this browser keeps is played to both
networks, each beginning with nobody, between the ticks of whoever is playing: eight milliseconds of work, eight of rest
(`apps/web/src/lib/brain/across.ts`). The two are compared on that person's last visit, or on the last few until there are ten
minutes. Every moment of it is guessed first and learned from after, under the one as under the other. The new network is taken
unless that visit surprised it more. Then it hears what was done in the meantime and goes on in the middle of the walk, with exactly
the point that the record and those minutes make under it: no tick missing, none heard twice. If it was surprised more, this browser stays with the old one
and does not ask again until there is another, and the panel says so.

**Only what they played themselves counts.** The record holds their echo's play as well, and nobody is learned from there nor
guessed. The first version did not ask who had been playing. Somebody who had left their echo to play for the evening got the new
network untried, because nothing had surprised either of the two; and after two hours of it they got a point made of nothing in
place of theirs. A second reader found that the same morning. Now the last visit is the last one they were at themselves, and the two
hours are theirs. Where fewer than fifty changes are left to compare on, or the record holds less than half of what the point was
learned from (or of two hours), nothing is decided: they stay where they are and it is asked again at another visit. A window that
was left open in the background does not put its result over what another window has learned meanwhile.

So an old network's file stays in `apps/web/public/brain` as long as anybody may still be on it. It is waited for as long as it takes:
only a server that says there is no such file is believed, and not a line that dropped for two seconds. The room server plays by every
network whose file it finds there, so an echo of either is at home in a room.

What was not chosen. Asking the point that is there about that visit: it has been through it already and would win by remembering.
Comparing at changes only: a network is trained on the quiet too. A margin: one that is as good may come in, and one that is worse
by however little may not.

Tried in a browser with a store of its own, with a network of random numbers as the old one and v1 as the new one, and the other way
round. At 0.6 milliseconds a tick, an hour of record is about a minute and a half of work in the background. No second network has
come yet: v1 does not change before the ten friends have been counted (C123, C127).

## C129 — How somebody writes, with a yes of its own

The plan asks for four more senses one after the other, each with its own yes. The first is how somebody writes. Under the first
line somebody has typed to a villager they are asked once: may it also learn how soon you begin, how fast, where you stop and how
much you take back. Never the words, which have a yes of their own (C108). Before a yes nothing is counted at all. What looks at it is
given the length of what stands in the box, and no letter of it (`apps/web/src/lib/brain/writing.ts`). A line that was
spoken, pasted, picked from the ready ones or put back after it could not be sent is not somebody's writing and is left out.

Of their lines eight sums are kept beside the point, and how each was written stands in the record like anything else they did. The
eight make six numbers: the middle and the spread of how long until the first letter, the same of how long a key takes, how long they
stop and how much they take back for each letter sent. As with the point, there is one way people in general write, and four lines of
somebody's own weigh as much as it does (`packages/shared/src/pen.ts`).

**What it does today.** When their echo keeps their place in a room and answers somebody, it takes as long over it as they would,
where until now it took as long as a villager. What it says, and how long a line it makes of it, still comes from their own words.
The six numbers go to the room inside the copy, with the same seal, and go with it when the copy goes. Never longer than
twenty seconds, because whoever waits gives up at twenty-five. What would take longer comes somewhere between fifteen and twenty:
cut off at twenty, four in five long answers of somebody slow would have come after the same thousandth of a second.

**What it does not do yet.** The shared network does not see it. That takes new columns in what it is given and a network trained
with them, and v1 does not change before the ten friends have been counted. Their saved walks hold it if they said yes, and nothing
in that count looks at it.

Taken back, in whichever window, it is gone: from the point's side and from every page that is open; from the record, where a first
try that fails is made again before anything else is written, and at the next visit if the page was closed before; and from the copy
that was lent, which a room lets go of at once. The next one is made without it. An echo that keeps their place elsewhere by such a copy
gives the place up, because a room can only be told from outside to let go. A first no takes nothing back. Seen in a real browser: asked under
the first line, nothing kept before the yes, one line of 24 letters kept as 4.8 seconds before it began, 2.6 of typing and one stop of
2.7, and nothing of it left after it was taken back. None of the 24 requests of that visit had any of it.

## C130 — The times of somebody's work with their agent

The plan speaks of a second stream beside play: how long before somebody answers their agent, where they stop it, what they take back,
what they change by hand, with a yes of its own, and only when and which of these. `forenod rhythm on` is that yes. Without it
nothing is written. With it the hook adds a line for ten things (`packages/cli/src/rhythm.ts`): a yes, a no, a question left
unanswered, a message of theirs, the agent done, the agent stopped, a file it wrote, one put back, one changed by another hand, the
window closed. A line holds when, which, how long after what it answers, and a number for the session that says nothing. No code, no
command, no file name, no word.

It stays on their own computer, and nothing is decided by it. How long an answer took was already part of each answer that
goes to the record; stopping and changing by hand are new, and do not go. Beside the times there is, for each session, what the files
the agent wrote were before and after, as digests without a name. `forenod rhythm forget` deletes both, `off` the digests, so that
nothing changed while it was off is noted later, and `forenod uninstall` everything.

What is learned is what the village learns of an act that is not begun: a rate that changes with how long it has been. A wait that
nobody ended counts for as long as it lasted. Leave those out, and whoever stops a slow agent looks quick; on invented waits the
middle came out more than 15 % too short that way. That rate answers one question: none has come for so long, how likely is one still in
the next minute? How often an answer comes at all is another, and is counted: `forenod rhythm` says 20 of the 120 times it was
done, half of those within 30 seconds. Under twenty answers it says that it is too little.

Another hand in a file is told by a digest of what the agent left there. What changed within two seconds is taken for a formatter. Where
the agent ran anything in between that could have done it, its own tests, a commit and the same agent in another window included, nobody
can say and nothing is noted. Whatever goes wrong with any of this, an answer of theirs is still written down.

What it would be good for is open: how long an agent should wait for somebody before it goes on with something else. Nobody has used
it yet, so no agent is told.

## C131 — the first night: twelve invited strangers in one copy of the village, and only mutual yeses the next day

**Asked.** 2026-12-20, `ILK-GECE.md`: twelve adults who do not know each other enter one copy of the village at
21:00 and play for forty minutes; leaving, each says privately of everyone they met whether they would like to
see them again; where two said yes to each other, they are introduced at noon the next day. One question: would
people want this again, paying? The plan calls this C122; C116–C130 were taken by then, so it is C131.

**Decided.**
- **The thresholds, written here before any night and not changed after.** The host is not counted.
  Would come to a second night: at least half of those who came (6 of 12). Really paid $10 for a second night:
  at least a third of those who came (4 of 12), read by the owner from the payment account. If fewer than 8
  came, the night is not counted and is held again. Who stayed to the end, the pairs who met (of 66) and the
  mutual yeses are recorded, with no threshold. A night does not show that matching works. In code: `NIGHT`
  (`packages/shared/src/night.ts`); `apps/web/tests/night.test.mts` reads these lines.
- **Only night rooms mark people.** In a night's room (`night`, `NightRoom` extends `VillageRoom`, filtered by
  cell and code) every body is a person who came through the door: g1–g12, the host g0, each with a thin violet
  ring (#a06cd5, the colour art-bible §8 keeps for live humans) and the plate "Tonight's guest". No echo stands
  in there: no body is kept (`keep()` is false), a brief is ignored, watching is refused, and a guest who leaves
  leaves no body. C101, C104 and C107 stand in every other room: nobody is marked, an echo may keep your body,
  no name at the door.
- **The door.** A guest's link is `/night/<key>`, 128 random bits kept only as a SHA-256. Opening it changes
  nothing (a messaging app opens every link it is sent, to draw a preview); the ticket comes only from the POST
  behind "Come in", from ten minutes before the start to the end, for someone who ticked "I am over 18". The
  ticket (`signNight`, its own word `echo.night`) holds the night, the guest's number, the room code, the cell,
  start, end, expiry, the walk's yes and when it was signed. The same guest connecting again takes over their
  body; the old connection closes. The room's clock is the server's: five minutes before the end everyone is
  told, at the end every connection closes, and nobody comes in again. A guest is never given the
  thirty-second look (C97): the cookie the door sets says they were invited.
- **Who met whom.** A line passed between them with T, or 60 s in all within 5 m. In a night T speaks to the
  guest within reach before any villager. The room tells the web app what it knows, signed with its own word
  (`echo.nightroom`), every ten seconds, at the end and when it is stopped; a room that comes up again is told
  what the last one knew, so a restart loses nobody's meetings.
- **After.** The exit page asks only about those they met: "I'd like to see them again" or "No"; "Would you come
  to another night?"; and, with any yes, what to give them if it is mutual. Answers can be changed until noon.
  At noon the same link shows only the mutual yeses, with what that person left or "left no contact", under the
  plan's sentence. A no, no answer and a block read alike, byte for byte; before noon everyone gets the same
  "not yet". A contact is given for 14 days after the reveal and then erased.
- **Safety.** Two taps block someone: from then on neither sees nor hears the other, they are never introduced,
  and the one blocked is told nothing. "Tell the host" sends the host the two numbers, kept where reports go
  (C67).
- **The walk** is kept only for a guest who ticked its box (empty by default): ten samples a second of time,
  place, heading, speed and what they are doing, 16 bytes each (twelve people for forty minutes: about
  4.6 MB); of words, only when, to whom and how many letters. The line itself is written nowhere. A later no
  takes back what was kept.
- **The host's page** (`/night/host`, `ECHO_MODERATORS` only) makes a night and its twelve links (shown once; a
  lost one is replaced), shows who is inside by number, removes a guest, postpones the night, and at the end
  shows the numbers above. Never who said yes or no to whom.
- **Tables (0045):** `nights`, `night_guests`, `night_pairs`, `night_votes`, `night_tracks`; RLS on, no
  policies, service role only. Pairs, votes and walks cascade from a guest on both sides, so "Delete this night"
  and an account's erasure (`night_guests.subject`) take a guest out of everyone's lists.
- **No payment system.** With `ECHO_NIGHT_PAY_URL` set, those who said they would come again see a link to it;
  unset, no button.
- **In Turkish.** A host who reads the site in Turkish hands out links that open in Turkish (`?lang=tr`).
- **On one's own computer.** `npm start`, and so `Forenod.command`, opens the rooms beside the site
  (`infra/rooms.mjs`), at ws://localhost:2567 or wherever the pages look for them, unless something serves them
  already, and closes them before the site. Until then nobody could meet anybody on this computer, at a night or
  anywhere.
- **Not in a night**, as the plan says: matching, prediction, a neural network, reinforcement learning, an echo,
  a personality question, a score, a payment system, sending email.

**Where this differs from the plan.**
- The room sends what it knows every ten seconds, not every five minutes: less is lost if it dies without
  stopping, and it is one small request. The walk goes in five-minute stretches.
- The exit page shows the name, age and trade each body had, and when they met, without a face:
  `villagersLayer.portrait` draws a villager of the live scene by id, and there is no scene on that page.
- The ticket carries when it was signed, so the newest ticket of a guest wins and an older one cannot take the
  body back.
- "Tell the host" uses the reports table rather than a new one: two numbers, nothing else.
- Nobody is held still before 21:00: everyone arrives at the same spot, sees when it starts, and waits.
- The room does not wait for the night's hours in `onCreate` (Colyseus gives up on a room that takes more than
  half a second to create); `onAuth` waits for them.
- The door does not make an identity; who a guest is gets recorded only where their browser already had one.
- The plan says the room code is the same on both branches. It is not: here the room and the page carry
  C111–C130 (a network that learns whoever plays and can play their echo, a room stepping a hundred times a
  second). The night was made on `echo/main` first and brought here, and keeps clear of all of it: nothing
  learns in a night, no copy of anyone goes into its room, and a walk is sampled ten times a second by the clock,
  not by the room's step.

**Checked** (20–21 December, on this branch).
- The plan's twelve points, each by a test that failed on the code without what it checks: 1–4, 10, and the
  room's half of 6 and 7 in `apps/realtime/src/night.test.mts` (`npm run test:night -w @echo/realtime`), 1 also in
  `packages/shared/tests/night.test.ts`; 5–9 in `apps/web/tests/night.test.mts`, by number. 11: the old room tests
  pass unchanged, with `test:copresence` and `test:race`.
- 0045 on a local Postgres 16 after 0001–0044, through `scripts/migrate.mjs`: RLS on in all five tables, no
  policies, nothing granted to `anon` or `authenticated`, every reference cascades. Erasing a guest by `subject`
  took them out of the others' pairs, votes and walks; deleting the night took everything.
- 12, the rehearsal: eleven bots and one Chromium (in Turkish, drawing in software at 1280×720) in one night's
  room for forty minutes, on the built site started with `npm start`, twice. The second time nobody was cut off:
  all twelve stayed the forty minutes, everyone was told at thirty-five and closed at forty to the second, the
  browser showed no error, and at the end its world page took it to the night's page by itself. Frames: 2.6 a
  second in the middle (0.3 to 3.0), without a graphics card on a computer busy with four other jobs. The site
  used 67–149 MB, the rooms 64–180 MB. The first time the bots were cut off once, all eleven together thirty minutes in,
  and were back within a second: the rehearsal's own program had stopped for eight seconds to read memory and
  missed the room's pings, which the browser, a process of its own, answered. It reads memory without stopping
  now.
- 10, by hand as well: the rooms were stopped in the middle of a night with all twelve in. They told everyone and
  closed in 5.9 s; new rooms were open 1.1 s later, all twelve were back in their own bodies within 1.2 s, and
  the meetings went on where they were (39 pairs before, 41 after, none lost).
- `npm start`: the first start built the site and opened it with the rooms; a start that made way for the newest
  opened no rooms; a build ahead went to the other place and the next start opened it in two seconds; Ctrl+C or
  SIGTERM closed the rooms with the site. A closed window would have cut them off at once; they are out of its
  reach now, and the start stops them as on Ctrl+C (`infra/test/rooms.test.ts`).
- Every night page photographed on a phone and a desktop, in both languages, and looked at. That is how one fault
  was found: the village's frame holds the window still for the world, so a guest who met seven people could not
  reach the questions under them. The pages scroll by themselves now, with a test.

**Not yet.** ⚑72.

## C132 — The people of the village look, walk, carry and talk like people

Four children of one game came in one body, one hoodie and one bag. People walked through each other, what they
carried hung in the air beside them, and what they said was one line each, to nobody.

**Looks.** Everybody is dressed from who they are (`dress.ts`): a body that fits their age, their own top, trousers,
shoes and hair, a skin between their parents', grey from their forties, a bag for some children only. Nobody alive
in a village wears what another wears, nor two children of one game, nor brothers and sisters. The textures are read
once to find the top, the trousers, the hair and the skin (`wardrobe.ts`), and dyed in the shader: no draw call more.
The body in underwear is no longer used.

**Room.** Each body keeps a little room (`personalSpace.ts`). A walker sees somebody in the way in good time and keeps
to the side they are on, to the right when two meet head on. Two sent one way walk side by side. Whoever sits, works
or talks to the stranger stays put. Nobody is drawn inside the stranger.

**Carrying.** A basket or a loaf is held between the palms the body is drawn with (`carry.ts`), in both hands, or held
out to the stranger; a sack sits on the shoulder under one hand. Hands under a load do not swing, and a load slows
the walk. What cannot be held so is not carried.

**Talk.** Two standing together have a conversation (`conversation`, `social.ts`): one opens, the other answers what
was said as who they are, and the first sometimes has the last word. A fisher hears of a storm as a fisher, a child as
a child; husband and wife talk of supper; news of the stranger is asked after by whoever had not heard it and told by
whoever saw it. It comes a line at a time over whoever says it, and the two face each other. Nobody opens twice with
what this stranger has already heard that day. Whoever wants something of the stranger calls out first, as who they
are ("Hey! Stranger!", "You there. A moment."), then asks, and asks again only once, when the stranger has gone off and
come back. Nobody breaks off talking with a neighbour to ask.

Talking with the stranger without a model (`localReply`), a villager hears the answer to the question they just asked
("Just passing through?" "Yes." "Drink from the well before you go."), knows who the people the stranger names are,
greets them by what they gave or did and by how often they came, and never says a line twice. A name the stranger gives
is heard, never said back or kept. The model's way is as it was.

Not done: a backpack is part of the hoodie's mesh, so it is dyed, not taken off. The people of a moment (C87) still walk
up to the stranger as the moment has them.

**For the eye only (2026-12-21).** The room kept and the turn to the one talked with move and turn the body as it is
drawn, and nothing else. Where somebody is and the way they face, which the nameplate, who could see, the record an echo
learns from and the village without a screen go by, stay as their day and roundYou (C46) have them. As first made, the
room had moved those too: five tests of the village without a screen failed, a page left open over midnight drew
somebody 0.27 m from where a page opened in the morning did, and a tick written here differed from the page's in 816 of
237,600 looks. Two who find themselves inside each other part at 2.5 m/s at most; out at once, it had been a leap of
0.55 m in a tenth of a second. Out of the stranger's way they still go at once, at the stranger's own pace, as in
roundYou. A test of the page itself (`lives.test.ts`) stands at the well on four evenings, when the day puts people on
one another's way home: 26 times two were closer than half a metre where their days had them, and none as drawn.

## C134 — Twenty small games beside the village

Beside the open world there are now twenty small games, for whoever is tired of it for a minute: on `/games`, one sheet of them, and
behind a slim tab at the left edge of the world, "Another game", which comes back to the same place after. Each is a classic decision
task drawn in black ink on white, under a minute and a half, the same every time under the same seed, played by keys or by thumb. The
world stays where somebody is learned best, and the page says so.

Each game asks one of the questions the village already asks, and nothing else. The balloon, the coin and the insurance ask the fisher's
bet; the two doors the lookout; now or later, hold on and draw or stop the seed offered; the two jars and the two roads the dark cleft;
the split the bump; give the hungry stranger; trust the raft; the common pot the wall; Stop! the queue; the crowd the boats; the dice the
knucklebones; the plank the narrow way; the ball the ball game; the change the wrong basket; the honey the stall. Four of the games first
thought of (how sure, a tower, pairs, an auction) have no such question, and gave way to the plank, the ball, the change and the honey.

A question in a game is a moment as the village sees one (`packages/brain/src/game.ts`): that one thing, a step and a half away, looked at
for three seconds, at this hour of the day. An answer is learned as the act begun at that moment, under the same chances the guess was
sealed with. Where every answer is an act, what is learned is which one, and how soon anything is begun stays as it was; where letting it
pass is an answer too (give, the pot), whether anything is begun within three seconds. On average, under the network's own chances, an
answer moves nothing: only what somebody does otherwise than it expected moves their point, and only in the part that says what they do.
Among invented players, one who always pumps went from a half to nine in ten in twenty answers, and one who pumps seven times in ten was
called 33 times in 50. Nothing is scored, and no trait is shown: what a game shows is its points, and the guess beside the answer.

Before each question the guess is sealed, its digest shown, and it is opened beside the answer in one line. In the dice, where an answer
can be a lie, only whether it called it is said. It is the same yes as the village's, the same worker and the same record, in a session
of its own that no visit counts; `/walk` says how many answers it keeps. Without a yes, after a stop, or at the table of the ten friends,
a game is only a game. Nothing a game is made of can send anything anywhere, and a test reads every file of it to keep it so.

Open: the games' moments hold one thing and nobody else, and whether what is learned there carries to a crowded square depends on how
alike the network finds the two. That has not been measured, and nobody real has played them.

## C135 — Every game is a task from a published study, and says which

Some of the twenty did not say what they were for. Two doors paid at random, and nothing in the game said why anybody would
change doors. So every game is now a task taken from a published study, and says so: one short line, above its own line on its
page and under it on `/games`, names the task and who made it. Twelve stay as they were, with their source named. Eight give way to
tasks with more behind them. Each still asks one of the village's moments with that moment's verbs (C134): no new kind and no new
verb, as the shared network stays as it is until the ten are counted.

The hiring games were looked at first. McKinsey's Solve measures problem solving, an ability, and no study of its validity was found
in print. Pymetrics's twelve games are taken from published studies, as its own paper says, but how well they predict is not
published (Wilson et al., 2021). So the twenty are taken from the studies themselves.

What stays, with its source: the balloon (Balloon Analogue Risk Task, Lejuez et al., 2002), now or later (delay discounting with
delays really waited, Reynolds & Schiffbauer, 2004), the coin (mixed gambles, Tom et al., 2007), the two jars (Ellsberg, 1961),
the split (ultimatum game, Güth, Schmittberger & Schwarze, 1982), give (dictator game, Forsythe et al., 1994), trust (Berg,
Dickhaut & McCabe, 1995), the common pot (public goods game, Fischbacher, Gächter & Fehr, 2001), Stop! (go/no-go, Donders,
1868), the crowd (Asch, 1956), the dice (Fischbacher & Föllmi-Heusi, 2013) and the ball (Prosocial Cyberball, Riem et al., 2013),
whose line now says what is seen in it: two play together and leave one out.

What gave way, and to what:

| Was | Now | Taken from | Why |
|---|---|---|---|
| Two doors | Which jar? Beads come from one of two jars, 85 to 15 or 60 to 40; the first is free, each more costs a point | The beads task (Huq, Garety & Hemsley, 1988) | A two-armed bandit says little about one person (SIGNALS §7). How many beads somebody wants before saying goes with delusional ideation in the general population (r = −0.10 over 23 samples, Ross et al., 2015), and people with psychosis want fewer (g = −0.53, Dudley et al., 2016). It asks the lookout: look again, or sit |
| Hold on | Hard or easy: easy pays one, hard two to five, either only by the chance shown (88, 50 or 12 in a hundred); 12 presses in 5 s, or 40 in 10 s | Effort-Expenditure for Rewards Task (Treadway et al., 2009) | For persisting, behaviour and questionnaires did not agree. Fewer hard choices went with more anhedonia (Treadway et al., 2009), and of five effort tasks this one had the best reliability (Reddy et al., 2015). It asks the net: pull, or not |
| Draw or stop | One for three: pay one and a stranger gets three; they can do the same for you, at the same time | Prisoner's dilemma (Rapoport & Chammah, 1965), in its pay-to-give form (T 4 > R 3 > P 1 > S 0) | No study ties when somebody stops searching to who they are. Cooperating in one game goes with cooperating in others and over months (Peysakhovich, Nowak & Rand, 2014). It asks the wall: a hand, or not |
| Insurance | A favour: press to work for a stranger, 10 to 40 presses for 2 to 8, or rest and they get one | Prosocial effort (Lockwood et al., 2017) | It was the fisher's bet a third time. People choose effort for others less than for themselves, and the least willing had more psychopathic traits and social apathy (Lockwood et al., 2017). It asks the stuck cart: push, or not |
| Two roads | Share: nine stops of what is yours and what goes to a stranger | Social Value Orientation slider (Murphy, Ackermann & Handgraaf, 2011) | It was a fourth risk game. The slider's six items are as published, and its angle is the measure's own. Each stop asks the hungry stranger, by the measure's own lines: altruistic all three loaves, prosocial two or one, the rest none |
| The plank | Onlooker: A splits ten with B as A likes; your coin can fine A three, or give B three | Third-party punishment (Fehr & Fischbacher, 2004) and help (Zhao, Ferguson & Smillie, 2017) | Who steps aside had no task behind it. Helping the one wronged, and less so punishing, went with compassion (Zhao et al., 2017). Fair splits come too. It asks the teasing: tell them to stop, or stand by the small one |
| Change | Sent back: what a stranger sends arrives tripled; keep it, send back as much as they sent, or half | The trust game's second player (Berg, Dickhaut & McCabe, 1995) | The change was one question of honesty with no source; returning what was trusted is the other half of the trust game. It asks the lost purse |
| Honey | Two scores: earn a point, or take one of theirs for nothing; six times they take one of yours | Point Subtraction Aggression Paradigm (Cherek, 1981) | The honey stall had no task behind it. Taking for nothing went with past aggression, impulsivity and anger (Timmins et al., 2024) and with state anger online (Ellis et al., 2021), though in another study questionnaires barely related to it (Schlüter et al., 2017). It asks the stray ball, and only right after they took: laugh it off, or scold |

A favour keeps no score of yours: what it earns is the stranger's, and its picture counts it. Share keeps the angle of what was chosen
(`svoAngle`) but shows no type, as no game shows a trait. In Hard or easy and A favour the pressing is never a question: only the
choice before it is, and the clock is the page's, as in Stop!.

Open: which moment each task asks is ours, not the studies'. Whether wanting another bead is learned well as climbing to look out,
or a fine as telling teasers to stop, has not been measured, and nobody real has played the eight new games.

## C136 — Nobody is asked the ferry's sixteen

On the live site the ferry's questions could still be met (2026-12-21), and they are not wanted. The way there: on the live site the
world is a look of thirty seconds (C97), and the card after it still had ECHO's bar and "Play the story", both into the old ferry.

- The card after a look, and the one for a village that will not open, have the site's own bar and "Play a game", to `/games`.
  "Try my Echo" stays.
- `/play` with nothing after it asks nothing. It goes on to the games, or, for a link from the first Last Ferry (`#reply`,
  `#ticket`, `#letters`, `#compare`, `#invite`), to where that was written, as before; the fragment never reaches a server, so the
  page says it. `/first` comes the same way. `/play?more=1` is sent to the games by the server. A result already had still opens.
- After a result, "Five more" is "Play a game". The owner of a duel goes into the world, as everybody else does.
- In the world, meeting your echo with nothing in it yet offers a game, not a round of the old ferry with a friend. Leaving with
  letters still sealed goes to the front page, as Exit does, not to ECHO's.
- What stays: an agent's own questions (`/play?turn=1`, `?back=1`) and the day's three (`?daily=1`), which are asked of somebody
  signed in, about their own agent or week. What an agent is told once, "Forenod learns them from a short game", still names
  `/play`, which now opens the games, so nothing an agent reads has changed.

## C137 — The village is open to everyone again

On the live site every stranger was given a look of thirty seconds (C97), as no turns had been given out. A look never asks for
the yes that lets the echo watch, so in it "How your echo sees you" said that it was not watching, and nothing was learned: on
the live site nobody could see the one thing Forenod is, a network in the browser that learns whoever plays. So the village is
open to everyone, as it was before C97 and as it always was on one's own computer. The card asks, and with a yes the echo
watches; without one nothing is learned, as before.

- `inTurns` is false unless `ECHO_GATE=1`; `ECHO_OPEN=1` still opens it whatever else is set. `ECHO_PASS` counts only in turns.
- While it is open, `/in/<code>` walks in whatever the code, into the room it names if any, and gives no cookie; in turns it
  behaves as before.
- The look, its gate and the waitlist stay as they were, for the day turns are wanted again. No link into the village names
  seconds any more: ECHO's parked front page and its footer say "Walk the village" / "Köyü gez".

## C138 — Thirteen games from research, played as games

The twenty games of C134 and C135 read as a form: two buttons, the same question eight or ten times, and points with no
reason to give or to wait. The cause was C134's rule that every game ask one of the village's moments. Each game that had
none (a tower, pairs) gave way, and only single decisions were left. So the games are made again from the tasks research
uses most, and they are played as games: one goal in a line, choices that cost something either way, neighbours and odds
that answer back, many short rounds that are never quite the same, a picture that moves where the game moves, and at the
end two or three plain facts of what was done, in the study's own measures.

The hiring games were looked at first. They are lab tasks in costume, as these are. Pymetrics's twelve are the balloon
(BART), the trust game, the dictator game, go/no-go, a flanker task, digit span, the effort task, the tower of London and
others; Arctic Shores has a balloon, faces to read and the Iowa gambling task; McKinsey's Solve is a data case and a
puzzle of an ecosystem. What they publish of their validity is little and mostly their own. What is not taken from them
is a score fitted to an employer's best people: no trait is shown here, and nothing is said about work.

Thirteen, in three families:

| Family | Game | Taken from | What is played | The village's moment |
|---|---|---|---|---|
| Chance and time | The balloon | Balloon analogue risk task (Lejuez et al., 2002) | Eighteen balloons, a coin a pump, banked before they burst; the striped ones burst by the twelfth pump | the fisher's bet, once a balloon |
| | Two lakes | Horizon task (Wilson et al., 2014) | Ten days of two new lakes: four casts are made for you, then you cast once or six times | the dark cleft, on the first cast of a day whose lakes are known unequally |
| | Black or white | Information sampling task (Clark et al., 2006) | Boxes of a five by five grid opened until you say which colour is more; in the costly rounds each box takes ten from the prize | the lookout rock, at every box while both are open |
| | The orchard | Experiential discounting task (Reynolds & Schiffbauer, 2004) | Some apples now, or ten from the tree after 3, 7 or 14 seconds, really waited | the seed offered, at every choice |
| Other people | Trust | Trust game (Berg, Dickhaut & McCabe, 1995) | Twelve sendings to four neighbours who send back in four ways, then four rounds of sending back | the raft, at each sending; the lost purse, at each sending back |
| | The common field | Public goods game (Fehr & Gächter, 2000), with the kinds of people of Fischbacher, Gächter & Fehr (2001) | Ten seasons with three neighbours; a seed put in comes back as 1.6, shared by the four; fines from the sixth | the wall, each season |
| | Split | Ultimatum game (Güth, Schmittberger & Schwarze, 1982), with neighbours as in Oosterbeek et al. (2004) | Six splits of ten fish made and six answered | the rude bump, where you are offered |
| | The boats | Asch's lines (1956) | Twelve turns; on seven, the four who answer first choose the same wrong boat | the boats, on those seven |
| | The race | Willingness to compete (Niederle & Vesterlund, 2007) | Sums against a clock of 25 seconds: paid by the sum, then a race of four, then your choice | the narrow way, at that choice |
| The mind at work | Towers | Tower of London (Shallice, 1982) | Twelve problems of two to six moves: three balls on three pegs made to look like a small picture, the fewest moves beside the moves made | none |
| | Lanterns | Corsi's blocks (Corsi, 1972), where Kessels et al. (2000) measured them | A row of lanterns lights up and is lit again in order; it grows by one while it is held | none |
| | Sorting | Wisconsin card sorting (Grant & Berg, 1948) | Each card put with one of four by a rule that is never said, and changes after six right | none |
| | Stop! | Stop-signal task (Logan & Cowan, 1984), run as Verbruggen et al. (2019) say | Tap the side a fish jumps on within a second; on a quarter of the turns a bell rings, and the hand holds | the well's queue, on the bell turns only |

Ten of the thirteen teach the echo, and `/games` says so. Towers, lanterns and sorting ask nothing of the village: planning,
holding a row in mind and finding a rule are not among its moments, and v1 has no new kinds or verbs. They are there for
the player, and their facts are the tasks' own measures: problems solved in the fewest moves, the longest row held, the
rules found and the cards that still went by an old one. Stop! asks the queue as C134's did, but only when the bell is
drawn, since a guess sealed at the start of a turn would say which turns have one, and it says only whether it was called.

What keeps a game a game:

- Nobody wins by pressing at random. In the race a wrong sum costs three seconds of the round, since a sum guessed among
  four is right one time in four; in the boats every wrong boat is at least 15% off; in Stop! waiting for the bell lets
  the second run out.
- A seal never tells. The boats seal a guess on every turn, though only the seven wrong ones are learned from, so a seal
  does not say when the four are about to be wrong; Stop! seals only once its bell is drawn.
- The neighbours are people as the studies found them, rolled again each game: four ways of sending back in trust, the
  followers, free riders and the rest in the field, offers and refusals drawn one from each sixth of the published spread
  in split. Each play is a new game; `?seed=` fixes one.
- What is shown is what is paid: the orchard pays in quarters of an apple and writes them so; the points under a game are
  its own.
- Every press counts once, and where it was meant. A key, or the balloon's held pump, that comes before the page has
  drawn the last answer goes to what comes next; it used to answer the same question again, so that on a busy
  computer a tower lost its moves and a moment could be learned twice. A click belongs to the question its button was
  drawn for, and a tap on a box to the boxes as they were drawn: one made on a picture already answered is let go.
- A digit key gives the button that says it. Where the buttons are amounts (0, 2, 4, 6, 8 and 10 in trust and the
  field), "4" sends four; it used to send the fourth button's six, and teach the echo a lend for a keep.

What stays as C134 made it. There is one pot with the world, the same yes, worker and record, and the guess is sealed
before an answer and opened beside it. Nothing a game is made of can send anything anywhere. Without a yes, a game is only
a game, and a game keeps nothing in the browser of its own. The old addresses lead to the game that took their place, or
to `/games`; the tab at the world's left edge lists the thirteen.

Under the games, `/games` says why tasks. On 150 real people who did the lab versions twice, about four months apart (the
Self-Regulation Ontology), what they did found 83 of them again among all 150. The ten tasks these games are made from
found 43, five personality traits 40, and luck finds 1. The analysis was written down before it was run
(`research/deeds/PREREG-FINGERPRINT.md`, 022aa0d; `RESULTS-FINGERPRINT.md`). Questionnaires found more (136), and the
results file says so; the band says that it has not been shown that the two-minute games do the same.

Open: nobody real has played the thirteen. Whether a two-minute game keeps a person's order from one day to the next, as
the lab task does over months, is the next thing to measure, with people who play twice.

## C139 — The card says only what the corner may say

The card in the world (`components/world/KnowsYou.tsx`) said "It knows you a little" after thirty seconds of play and
"It knows you better now" after five minutes, by the clock alone. The corner beside it goes by the rule
(`components/live/reading.ts`, `Score.knows`), and at that same moment it could say that it guesses the person no better
than anybody. The two could not both be true.

Now the first card says "It is learning you", which is what happens from the first step. The second comes after five
minutes only if the corner may say more, and then it says what the corner says: how much less surprised it is by them
than by people in general, or what it knows of them by the rule. If the corner never may, the second card never comes.
The landing's second step and `/app` say "it starts learning you". Connecting the agent is asked for as before.
`test/way.test.ts` holds the card to the corner's words, and keeps the old sentences out of all three files.


## C140 — "Who's human?": a game for friends in the village, and the first thing here somebody can buy in a minute

Forenod's plans are for people who run agents, and a stranger needs weeks to see what they are worth. This is the other end: a
game a group understands in one sentence, plays from a link with nothing to install, and pays for when there are more than four
of them. It uses what already stands: the village, its rooms, and bodies that walk as a hand on keys walks one (`invent`,
`packages/sim`).

**The game.** One copy of the village. Everybody in it looks like a villager; some of the bodies are friends, the rest are moved
by the computer. Find your friends and do not be found. Three rounds of four minutes; every round is a new morning and a new
body for everyone; after each, the table says who was who. A friend found is +3, a wrong one −1 and six seconds' wait, being
found −1. Errands (+1) and the bell (+2 at the well) give everybody a reason to walk, and the computer's bodies run them too, so
that running one is a way to hide. The numbers are in one place, `packages/shared/src/human.ts`. The computer moves three bodies
a player and six more, sixteen at least: with that, pointing at anybody at all loses, for any number of players (`blindPoint`,
held by a test).

**It is said that a computer moves the rest**, at the door, in the lobby and on the link's own card. Nobody is asked to believe a
machine is a person; that is the game, and everyone in it knows.

**Nothing in the room tells whose a body is** (`apps/realtime/src/HumanRoom.ts`). A player's body and the computer's are made by
the same lines, sent at the same gaps, begin as far from the others and turned the same way, and are seen from the same moment.
They are dealt in no order, because the order of the list gave the players away. When somebody is found and comes back as another,
two of the computer's bodies far from everybody are replaced as well, so that a body out of nowhere is not the one just found.
Which is which goes to a page only on the table. The page that somebody plays on knows its own body and nothing else.

**No talking in it.** The computer's bodies would not answer and would be known by it. The players are on a call or in one room.

**Nothing is learned and nothing is kept.** No echo stands in, no record is written, there is no account: the only thing known of
a player is the name they typed, for as long as the room lasts. The room server's log is told that a game began or ended, how many
were in it, whether it was another one of the same room and whether it was free, which is how we see whether it is played again.
The page has no question about being watched because nothing is.

**What is sold.** Up to four play free, always. An evening is $12 once, for up to twelve, for 24 hours from when it is bought. A
team is $149 a month, up to sixteen in a game and three games at a time. Whoever opens the game has the pass; nobody they invite
pays or signs up. A pass is a signed line the buyer keeps (`signHumanPass`), so it needs no table and no account, and whoever has
the link has the pass, within its hours and its number of games. A team's is asked of Stripe again when its month is over.

**It opens by itself.** Its tickets and passes are signed with a key of its own (`ECHO_HUMAN_SECRET`, or the village's where there
is none). The village's key would open everything else that waits for it, some of which has no tables yet. Until there is a key and
the address of a room server, no page offers the game and nothing is sold.

**Selling opens by its own word.** `ECHO_HUMAN_SALES=1`, beside a Stripe key. Until then the page shows the prices with "Write to
us", and on somebody's own computer a pass is handed over for practice and says so. The till is Stripe's (`apps/api/src/human.ts`),
with Stripe as the seller; its sessions name no owner, so the plans' own webhook leaves them alone.

**What was weighed and left.** Selling villagers' lines to other games: many sell that already, and it needs a sales team. A paid
echo for one person: nobody pays before it has shown it knows them, and the ten friends' days decide that. A video or avatar of
oneself: others are years ahead. A later step this one leads to, and which is not promised anywhere on the site: with a player's
own yes, their echo as one of the bodies.

## C141 — Everybody lives their own day

The villagers all woke, set off, ate and came home within a few seconds of each other, because one timetable stood behind all of
them (`SCHEDULE`, with a small jitter). Asked where they were going, they did not know. They are meant to be people, so each now
has a day of their own, and can tell it.

**How a day is made** (`packages/planet/lib/living.ts`, `day.ts`, `company.ts`). Everybody has hours of their own (an early riser is
one every day), so much work they owe, and four wants that grow and are met: food, rest, company and a change. From one thing to
the next they do what is worth most to them then and there: their work, water, wood, washing, hens, the step swept, a bed weeded,
the midday meal at the house's hour, a bench, a look at the sea, a grave, a call on somebody they know. Two who pass may stop for
a word, and both have it in their day. What is done has its things: a rope at the well and a bucket home, a tub, a basket, wood on
the shoulder. Work comes before the house when there is not time for both, and whoever starts late is late home.

**It is still one village for everybody.** A day is a function of the seed, the day and what strangers changed (C27, C41): no clock, no
chance and nothing remembered between two looks. What a stranger changes for one person changes nothing for another house. The
ideas (needs, a score for each thing, days that differ by temperament) are well known in games; the code is all ours.

**They know their day** (`apps/web/src/lib/villagerDay.ts`). What they are doing, where from, where to, why, what they have done and
what is next is read off the same plan they are seen walking, in Turkish and English, by the written answers and by the model
alike. While they talk they are still at what they were stopped at. Nobody says beforehand whom they will run into.

**What it came to**, 20 villages over 4 days, before and after:

| | before | after |
|---|---|---|
| walking at the busiest moment of a day, of everybody | 82% | 60% |
| walking in the busiest hour, on average | 69% | 46% |
| setting off within the same ten seconds, at most | 49% | 28% |
| leaving the house in the morning, the middle 80% | within 21 s | within 81 s |
| no work done on a dry day, of those with a trade | not measured | 2% |

In Drurnscree, days 3000 to 3004, the busiest moment went from 67–78% to 50–61%. The aim was under 30% and it was not reached: a day
is twelve minutes, a walk is half a minute and people take four of them, so many are on their way at any time. Less than this
needs a longer day, a smaller village or people who go out less, and none of those was wanted.

**Found on the way.** People stood in doorways and inside each other: everybody has a place of their own by the door and on the dock
now. Whoever bent to their work had their feet a hand's breadth off the ground, the field workers since C98: the body comes down
now, and the feet stay. Turkish typed without its own letters was answered in English.

**What it costs.** More people are about at any hour, so there are fewer places nobody sees: by the green 56% of askings find one,
where it was 86%. The pouch and the netted gull are set out less often for it, and the two that need no hiding more.

**Tests that changed, and why.** `living.test.ts` and `villagerDay.test.mts` are new. The older ones that changed say so where they
did. Asking more: the friends on the green are counted over a hundred pairs where it was thirty, and whoever is asleep at
mid-morning has to be the night watch. Asking at another hour: the lost pouch, and people going round the stranger. Asking less:

- `lives.test.ts` wants 600 looks at first light where it wanted 1,500, because fewer are up by then, and leaves out of the
  comparison whoever had to step round the stranger or stands at the edge of what lives.
- `villagers.test.ts` takes a spell at one thing from 180 ticks where it was 400, because spells are shorter.
- `sense.test.ts` forgives how long a thing has been looked at when the look was on the sea, or on one of two things in one spot.
- `which.test.mts` no longer looks for names under six letters in the link's own letters, where chance spells them now and then; in
  what the link says it still looks for every name.

## C142 — The desk learns somebody from what they do, and asks after what was left hanging

The desk kept what a person wrote and showed it back. It had no time in it: a friend who had left and a pool that had shut stayed on
the map, and its notices were the person's own records. This is the part that was missing, run for five invented years before
anybody real is asked to trust it.

**What it does** (`dashboard/life.ts`, pure and local; `reading.ts` turns an entry into facts with a small model on the computer).
How often each person and each thing turns up is counted from the entries alone and slowly forgotten; from that comes what the
next entry will hold. When somebody goes quiet against their own habit it asks, and does not suggest a walk with them meanwhile.
What was told and never closed is asked after too: a quarrel, an illness, a new job, a move, an offer. At most one question a week.
An answer, and no answer, change how long it waits next time. Beside it, one suggestion a visit, with the reason from their record.

**How it was tried** (`research/five-years`: plan, count and results). A hidden person who writes every three days or so, forgets,
goes silent for weeks, moves, falls out, falls in love. The desk sees only the words. Expectations were written before each run.

| a hundred unseen lives | first month | year 3 | year 5 |
|---|---|---|---|
| tells what turns up next from what does not, whole diary | 65% | 81% | 81% |
| the same, last month only | 61% | 74% | 74% |
| the same, first day only | 59% | 52% | 52% |

Seven questions a year, 88 in 100 with something behind them. Lives that ended with the desk in the wrong city went from 10 to 2.
Suggestions fit 71% in the first two months, 77% at best within the first year and 73% in the fifth: quick to learn, no better
after. One expectation of ten fell and half of another did, and `RESULTS.md` says which.

**To watch it:** `/dashboard/life`, one of those lives as a film, built only from what he wrote.

**What it does not show.** Nobody in it is real, and the same hands wrote the lives and the learner. **Not done:** the diary on
somebody's own desk does not feed this yet, and it needs a larger model on the computer than the one the desk uses now: that one
invented 11 of 63 deeds it read, the larger one 1 of 89.

## C143 — A choice is lived down every road before it is made

Somebody writes "a doctorate, or a job, I am not sure". The desk used to have three guesses of its own for that. Now it lets them
live ten years of each road, two thousand times, and says what the roads differ in, what would turn the answer over, and what to do
first.

**Where the answer comes from.** People who walked the road, not a language model's opinion of it. How a year follows a year
(finishing or leaving a degree, losing work, a business that lasts, somebody moving in, children, money, mood) was learned from
2,326 American graduates asked again and again for 27 years; what a field pays and how people like the work from 58,671 graduates;
the chance of being let in from 19 thousand applicants, set to the official 2024 rates; the job market from the World Bank. Beside it, 866,864 news
articles of one week and 4,447 papers were read, and seventeen findings and thirteen headlines stand on the page with their sources.
A number that is not letter for letter in its source does not get onto the page. Nobody's sex or race is given to the model.

**What only the desk can add** comes from their own diary: which things go with their better days, whom they would leave behind,
what the last move did to them, and what the hours of a contest would take from their friends.

**What was tried on people it had never seen, five years on**, against telling everybody the average: living with somebody 24%
better, income 16%, mood 13%, being let in 7%. Whether they finish a doctorate and whether their business lasts: no better at all.
The page says so in those words. The first count, before a mistake in a doctoral student's pay was found and put right, was 16.4%
for income; both counts are in `research/crossroads/RESULTS.md`. A language model on this computer was asked about 556 of the same
people: its error was larger on all six, clearly so on three, level on living together, and the range it was 80% sure of held for
income 50 times in 100 (81 here).

**Where it runs.** All of it in the browser, from one 27 KB file. The sentence passes from the diary in the tab's own memory and
never stands in an address. The desk offers it only when an entry is torn between roads: none of 412 ordinary entries set it off.

**What it does not know.** The roads were chosen by those who walked them, so not all of a difference is the road's. The lives are
American, from one generation. Nothing was tried on people in Turkey or Britain. News is shown and moves no number.

## C144 — It is not asked; it hears, and has already lived it

C143 had a page with sliders where somebody set out their choice. It is gone. Nobody should have to put their life into a form to be
told something about it. Now the desk is a diary, spoken or written, and everything else happens behind it.

**What a person does:** says what happened today, plays if they feel like it, or connects what they already use. Nothing else is
asked of them, anywhere.

**What the desk does with it** (`hear.ts`, `ahead.ts`, `ahead.worker.ts`). It hears what is being turned over in passing: a
doctorate, a master's, another job, one's own business, a contest, a move, living together; and whether it is being weighed, settled,
let go or already done. Age, field and city are picked up when they are mentioned. Where they are not, six plausible people are lived
instead of asking, and the page says so. Then every road is lived beside a life in which nothing changes, a thousand lives at a time,
in the background, up to twenty-four thousand each, and again whenever something new is written. The answer stands first on the desk:
how they are, what is on their mind, what comes of doing it, of not doing it, and what to do first. A cross says "you misheard".

**Spoken first.** The main button is a microphone and the pen is the small one beside it. On one's own computer Whisper writes it
down. Elsewhere the browser does: Chrome on the device itself, so the sound goes nowhere. A browser that can only do it at its
maker's (Safari, Android) says whose that is, once, before the first word. The browser is asked nothing until the first press.

**What was counted** (`research/unasked`): on 600 invented entries nobody had looked at, it heard 93 in 100 of the plans and raised
one false alarm in 186. On 80 invented people it said the right one of five sentences about how they are 86 times in 100, and the
opposite three times in 64. A friend's plan is still taken for one's own 12 times in 100, and half of what happens to people
(quarrels, illnesses, moves) goes by unread.

**What it does not show.** No real person's diary has been through it. The lives are American. Moving and changing jobs made no
difference that could be measured, and the page says that rather than something nicer. In a meeting it may be anybody speaking, so a
plan heard there once opens nothing by itself. **Not done:** Granola still works only on one's own computer.

The example on the desk is an invented student, Efe Demir. The head one asks things of is drawn as a drifting cloud of stars.

## C145 — Twenty of one's futures, in the one village there is

C143 and the film of C142 drew small islands of their own. They are gone. There is one world, the village, and everything the desk
shows happens there: the futures, the friends, the houses a life builds, and the five years of the film. Nothing is to be drawn in a
world made up for the occasion again.

**What a person sees** (`/dashboard`, "Dünyam"). While nobody plays, twenty lives go on at once, the likeliest twenty of
twenty-four thousand lived from the diary and from real people's data (C143). One is large and twenty are small, each at its own hour of
its own year. Their echo walks in every one: weighs a choice on the green, goes to the door it chose, works, comes home, sits with
friends. Whoever lives in a city by the sea is in a village by the sea, and whoever moves leaves by the dock and arrives in another
village. The share of each is printed on it, and so is how much of everything the twenty are.

**Going in.** Anybody can take over a life where it stands: six decisions, each one walked to. The echo holds its own answer before
theirs. What they choose is kept in the diary as a game, moves how the echo leans (a small regression refitted from nothing every
time), and the twenty are lived again with it. A game that is deleted is forgotten.

**How it is drawn** (`land.ts`, `scenes.ts`, `stage.ts`, `worlds.ts`, `Parallel.tsx`). One renderer, at most two villages, and as many
windows as are on the page. What a life builds stands on the old foundations of the village, where nobody lives and nobody walks.
Roads, walls, trees and the dock are the village's own. `PlanetWorld` can now be drawn into windows, share a renderer with a second
village, and take a layer that builds; nothing changes for the village elsewhere.

**Also.** `/dashboard/yol` opens "Dünyam"; its numbers are behind "Ne olur?" there. The head one asks things of is a turning ball of
stars. The desk has one typeface.

**What it does not show.** The lives are American and the first leanings (three in ten for whoever is only weighing a thing) are a
guess that the person's own choices move. Six decisions are few: the echo does not know anybody after one game, and how well it comes
to know a real person has not been measured. It has been seen on one Mac and in a phone's window, not on a real phone.

**Checked by** `apps/web/tests/worlds.test.mts`: the twenty and the rest make a whole; the leaning moves and is undone; and in more
than nine thousand pictures of these lives and in the whole film, nobody stands in a wall or in the water.

## C146 — It begins with who they are, told out loud

The desk used to begin with today and knew nobody until weeks of diary had passed. Now it begins with a life: who they are, where they
come from, who is in it, what they want, what is hard. Everybody starts there, on the map, with one microphone. Days come after.

**What a person sees** (`/dashboard`). "Kendini anlat." and a microphone. While they talk, their words appear, the things they have
touched on light up, and the map fills around them. The thoughts they are weighing are lived at once, both ways, and so are the twenty
worlds. There are suggestions from the first telling, each with the sentence of theirs it stands on. They can stop and go on later, or
write instead, or begin with today and tell the rest another time.

**Envelopes.** Wherever they say what they will do, a guess is closed on it: will they or not. The number is not shown until a later
page says what came of it. Then it is, with how many were right beside how many somebody who does not know them would have had right.
The first guess is that stranger's (54 in 100, from how often people keep to an intention to exercise), and every opened envelope moves it.

**How it listens** (`ear.ts`). The recording is cut where they draw breath and each piece is written while the next is being said. On
one's own computer the first words were on the page ten seconds after the button, and an hour can be told.

**How it reads** (`past.ts`, `seal.ts`). By rule. Thirteen invented lives, five to practise on and eight kept apart: the diary's reader
got 56 of the 93 facts in the eight, this one 84 at first sight (`research/past`). The small model on the computer was tried and made
facts up, so it only adds names that are in the text.

**An account on one's own computer** (`account.ts`). Where Forenod runs on the person's machine the desk is also a file,
`apps/web/.data/hesap.json`, readable only by them, outside the repository. Any browser there opens onto the same person, and erasing
erases it for all of them. On the live site there is no such file: there the account is still the browser, and nothing is sent.

**What it does not show.** No real person has been through it. Whether a suggestion helps, and whether the envelopes come to beat a
stranger, are what the founder's own use is to answer. Reading somebody's old messages and calendar was left for later: they chose to
tell it.

**Checked by** `apps/web/tests/past.test.mts`.

## C147 — One card of who they are, and a reader that understands what was said

The first real person told their life (C146) and found three things wrong. Two friends named in one breath had become one person. One
school had become three dots. And nothing was tied to anything: a friend's university stood beside the friend, not on them. They also
wanted to add what they had forgotten, whenever it came to mind.

**"Sen"** (`/dashboard#sen`, `You.tsx`, `card.ts`). One page of who they are. On one side what does not change by the day: where they
come from, school, what they do, who is in their life, what they want, what is hard, their stories. On the other side their days. Under
every heading there is a microphone and a pencil, and what is said there is added there. A sentence is changed by pressing it. So is a
name: right from then on, in what was already told and in what is said later. "Ada ve Bora" written over one name makes two people, and
somebody who does not exist does not come back.

**The reader** (`api/dashboard/mind.ts`, `server.ts`). Names used to be hunted by their capitals. Now a language model on the person's
own computer (Gemma 4, 12B) reads the whole telling, says who and what there is, each under one name, and then what ties them, each tie
with the sentence it stands on. What is not in the text is dropped. Two names that the text itself treats as two people are never left
to the model. It listens on a file only that person can open, and is put away a minute and a half after its last question. What is added
later is read on its own. A telling read by the older reader is read again by itself. What was understood before stands until
the new reading is whole, and stays if it fails: the first night a model that had been closed from outside left worse in the place of
better. A model that closes while it is being asked is opened once more.

**The listener.** While they speak the quick one writes, as before. When they finish, the whole recording is heard again by a slower and
better one (Whisper large-v3), which is told the names it already knows. If it lost a good part of what was said, the first is kept.

**The map** (`lay.ts`). What is tied stands together, and only what belongs to nothing else hangs on the person. Point at somebody and
the lines say what they are: "okuyor", "arkadaş", "kurucu".

**Measured** (`research/past/RESULTS.md`), on invented people with badly transcribed tellings: at first sight 41 of 46 people, schools
and companies, and 35 of 46 ties. After what that showed was put right, 44 and 40, with nobody made up or doubled.

**What it does not do.** The two models are about eight gigabytes on that computer and are not in the repository. The live site has
neither: there the rules read, they see fewer ties, and nothing is sent. The sound of a telling is not kept, so a name misheard in the
first one can only be put right by the reader or by hand.

**Checked by** `apps/web/tests/card.test.mts`.

## C148 — Read sentence by sentence with the whole in view, and at a price somebody can be charged

The same person looked again and found people missing who had been said clearly: a friend at a university abroad, their own school and
programme, two colleagues. The names were in the text. The reader had left them out. It had been tried on tellings of seven hundred
letters, and theirs was over three thousand, in short sentences, with "o", "orada" and "bizde" where a name would be.

**The exam first** (`research/past/long-practice.json`, `long-held.json`). Five long invented lives with their keys, written by somebody
who had not seen the reader. Two to work on, three counted once unseen.

**The reader** (`api/dashboard/mind.ts`) no longer makes one long list in one go:
- It always has the whole telling before it and is asked about some twenty sentences at a time. The text is kept between questions, so
  this costs little.
- It is told what a rambling speaker means: "o da" is whoever was last spoken of, "bizde" is the teller's own work.
- A name that stands in the text and that nobody took up is asked about by itself.
- Then a small form for everybody, the teller first: where they know each other from, school, work, town. An empty cell was looked at.
- A full name counts as said where only its own part was: "Imperial College London" for "Imperial". This check used to throw it out.
- A name cut by a full stop is mended, a slip put right in the next breath was never said, and "kedi" or "bir otel" is nobody.
- On an ordinary day it is told who is who, so "bizde" is the company told about on the first.

**A name heard wrong is known for whose it is.** A transcriber writes the name it knows best, and somebody nobody ever mentioned was
opened. Now a name that only sounds like one already known is not opened at once: the reader is shown what is known of that person
and asked whether this is them. Where it is, the wrong spelling is kept beside the right one, and the next time nobody is asked.

**The price.** One person may cost five or six dollars a month at the fifteen they pay, also when they talk every day
(`research/past/cost.mts`). With the tokens the reader really used and the sellers' prices of 27 December, on Claude Haiku 5.5: about
$3.4 to $3.9 at a quarter of an hour a day, $5.1 to $6.2 at half an hour, card fee and hosting included. Sonnet or Opus would cost more
than is charged. So the reader is made of many small questions a small model can answer, and never of one a large model must. What is
left out of this: Haiku has not sat the exam yet, and simulations and suggestions cost nothing because they run in the browser.

**Checked by** `apps/web/tests/card.test.mts`; counted in `research/past/RESULTS.md`.

## C149 — They fill in nothing: the calendar, the goals and what became of them are written by the desk

"I will not fill in anything myself. It does everything. It fills in the goals, the meetings, my calendar. I only come, tell it now and
then, and play. Or I connect my other apps." The desk still had a form with a category, a date, a box for "what did you really choose"
and a list of ticks for the links, and seven buttons that opened it.

**What a page puts where.** Whoever reads a page is now also asked what of it goes in the calendar (`api/dashboard/plans.ts`): meetings,
anything with a day, goals, decisions, ideas. And, with what is still open in front of it, what this page says became of any of that,
in whatever words: "the dentist thing is done", "they moved it to Monday". It points at the sentence and copies the words for the time.
**Which day that is, is counted by rule** (`when.ts`), from the day the page was spoken: a language model counts days badly, and a
calendar one day off is worse than none.

**A past being told is asked one thing more:** what they are after. It stands there between the years, seldom said as a plan ("a small
place of my own, say"), and the question made for a day heard next to none of it: one of seven on the practice stories. Asked on its
own, ten of the eleven wishes in the held stories came back at first sight.

**Made anew from the pages** (`agenda.ts`). A page keeps what was found in it, and the records are made from all pages every time
anything changes. So a sentence taken out takes its appointment with it, a thing said twice is one, a thing moved is moved, and how it
went stands on it. A name put right is right there too. What a connected calendar already holds is not written twice.

**At once, and without a reader too.** The same rules that count days put "tomorrow at three" on the calendar the moment it is said. On
the live site, where nothing reads the pages, that is all there is: it sees plain sentences and misses the rest.

**What went.** The form, every "add" button, "what did you really choose", "add the real outcome", and the two buttons under a promise
whose day had passed. A choice made in play is kept without being asked. What they really did comes from what they tell, and stands
before what they chose in play. Everything found in a connected app is taken unless they untick it.

**What stays by hand:** putting right what the desk got wrong. One press, the name or the day, or gone, and it does not come back.

**Checked by** `apps/web/tests/agenda.test.mts`; counted in `research/past/RESULTS.md` (`plans.mts`).

## C150 — It works out where people are, and asks only what it cannot work out

"It has to understand without my saying it that this college is in England, and that a friend I know from there is in England too." The
desk had tied that friend to the university named last, and put nobody anywhere unless the place was said in the same sentence. And:
"let there be a place for what needs clearing up. When the story confuses it, it should ask, but only what really matters."

**Where things are is known once** (`atlas.ts`): cities by country, and the schools whose name does not carry their city. The reader is
asked, by name alone, about any other school or firm. A name found in many places, a chain with a branch everywhere and what the person
founded themselves stay without one.

**Who is where follows from it.** With every person and tie in hand the reader is asked two things about each: where they live now, and
which school or work the teller knows them from. "Here" is where the teller is now, not the last place named. Somebody from an old
school whose life since was not told is nowhere: no place is better than a wrong one. A school that only stood nearest in the text gives
way when the text as a whole says another; one the sentence itself names does not.

**What was worked out is never shown as said.** It is a broken line on the map, and the record says "I worked this out" with the reason.
It is dropped the moment a reading says otherwise.

**"To be cleared up"** (`asks.ts`) stands on the card and on the first panel: three at most. The reader is asked twice, once about the people
who matter and once about what was begun and what does not fit together, and says of each how it stood at the last word. What was left
open becomes a question. Then it looks once more for the answer, and has to point at the sentence that gives it; what has one is not
asked. A quarrel closes only on a sentence that shows them together again, and two sentences that cannot both be so stand, provided one of them is about now: "my fiancé stayed behind" and "we married last summer" follow one another.
Beside that are two rules: somebody dear from before who now lives in the country the teller moved to, or a friend they once parted from who is in their own city again, with no word of having met since; and
the age or the field, where a choice is being lived without them. Whoever has died is never asked after.

Each is answered by speaking, kept with its question, and never put again. Telling it anywhere else, in other words, closes it too. ✕ puts
it away for good. Nothing pops up and nothing waits for an answer: this is the one place where the desk asks (C144 stands everywhere else).

**A name with its ending written onto it** ("Tofaşa", "ODTÜyü") used to be thrown out as no name, and with it everybody tied to it.

**Checked by** `apps/web/tests/place.test.mts`; counted in `research/past/RESULTS.md` (`where.mts`, `asks.mts`).

## C151 — A desk of one's own: anybody can sign up, and the landing tells this story

"Everybody should be able to come in and register in their own name, with a short beginning in which they introduce themselves and it does
the rest. The landing tells a completely different story: your life is being simulated now, you just talk."

**An account is Supabase's; a desk is one private file.** Nothing had to be migrated. The people are in Supabase Auth, each desk is one
file in a bucket no browser can reach, and what is counted goes into the counter the rate limiter already had. What somebody may do (their
plan, which of their sessions is good) is in the part of an account only the server can write. The session is a signed cookie no script can
read; changing the password ends every other one.

**Two browsers do not write over each other.** A desk is written only over what the writer had seen. Otherwise the page is given both and
makes one of them, by the rule the copy on one's own computer already had. A word that was erased stays erased. Signing out takes the
browser's copy with it.

**On one's own computer nothing changed.** The desk is a file there and nothing goes anywhere, until its owner presses "write my desk to my
account".

**Who reads it.** On the live site Haiku 5.5, asked by the server. Who, what and how they are tied is asked without thinking; where people
are, what goes in the calendar and what to ask are asked with a little of it, because without it people were put in the wrong place and
things were asked that had been answered. Without a key, or without credits, the rules alone read, and the page is read properly the day
there is a reader again.

**A credit is one telling** of up to seven minutes, understood from end to end, however many questions that takes. It is given back when
nothing came of it. Free has 30 a month, Pro 500. Beside that everything asked is counted by the hour, by the month and for all of us by
the day, so that nobody can read for nothing and no mistake of ours can run up a bill.

**Free is the whole of telling:** the card, the diary, the map, the calendar and the goals that fill themselves, the suggestions, and the
three likeliest lives with the first of them to walk into. **Pro is what goes further:** all twenty lives and any of them to play, every
road ten years on in figures, the few questions that matter, and the files of other apps. `lib/desk/plans.ts` is the one list; the landing,
the prices, the settings and the server read it. Paying is not open; whoever asks for Pro is written down.

**The beginning** is one sentence with their name in it and one button: tell about yourself. Three small steps say what comes of it.
Beside "what happened today?" there is now a second button for what belongs to the card rather than to the day.

**The landing** says two things, "your life is now simulated" and "you just talk", and shows them: five sentences are spoken, a map is
drawn from them, the map folds into a point and twenty lives come out of it. Below: what three real sentences were turned into, the
village film of the twenty worlds, three charts from our own counts (each figure is checked against `research/` by a test), the plans.
What Forenod does for a coding agent moved to `/agents`, whole.

**The privacy page was wrong** about where the server stands (it is in the United States) and now begins with the desk: what is kept, who
reads it, that it is not locked against us, and that closing an account deletes it at once.

**Checked by** `apps/web/tests/desk.test.mts`; the reader is counted in `research/past/RESULTS.md`.

**Found by walking the whole way with an invented person:** a meeting told in the past went missing now and then, because the small reader
points at a sentence by its number and miscounts. A row is now put on the sentence that holds its time and its people. And "my advisor"
was read as "I am an advisor".

## C152 — A company has one memory, and everybody in it keeps their own

**Asked for:** the same for a business. One memory for the company; everybody still has their own; departments are linked inside, and the
smaller units inside of those; they know what the others do; and when somebody says a name, it is known that the one in finance is meant.

**Two memories that never run into each other.** A desk stays its owner's, and neither the company nor whoever runs it can see it. The
company knows who is in which unit, what they do there, and what somebody told it by their own press. After a day is told, whatever of it is
about work is laid ready with one button ("tell Mobile too"); it is shown first, what they do not want said is rubbed out, and only then
does it go. `lib/desk/people.ts` holds the rules, `lib/desk/company.ts` where it is kept: one file for the company, one for each person, so
that two people speaking at once never write over each other.

**Who hears what.** What was told to a unit is heard by that unit, by those inside of it and by those it is part of; what was told to
everybody, by everybody. The one who runs it hears no more than anybody else in their place, and the page says who will hear before it is
told. When a unit is taken away, what was said inside of it does not become everybody's. Whoever leaves takes what they said with them.

**Which one is meant.** A whole name is its owner's. A first name that several have is whoever's unit or work the sentence speaks of; then
whoever sits in the teller's own unit; and where nothing settles it, nobody is picked and it is asked, once, with the names to press. The
teller is never meant by their own name: said by one Ece, "Ece sent the budget" is the Ece in finance. Before a page is read, such a name is
written out whole, and what is quoted of it afterwards goes back into the teller's own words. What the calendar's reader took a sentence to
be about counts as well, because it can know that from the sense where no single word says so.

**Somebody from elsewhere is left alone.** A sister or a school friend with a colleague's name stays who they are. Where only the name
says that somebody on the map is a colleague, it says "is this them?" and not that it is.

**"What is Ece in finance doing?"** can be asked in the same place as everything else: what she told, and what others told of her.

**Joining** is one link. Whoever is called gets all of Pro while they are in; it goes when they leave. An office signs up from one address in
one morning, so whoever comes by an invitation is counted with that invitation and not with the address. Sixty people at most for now.
$25 a person a month is a proposal, paying is not open, and a company is opened by writing to us.

**Also mended:** a question about something still to come ("how did Friday's presentation go?") was asked the moment it was told of. It now
waits until that day is over.

**Checked by** `apps/web/tests/company.test.mts` and by walking four invented people, three of them called Ece, through founding, joining
and telling with the real reader: the budget went to the Ece in finance, the client presentation to the one in sales.

## C153 — Free is a first week, given once, and it ends where it begins to matter

Thirty listenings that came back every month were a smaller Pro: whoever wrote every other day never met the end of it, and whoever wrote
less never needed it. Free is now **ten tellings, once**. That is about a first week: the map is there after the first of them, how somebody has been from
the third day, the first envelope opens within days, and by the tenth the desk knows whom they mean. Then it stops listening.

**What free holds is the real thing**, so that there is something to miss: the same reader, the calendar and goals that write themselves,
sealed guesses, the three likeliest lives with the first to walk into, and now the questions as well (they were Pro's, and they are what makes
the desk feel as if it follows). Pro keeps all twenty lives, every road in figures, the apps, and 500 tellings a month.

**At the end nothing is lost and nothing is hidden.** They can go on writing. It is kept, it says it has not been read, it is in what they
take away with them, and it is read the day they move up (`waits` in `memory.ts`). Everything already understood stays theirs to look at. The
desk says where it stands in their own numbers: how many people and plans it learned, what waits, which envelope is still closed. A telling cut
off in the middle by the limit waits the same way; one that only lost its connection can be tried again as before.

**The limit is said beforehand**: on the prices, at the door, under the first microphone, and beside the button when three are left. Moving up
and coming back does not give the ten again. For Pro the count begins anew each month, and what is told past it is read on the first.

**What this does not do yet:** paying is not open, so the end of free leads to "I want Pro", which is written down. Nothing is earned until it is.
Whether ten is the right number is a guess; what decides it is how many of those who reach the end press the button.

**Checked by** `tests/desk.test.mts` and by an invented person who used all ten on the test site, wrote an eleventh, and had it read after
moving up.

## C154 — Paying for a desk: Pro at $15, Ultra at $49, and a ring that empties

**Two plans can be bought.** Pro is 500 tellings a month for $15, Ultra 5,000 for $49: ten times as much for a little over three times the price. Ultra holds
what Pro holds and only more of it, and the number is said wherever the plan is; nowhere is it called unlimited. The tax is inside both prices,
because somebody buying for themselves looks at one number and pays that number.

**A telling is now up to three and a half minutes of talk** (`LISTEN`, 3,250 letters), and a longer one is two. Before, seven minutes counted the
same as one sentence, and five hundred dense ones cost more to read than Pro brings in. The instructions a reader is given are also kept for five
minutes at a tenth of their price (`cloud.ts`). Nobody is stopped in the middle of the last telling they have.

What reading costs, measured on invented people with the live reader (27 December 2026), and what is left after the dearest card fees and a 20% tax:

| | Pro, $15 | Ultra, $49 |
|---|---|---|
| Left after tax and fees | $10.8 | $36 |
| All of it used, on ordinary days ($0.0047 each) | $8.5 stays | $12.5 stays |
| All of it used, each as dense as a life story ($0.0145 each) | $3.5 stays | $36 lost |

The last cell needs over nine hours of dense talk every day of the month. Ultra begins to lose at a little over four hours a day of it.

**Stripe is the seller** (Managed Payments): it works out the tax, sends the receipt, gives money back. We ask it and it tells us nothing: when somebody
comes back from its page, when a desk opens with a page still unfinished, once a day for whoever pays, and when what was paid for is over
(`apps/api/src/desk.ts`, `lib/desk/paid.ts`). So there is one key to set and no message that can be missed. If it does not answer, nothing is
taken from anybody for three days. Nobody pays twice: an open page is opened again, and going from one plan to the other happens on Stripe's page,
on the same subscription. Deleting an account ends the plan first, and if it cannot be ended the account is not deleted. A trial key sells nothing on
the live site, or anybody could have Pro with Stripe's trial card.

**The ring** in the corner is what is left of the limit, and says it in words under the pointer or a press: “Limitinin %68’i kaldı.” It turns red
at a tenth. On a phone it stands in the bottom line with the number beside it.

**What this does not do yet:** it has run against a Stripe that is made up in the tests, not against a real one. That comes with the founder's
sandbox key, and selling opens when a live key is set.

**Checked by** `tests/paid.test.mts`, `tests/desk.test.mts`, and an invented person who used up the ring in a browser and on a phone.

## C155 — Hours that do not go round: a choice is heard, counted, and lived in the village

"Mert says let's walk tomorrow. I have three hours. The demo needs three hours of work." Nobody asked anything, and still something can be said
that is not advice: with nothing given to Mert the work is done, with an hour it is an hour short, with two it is two. When a later page says that Selin has
taken an hour of it over, the walk fits, and only the last of the three is still an hour short. This is stages 3 and 4 of the founder's guide.

**The sums are exact and no model makes them** (`choice.ts`). Free time, less what is left of the work, less the way there. A reader only finds which
words say what, and every number it brings has to stand in the page it was read from. Where there is no reader the rules hear less and invent
nothing. A choice is made anew from the pages each time: a page taken back takes its hour with it, a game never adds one, and how things stood on
any earlier evening can be gone back to.

**What is assumed is said where it counts.** Whoever has only given their word may not keep it, so what is left then stands under the sums. A
way there that nobody mentioned is said not to have been counted, and is asked about only where the answer would change what fits (`value.ts`).

**Each way is lived in the same village at the same minute** (`course.ts`, `Choose.tsx`), one large and the others beside it: walking by the sea, at a table, in
front of a stage, on their own step, then the work, and what is left of it over the door. The same minute is the same picture whether it was played
to or gone to. They can walk it themselves, and that is kept as a game and never written in the diary.

**How much of it is heard rightly:** of 30 choices in 48 diaries kept aside, 26 with every number right, and none made up in the 18 that held none
([RESULTS.md](../research/karar/RESULTS.md)). They are invented diaries. How often it happens in a real one is not known yet.

**Checked by** `tests/karar.test.mts` (the guide's own five pages and numbers), `tests/deger.test.mts`, `tests/kararsahne.test.mts` (19,200 pictures in four
villages: nobody in a wall or in the water), `tests/eskimasa.test.mts` (a desk kept by the code before this opens exactly as it did), and an
invented person in a browser and on a phone.

## C156 — Something changes out there, and it is told only to whoever it changes something for

A made-up programme asks for three days a week on the spot. Ada has written that she can make two, Deniz that he can go every day, and both that they are
thinking of applying. The page then says two. Ada's desk says that this road is open again and why; Deniz's says nothing, because for him nothing changed.
This is stage 5 of the founder's guide and its second story (11.3).

**What is out there and what somebody can do never meet on a server.** What the watched pages say is one list, the same for everyone who asks
(`api/dashboard/disari`). The limit, the plan and whether the two fit are worked out in the browser (`outside.ts`), so nobody's limit is sent anywhere.

**Three moments are kept apart:** when it was published, when we looked, and when it was known here. Asked as of an earlier hour, the desk shows what was known
at that hour. Where a page gives no time, what is said is the two looks it changed between.

**Only agreed lines of a page are read** (`lib/disari/kaynak.ts`). A page drawn anew is not news. A line that cannot be found is a page we no
longer understand, not a condition that went away. Taken back, put off and out of reach are three different things, and the last look that worked stands
under the card. A source is looked at only where that is known to be allowed; "unknown" is no.

**Whether they would be taken is not said**, because nobody here knows it. Thinking of applying is shown as "if you are taken", and never as being there.

**What this does not do yet:** no real page is watched. The programme is fiction and says so. On the live site the list is empty and nothing is shown.
A real source comes with its permission looked over, which is stage 8. The limits are heard by rule, tried only on sentences we wrote.

**Checked by** `tests/disari.test.mts`, by `research/olay/ornek.mts` (one command, no network), and by both people in a browser. The week was looked at in
all four villages in `tests/kararsahne.test.mts`.

## C157 — Which page is worth opening: the sums do no better than a straight line, and knowing the person does help

The founder's guide (section 12) asks whether counting what an answer would change picks a better page to open than simpler ways. It was tried in made-up
worlds, with the plan and the code committed before the kept worlds were run, once (`research/bilgi`).

**It does not beat a simple rule.** In the worlds built to disagree with it, the sums lose 0.298 and a straight line that learned what pages had brought 0.302:
0.004 apart, and the range takes in zero. The guide's bar was 0.05. Two other things did hold: choosing by somebody else's limits is worse (0.024), and
so is not being able to see the list of what is new (0.017). Looking a step ahead and minding how old a page is added nothing and are left out.

**What follows for the desk:** nothing is added. `value.ts` already is the plainest of these, and the line would want hundreds of decisions whose end is known. It
is not to be said anywhere that our way of choosing is better than others. Whether knowing somebody's limits helps real people takes real people: thirty, then
about two hundred.

## C158 — What reading cost is written down, and the sums are held to what happened

**What it cost.** Each answer of the reader says how much was read and written for it. That is turned into money there and then and counted by the month, for
the person and for everybody (`spent.ts`, `book` in `keep.ts`), also where the reading failed, because it was paid for. It is a number and nothing of what was told. The counter
the site has adds one at a time, so tenths of a cent are counted and what is left over counts as often as it is worth. Only the account nobody counts sees it, in
Settings. A person on Pro who tells once a day costs 14 cents a month to read; what takes the money is the tax and the card (`research/maliyet`, where section 9 of the guide comes out figure for
figure).

**Whether the sums were right.** “With two hours of walking an hour is short” can be wrong. When the day is over and a page tells what was done and whether the work was finished, the two
are put side by side under the envelopes (`settle.ts`). What counts is what the sums said before that page. If the pages do not say which way was gone and it would have mattered, nothing
is said. Nobody is asked for any of it.

**Checked by** `tests/sonuc.test.mts`, `tests/maliyet.test.mts` and `tests/desk.test.mts`, where four real bills of invented people come out to the hundredth of a cent. The map of the desk
and of where the guide stands is `docs/FORENOD-HARITA.md`.

## C159 — A move, lived before it happens: two villages, two clocks, one year each

“I am moving to London on the 12th of January. I get the key on the 15th” is heard in the diary, and the move can be walked through day by day before it comes.
It is stage 7 of the founder's guide: two cities, homes that differ, climates that differ, and one move.

**Four days stay four.** The day one leaves, the day of the key, the day the lease begins and the day the work begins are kept apart (`move.ts`). What was not said is taken to be
something so that there is a day to look at, and the screen says what was taken to be so. Rent and deposit stand as they were said, in their own money, each with its page. Nothing is added up.
What does not fit is said on the card: “You arrive on the 12th, the key is on the 15th. There are three nights between.”

**One moment is one picture.** Where somebody is and what they do is folded up from the list of what happens (`days.ts`), and the picture is worked out from that and the hour (`street.ts`). Played slowly,
played fast or gone to straight away, it comes out the same, on any machine. Between two cities they are in neither. Without the key they have no home to go into, and where they sleep is said to be unknown.
A slow machine draws less rain and fewer dots, never fewer people.

**The year goes by where on the earth it is** (`climate.ts`). Each city has its own clock, its own sun, and one of nine kinds of weather. The weather is made up for the season and the screen says so. Snow is what fell and has not
melted, counted from the summer before, and not from how long the page has been open. January is summer in Sydney, and no snow falls in İzmir or Dubai. Both ways of living it have the same sky.

**It is all in the one world.** The city one leaves and the city one goes to are two villages of the planet that were there already. The season is a colour laid over their ground, trees and roofs (`coat.ts`): nothing is planted, loaded
or drawn for it. There are four kinds of home, given by the weather of the city. A house says nothing of what one earns.

**It can be walked.** Say goodbye, leave, wait for the key, go in. It is a game: it is kept as a game and never written in the diary, and one comes back to the moment one left.
Where the picture cannot be drawn, or is taken away in the middle, the same days stay as a list that can be gone through.

**What this does not do yet:** homes have no inside, so breakfast is in front of the house, or a line says they are inside. Plants change colour and not kind: Erzurum has the trees of its village. The way out is a dock or a road, also for
who flies. The weather is nobody's measurement. It was tried at the width of a telephone on this computer, and not on a telephone in the hand. Moves are heard by rule, tried on sentences we wrote.

**Checked by** `tests/tasinma.test.mts`, and in a browser: from the diary to the new door and back, 120 quick changes with the count of textures and shapes steady after the first twenty, 60 pictures a second on a Mac, and the picture taken away in the middle.

## C160 — Official pages are watched, by leave, and what could not be seen is said

Eight pages of GOV.UK are looked at: five visas, the list of changes to the immigration rules, and the two pages that say this may be done. It is stage 8 of the founder's guide:
watching by leave, telling one kind of change from another, and one piece of news staying one.

**Leave comes first** (`izin.ts`). Each source has its own record: whose it is, the only addresses there that are asked for, its terms, when they were read, when they must be read again, and what may be done, each thing by itself.
What is not known is not done. GOV.UK writes that it may be read by machine and used again with its name on it, and those two sentences are themselves looked at every week: when one is gone, everything that rests on it stops.
UKRI, which the guide proposes, gives its content for non-commercial use only, so it stays in the list with a no. The Oxford group's terms have not been read, so it is not looked at.

**One door** (`getir.ts`). Only https, only a name on the list, only a path on the list, only where the name stands for public addresses. It is never sent on from there, reads the publisher's own rules at the door, stops at
2 MB and ten seconds, and asks for at most 200 things a day. It says it is a machine, and not whose. No address comes from a page, a model or a diary, and nothing in the folder can reach a desk.
The name is looked up before the page is asked for and once more by the machine itself; between the two it could in theory change. Only our own list can name a host, so this is accepted.

**It is the sentence that is followed, not the page** (`resmi.ts`, `official.ts`). About fifteen sentences are read by their own wording. How long a graduate visa lasts stands on two of the pages and the health charge on three of them: a change
is one piece of news with its pages under it, and pages of one publisher are one voice. If two pages still differ after two days, both are told and neither is chosen.
A page written anew that comes to the same is not news. A price seen once waits for a second look. A paper put up again, or years old, is not a new one. A sentence that is gone is said to be gone, and what it said before stands.

**Only for whom it changes something.** Who it touches is worked out in the browser from their own words. A master's student who wants to stay hears that the graduate visa goes from two years to eighteen months on the 1st of January 2027;
a doctoral student, whose three years do not change, hears nothing. In Turkish the word for a visa is also the word for a midterm, and somebody else's visa is not theirs. Whether they may have one is never said.

**What was not seen is seen.** Under the news stands how many pages were read, which could not be reached, since when, and for which countries we look nowhere. A card is as fresh as its oldest line.
The publisher keeps a diary of the rule changes it puts up, and we are held to it: published, seen, missed, and how late. Where words changed in a part we do not read, that is counted too.

**Nobody keeps a clock for it.** When a desk is opened and a page is due, it is looked at after the answer has gone out, once for everybody. The plan we are on allows a schedule only once a day, and this needs none; the price is that on a day when nobody comes nothing is looked at,
and that shows as a gap. It is kept as one private file beside the desks: no migration. It is open on the live site and closed everywhere else (`FORENOD_DISARI`).

**Measured** (`research/kapsam`): twelve years of the publisher's diary played back. All 60 papers in it are seen; the middle one 2.8 hours late when looked at every six hours, 8.5 when a desk is opened once a day. How often a look fails and when desks are opened were supposed, not measured.
The live catch and delay have not been measured yet.

**What this does not do yet:** it does not read what a rule change says, only that there is one. No prices, jobs, funds or start-ups are watched, and no country but the United Kingdom. Nobody is written to when a source breaks; it shows on the desk. A visa is heard by rule, tried on sentences we wrote.
It is not lived in the village: it is a card. The two assessors and the four weeks the guide asks for have not happened.

**Checked by** `tests/kapsam.test.mts` on the saved pages, without a network, and once against the real ones through the same door.

## C161 — Nobody's life is an English one by default

What was watched in C160 was GOV.UK and nothing else, as if everybody were moving to England. The founder: people come from Turkey, from America, from anywhere, and live their own lives. So the watch now goes by where somebody lives
and what they want, and most of it is not about visas at all.

**What is looked at.** America: the H-1B registration and its fee, work after a degree (OPT), the day the tax return is due, enrolment for health insurance. Turkey: the minimum wage, and every day's Resmî Gazete for what touches an ordinary
life: military service, student loans and dormitories, income tax, card interest, social housing, birth allowance, passports. Europe: the Schengen fee, the Dutch salary a work permit asks for, the minimum wage in the Netherlands, Germany and
the United Kingdom, and the British tax return. Twelve new pages of ten publishers, and five more that say it may be done, read by their own wording as before (`ulkeler.ts`).

**Where somebody lives is heard** (`topics.ts`). It comes from the diary, never from a question. "Asgari ücret" said in Berlin is the German one. Where nobody has said where they live, Turkish is taken to mean Turkey and marked as taken; as
soon as another country is heard, that is what counts. A country we have no page for is named: "Portekiz asgari ücreti için baktığım bir yer yok." An everyday matter is on somebody's mind for four hundred days after it was last said.

**On whose leave.** Two kinds, and each record says which. Some publishers write that their pages may be used: USCIS, HealthCare.gov, the European Commission (CC BY 4.0), the Dutch immigration service, government.nl (CC0). Those sentences are
looked at every week like GOV.UK's. For the others the law is relied on: works of the United States government have no copyright (17 U.S.C. § 105), nor do official announcements in Germany (§ 5 UrhG), and in Turkey what is officially published
may be reproduced (5846, article 31). That is our reading of the law and not a lawyer's. The gazette names a notice of use at its foot that could not be found.

**Where it is no, it stays no.** The Turkish central bank wants written permission for commercial use. The German site for skilled workers turns machines away. ÖSYM's terms could not be found, and what is not known is not done. All three are in the
list with their reason, and whoever has them on their mind is told so. Australia, Canada, Ireland, the State Department and the Turkish statistics office could not be read by a machine and are not worked around. The European immigration
portal may be read, but its salary figures for Germany are from 2024 and for France from 2017, so it is left out: an official page can be out of date, and then it is worse than none.

**A gazette is not a page.** It comes out every day under its own address. The days since the last one read are read one by one with their extra issues, up to sixty; a day that could not be read stops there and is taken up the next time; the desk says
until which day every issue was read. A holiday without an issue is not an error. Only headings are read, and one about a single plot of land is nobody's news.

**Days and money.** A stretch opens and closes, and is told when it is near: sixty days before it opens, forty-five before it ends. A wage turns on its day in its own country, so at ten in the evening in Greenwich it is already the new year in
Ankara. HealthCare.gov gives the 31st of January at the head of the page and the 15th in its list; the earlier one is taken and the other is shown.

**The door learnt to be patient.** Two publishers ask for ten seconds and three minutes between pages. It waits where it can, and where it cannot it leaves without counting that as a failure. Rules that a publisher keeps at another address of its
own are followed there. At most three hundred things a day are asked for, everybody together.

**Looked at for real once**, on the 27th of December: 43 requests, 2.8 MB, every line found. 127 days of the gazette were read as a check. A test found that every heading with "İlişkin" in it was being taken for "İli" and thrown away, which would
have hidden decisions from everybody; that is mended.

**Not known.** How often a change is caught, and how late, on any of these. Whether the headings chosen from the gazette are the right ones: they were picked by reading 127 days, and not by asking people. And the desk itself still speaks and
hears Turkish only, so somebody in Ohio who speaks English cannot use any of this yet.

## C162 — Asked of one's own pages: their own sentence, and the day they said it

"Forenod’a sor" counted how many words of the question stood in a page. It knew no time and no endings, and it could not say that something had never been told. The guide asks for our own ledger and Graphiti to be compared on the same
data before either is built on, so that was done first: 24 kept diaries of invented people, 1,080 questions, the plan and the code committed before they were run, run once (`research/hafiza`).

**What came of it.** The right page comes first in 12 of a hundred questions today and in 54 with our own two-time ledger (`recall.ts`), +42.5 [38.9, 46.4]. The weak part is not the searching but hearing what the question is about: the rule
of words is right on 99 of a hundred wordings it was written beside and on 55 of a hundred new ones. With the reader listening to the question the ledger goes from 54 to 83.

**Graphiti met what we had asked of it and is still not used.** Told the topic by that same rule it was nine points ahead in the first five. That came from the rule being wrong half the time. Given the same good ear, afterwards and so not as
proof, it is four points ahead in the first place and puts what is out of date first more often, and it can never say that a thing was not told. It wants a server of its own, 1.7 GB, and the pages out of the browser. Ours takes three milliseconds in it.

**How it answers** (`told.ts`, `Ask.tsx`). With a sentence they said themselves and its day, large; under it what was said with it, and what they had said of the same thing earlier. "Earlier" is all that is claimed: somebody who starts a second job has
not left the first. A month in the question is taken as that month; where nothing was known of it that is said, and then what is known now. Where nothing answers: "Bunu anlattığını bulamadım", with what is nearest called nearest. What the desk only
worked out for itself is never given as said. Nothing is written by a model.

**Who listens to the question** (`heed.ts`). The model on one's own computer there, and on the live site the reader that already reads what is told. Only the question goes, never a page; the privacy page says so. The plan had preferred whatever runs on
the device where several pass; on the live site that would have been a model to download for everybody and a gain of 7 points instead of 29, so there the plan was not followed. It waits a second and a half at most, then the words of the question
decide, as they do for whoever is not signed in. Asking has a count of its own and takes nothing from what may still be told.

**Not known.** How well it does with real people's questions; how often the topic of a tie is taken wrongly from its free words; how the live reader does with one question at a time.

## C163 — When it will be done, out of what the company was told

The guide's last stage asks for a company's deliveries to be weighed: what was promised, who does what, what happens if the customer's extra wish is taken in. A company already had a memory (C152) and no way to count with it. Nobody fills in
a form for this. People tell the company what they always told it, and a delivery is made of that, anew every time.

**The count** (`lib/desk/teslim.ts`). Whole minutes, one step a working day, no chance in it. It gives both tables of the guide to the day and the dollar. A second program, written by somebody who saw only the rules, agrees with it on 10,000
random plans; on the way there it found two real faults in ours, a delivery with nothing left that had no day, and a team whose hours went below nothing.

**The hearing** (`said.ts`, `deals.ts`, `api/dashboard/work.ts`). The reader points at words, the rules count the days and minutes. By the rules of words alone not one of 162 pieces of work was heard in how people really talk, so without the reader
only what is said plainly is heard, and the page says so. The reader's first exam failed: 7 days wrong of 32, where at most a fifth was allowed. What a sentence settles by itself was then settled by rule ("gelemem" is said of oneself; whoever offers
to do the extra has not said yes to the customer), and 48 new conversations were written by somebody who did not know how they would be read. There it heard 77 of 80, and 5 days of 32 were wrong. Reading everything three times was tried and was
not worth it by the bar set beforehand, so it is gone. All of it is in `research/teslim`.

**Only with a yes.** What is told to a company goes to the reader only if whoever runs it turned that on, and everybody in it sees that it is on. With each sentence go the last four and what is open, and of these only what everybody hears who will hear
this one. A name somebody learned from another's words can point at a delivery and never makes one, so taking a word back takes it out of the others' sentences too.

**Nothing of a private day.** Each looks at a company of their own hearing: what they may not hear is not hidden from the count, it was never in it. A test holds two companies against each other that differ only in a word the viewer may not hear, and
everything shown is the same to the letter. From one's own calendar only a day and its hours can be offered, never what it is, only by one's own press, and never again after a no.

**How it looks** (`FirmDeals.tsx`, `Deliver.tsx`). A list of deliveries, each with its promise and the day the hours give. One opens in the real village: today's plan, the extra taken in by writing, taken in by sitting down together today, or brought
apart; and where it is late, what would make the day. Beside it stands how each piece was heard, with a press that begins the word that sets it right; what was taken for granted; what was known on which day; and whose sentences it rests on.
A decision is laid ready in the company's box and is told by their own press. A message for a colleague can be copied. The desk sends nothing.

**No percentages.** There is not one real delivery to hold this against yet. When one is handed over, the list says how many days the count was off, and that is where a percentage could one day come from.

**Not done, and said.** Walking about in a delivery on foot. Public holidays other than the first of January are not known, for any country, and the page says so. A price shows only where somebody said what an hour costs in words the rules know. The
kept conversations were both written by one machine and read by no native speaker. How the reader does with a real company is not known.

## C164 — A second listener, and whether it should be Jev

The founder asked whether Jev, a model that only decides and says how sure it is, could be of use here. It was tried with invented people only, against the reader that is live, with the bars written down first (`research/jev`, plan at `a8c9985`).

**Hearing a question.** Of 296 new questions Jev understood 97 of a hundred wholly, the reader 90, in a quarter of the time; where it was at least 0.8 sure it was right 99 times of a hundred. Part of that is what it was told to listen for: given the same descriptions the reader's ear for the subject
is as good, and its ear for what was believed is still worse.

**Checking what was heard.** Everything the reader took from a company's talk is said back one plain sentence at a time and somebody else is asked whether it is so. What is denied is taken out, an order that was missed is put in, and where something is then missing the page asks. Wrong days fell from 62 to 23
of 252 with Jev and to 18 with the reader itself when it thinks first, and no right day was lost. So the gain is the second look's and not Jev's.

**What it says of C163.** These talks were written to be hard, and on them the live reader is wrong in a quarter of the days, where a fifth was the bar. The second exam of C163 passed; this one it would not. A second listener has to go in before anybody leans on a day it gives.

**Not decided here.** Neither is in the product. With Jev what people say would go to one more company, and that is the founder's to allow, with the privacy page changed first.

## C165 — The second listener goes into the company's page

C164 left a second look at what was heard undecided. The founder said yes to the one that needs no new company: the reader itself, when it thinks first (`doubt.ts`, `again.ts`, `useFirm.ts`, op `dinle`).

**How it runs.** When something is told of a delivery, all that was heard of that delivery is said back in plain sentences and asked about once more, in the background; the page says "Bir kez daha dinliyorum…" for the few seconds it takes. What is denied is taken out. An order between two
pieces of work that was missed is put in. Nothing is ever put right by a guess: the page shows what it is not sure it heard, with "Doğru" and "Yanlış" beside it, and either only lays a sentence in the box, which counts once it is told like any other.

**What is kept.** Marks and no words. They hang on the saying they were made after and are shown only to whoever hears everything they were made from; if one of those is taken back, they go with it. If two people tell something in the same moment neither is lost: the page is read again right before it is written.

**When it stops asking.** What was found so once is given up only when two listenings in a row deny it. What was said again is believed. What somebody has spoken of since is not said back to them; if it is still not known it is asked plainly, as anything unsaid is.

**On the practice talks** (24 talks read three times, 45 deliveries; not proof, the rules were made on them): right days 24 → 30, wrong 8 → 2, asked 13 → 13. It asks after two sayings of three, takes 3.8 seconds in the middle and 5.2 for the slowest tenth, and all of them together cost nine cents. The kept talks were read
once in C164 and are not read again. In the browser three invented people told a delivery from beginning to end; there the reader took "zımparayı kesimle birlikte saymıştım" for "zımpara bitti", and the second listening caught it.

**It is the same yes.** The words go to the same reader the company allowed, and the page and the privacy text say that they go once more. No percentages: there is still not one real delivery.

## C166 — A conversation is not a thing in somebody's life, and a microphone opens when it is pressed

Four things the founder ran into while using the desk.

**The map.** A page of the diary stood on it as a dot, and whatever was named in it hung on that dot, so "evdeydim, pek bir şey olmadı" looked like an event with friends around it. Now no telling is on the map: not the story, not a day, not a talk brought in from elsewhere. What is there is what was said: people, places, plans,
and between them only what a sentence said of them. A plan hangs on whoever it is with and on the place named in its own words. Two people named on one evening are tied to nothing by that. Beside a thing it still says where it was told, apart from what it is tied to (`graphItems` in `memory.ts`).

**The microphone.** Pressing a question in the side panel, or "Kartına ekle", began to record. Both only open the place now. Nothing is listened to before the microphone itself is pressed.

**Where they were.** A page that was opened afresh opened on the map and lost what was being said. It opens where it was, with the half-said words in the box; a story that was being told is finished where it was cut. Kept in the tab, for that one person, for a day (`place.ts`). On the founder's own computer what kept reopening the desk
was the work on it: every saved file reloaded it. That work is done in a copy from now on.

**Signing in.** From sign-up the "Sign in" above kept the three boxes of sign-up. The address decides now which of the three it is, and going back works.

**The ear.** Measured on 48 recordings of real Turkish lectures and 24 synthetic sentences full of invented names. The browser's own hearing, which is what the live site has, gets 12.5 words of a hundred wrong on 26 of the lecture recordings; the model on the founder's computer 5.8 on the same ones, and it writes full stops.
In a room with an echo and two people talking the local one gets 15 wrong. What helped most was free: a listener that is told the names it may meet gets 54 of 54 right instead of 45, and in the bad room 39 instead of 18 with the fast model. Until now only the last, slow listening was told them. Now every one on one's own computer is, in the diary, in questions and in the
company's box, and a listener that only recites the names back is not believed. A Turkish-trained model (Bitig) was better in the noise and worse at names in the quiet, so it was not taken. The browser's hearing on the device could not be measured: the Turkish pack did not install in a test browser. The live site stays as it was: a better ear there means
sending the voice to one more company, which is the founder's to allow, with the privacy page changed first.

## C167 — Four ears for the live site, measured; which one is still open

Same recordings as C166: 48 pieces of real Turkish lectures, 24 synthetic sentences full of invented names, each also in a bad room. Nobody's own voice was sent anywhere. Words wrong in a hundred:

| | The browser (live now) | Whisper turbo (on one's own computer now) | The same turbo at Groq | ElevenLabs Scribe v3 |
|---|---|---|---|---|
| 26 lecture pieces all four heard | 12.5 | 5.8 | 6.0 | 4.6 |
| All 48 | not run | 6.6 | not run | 5.2 |
| All 48, bad room | not run | 15.1 | 14.7 | 10.4 |
| Names right of 54, told the names | not run | 52 | not run | 54 |
| Names right of 54, told the names, bad room | not run | 39 | 37 | 46 |

ElevenLabs against the browser: 7.9 fewer (95%: 4.8 to 12.4). Against turbo: 1.3 fewer in the quiet (0.2 to 2.7), 4.8 fewer in the bad room (2.5 to 7.6). It answers in 0.6 seconds. Groq against the browser: 6.5 fewer (3.9 to 10.4), no measurable difference from the same model here, 0.2 seconds. The larger Whisper at Groq was no better (6.5, 16.1, 31 names) and costs nearly three times as much. The account allowed 100 requests a day for each model, so 98 recordings were chosen before any result was seen; that is why two boxes are empty. The recordings are public, so any of the models may have met them before.

**What it costs.** With names $0.25 an hour: about 40 cents a month for somebody who talks three minutes a day. All 5,000 tellings of Ultra at two minutes each would be $42, more than the $12.5 that stays (C154), so Ultra could not have it without a limit on hours.

**What happens to the voice**, by their own pages on 2026-12-27. ElevenLabs keeps it by default, in the United States, may improve its models with it unless that is switched off in the account, and gives zero retention only to enterprise customers. Groq runs the same open Whisper turbo at $0.04 an hour, does not keep what is sent by default,
may log it for up to 30 days when it looks into a fault or abuse unless that is switched off, and its agreement forbids training on it. All of Ultra would be about $7 there. But the limit is for everybody on the site together: 10 requests a minute, 100 a day and, by its page, two hours of sound a day. That is enough for a beginning and not for many people, so whatever is built on it goes back to the browser's hearing when the day's share is gone.

Nothing is built. Whichever it is, the privacy page says first that the voice leaves the device and where it goes.

## C168 — On the live site Groq listens, for whoever says yes; the browser stands behind it

**What it does.** Somebody signed in who presses the microphone is asked once: Groq will write it down, we do not keep the recording, the names on their desk go with it so that they are spelled right. After a yes what they say is recorded in the page, goes through our server (`/api/masa/dinle`) to the same open Whisper turbo as on one's own computer (C167),
and comes back as words. Nothing of the recording is written anywhere by us, not in a log either. The server sends the recording, the language and the names, and not whose they are. In Settings they can leave it to their browser alone, and then nothing goes to us.

**One telling, one listening.** Beside the page a telling is cut at every breath, so that the words come while it is told. The account at Groq has a hundred requests a day for all of us together, and cut like that five tellings would use them up. So here it is one recording, cut only at a breath after four minutes, or before it gets too heavy to send (`LONG` in `ear.ts`).

**The words while they speak.** In Chrome and Edge on a computer the browser writes along from the same microphone and shows its words, as before; they are replaced by Groq's at the end, unless most of the recording is missing from those. On a phone and in Safari only one of the two is given the microphone, so there the screen says that it listens and the words come when they finish.

**When Groq cannot.** Before the microphone opens the server says whether there is room: 95 a day for everybody (`FORENOD_EAR_DAILY`), 12 a day for one person on Free, 30 on a plan, and a question asked aloud stops at three fifths of the day so that tellings keep the rest. Without room the browser listens. A full minute is waited out. If Groq fails after they have spoken, the browser's words stand;
where there were none the recording is kept in the page and one press tries again. When Groq says its day is full, nobody is sent there for the rest of that hour.

**At home nothing changes.** On one's own computer the listener is off, whatever keys are in the file: `earOn` wants a deployment, and `far` never says yes on localhost.

**Tried** in a real Chrome with an invented sentence as the microphone, against a stand-in that answered, was full for a minute, full for the day and broken, and twice against Groq itself, at the width of a phone and of a computer: "Tolga ile Kırık Ev sergisini konuştuk, Seda afişi çizecekmiş", right to the letter, about a third of a second after the end.
Trying it found that the screen said the voice stays on the device while Google was listening; it says whose ear it is now. Not tried: a real phone, a real person's voice, and a telling longer than four minutes.

It is on where `GROQ_API_KEY` is set on the deployment. The privacy page changes with it, so that it says what is so either way.

## C169 — The guide's twenty hard cases, one by one, and what they found

The founder's guide ends with a list of what may go wrong (11.4). Each case was tried: by tests, in a real Chrome at the width of a phone and of a computer, and where reading matters with the live reader. The table, what was measured and what was only assumed, and how to run it again are in `research/kabul/README.md`. Nineteen hold now. T09, a rival's product looked into, is not built, and neither is following a rival's news at all.

**Two tellings waiting to be read were read for ever.** A page half understood is put in front of the others, and whose turn it was went by where a page stood. So with two waiting each was left half read for the other, again and again: neither was ever finished, every round went to the reader, and on the live site every round took a listening from the person. Two things told one after the other were enough,
and ten free tellings were gone in under a minute. Turns go by when a thing was told now (`nextUp`), a page begun eight times without an end is left as it is until they press, and the same words are one listening however often they come (`turn`).

**What was told could be lost in the saving.** Five ways, each shown failing before it was mended: two servers writing one desk at the same moment; a queued copy sent under a newer number; a joining that kept what had been erased elsewhere, or dropped what had not; a desk made of two that carried the hour of one of them, so that the other page took it for unchanged and wrote over it; and that same desk, closed before it was sent, taken for sent when opened again.
Writes are now ordered by a number that only one can take (`order.ts`), joining looks at what both sides last agreed on (`joined.ts`), and what is made of two is newer than both. Tried with two real pages in 280 random rounds, and against a real Postgres behind PostgREST.

**A reader that says there is nobody here.** About one short page in eighty came back empty though names stood in it, and was then marked as read: whoever was on it never reached the map. It is asked once more, thought over that time. None in 240 pages since. It also put "again" into the mouth of somebody who had said "I did not go to Oxford, I am thinking of applying"; the word is only asked where it was said.

**A closed scene stayed in memory.** The cards of far trees are shared by all worlds, and each held every renderer that had drawn it, with its whole village: 25 MB for every opening. They let go when a renderer goes (`lasting.ts`). The village at /village gains by it too.

**A scene that cannot be drawn is still told.** Without WebGL the message covered the page and nothing could be pressed. Now the ways, the words and the line of time stay and only the picture is missing. A picture that is lost is drawn again once by itself. A choice is closed where it was opened, on the map, and no longer in the twenty worlds, which began to be worked out for nothing.

**Smaller.** A month after 31 January is the end of February; 29 February goes to a year that has one. A name put right is put right in what they had taken on, in the hours and on the calendar too. A listener that writes only "Müzik" for a song has heard nobody. On one's own computer the desk opened the language model twice and closed neither, 14 GB between them; it opens one, and closes it after a minute and a half of rest.

**Not tried:** a real phone, noise against Groq itself (its hundred requests of the day were used up, partly by this measuring), Supabase's own servers, more than three pages at once.

## C170 — A question after a result waits until the result can be there

Seen on a desk in use: it asked in December whether a conference had written yet. That conference writes to everybody in February, and the desk should have known.

**What was wrong.** A question was held back only where the page itself named the day. That somebody else decides, and makes it known in the same month every year, was never thought of.

**What it does.** Whoever reads the page now also says, for each question, whether somebody else gives the answer and by which month (`readDue` in `mind.ts`). The question is asked from the first of the month after; until then one line stands there: "ICML sonucu Mayıs’ta açıklanıyor, sonra sorarım."
Three sources, in this order: their own words ("martta açıklanacak", also as an answer to the question itself); a short list written down from official pages (`due.ts`, five rows, read on 27 December); what the reader knows. The last one is said softly ("Mart gibi belli olur") because it is not reliable: asked three times when one conference answers, it said January once and February twice.
The list also holds for questions that already stood there. Something begun this very day is not asked after for a week.

**Not known.** Whether the reader's months are right for places not on the list: seven invented pages were tried with the real reader, three times each, and one scholarship that answers in June was put in March. A month too early asks too soon, as before; a month too late asks later than it could. `tests/bekle.test.mts`; all 1,484 tests pass.

## C171 — Four hundred short tellings: what the desk understands, and where it does not

The founder's guide asks for a labelled exam of 400 short invented records, half in Turkish, a quarter in English, a quarter mixing the two (8). It is in `research/kayit400/`: how records are written and marked, the plan with sixteen bars, and what came out. 120 records were for practice and were read; 280 were kept shut, run once after the plan was committed, and only their totals were seen.

**What practice found and what was changed.** English days and hours were hardly understood: "half five", "twenty to eight", "Friday'ki". They are now turned into the words the rules already know (`english.ts`), and compound Turkish hours with them ("altı kırkta", "beşe yirmi beş kala"). A plan on an English page was thrown away when its title came back in Turkish. A visit was written down as a place lived in. A name taken back ("Elif, sorry, Esra") was written, and so were people in dreams and series. A tie is now only what lasts.

**What the shut half says.** Ten of the sixteen bars were met and six were not. People 93.5 (F1), places 90.8, the right day 98.4%, lengths 93.4, what became of a plan 92.8; without a model the rules alone get 63.6 for people and 44.1 for the calendar against 86.7. Not met: ties (72.6, the bar was 80), too much on the calendar (78.5% of what it writes, the bar was 80), ties on mixed pages 12.7 points behind Turkish, names heard wrongly in a clear voice (10.8%), people lost when it begins from the voice (13.4 points), and the traps.

**The traps are the lesson.** What must not be written, a dream, a series, a name taken back, was written in 16.9% of the practice traps before the changes, in 5.6% after them, and in 24.2% on the shut half: 20 of 45 for dreams, series and jokes, 15 of 29 for names taken back. The changes had learned the practice sentences and not the thing itself. More patterns will not do it. The next try is a separate look at what was written, asking whether it is so in the teller's own life, measured on new records.

**What follows from it, none of it built yet.** Suggestions must stop leaning on a tie as if it were certain. A new name that comes from the voice has to stop once and ask whether it was heard right. The desk keeps no sum of money that was said. What it writes on the calendar can be taken off, as before.

**Not known.** The records are invented, the marks were made by the same kind of AI that made the records and were not checked by a person, and the voices are the computer's. A second marker agreed almost entirely (98 to 100), which shows that the rules are clear and not that the marks are right. Nothing here is said of real people, and no figure is shown in the desk. All 1,494 tests pass.

## C172 — Is this really so in their life? The page is looked over before it is read

C171 ended on its traps: a dream, a series, a name taken back were written as if they were so, in 20 of 45 and 15 of 29 cases, and patterns had only learned the sentences they were tried on. The founder said yes to the other way: a separate look.

**What is built.** Before anything is read, two questions are asked of the page (`api/dashboard/real.ts`): what did they say and then take back, and which sentences never happened (a dream, a story, a role, a joke, a lie, fortune-telling, a daydream). For the first the reader writes down what each sentence claims and then the pairs that do not agree. Where something was taken back, the sentence as said and as put right are laid side by side and it is asked once more which is true. By rule, not by the reader: the words must stand on the page, the right name must be on the page or be somebody they have, of two things said the last one counts, a name takes over the ending of the one it replaces (`unsaid.ts`). The other readers get the page without those words. The page itself and every quote stay as they were said. Where the look cannot be had, the page is read as it stands.

**What was tried and left.** One question for both: it mixed up which of the two was right. More thinking for the same reader: it missed more. Asking yes or no of each finding: it turned down true ones, "two different people", until the two sentences were shown instead.

**What the shut records say.** New records were written for it: 100 for practice, 210 kept shut and run once with each version after the plan was committed. All eight bars were met. On the same shut records the version that was live wrote 47.3% of the traps and the new one 8.8% (difference -38.5, interval -43.3 to -33.1): 19 of 232 for what never happened, 12 of 119 for what was taken back. People rose by 3.8 (F1) and ties by 12.7. The gain of practice held this time.

**What it costs.** About three in a hundred true people are no longer written, 90.0% of true things that look like a trap still stand against 94.3%, and a telling costs 0.45 cents against 0.39. **What became of a plan fell from 93.5 to 85.7.** There was no bar for it, practice did not show it, it is 7 more of 61 and the reason is not known. It stays open.

**Not known.** The records and their marks were made by AI and no person checked them. They are full of traps on purpose, so 8.8% is not how often the desk is wrong on a real day. It was measured from text, not from the voice. All 1,507 tests pass.

## C173 — What became of a thing: the fall was not found again, the new way was no better, and the days were counted wrong

C172 left one thing open: what became of a plan told some days before was caught 51 times of 61 where it had been 58. New records were written for just that, 80 for practice and 200 kept shut (246 outcomes, 80 places where an outcome must not be written), in `research/sonuc/`.

**The fall was not found again.** The live version caught 228 of the 246 (92.7%, interval 89.1 to 96.2). They are other records, so it is not proof, but the likeliest reading is that 61 were too few to say it had fallen.

**A better way was tried and did not hold.** The reader was made to say of every sentence which record it speaks of before it says what became of it, and was given the page as told instead of the page without its dreams. In practice what stands right on the calendar afterwards rose from about 90 to 97. On the shut records it was 90.2 against 91.9 for the live version, and traps rose by 4.4 points where the plan allowed 2. Three of nine bars were not met, among them the one that says "not to be put live". It was taken back. Eighty practice records cannot show a difference of four points when the same version moves by four from one run to the next; the wording had learned the practice.

**What stays is only what was plainly wrong.** The rules that count days and hours, and what they do to the calendar: "nine in the morning" without an "at" had no hour, "Friday the thirteenth I'm" was a week early, the night shift put an afternoon meeting at two in the night, "the Saturday after next" and "öbür hafta salı" were next week, a plan named in English inside a Turkish sentence was thrown away, a plan moved to another day lost its hour, and what already stood on a day could be "put off" to that same day. It was measured by keeping the reader's answers and giving the very same ones to both versions, so nothing but the rules differs: on the three open sets 25 lines of mistakes went, 3 came, and traps, people and ties did not move.

**Not known.** How much the rules are worth on pages nobody has seen: they were found on the practice records, and on the shut ones the right day went from 97.9 to 98.4 and the right hour from 95.2 to 96.5, which may be chance. The records and their marks are made by AI and no person checked them. All 1,513 tests pass.

## C174 — The worlds are made of what was told, and where nothing was told there are none

A new account that had told nothing was shown twenty worlds with a share written on each. They were the lives of American survey answers of the same age and field, lived ten years down, with somebody's name above them. That is a statistic and not a simulation of anybody.

**What a world is now.** What somebody told is read all together for what has no end yet: an answer that is waited for, a choice not made, a thing that may or may not be finished in time. Each stands on a sentence of theirs, has two ways it can go, a month in which it is known, how likely it is, and what it changes in the others. The ways it can all go are laid out whole, and the likeliest of them, at most twenty, are the worlds. The next eleven months are then written with their own habits, places and people, and lived in the real village. No share is shown; the order and the word "likelier" say it.

**What was taken out.** Ages and fields guessed for whoever had not said them, the mix of six strangers, the ten years. What people like them went through is still there under its own button, "Başkaları ne yaşadı?", and says that it is others.

**Where there is nothing, it says so.** Nothing told: the person sits in the village alone and the page asks them to tell. Something told but nothing open in it: that is said. Being read, not read, and a browser that has stopped drawing are each said in their own words, the last with what brings it back and the months as a list.

**How it stays true.** An open end that comes to its end in the diary is closed by itself and counted as known or not known beforehand. A page that is taken out takes what stood on it along. What somebody marks as not so does not come back. A choice made while playing leans the next worlds and is gone again when the game is forgotten. A course begun or money put by is in the months but does not make a world of its own. A month that speaks of a city is not told in the world where nobody went there.

**Who reads.** Sonnet 5.6, for this step only; it was tried beside the small model, which mixed up whose decision a thing is. About four cents for finding what is open and four for the months, on Anthropic, which already reads the pages. At most 10 a day and 70 a month for each of the two, 24 in all on the free plan. None of it is taken from anybody's tellings. On one's own computer the local model does it, in about two minutes, from a third of the text, and less well: it lets one way slip into the months of the other.

**Signing out** was in Settings under "your data" and nobody found it. It is in the menu under one's own name.

**Not known.** Whether the months come true. Five invented people were tried and read by eye: three got their worlds, and the two who had told next to nothing got none, as they should. No real person has lived through one of them yet, and the landing page says that. The older exam numbers (855 real lives) belong to the old worlds and were taken off the page. All 1,527 tests pass.

## C175 — The whole desk, day by day, before the founder tries it

An invented student, Derin, told the desk their past and then came back on six days over eighteen days. Every page was read as somebody would read it on that day, on a computer and at the width of a phone. What was wrong was put right, and the walk was made again.

**Asking the desk answered wrongly.** "How did my father's check-up go?" got "We had the meeting with Marije", while the page said it went well. The rule of words looks for a sentence with the words of the question in it, and most answers have none of them. Whoever reads all of it for the months ahead now answers this as well: a few words, and under them the person's own sentences with the day they said them. A sentence number nobody sent is dropped, and an answer that rests on no sentence is not shown. Of 24 questions to that desk the old way answered 7 rightly and the new one 23. Of 24 more, to eight other invented people in Turkish, English and both mixed, 23 were right; the last was answered in the wrong language and that was put right. These were read by eye, are not sealed, and nobody real has asked one. An answer takes one to four seconds and about 0.04 cent on a short desk. It costs no telling: 300 a month, 60 in all on the free plan, and past that the rule of words answers. The local model does it too, about twenty seconds for the first one while it opens. The privacy page says that what is told is also read to answer what is asked.

**The day a thing was to be known, it asks.** "Kade offers you the job or not" stands with a day. The day after, the desk asks which way it went, with the two ways and "not known yet" as buttons, on a phone too. One press settles it, writes it in the diary and builds the months anew. "Not known yet" asks again in two weeks.

**Fewer questions, and better ones.** They were made page by page by a reader that knew only that page. Now they come from whoever has read everything: two at most each time, three standing, none on an ordinary day, never what is watched in the months already. One that has been answered goes by itself, and so does one that stood through three pages and twelve days unanswered.

**One thing is written once.** "Mid January we will talk" and "the fifteenth at two" were two meetings. "New year was nice", said on the first of January, went to the end of that year. What a page settled and then named again was written twice. A birth and a close relative's hospital day were missing from the calendar.

**Names.** The reader sometimes wrote its own notes where a name goes: "Note: the word İzmir…", "Sofia: a girl met in [1]". They are cut off. A month is no place, "from Ankara" is the city, a title is nobody, the teller is not on their own map, "Pieter Hoca" is the Pieter already known, and "my sister's husband" is said back as "your sister's husband".

**Found on the second walk.** "My father's check-up is on the seventh" put off a call with somebody else: nothing is put off to no day any more unless the page says that something was. "I see my teacher tomorrow at ten, I have to show her the drawings" had been given a fortnight, and is for tomorrow. And one mistake of this very work: a son or a husband with the teller's own surname lost it on the way and was taken for the other person of his name. That one was not seen on the walk but in the practice records, where it happened twice in both readings, and it is put right.

**Words.** No percentages on the envelopes. A long sentence is shown by the part that says it. Advice that would do for anybody, or a walk with somebody met once, is not given. The number beside a shelf is what its page says. A promise with a month said beside it is not overdue after a fortnight.

**Sooner.** The first world is ready about 50 seconds after the first telling; it took about two minutes on the live version.

**The old narrator** at `/api/narrate` answered anybody, without a limit, with a paid model. It is for our own pages now, forty in ten minutes, and a long text is refused.

**Checked against the live version** on the 120 practice records of C171, the live one twice and the finished one once: people 92.9 and 95.2 → 94.8, places and firms 92.8 and 90.1 → 89.5, ties 69.9 and 71.5 → 69.1, calendar 86.9 and 87.8 → 88.1, what became of a thing 88.9 and 84.7 → 91.1, traps 5.6 and 7.9 → 7.9, taken for somebody else 0.4 and 0.0 → 0.0 of a hundred. No fall and no gain. Three readings on the way here had said more: two of them showed the lost surname (2.2 and 1.7 of a hundred), and in one the traps went to 13.5. The twelve pages of that one were read five times more with each version: 23 of 65 live, 25 of 65 new. One of them was ours, a lawyer daughter's hearing put on her mother's calendar, because "a close relative's serious day" had counted courts and exams. It is an operation, a check-up or a birth now, and the hearing was gone in six of six. So one reading of these records says little by itself.

**Not known.** Whether any of this holds for a real person. The walk was one invented person, by whoever built it. Seen and left: Projects stays empty for a student whose work is a thesis, and "I fly back on the eleventh" and "tomorrow at noon we go back" stay two journeys. All 1,555 tests pass.

## C176 — The way out is in the corner at the bottom left

Signing out was put under one's own name in C174, and the founder, on the live desk, looked for it at the bottom left and did not find it. It is there now: the last sign on the strip under the ring of what is left, with "Çıkış yap" beside it under the pointer, and on a phone, which has no strip, a line at the bottom of the menu. It stays under the name and in Settings as well. The made-up example, looked at without an account, does not show it. If something has not reached the account yet, the first press says so and the second goes out, as before.

Pressed on a computer and at the width of a phone: both end at the sign-in page with the session closed. All 1,555 tests pass.

## C177 — A thesis stands under Projects, and one journey is one journey

The two things C175 saw and left.

**Projects.** Only what had a name of its own stood there, so a student whose whole year is a thesis had an empty page. What somebody is at work on for weeks is now asked of every page by a question of its own: a thesis, a book, an application for a firm, the flat being done up. It is called by what it is about, "Hanlar tezi", stands there once however often it is told of, and goes down to what is behind them when they say it is finished. The names already standing are sent along, so that the same work keeps its name. A subject borrowed from the shown example is cut off. What the desk wrote this way is no name to be listened for and no line on the card.

Of 26 invented pages used while writing it, 16 works of 16 were found; of 20 fresh ones, 13 of 13, twice, with nothing written on the seven that hold none.

**Journeys.** "I fly to İzmir tomorrow at seven, I am back on the eleventh", and six days later "tomorrow at noon we go back", were two ways back. Going and coming back are two lines now, each with its own day, and a way back said again in other words or for another day moves the one that stands. Another town, another setting out in between, or somebody else's journey is another one. A visit is not the way back from it. Nobody comes back before they went: "Saturday we go, Wednesday we are back" is the Wednesday after. "Sekizinde" is the eighth.

On 18 invented tellings used while writing it the version before was right in 7 and this one in 15 to 18; on 8 fresh ones 1 and 3 before, 8 of 8 in three readings now. The reader itself still loses a way back now and then.

**Seen on the walk, and put right.** On the seventh of January the meeting of the fifteenth already stood among what had been: "I wrote to her, she said fine" had been taken for the meeting. A thing with somebody else in it is not over before its day has come, unless they say that they met, and then it stands on the day they did. What is done alone can be done early. Records written wrongly before this are put right by themselves.

**Checked against the live version** on the 120 practice records, the live one once (C175) and this one three times, the last with the rule about the day of a meeting in it: people 94.8 → 95.5, 94.7, 94.9; places and firms 89.5 → 92.9, 91.0, 91.7; ties 69.1 → 69.6, 70.4, 73.9; calendar 88.1 → 90.3, 89.6, 91.8; what became of a thing 91.1 → 89.7, 94.7, 88.9; traps 7.9 → 3.4, 5.6, 3.4; taken for somebody else 0.0 → 0.9, 0.0, 0.0 of a hundred; something written on an empty day 0 → 8.3, 0, 8.3, which is one page of twelve. In the third reading one moved day of eight and one hour in fifty were wrong, which the first two had right. No fall that lasts, and no gain claimed: these records were known while this was written.

**Not known.** Whether it holds for a real person: all of these are invented texts, by whoever built it. Works come up from what is told from now on; the pages already read are not read again for them. A goal can still stand under Ideas as well. All 1,563 tests pass.

## C178 — The whole map is held against everything that was told

The founder told their own desk about their life, and the map had one friend standing as two people because the name was heard wrong once, the friend tied to a university that is not theirs, what they do their degree on tied neither to the university nor to whoever supervises it, and a school under a misspelt name. In their words these are mistakes of context, and a product cannot have them.

**Why it happened.** Each telling was read by itself. A page believed what the ear wrote, and nobody ever put two pages side by side.

**What is done.** Once the pages are read, whoever reads best (Sonnet 5.6) is given everything that was told together with the map made of it, and says what in the map is not so: two rows that are one, a name or a shelf that is wrong, what is missing, ties that nobody said and ties that follow from two days taken together, words heard wrong inside a sentence. What it is sure of is put right by itself, in the sentences too. What it is not sure of is asked under "Açıklanması gerekenler" with its answers as buttons, and nothing moves until one is pressed. A name somebody gave themselves is never touched, and two they said are two are never made one. Everything put right is listed on "Sen" under "Yanlış duyup düzelttiklerim" and can be taken back.

**Desks that are there already** are put right when they are next opened, in some fifteen seconds, or up to a minute where there is a lot. The pages are not read again.

**The ear on one's own computer** stepped over the end of every half minute of a long telling: 225 of 266 words came through. The setting that did it is gone. The live site listens elsewhere and never had it.

**Measured** on eighteen invented lives told over three days each, six to build with and twelve kept closed, plan and bars written before the closed ones were run, once (`research/kulak/`). Spoken by the computer's voice and heard by our listener: right name 66.2 → 91.6 of a hundred, ties 32.8 → 83.6, ties that need two days 6.3 → 75.0, two people taken for one 4 → 1 of 13. From the text: names 92.3 → 98.6, ties 54.8 → 90.4, two days 10.4 → 75.0, none taken for another. All nine bars held, two of them exactly at the line. 0.9 questions a life.

**A big desk was too slow, found beside the exam.** The closed lives had 37 rows at most. Desks of two and four lives laid together took 52 to 79 seconds against a limit of 55, so it would have failed for just the people who had told the most. The limit is three minutes now. A map of more than 45 rows that was gone through once is not gone through again: only new rows and new sentences are held against the rest, 7 seconds and 3.4 cents instead of 37 and 7.9. On the practice lives that is as good as looking at everything. It was not in the closed exam.

**Cost.** 2 to 4 cents a look, 9 to 13 the first time on a very full desk. A new name is looked at at once, a page about those already known once a day, at most 10 a day and 70 a month, 24 on the free plan. It takes none of anybody's tellings.

**Not known.** The lives are invented and the voice is a machine's. Of a hundred names heard, eight still do not stand right, and most of those are not asked about either. The look is off on one's own computer: the small model there was not tried at this. All 1,579 tests pass.

## C179 — A surname that is a word, two people of one name, and exams that are no points on the map

The founder looked at their own desk again with C178 on it. Somebody at their company whose surname is also an ordinary word stood on the map under the first name alone, tied to the founder as if he worked for them. Two exams stood there as two points of their own. In their words: keep an exam in the memory, what use is it to see it; and know that it belongs to the university.

**The surname.** The ear writes surnames in small letters, so "Kerem demirci" reads as Kerem, a smith. Whoever reads a page is now told so, and the look over the whole map (C178) is too: a trade, a job or a thing right behind a first name, where the sentence has no other use for it, is the surname. "Yardımcım Furkan" and "Cemil usta" stay what they are.

**Two of one name.** A friend from school and somebody at work who share a first name had become one row, and what was said of one was tied to the other. Told of on one page they are two from the start. Where they had already run together the look takes them apart, and they are never joined again. Where both have nothing but the first name the second goes by who he is: "Burak" and "Burak (oğlun)". A meeting with one of them goes to the one that page was about.

**Exams, hand-ins, appointments, calls** are not on the map any more. They are in the calendar, in the memory, and on the card of what they belong to: the exam on the card of the university, of the programme and of the course, the hand-in on the thesis. The look says whose each of them is. Somebody met only on such a day stays on the map. Choosing events as the filter still shows them.

**What one look understood, the next threw out.** The ear had written a town's name as a scrap of it. The first look understood the town, the second found the name nowhere in the text and took it off, sure of itself. Where two looks do not agree it is asked now.

**Every desk is looked at once more** when it is next opened, a minute at the most on a full one. Nobody has to tell anything again.

**Measured** on invented lives only, and on ones we built with, so these numbers are not an exam. The six practice lives of C178: heard, names 92.2 of a hundred and ties 97.5; from the text 98.7 and 98.3; no two people taken for one. Nine new lives written for these faults: every such surname stands whole, all the exams of a course hang on their school, and three pairs of one first name are two rows each. One look on desks of 57 and 122 rows took 55 to 60 seconds. The 120 practice records, read before the last small changes: people 96.2, ties 81.1, wrong person 0. That is where they were.

**Not known.** Whether it holds on the founder's own desk: nobody but them can look. Of a hundred heard names seven still do not stand right, most of them foreign ones. All 1,587 tests pass.

## C180 — Ten thousand worlds, with what nobody told of in them

The founder looked at their worlds and saw only what they had said themselves: the investment came in this one and not in that one, the same scenes, the same people. In their words this is no world simulation. In a world one meets somebody new and keeps them or does not, falls ill, an AI changes the work, somebody leaves everything. They asked how far ahead one should look and whether it takes twenty worlds or ten thousand, from the literature and not from a guess.

**How far.** Six reviews of the literature and one count of our own (`research/ufuk/`), on the month by month lives of 8,984 Americans (NLSY97), plan written first and half of them kept closed. What is known of the very month something falls in is down to 61 of a hundred in the third month, 38 in the sixth and 23 in the twelfth. So three months are lived scene by scene, up to twelve are only said as a share, and beyond that nothing.

**How many.** Twenty worlds turn everything that is known into noise: on six of nine things in three months they are worse than knowing nothing. A thousand keep almost all of it, ten thousand the rare things too. Ten thousand are lived, in the browser, in about a third of a second on a computer, and twenty of them are shown, chosen so that they stand for all.

**What happens in them.** Thirty kinds of things nobody told of: somebody new who stays or does not, an old friend back, a quarrel, a love, a new job, quitting, a flu, an accident, a move, an expense, a downturn, an AI taking over a part of the work. Each comes as often as it comes to people of that age and country, and depends on what already went on in that life. Bad years cluster, as they do. What was told still goes the way it goes, on its own day. "Ne sıklıkta, nereden biliyorum" gives every number, its source, and whether it was counted there, borrowed from another country or guessed by us.

**What is seen.** The worlds stand by story with "100 dünyanın 34'ünde" over each, which is a count now and was taken out in C174 when it was not one. Each of the thirty has a picture of its own in the same village, on the day and afterwards. Whoever is new has no name, over them it says "Yeni biri". Whoever steps into a world meets what nobody told of there too, and decides. Seldom worlds are listed under the others. A stay in hospital, burning out, illness in the family, being let go stand behind "Zor olanları da göster", written by hand, without names and with how people come out of it. One's own death, the death of anybody named, suicide and self-harm are not in it at all.

**The sentences** about somebody's own days are written by Sonnet 5.6 about once a month, dated where they told a date and never settling what is still open.

**Measured.** The rates against the closed half, 4,226 people, once: nine large events at 3 and 12 months, the largest gap 1.1 points; at least one of them within three months 27.9 said and 27.0 lived, within a year 65.3 and 62.6. My own expectation that losing a job brings a separation or a move was wrong, and is not in it. The engine against eight bars written before it: all held, three of them only after the engine was changed (`research/ufuk/URUN.md`): it had been up to 3.8 points off because only one thing could happen in a week, the twenty stood badly for the ten thousand, and quiet lives had three pictures. Looking at all of them found 210 with somebody inside a wall or nobody at all, and people who had quit going to work.

**Cost.** On a very full desk 6 cents for finding what is open, 4 for the months, 8 for the days, the last about once a month. The living itself costs nothing. The landing page has a new film of it, and says what was held against real lives and what was not.

**Not known.** Whether anybody's own three months come true: no real person has been held against them, and the exam says that little can be known, between 0.01 and 0.18 of what there is to know. The rates are mostly American; the ones for an AI at work, a competitor and a rule for foreigners are our guesses. Real phones were not timed; on a computer slowed four times the stories stand after 4 seconds and the village after 8. Somebody who speaks English gets their days in English inside a Turkish frame. A clinician should look at the hard ones before volunteers see them. All 1,605 tests pass.

## C181 — Worlds in which people live

After C180 the founder asked what still stands between these worlds and the real one, was given a list, and took six things from it: whether the odds of what was told are right, other people who are only props, money and time and strength, what causes what, how little of somebody is seen, and numbers that are mostly American. The first five are here, the last is C182. Five reviews of the literature, and one more count of our own (`research/yasayan/`), plan and bars written first, half of the people kept closed and counted once.

**Other people live.** Up to six of those close to them have a job, a home and a city of their own, and begin somewhere, move house or leave town as often as people of their age and country do. Whoever has left is not at the table any more. Nothing bad happens to anybody by name, and nobody is given a feeling or a reason. That a friend's new job or low mood passes on was looked for among people put together by lot and not found, so it is not in it.

**Mood, money, sleep, hours.** Each world carries them week by week. A parting takes 0.27 of a step from mood for three months; being let go takes little from mood and more from money; a child takes twenty minutes of a night. How somebody stands changes a little how often things come, and where no hours are left something new is put off. Under each world stands how it went.

**"Yaparsan, yapmazsan."** An open choice is lived 1,200 times with it and as often without. Only what was found by lot, by something nobody chose, or by the same people against themselves is said to come of it. Next to most of it stands that nobody knows.

**The sealed exam.** What the desk expects of the next three months is closed under a lock the day it is thought and opened when its day comes: beside it what anybody who knew only the age and the country would have said. Whoever it is about says what happened, or it follows from what they told. Until thirty are open no score is given. The rules are in `research/yasayan/MUHUR.md` and do not change after the fact.

**Calendar, sleep, place, each asked for by itself.** A calendar file (Google, Apple, Outlook) brings plans: they stand in the calendar, tell the reader of the months what is ahead, and take hours from the weeks they fill. What sounds like health, faith, politics or a court stays unticked. Guests and places are no longer taken at all, for they are other people's: the desk used to put them on the map. An Apple Health file gives how long somebody sleeps, a Google Timeline file how long they are at work and on the road; both are read in the browser, only those few numbers are kept, only in that browser, and never sent. Each can be taken back whole, with what was worked out from it.

**Measured, against five bars.** (a) What was found in one half stands in the other: 68 of 77, 18 of 18 and 53 of 56, held. (b) Mood, money and sleep make a year's forecast better: held, and by next to nothing, one to two in a thousand. (c) A curve that corrects what people say of their own year: held in all five. (d) The odds the reader gives, within ten points of what happened in groups it had never seen: **not held**, 11.4 points, 13.9 before. (e) The engine within three points of 4,263 real years: held by a hair, 2.997. What was done about (d): where a thing has been counted half of its chance comes from that count, and the sealed exam will tell. Whether the half helps was not measured.

**Not known.** Whether calendar, sleep or place make any world truer. Whether anybody's own three months come true. It was tried on invented lives and on one calendar that was made up.

## C182 — How often, in the country it happens in

How often things come to people was American almost throughout, and for the AI at work it was a guess of ours. `research/ulkeler/` now holds 1,386 rows from fourteen countries, each with its definition, year, source and bounds, and says for each whether it was counted there, borrowed or guessed. The worlds take those of the country and the age of whoever they belong to; for a country that is not among them the middle one is taken and called borrowed.

**What it changes for somebody of 29 who works in İstanbul.** Let go within a year in 12 of a hundred worlds, 6 in the USA; in hospital 10 against 6; a phone or a purse stolen in less than one. Married couples part half as often. Two things came in that are the country's and not the person's: the lira falling by a tenth within a month, 7 of 262 months since 2005, and a strong earthquake near the middle of the province, counted since 1900 for all 81. The earthquake stands with the hard ones and is shown only when asked for: everybody outside, the building standing, and the weeks after.

**The AI at work was seven times too often.** It is now one to two in a hundred a month at a screen, by country and age, and still a guess: nobody asks people whether it changed a part of their work this year. It is built from how many use it at work, which rose in Türkiye from 17 to 35 of a hundred office workers in one year, and three factors that are our judgement.

**Looked at four times a year.** `tazele.mjs` fetches the fast ones again on the fifth of January, April, July and October. When one has moved, or nobody has looked for a quarter, the run fails and GitHub writes to the owner. It changes nothing by itself. GitHub stops such runs in a public repository after sixty days without a change to it.

**Our own assumptions, each written beside its number:** half of those who go from work to staying at home left by themselves; half of the sick notes for flu are a week in bed; a third of those who begin to study in Türkiye do so in a classroom; half of the British moves between two boroughs are to another city; how work goes with time spent in it is known from American lives only.

**Not found for Türkiye or Europe,** and still American: new friends, losing touch, falling in love, a rise, an unexpected bill. Turkish numbers on crime, moving and leaving school were read in the press and not at the office of statistics, whose data asks for an account confirmed by phone. That these numbers make a world truer was not measured on anybody; that the engine brings them about as often as they say was. All 1,636 tests pass.

## C183 — Meetings from Granola, on the live site

The founder gave the live desk a key for Granola and was told that this works only on one's own computer. The door had been built for the local desk and never opened on the live one.

**The door.** `POST /api/masa/granola`, for whoever is signed in and has apps in their plan. Granola answers no other page's browser, so the key passes through the server: used for the one question, written nowhere, never in an address or a log. Asked for: names and days of the last thirty notes, how the owner of the key is called there, the summary of each note that was ticked. Not asked for: transcript and recording. Who was there and what the owner scribbled beside it come along with a summary and are dropped on the server. What Granola answers is said in plain words, and a key it does not know is not taken for somebody who is signed out. The local desk goes by the same function (`api/dashboard/granola.ts`). Whisper is no longer offered under Sources on the live site: there it could only fail, and the microphone of the desk does its work.

**Read as what it is.** A summary is not somebody telling their day: nobody in it says "I". Read as a diary, an English one gave nothing to the calendar twice out of three times. It now has a question of its own (`MET` in `plans.ts`): the next meeting, days that bind everybody and what fell to the owner are written down; what fell to others and what was left undecided is not.

**Nobody meets themselves.** A desk often goes by a user name, and a meeting calls the same person by their own. In three tries out of three the owner stood on the map as somebody else. The name on most of the notes the key opens is kept with each note (`me`), and that one is the owner, for the map, the calendar and the worlds.

**Tried** on four invented meetings, two in English and two in Turkish, three times each, bars set before: days that should be on the calendar 14 of 30 before and 29 of 30 now; the next meeting 9 of 12 and 12 of 12; somebody else's job on it 0; the owner as another person 0 of 12. The question was written with these four in view, so this is practice and no proof. A meeting takes about 13 seconds and half a cent. No real note of anybody's was looked at.

**Not done:** the key is asked for each time, so new meetings do not come by themselves. That would mean keeping the key, which is the founder's to decide. All 1,639 tests pass.


## C184 — What is only used is no dot on the map

The first real meetings came in from Granola, and the founder's map filled with the names of programs: what sends the messages, where the site is hosted, the bank somebody recommended. Beside it stood questions like "Is there such a thing as …?" about firms the whole world knows. In their words: what have these to do with anything?

**Why.** Whoever reads a page was told that a firm, a project and a program are one sort of thing, so every program named was written down as a place of work. The look over the whole map (C178) was to take off whatever does not exist; these do exist, so it was not sure, and asked.

**Now** a page is read with one sort more, a tool: a program, a service, a language, a bank, a parcel firm, a make of machine that is used or only named. It goes no further. It is a place of work where somebody they know works, worked, applied, founded it, or meets it as partner, customer, investor or supplier: "I work at Slack" is one, "she wrote on Slack" is not. The look names tools by themselves, takes them off without a question, and they are listed on "Sen" with "Geri al". "Investor", "Dashboard", "Pipeline" with a capital in the notes of a meeting are nobody and nothing.

**Desks that are there already** are looked at once more when they are next opened. Whoever had answered "there is" to one of those questions had said that it exists, and not that it belongs on the map: it goes too, once. What they bring back stays.

**Two things seen on the way.** The number beside "Görüşmeler" counted only the meetings to come, so it said 0 to somebody who had just brought in ten. It counts all of them. "Nereden geldin" on the card listed the towns of other people too. It lists one's own.

**Measured** on invented meetings and pages. Eleven that were in view while the wording was written, twice each: 97 tools on the map before and 1 after, 58 of 60 of what belongs there kept (the other two are one marketplace a shop sells through). Six written after the wording was closed, twice each, run once: 3 of 62 tools left, all three banks, and 38 of 38 kept. Four whole maps filled with tools as the old reader had left them: 66 of 66 off, 52 of 52 kept, no question asked. What we had before did not suffer: on the 120 practice records people 95.1 before and after, places and works 89.2 → 91.2, ties 77.8 → 81.3; on the six practice lives of C178 names 99.4 and ties 99.2 of a hundred. All of it is practice, and the desk it was found on was seen by nobody but the founder.

## C185 — A dot of the map can be taken hold of

The founder wants to hold a dot and play with it, and wants it to behave as things do.

**How it moves** (`sway.ts`). Every tie is a spring as long as it was drawn. Every dot has a weight that grows with what hangs on it. Two that come too near push each other away, the air slows them all, and what one does to another the other does back. The dot in the hand stays under the hand; those tied to it come along, those further off less. Let go, it goes on as fast as the hand was going, swings, and is home within some three seconds. Where the map was laid out nothing pulls on anything, so a map nobody touches does not move and costs nothing.

**Getting home.** Springs that were pulled across each other can lean on one another the wrong way round and stay so: 21 of 60 invented maps never came back to what they were. The ground now holds each dot faster by the second once it is let go, and all 60 are home in under three.

**What stays as it was.** A press without moving still opens the dot, the empty part of the map still moves the whole of it, and it works by finger and on the company's map. The page draws the dots where they belong; whoever is on the way is moved straight on the screen, so nothing else is drawn anew. It is lived in steps of one length, the same on a slow screen and a fast one. Whoever asked their computer for less movement gets it back without swinging.

**Tried** in a browser, wide and by touch, on the example desk of 98 dots: the dot is under the hand to the pixel, and home 2.1 to 2.6 seconds after it was thrown. All 1,650 tests pass.

## C186 — The desk in English

The site was in English and the desk behind it in Turkish. The desk now speaks both.

**Whose choice it is.** The language belongs to the desk and not to the browser: it is kept with what was told. A new desk opens in the language the site was read in, which is English unless somebody chose Turkish. A desk that had something on it before there was a choice stays Turkish. It is changed in Settings, both ways, at any time, and nothing told is touched by it.

**What is translated and what is not.** Everything the desk says and writes itself is in English: the pages, the buttons, the titles it gives, the questions it asks, the worlds it lives and what it says of them, the example desk, the company's page. What somebody told stays word for word as they told it, in whatever language. The readers still work in Turkish inside, since they were measured in it; what they write is put into English once, kept with the desk (`words`), and never asked for again. A sentence of the person's own is never sent to be translated (`taught.ts`, tested).

**How it is built.** Each text stands beside its Turkish in the code, `either('Settings', 'Ayarlar')`, and a page has one language from the first letter to the last (`tongue.ts`). Changing it opens the page anew. Two small lists hold the words that come back often, family words and the names of the shelves (`words.ts`, `found.ts`), and rules of their own read a life told in English for its age, town, work and worries (`toldIn.ts`).

**Goals told in English were lost.** A goal without a day was let go where its title shares no word with the page. The titles are Turkish, so on a page in English this threw away nearly half of them. Now only a title carried over from the shown example is let go there. Measured on 28 invented tellings from many countries, with bars written down beforehand and half of them sealed: goals caught went from 46% to 79%, everything told in a life story from 51% to 81%, everything told in a day from 77% to 85%; what must not be written and was went from 2% to 5% (`research/dil`). No prompt was changed.

**Put right on the way, in Turkish too.**
- "Dr." and "Prof." no longer end a sentence, and a doctor keeps their name in the worlds.
- A day in figures is that day: 14/3, 15.03.2027, 2027-03-14. "3/14" used to be heard as fourteen minutes past three today. Where 3/4 could be either of two days in English, no day is written.
- A town the list does not know stays the town. Its country used to be put on the map in its stead.
- Something thought of and wanted in one sentence of a life story is one dot and not two.
- A dot the desk took off because nobody had ever told of it stays off until somebody does. A guess about where a school or a friend is used to put it back the next day.

**Beside the desk.** The letter with a new password, the messages of the server and the name of the plan are in the language of the reader too. "How long does it take to get there?", asked where an hour decides what fits, is asked in English as well.

**Tried.** Two invented people were told in English on a real desk, from the first telling to their worlds. What Turkish was still seen was mended, and one of them told again from the start: none was left on their pages. The Turkish practice records of C171 were read again before and after: the two readings differ by a few records in 120, some up and some down, and every one of 1,052 practice sentences gives the same day as before. Old desk, new desk and the change in Settings were gone through both ways; on a phone all 23 pages were opened and 255 buttons pressed, with no error. All 1,668 tests pass.

**Not there yet.** The film of an invented life, five years long, is spoken in Turkish and is not shown on an English desk. The wedding of somebody in the family reaches the calendar about half the time, in both languages; mending it means changing the prompt, and then measuring the Turkish side again.

## C187 — What was still open before anybody else is asked in

While the founder uses the desk for a week, what was on our own list and hung on nobody was closed.

**The wedding of somebody close reaches the calendar.** "My sister gets married on the twenty-seventh" was written down about half the time, in both languages: the reader is told to keep to what the teller does themselves. A ceremony of family or a close friend with a day is now an exception, like their operation or a birth already was: whoever is close is invited, also where they do not say so. On 40 sealed days written by somebody who did not know the instruction it went from 55% to 97%. What must not be written and was, a series, a wedding they will not go to, one that is over, went from 14% to 7%. The bar set beforehand was 5%, so that one was **not held** (`research/toren`).

**An hour of tomorrow is tomorrow's.** "I am off tomorrow. Berfin wants to talk about the rent. She is home at a quarter past five." The reader copied the hour and lost the day, and the calendar said today. An hour said within four sentences of one that begins with tomorrow is tomorrow's now, unless another day comes between (`carried` in `plans.ts`). Only tomorrow: after "Saturday is the wedding" an hour may well be today's.

**"Five of them."** "I have six hours free on Sunday, the stock count will eat five of them" counted as no length at all, and so did "beşi stok sayımına gider". Both are hours where hours were just spoken of (`someOf` in `choice.ts`).

**What it did to everything else.** The 120 practice records of C171, four readings before and four after. What goes into the calendar stayed as good (91.8 before, 91.7 after, of 100), and so did the people (95.6, 95.5). A wrong day came in 0 to 2.4% of a reading before; in the two readings after with everything in place it did not come at all. What was said not to be so and was written all the same came 20 times in 356 before and 27 in 356 after: every one of them is a tie between two people or places, which another reader draws that was not touched, and nearly all are the same few, coming and going from one reading to the next. That is what chance looks like at this size; it is no proof that nothing is there. The English practice records: single days 77% to 88%, whole lives 84% to 88%, what must not be written 6% to 2% and 5% to 5%.

**The film of five years is in English too.** All 820 sentences of the diary and of what the desk answered were put into English once and lie beside the Turkish (`kerem.en.json`); the village it plays in is built of the same things. It opens in the language of the desk it was opened from, and stands on the English desk again.

**The villagers speak through Sonnet.** For when their talk is opened. Asked about their family and their past, the model used so far said something wrong of its own life in 1 of 22 talks, and Sonnet in 1 of 22, for half the money and in half the time; Haiku, a seventeenth of the price, in 5 (`research/koylu`). A villager is also told now whether they are a woman or a man: a small model had a wife speak of "my wife". `VILLAGER_MODEL` still names another.

**Looked at again and found closed:** everything that spends money has its limit; that a flatmate is doing a doctorate is not taken for the teller's own wish, 0 of 32 readings.

**Tried.** Two invented people, one in Turkish and one in English, on a real desk: a sister's wedding, a cousin's engagement, coffee tomorrow at three and five hours of stock count all stand where they belong, and the brother-in-law's driving test does not. The film was gone through wide in both languages and on a phone. All 1,674 tests pass; the one that measures a time does so when nothing else is running.

**Not there yet.** Pages already read are not read again for this: a wedding told of last week and missed is found when it is told of again. Only a later telling shows whether 7% is much in somebody's real week.

## C188 — Paying, against a real Stripe

C154 had only run against a Stripe made up in the tests. On 29 December 2026 it ran against a real sandbox, with Managed Payments on, by invented people
in a browser, in both languages:

| | What came of it |
|---|---|
| Pro is bought with the trial card | $15 with the tax inside, Stripe the seller; the desk says Pro at once |
| A card that is refused | Stripe says so, and nothing is opened |
| From Pro to Ultra | On Stripe's page: $34 today, $49 a month after; the desk says Ultra |
| Ended on Stripe's page | "Your subscription ends on 29 January. You can use it until then." |
| The account is deleted | The subscription is ended at Stripe too |
| A month goes by (Stripe's test clock) | It is renewed |
| A month goes by and the card no longer pays | It is late, and the plan is kept while Stripe tries again |

**What had to be mended.** Stripe's pages always opened in Turkish: they open in the language of the desk now, and a page left open in the other language is
closed and opened anew. On an English desk the day the tellings come back was "1 Ocak", and the ring said "%68’i of your limit is left".

**Prices are shown in the buyer's own money.** Managed Payments does not let that be turned off. In England Pro stood there as £12.25, with Stripe's 4%
for the exchange in it and dollars one press away; the desk says so beside the button.

**Not there yet.** Selling on the live site waits for a live key, which waits for whose name the account is in and for Stripe's own look at it. What happens
when Stripe gives up on a card after its last try has been seen only in the tests.

All 1,675 tests pass.

## C189 — Whose Forenod is, and a yes for what is most one's own

Before anything is sold the two legal pages had to say who sells it and what really happens. They were written for the coding agent, spoke of a company that
was never formed, and hardly knew the desk. The tax stays inside of the price, as it was built.

**Who runs it.** A person trading under a name has to give their own and an address where a letter reaches them. Both come from `LEGAL_NAME` and
`LEGAL_ADDRESS` on the host, because this repository is public. As long as one of them is missing the pages call themselves a draft, and a live key sells
nothing for a desk: whoever forgets them cannot sell by accident.

**A yes for what is most one's own.** People tell a desk of their health, belief, politics and love life. The law asks for a yes that names exactly that, not
one hidden in the terms. At sign-up it is one box, empty, together with being 18; whoever had an account before is asked once, by a card over the desk. The
server keeps the day it was said and neither reads nor listens without it, so the page alone cannot get around it. It is taken back in Settings with one press.
What could not be read in between waits, and is read when the page opens after the next yes.

Two boxes, or a page of consents, were not built: one sentence that names the things is clearer than five that get ticked unread.

**Ending in two presses.** The terms promised it and it took four. "End the subscription" now goes straight to Stripe's page for that, one press there, and
back to the desk with the last day on it. Tried in the sandbox, in both languages.

**The pages.** Paying for a desk stands apart from paying for a coding agent. Who the seller is (Stripe, as Onelink), what the statement says, the 14 days, the
bases for each use, the right to object under a heading of its own, every cookie with how long it lives (they said three; there were more), and that AI does the
reading. They no longer say that a lawyer is about to read them, and they do not say that one has.

**Not there yet.** The name and the address, which the founder sets on the host. The fee to the ICO. A lawyer, for what is told of other people above all
([DPIA.md](DPIA.md), section 11).

All 1,678 tests pass.

## C190 — What the desk does while it is closed

An invented person's week was walked on a phone, a telling a day. The desk understood it well and was of no use between two openings: nobody was told in the
morning that there was a contract to sign at three, the days it had worked out stood in no calendar, and there was no way to it but an address in a browser.

**A letter in the morning.** Only on a day that has something in it, the morning after something nobody heard the end of, and once after three days without a
word. Never "come back", and never more than once a day. It is asked once, with a yes and a no, when there is a first day to write of, and is off until
then. The host can start a job once a day at most, which is one hour for the whole world, so the letters of the next two weeks are laid down at the post
ahead and wait there for eight o'clock where that person lives. Every change of the desk holds them against what is true now: what would say something else is
taken back, what is missing is laid down. A key of the post that may only send could not take anything back, so with such a key no letter is offered at all.
Whoever closes the account takes them along. A link at the end ends them without signing in; opening that link does
nothing, because mail programs open links by themselves.

**Their days in the calendar of their phone.** An address made for one person, which the phone asks by itself. Names, days and hours, and nothing else that was
told. Turned off it is dead for good, and the next one is another. What came from their own calendar is not sent back to it.

**Among the apps.** A manifest and nothing more. No notifications: they need a yes of their own from the phone, and on an iPhone only work for a desk that was put
on the home screen first. The letter reaches everybody.

**At the top of the map, on a phone,** stood how somebody was feeling, day after day the same line. Now a question that takes one press comes first, then what is
next, then what is open.

**What the week got wrong.** "The one on Friday was at half past eleven, not ten" made a second meeting and left the first at its hour; now it moves the first. A
brother in his last year made the teller a student. A shop named after the place they work at stood twice. An open end that had just been answered was asked again
until the next reading. A meeting whose hour had passed stayed "to come": it is asked about with one press now, for a week.

**Not there yet.** The post is on its free plan, a hundred letters a day for everybody together ([RUNBOOK.md](RUNBOOK.md)).

All 1,704 tests pass.

## C191 — How they want to begin is asked once, at the door

The founder: ask during the sign-up as well, free or Pro. Until now nothing on the way in said there was a choice: whoever wanted to pay had to find it in Settings, and the button under Pro on the pricing page opened a free desk and forgot what was pressed.

**The question** stands between the new account and the desk, at `/start?plan`: free, Pro, Ultra, with what each costs and holds, one press each. Free stands first and says it needs no card. The account is there before the question, so whoever leaves loses nothing, and it is asked once: the next time they go straight to their desk.

**What was pressed on the pricing page is kept** (`/start?plan=pro`, `ultra`, `free`). Whoever chose Pro reads on the form what it costs and that paying comes next, and goes from the account to Stripe without being asked again. Whoever chose free is not asked at all. Coming back from Stripe unpaid leads to the question, and not to the settings of a desk they have not seen yet.

**Nobody is asked** who was called by a company, who has a plan, or where nothing can be bought.

**Tried** on a phone in Turkish and on a computer in English against Stripe's sandbox: each of the three, a reload, the browser's arrow, Stripe's own way back, and the payment page not opening. No card was charged this time: what happens after paying is unchanged since C188.

All 1,708 tests pass.
