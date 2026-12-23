# RTARIUM V2 homepage: implementation report

Second build, October 2026, after the owner's review of the first. Project: `D:\float you thrive\rtarium v2`
(separate from V1 at `D:\float you thrive\Rtarium`, which is read but never modified).

## 1. What changed and why

The first build kept V1's layout and a black-led palette, scrolled through long scenes and carried too much text.
The owner's direction, with eleven reference screenshots (EnduroSat space-service, Enerblock, Buttermax and a
concept board): yellow as the majority colour, the site opening on yellow, warm white instead of white, every
screen full and saying one thing, very little text, time-based motion instead of scroll-scrubbed motion, a hero that
is the most attractive screen, and Innovation and Tech Space reworked. Everything from the hero down was rebuilt.

What makes the references premium, and how it is applied:

| Reference | Principle | Here |
|---|---|---|
| EnduroSat | One full-screen scene per message, giant type, one 3D object, the next scene plays on its own once reached, a segmented step indicator at the bottom | Every step is one screen and a snap point; reaching it starts a timed sequence; progress chips per chapter that fill while the step plays |
| EnduroSat | Statements that light up word by word | "The challenge" step |
| Buttermax | Yellow ground, the name set huge, a 3D object in front of it | The opening: RTARIUM at full width under the 3D layer, the mesh tile drops in front and bounces |
| Enerblock | Hard colour fields, black on brand colour, giant wordmark footer, clean technical hierarchy | Yellow / black / warm-white grounds that change in time; footer with the name at full width; readouts and tables |
| Concept board | Gold-lit dark mesh, callout labels, "three elements" exploded system, big figures | Silver-under-gold mesh on black, pinned labels, exploded concrete–mesh–concrete, count-up figures |

## 2. The homepage, step by step (15 full screens)

| # | Chapter | Ground | Step | What moves (in time) |
|---|---|---|---|---|
| 0 | Opening | yellow | RTARIUM, "Reinforcement with depth" | Letters rise; the tile drops and bounces; the cursor presses the mesh and it springs back (V1 press field); a press knocks it |
| 1 | About | yellow | A mesh with a third dimension | Camera swings to the edge; labels pin to upper face, connecting fibres, lower face |
| 2 | About | yellow | Woven from volcanic rock | Macro of the rovings; rock → melted → filaments → mesh light up in turn |
| 3 | About | black | Concrete flows in. And locks it. | Real mortar footage fills the screen |
| 4 | Why | black | The challenge | The statement lights up word by word |
| 5 | Why | yellow | What RTARIUM replaces | Steel fibre, AR-glass fibre, flat 2D mesh are struck through; the RTARIUM answer arrives |
| 6 | Innovation | yellow | Reinforced through its depth | X, Y, Z arrows grow one after another; fibres lit |
| 7 | Innovation | yellow | No plane to split along | A flat mesh lies on its own plane, then RTARIUM's second face and fibres grow across it; toggle to compare |
| 8 | Innovation | black | No coating to wear off | Gold-lit macro of the basalt |
| 9 | Tech Space | black | Three elements. One system. | Concrete, mesh, concrete pulled apart with labels; jump to Mesh / Yarn / Concrete |
| 10 | Tech Space | black | Mesh | Six readouts count up round the model; the model steps through 3 / 6 / 10 / 15 mm with a live dimension; "All figures" sheet |
| 11 | Tech Space | black | Yarn | 2.62 GPa counts up; bars race against steel, aluminium, titanium, carbon fibre |
| 12 | Tech Space | black | Concrete | +77 % counts up; steel fibre vs RTARIUM bars; the mesh cast in concrete by x-ray |
| 13 | Applications | warm white | Built into three applications | Three full-height photo panels |
| 14 | Footer | yellow | Bring us the floor, façade or wall | The name at full width |

## 3. Implementation

- One fixed coloured ground (changes colour in 0.9 s) under one fixed transparent WebGL canvas under the copy. The
  canvas renders one 18 × 18 cell tile of V1's Blender mesh and glides between poses in spherical camera terms.
- `src/components/Chapter.tsx`: the scene engine (steps, snap markers, timed reveals, count-ups, word highlights).
- `src/three/StageScene.tsx` / `poses.ts`: poses, the drop-and-bounce spring, the V1 press field, ink / silver /
  x-ray looks, concrete slabs, axes, shear plane, thickness dimension.
- CSS scroll snap (mandatory on desktop, proximity on touch): the wheel is never captured.
- Reduced motion: no drop, sway or glide; sequences show their end state.

(Validation, critique results and open items follow below.)

## 4. Second review (late October 2026)

The owner's second review, with Enerblock, EnduroSat and Buttermax as references, changed these things. Where it
conflicts with sections 1–3 above, this section wins (PRODUCT.md records the same direction).

| Feedback | What was done | Where |
|---|---|---|
| The mesh must not be black; it should be its own colour | One basalt look on every ground: bronze-brown rovings, darker connecting fibres (from the production shoot). The "ink" and "silver" looks are gone | `three/StageScene.tsx` (LOOK), `three/poses.ts` (Look: day / night) |
| Invert the type where the mesh crosses it, without hiding the mesh | The opening name is fixed in front of the 3D in yellow with `mix-blend-mode: difference`: black on yellow, a negative of the mesh where they cross. Docked over the full-screen mesh, a black plate opens behind it so it reads yellow | `sections/Hero.tsx`, `.hero__word`, `.hero__plate` |
| RTARIUM higher, a taller standing mesh meeting it, name in front; on scroll the name shrinks to the left while the mesh is built to full screen and the camera tours between the two faces | The opening is three screens of one scrolled tour (`stage.tour`, damped against the scroll). The sheet is a 40 × 40 cell field; a build window in the shader (`uWin`) shows 14 × 22 cells standing up, then grows ring by ring (landing cells drop in from the camera side) while the camera slips between the faces | `three/poses.ts` (TOUR, tourPose), `three/mesh/yarnMaterial.ts` (uWin, uBand, uLift), `three/mesh/MeshField.tsx` (chunk culling) |
| Yellow overlays in some sections | The left-to-right and top/bottom ground gradients over the stage are removed; every pose is framed so the mesh sits where the copy is not | `styles/story.css`, `three/poses.ts` (frames, label zones) |
| Continuous, symmetrical screen changes (Enerblock) | Steps are real 100svh panels. The ground under the 3D never fades: the next screen's colour rises along that screen's top edge with the scroll and falls back the same way. Copy lags its panel slightly (`--o`) | `components/Chapter.tsx`, `three/Stage.tsx` (Ground) |
| Words one by one, moderate speed, time-based | Every heading rises word by word (85 ms apart, 95 ms for the challenge statement) once its screen holds the middle of the viewport; played screens keep their end state | `Lines`, `Statement` in `components/Chapter.tsx` |
| Innovation and Tech Space visibility: inverted colours; white type can be yellow | Headings on inverse-colour slabs (black on yellow, yellow on black). On black all type is yellow, secondary type a dimmed yellow (#bfa64a, 7.7:1) | `.lines--slab`, `.on-black`, `--on-dark-2` |
| Not everything on the left; layouts that make people read | Per screen: bottom right (Structure, footage), top band with a panorama below (Material), full-screen sentence (Challenge), top right (Depth), bottom left (Shear), ground band under a close-up (No coating), diagonal (Three elements / One system), figure right and bars left (Yarn), x-ray left and figures right (Concrete). Phones: copy on a ground panel along the bottom | `.copy--*` in `styles/story.css` |
| Tech Space mesh somewhat vertical; hovering a value shows it on the mesh | The sheet stands at about 75° and turns. Each figure is a button: thickness chips change the cell model, width draws a dimension, lengths grow the sheet through three lengths, tensile strength lights the faces, elastic modulus strikes the sheet and it springs back, elongation stretches it 3.4 %. Click or tap keeps the view for touch | `sections/TechSpace.tsx` (useInspect), `stage.inspect` |
| Footer only: a liquid of mesh that follows the cursor, inverting what is under it | A WebGL metaball drop with a trailing tail over the footer, filled with the footer yellow under `difference` (so ground and type invert); a woven two-face mesh in basalt travels with it, magnified like a lens. Runs only while the footer is on screen | `components/LiquidMesh.tsx` |

Kickers ("01 · About RTARIUM" above every heading) were removed: the progress chips already name the chapter. The
header's parts sit on chips of the current ground so they stay legible over the mesh, the footage and the liquid.

Reduced motion: the tour stops at the built mesh (no fly-through), words and slabs appear at once, the liquid does
not wobble. Verified with the headless Edge shooter (`GPU=1 node scripts/dev-shoot.mjs`) at 1440 × 900 and 390 × 844.

## 5. Critique fixes and third review (late October 2026)

An Impeccable critique (design review and detector, run as two isolated assessments) scored the second-review
build 22/36 and found three P1 problems; the owner chose all five fixes, and mid-pass sent a reference image for the
opening plus two corrections. This section supersedes the opening and footer rows of section 4.

| Item | What was done | Where |
|---|---|---|
| The 3D lagged behind its panel (P1) | Every screen in the viewport draws its own view of the mesh, scissored to the panel's visible part, with its own camera and look; the view is framed from the panel's top, so it rises with the panel exactly as the ground does. A view eases in and turns slightly as its panel passes (symmetrical). Copy no longer fades; fog takes the panel's own ground | `three/StageScene.tsx` (views), `.scene__inner` |
| The opening (owner's reference) | "Meet RTARIUM." left; a 12 × 34-cell strip lying on the ground, receding to the upper right, with a shadow (a shadow-catcher plane and a lower key light) and callouts on leader lines. On scroll the headline drifts into the mesh and dissolves line by line (`--p`), the mesh builds to full screen, the camera goes down between the faces | `sections/Hero.tsx`, `three/poses.ts` (hero, TOUR), `StageLabel callout` |
| Inversion looked wrong | No `mix-blend-mode` anywhere. Text over the mesh sits on slabs or on clear ground; the docked name was removed (the owner chose "dissolve into the mesh") | — |
| Footer mesh | The stage renders a tileable top-down swatch of the real mesh once and hands it to the footer's WebGL drop; the drop is a small soft square that lags, stretches with its motion, wobbles and trails two merging droplets. The footer's yellow-on-black copy is clipped to the drop (`clip-path`), so its colours are exact | `components/LiquidMesh.tsx`, `components/Footer.tsx` |
| Phones (P1) | Yarn figures keep their titles; the Tech Space hint and the +77 % caveat stay; copy on ground panels; only the callout above the strip shows | `styles/story.css` (compact block) |
| Tech Space (P2) | Every figure says what it does to the mesh at rest (marker + line), lit on hover; slab headings on all four screens ("Three elements." / "One system.", "The sheet.", "The yarn.", "The concrete."); warmer night light; Yarn shows one ribbon of the mesh beside the figures; Concrete shows the mesh in bronze through translucent concrete; every measurement in Archivo tabular figures (IBM Plex Mono removed) | `sections/TechSpace.tsx`, `three/poses.ts` (roving, xray) |
| Chrome (P2) | Progress steps are inverse-colour slabs whose label is always in full contrast, with a rule that fills along the foot; Applications numbers on a plate; chip borders at 8:1; the strike runs through the name only; unlit making-stations at 7:1; footer legal at a 29rem measure; menu overlay in yellow; deeper ground behind the footage copy; without WebGL each mesh screen shows a still | `styles/shell.css`, `styles/story.css`, `components/Chapter.tsx` (STILLS) |

Detector after the pass: source scan clean; URL scan reports the intended word-by-word gating
(`content-hidden-at-rest`) and one stale-ground reading on the Yarn bar labels (8.4:1 on their real black ground).

## 6. Fourth review (25 October 2026)

The owner's fourth review, with EnduroSat (continuous movement, minimalism) and Enerblock (scroll motion) as
references. Where it conflicts with the sections above, this section wins (PRODUCT.md records the same direction).

| Feedback | What was done | Where |
|---|---|---|
| Logos hidden on yellow | The RTARIUM emblem and half the HEMISPHERE ONE disc are yellow: both logos now sit in full colour on a black capsule on every ground (a yellow hairline keeps its edge on black) | `components/Nav.tsx`, `.nav__home` |
| "Meet RTARIUM" bigger, another face, "Meet" smaller | The name in Anybody at 150 % width, 860 weight (also the footer's name); "Meet" in the same face, narrow and light, about a third of the size | `.hero__title`, `--font-name`, `@fontsource-variable/anybody` |
| Basalt yarn callout hidden; mesh wider, shorter, isolated; show the offset | An 18 × 12-cell piece hovering 3 cm over its own shadow, tilted 11°, seen from 52° so the two offset faces and their lattice shadow read; callouts re-aimed onto clear ground, each with a plate of ground behind its words | `three/poses.ts` (hero, lift, tilt), `StageScene.tsx`, `.pin__words` |
| Explore looks common | A square black slab with an arrow cell; on hover yellow runs back over it and the arrow steps on | `.explore` |
| Cavity markings | Notes in a column with level leaders to three points on one vertical, the depth between the faces dimensioned (10 mm) | `StageLabel column / span`, `.pin--column`, `.pin--span` |
| Transition out of the animation | The tour runs on along the cavity into white light (fog and ground wash to warm white), and out of the white a tile of mesh with concrete rising to its mid-plane: "Concrete, better than ever." Then the page scrolls on | `poses.ts` (tourKeys, CAST), `Ground` (wash), `Hero.tsx` |
| About, Innovation, Tech Space horizontal, one continuous mesh | `Track`: the chapter is pinned for its steps; the damped scroll carries it sideways; the next slide enters from the right edge (a hairline marks the edge) over the last, which drifts left and is covered; the ground comes in along the same edge; one view of the mesh is scrubbed between the steps' poses (`blendPose`), so it never cuts. Each step stays a snap point | `components/Chapter.tsx` (Track), `three/poses.ts` (blendPose), `Region.blend` |
| Depth mesh smaller | A 12 × 12 piece further off, space round it | `poses.ts` (depth, shear) |
| Tech Space text too big, collides with the header | Display sizes follow the viewport height as well as its width; every screen's copy keeps a fixed margin under the header and above the step chips | `--t-display`, `--t-figure`, `.scene --top / --bottom` |
| Yarn: less wording, another arrangement | One figure, two small figures, and one scale from 0 to 3,500 MPa with every material a tick on it and RTARIUM's mark running out to 2,620 | `TechSpace.tsx` (YarnStep), `.yarn`, `.scale` |
| Footer liquid and mesh | A spring holds the drop to the cursor (it overshoots and settles), it turns to its motion and stretches keeping its area, changes of pace ring three edge modes, four droplets trail on short links and merge back, the edge catches the light; inside, the symmetrical diamond lattice of doubled lines from the owner's sketch, shaded as rovings, the lower face sliding against the upper as it moves. At rest it waits, breathing, on the open ground | `components/LiquidMesh.tsx` |

Verified with the headless Edge shooter at 1440 × 900, 1536 × 864 and 390 × 844; `npm run build` passes.

## 7. Fifth review (25 October 2026)

| Feedback | What was done | Where |
|---|---|---|
| Hero mesh touches the M | The piece is framed lower and further right (same size) | `poses.ts` (hero frame) |
| Cursor hollow on "Two basalt faces, woven as one." | The press field (V1's) now runs on the built mesh too, with a wider footprint and almost no glow, so it reads as a hollow that springs back | `tourPose` (press), `StageScene.tsx` |
| Zoom from the cast into the next section | The tour runs one screen further (0..4): the slab falls away, the camera goes in close to the yarns and comes out exactly as About's first view while the white washes back to yellow. Until it gets there the opening holds the whole screen and About does not draw; then About takes over from the same pose | `poses.ts` (tourKeys 3.5, 4; tourWash), `StageScene.tsx` (handing), `Hero.tsx` |
| Material to In concrete looked odd (footage) | "In concrete" is now a 3D step on yellow: the mesh carries on from the rovings, wet mortar flows in across it from the far side (a slab through the cavity cut at a wavering, glossy front), then the footage opens in a box top right; copy bottom left | `poses.ts` (pour), `StageScene.tsx` (mortar), `About.tsx`, `.pourfilm` |
| What it replaces, one thing at a time (Enerblock layout) | A pinned stack of rows (number, drawing, name, weakness, one line). Each scroll opens the next row while the last folds into a bar at the top with its name struck through; RTARIUM opens last, on black, with the production photo of the mesh in profile. Steel fibre, AR-glass fibre and flat mesh are line drawings that draw themselves | `Why.tsx` (Replaces), `.stack`, `.row` |
| Footer liquid like the reference | The drop is a cushion of the mesh lattice with no fill: it bulges and is lit as a pillow, the lower face slides against the upper where it tilts, it swells and pinches its sides moving fast, twists when it turns and unwinds, ripples, trails two droplets and casts a soft shadow. The inverted copy is gone. On narrow screens it shows only while touched | `components/LiquidMesh.tsx`, `components/Footer.tsx` |

Verified with the headless Edge shooter at 1440 × 900, 1536 × 864 and 390 × 844; `npm run build` passes.

## 8. Sixth review (25 October 2026)

| Feedback | What was done | Where |
|---|---|---|
| Concrete in Structure, Innovation and the Tech Space sheet (a bug) | The blended pose of the sideways chapters is one shared object; the mortar switch added in the fifth review was never cleared, so it carried into every chapter after "In concrete". The blend now clears the object before each use; slabs on a sideways chapter also fade a third of the way to the next step | `poses.ts` (blendPose), `StageScene.tsx` |
| Scroll pulled back; should feel smooth | CSS scroll snapping removed; the wheel glides (Lenis 1.3.23, pinned); touch keeps native momentum; reduced motion keeps the browser's own scrolling. Every scroll the site starts goes through `scrollToY`; the menu holds the page; the figures sheet scrolls on its own | `lib/scroll.ts`, `main.tsx`, `router.tsx`, `Chapter.tsx`, `Nav.tsx` |
| Hero mesh a little lower | Framed 2.5 % lower; on phones it stands further back | `poses.ts` (hero) |
| "In concrete" in three movements, per the owner's reference | Mesh to the left (copy top right, footage bottom right); mortar flows in; the camera stands back to the cast panel (`POUR_OUT`) as the copy moves top left and the footage top right, and three numbered notes appear on leader lines | `poses.ts` (pour, POUR_OUT), `StageScene.tsx`, `About.tsx`, `.copy--pour`, `.pourfilm`, `.pin--note` |
| What it replaces: no visuals, slim, white | Rows of number, struck name, weakness and one line; an open row is about a quarter of the screen; warm-white ground; RTARIUM opens last on black | `Why.tsx`, `.stack`, `.row` |
| Footer: 3D mesh, no border, yellow turning black | A black liquid pool (spring, stretch, ripples, droplets) with the footer's yellow copy clipped to its outline, carrying a three.js piece of mesh: two faces and connecting fibres cut to a ragged outline, yarns of uneven length; it cups, opens a saddle along its motion, twists when it turns and ripples at speed. three.js loads for it only when the footer is first on screen | `components/LiquidMesh.tsx`, `three/footerMesh.ts`, `Footer.tsx` |

Verified with the headless Edge shooter at 1440 × 900, 1536 × 864 and 390 × 844; `npm run build` passes.

## 9. Seventh review (25 October 2026)

| Feedback | What was done | Where |
|---|---|---|
| Material to In concrete: mesh on the left as in Structure and Material; text and footage on one line; block too far right; leader lines too long | The first movement holds the mesh close, as in Structure and Material, filling the left with its cut edge clear of the right; the copy and the footage share one column on the right (same width, same edge). Standing back, the cast block lands a little left of the middle; its notes stand in the footage's column (`columnAt`), on short leaders from the block's near end | `poses.ts` (pour, POUR_OUT, pour anchors), `Stage.tsx` (StageLabel columnAt), `StageScene.tsx`, `.scene--flow --col` |
| Footer: use the actual mesh; it bends and stretches, and comes back to normal at rest | The footer piece is now the real RTARIUM cell (the Blender model and yarn material of the stage), instanced into a piece cut to an irregular, stepped outline. The bend (saddle, cup, twist, ripple) and a stretch along the motion all come from the motion and ease back out: at rest it lies flat | `three/footerMesh.ts`, `components/LiquidMesh.tsx` |

Verified with the headless Edge shooter at 1440 × 900 and 1536 × 864; `npm run build` passes.

## 10. Eighth review (25 October 2026)

| Feedback | What was done | Where |
|---|---|---|
| In concrete notes on the left, placed properly, no collisions, aligned | The notes stand on the left under the copy, their words starting on the copy's own line (`columnAt` now measures the element and puts the words on its left edge, the leader leaving on the side the point is on). The block turns a little (azimuth −20°) so its near edge runs steeply, the points sit evenly along it (about 90 px apart), and the leaders are short. Each note is one line; the heading stays on two lines at every width (column min(32rem, 33vw), heading up to 3.6rem). Checked at 1280, 1440, 1536 and 1920 wide | `poses.ts` (POUR_OUT, pour anchors), `StageScene.tsx`, `About.tsx` (NOTES), `.scene--flow`, `.note` |
| In concrete: the block a little to the left, nothing else changed | The stood-back framing moves from 0.49 to 0.46 of the width; the notes keep their line and get shorter leaders | `poses.ts` (POUR_OUT frame) |
| Scroll: no holding point; smooth, keeps the visitor in place, never pulls back | Every screen and step is a holding point (hero screens, chapter steps, track and stack steps, applications, footer). When the visitor stops (150 ms still, finger lifted), the page glides onto the next point in the direction they were going; a nudge under 3.5 % of the screen returns to where it was. Their next wheel, key or touch takes over at once. Off on reduced motion and while the menu or the figures sheet is open | `lib/scroll.ts` |

Holding verified with real wheel input in the headless shooter (new `wheel` action): a short scroll down lands on the next screen (900), a short scroll up on the one before (0), a nudge stays put, a long throw stops at the next point after it, and in About and the replaces stack a short scroll moves exactly one step. `npm run build` passes.


## 11. Ninth review: performance pass and owner changes (26 October 2026)

| Feedback | What was done | Where |
|---|---|---|
| Footer: no mesh, only the black liquid; it shows only while the cursor moves; not a circle | The three.js footer piece is gone (its own WebGL renderer, environment map, model and textures, and its lazy 52 kB chunk). The pool forms only while the cursor moves (its pace, held 90 ms between events) and drains away once it rests; nothing runs once it has drained. Its outline is always uneven: it leans into its way, a lobe wanders round one side, three edge modes keep a base unevenness and ring with every change of pace, and the droplets trail it | `components/Liquid.tsx` (was `LiquidMesh.tsx`), `Footer.tsx`, `three/footerMesh.ts` removed |
| What it replaces: the rows open in the same place; better designed, no pictures; RTARIUM bigger | A four-band ledger that always fills the screen: the open band takes the height the others leave and the scroll hands it down the ledger, band to band, both ways. To come: a quiet line; open: the weakness at full size rising from the band's foot, the name struck once reached; passed: the struck name with its weakness beside it. RTARIUM, last, on black: the struck bands close up to give it room, its name at full width in the wide cut, its three strengths in columns numbered for the compromises they answer | `Why.tsx` (Replaces), `.row` |
| Growing mesh: woven, not dropped from above | Wherever the build window grows, the new cells are woven on: each yarn runs out across its cell from the built side, upper face first, then the lower face, then the fibres between them, the tip lifting a little as it is laid. Each way across the sheet is decided on its own (growing or trimmed); trimmed back, cells lift away as before | `mesh/yarnMaterial.ts` (uWeave), `StageScene.tsx` |
| Hero more striking | The piece is about a fifth larger and seen lower (41°), so the two faces and the fibres between them read; it runs off the right edge rather than reaching the name. It is woven out from its middle as the page opens (2.1 s), settling a little onto its shadow; the callouts follow once it is complete, and keep clear of the headline and lede (or stay hidden). Phones: centred in the ground between the header and the copy | `poses.ts` (hero), `StageScene.tsx` |
| Performance | Measured per screen with GPU timer queries and draw/triangle counts (Intel Arc, 1440 × 900 at DPR 1.5). Cells outside the build window collapse in the vertex shader (no fragments); chunks of 6 cells are frustum-culled (bounds grown by the build's reach), with level of detail chosen per view; the shadow catcher covers only the ground the shadow can reach instead of a 4 m plane; hidden programs (concrete, mortar, lines, the casts' shadow pass) compile in parallel after the opening; the tour's keys are built once; each screen's rectangle is read once a frame. Triangles per frame fell 17–44 % on most views; the worst frame of a scripted scroll through the page fell from 230 ms to 32 ms | `StageScene.tsx`, `mesh/MeshField.tsx`, `mesh/yarnMaterial.ts`, `poses.ts` |
| Adaptive quality | The stage's pixel density steps down (to no less than 1) only if the device stays under two thirds of its refresh rate for most of 2.5 s, watched once the opening has played; it steps back up when there is room, and settles after six steps | `Stage.tsx` (drei PerformanceMonitor) |
| Scroll | The holding behaviour is kept (eighth review). It now waits while a mouse button is held, so dragging the scrollbar or selecting text is never pulled away | `lib/scroll.ts` |

Verified with the headless Edge shooter (GPU) at 1920 × 1080, 1440 × 900, 1366 × 768, 1280 × 720, 1024 × 768 and 390 × 844, and with reduced motion; `npm run build` passes.

## 12. Façade & Cladding (26–27 October 2026)

The Façade & Cladding pages are one lazy chunk (`src/facade/`): the overview, the Unitized Thin Concrete Façade
page, the Rainscreen Cladding page and the Stud Frame page. Stud Frame still carries the first façade build's step
story (`Story.tsx`) and is to be redone in the grammar below. The owner's direction for these pages is binding and
recorded in PRODUCT.md: Enerblock's layout and motion as the primary source, EnduroSat's feel; everything moves with
the scroll and only the 3D has motion of its own; no screen is held while its content swaps; what has been seen
collapses into struck bars that also navigate; boxes open out of a corner with an X/Y read-out; very little text;
3D about the façade, seen from one diagonal front view.

### The overview (`pages/Overview.tsx`, `Lineage.tsx`)

| Screen | What it is |
|---|---|
| Opening | Yellow. RTARIUM's place in the market over a thin façade panel poured as the page opens; three leaders (the textile, thin concrete, 20 mm) |
| The story | Steel bar, GFRC / GRC and UHPC each a full-screen block of four boxes about one crossing: the photograph (X/Y read-out), its name and why it was used, why it is replaced, and that version's own 3D panel. Black and white alternate, the panel changes sides. As a block goes, its photograph is struck and greys and a struck row is drawn under the header; the rows stack and link back. RTARIUM then gets a layout of its own and the rows drop into its "Replaces" box |
| The systems | The three systems side by side on warm white, seen from the same diagonal; a yellow column on hover |

Rejected on the way: timed segment swaps, an inset framed sheet, a whole-building 3D with stacked cards, a
horizontal strip of versions, three-box blocks, photo strips in rows, a separate thickness box, ink blocks over
names, full-bleed photographs other than RTARIUM's.

### The Unitized page (`pages/Unitized.tsx`, `unitized/`, `three/unit/`, `unitized.css`)

| # | Section | Ground | What it shows |
|---|---|---|---|
| 1 | Opening | yellow | One unit on its shadow, the skin cut back to RTARIUM down the near pier (the cover lifts once); "Thin skin. Anchored from within." |
| 2 | Six layers, one unit | yellow, black studio box | Stacking cards 06 → 01 beside the unit put together layer by layer: RTARIUM first, its concrete cast by a scan, then the stack closes. In the box: which layer, a step back or on, the six along the foot; numbered balloons; "20 mm" and "RTARIUM" once cast |
| 3 | Slab to slab | warm white | How a unit hangs, then the façade going up on an X-ray building with its climbing crane; the step bar |
| 4 | Four problems with thin panels | black | Stacking cards struck as they are covered; a conventional panel on an open stage plays each problem (crack along the fibres, clumping, the pull-out cone, thicker and heavier); a title block under it |
| 5 | RTARIUM's answers | yellow | EnduroSat's pinned stage: XYZ strength, mesh in textile form, easy spray method, in-built ferrule inserts, up to 6 m; one scene of the textile; a bar along the foot |
| 6 | Made face down | warm white | The production shoot in four steps |
| 7 | Two more ways | warm white | The overview's systems block (rainscreen, stud frame) |
| — | Footer | yellow | Full screen |

### The owner's rounds on the Unitized page (27 October 2026)

| Feedback | What was done | Where |
|---|---|---|
| Sticky stacking cards (a Webflow reference) for Six layers and Four problems | Each card comes up from the foot of its box over the last, which keeps its heading in view as a tab and recedes into the ground. Layers: warm white cards with a black hairline on yellow. Problems: graphite cards, warm white names struck when covered | `unitized/stack.ts`, `.fu-deck`, `.fu-card` |
| Text and 3D out of step; the scroll felt held | Both read the same scroll value; no timed card swaps, no holding points | `Layers.tsx`, `Flaws.tsx` |
| Problems: the studio box made the load arrow collide | The panel stands in the open on a dark stage under a soft light, on the right 60 % of the screen, a hairline title block under it | `Flaws.tsx`, `three/unit/FlawPanel.tsx` |
| Answers like EnduroSat's space service | One pinned stage: words left, the 3D beside them, a segmented bar at the foot (the current cell fills, passed ones close to numbered squares). An answer plays only once its words are in; the camera moves only between answers | `Answers.tsx`, `three/unit/AnswerScene.tsx`, `StepBar.tsx` |
| 6 m without zooming out and growing back | Real cells are woven on (the homepage's yarn window) up to 1.2 m, a sheet above; the concrete follows a little behind; the camera fits width and height so the panel never shrinks | `AnswerScene.tsx` (tallAt, tallShot) |
| Slab to slab: "white shadows", too tall | A full-bleed sharp canvas (no soft mask); crane mast at roof + 6.5 m, head + 5.5 m; closer in | `Hang.tsx`, `three/unit/HangScene.tsx` |
| 3D sometimes not loading | Canvases are made 2.5 screens ahead and, on large screens, the rest in page order while idle; every material is compiled once the models are in | `three/Stage3D.tsx` (pump, Warm) |
| Six layers: the 3D box looked empty (the owner's reference image) | Inside the box: "0N / 06" and the layer's name top left; round back and next arrows top right that scroll the page to the next rest point (a quick double click goes two); the six along the foot. The arrows are round after the reference, an exception to the square-cut controls | `Layers.tsx`, `.fu-sheet__now`, `.fu-sheet__go`, `.fu-track` |
| Left side easier to read | The title as large as the problems' title, card names a little larger, the cards a little wider | `.fu-layers__title`, `.fu-deck--layers` |
| Problem notes shook while scrolling | A label was placed with the camera's new position but last frame's turn. The projector now brings the camera's matrix up to date first, and a fading label keeps to its point. A problem's note shows only while that problem is the whole of what is shown, so it is gone before the camera swings round the panel | `Stage3D.tsx` (LabelProjector), `Flaws.tsx` |
| The track ran in the reverse order of the 3D | It reads as the unit stands: Thin panel on the left to Mounting frame on the right, each line filling from the right as its layer comes in. The arrows stay back and on in time | `Layers.tsx` (SEEN), `.fu-track__line` |
| The 3D box a little bigger, not further right | About 5 % wider (it grows to the left; the right gutter holds) and 7 % taller; the camera stands a little further off, so the unit has room above the track | `.fu-layers__pin` (`--room`), `Layers.tsx` (ROOM) |
| Mark RTARIUM as the 20 mm is | "RTARIUM" on the textile in the cut, in the same style, once the concrete is cast | `three/unit/BurstUnit.tsx` (b-mesh), `Layers.tsx` |
| Answers: the photographs made it worse; only the ferrules may need one; alignment matters most | The textile and spray photographs are gone. Every name is set in two lines starting on one line; the 3D stands in the same place for every answer, in the middle of the room right of the words and on their line, measured from the layout; the words' column is wide enough for "ferrule inserts" at every size | `Answers.tsx`, `AnswerScene.tsx` (AnswerAxis), `.fu-ans__*` |
| The ferrule photograph beside the 3D disturbed; top or bottom | Under the ferrules' words, on their left edge, cropped wide (the screw coming down to the ferrule), its foot where the words' room ends; no read-out; hidden on phones | `Answers.tsx`, `.fu-ans__shot` |
| A gap beside the opening's window | A 12 mm slot between the window frame and the start of the reveal showed the yellow through; the reveal now starts just inside the window frame | `three/unit/parts.ts` (revealGeometry) |
| The façade more realistic (glass, colours) | Coated glass reflecting a painted daylight sky with cloud and a skyline (drawn below the middle: the unit is always seen from a little above) over the dark of the room; anthracite frames; the concrete a little more neutral and matt. Shared by the opening, the six layers and the building | `three/unit/parts.ts` (skyMap, glassMap, unitMaterials) |

Rejected on this page: black cards with yellow type on yellow; a solid warm white card on black; covered cards going
grey or mustard; a studio box behind the problems' panel; timed card swaps and holding points; photographs beside
the answers' 3D; bordered cards for the two more ways; zooming out and growing back for 6 m; a soft radial mask on
slab to slab.

Verified with the headless Edge shooter (GPU) at 1270 × 713 (the owner's screen: 1920 × 1200 at 150 %), 1280 × 720,
1366 × 768, 1440 × 900, 1920 × 1080 and 390 × 844; label positions logged frame by frame through real wheel input;
`npm run build` passes. Open: on a first load in the shooter the main thread stalls for 2–3 s while the page's other
canvases are built, which delays the opening's cover lift; it is not caused by these rounds (the same with the new
glass switched off).

### The Rainscreen page (`pages/Rainscreen.tsx`, `rainscreen/`, `three/rain/`, `rainscreen.css`, 28 October 2026)

Built in the Unitized page's grammar, every detail its own (the owner: "don't make it the same"). The panels are the
client's pink reference: tall storey-high panels in columns between ribbon windows, open joints staggered column to
column (`three/rain/parts.ts`, concrete tinted `PINK`).

| # | Section | Ground | What it shows |
|---|---|---|---|
| 1 | Opening | yellow | The Unitized opening's arrangement: "Rainscreen Cladding", "A ventilated weather-resistance barrier", "Weather out. Dry within."; a piece of the façade on its shadow, its near column's upper panel not yet hung (rails, brackets, wool behind), one panel cut back to RTARIUM; as the page opens the view leans in on the textile for a moment, then lets it go |
| 2 | The barrier | yellow | Three listings in the overview's Lineage grammar: water damage, thermal bridging, the structure, each with its own 3D. A listing's black 3D box and white box open diagonally from the crossing point as it comes up and close as the next one opens, so each hands over to the next without a gap. The 3D keeps to the middle of the black box with no frame of its own: as the view goes in, the piece is cut down in 3D to what it frames, like a section model (the cut grows with the camera's distance, so the 3D stays in the middle at every step; solid cut faces where the view looks under the cut), and the rest of the box stays empty. The listing holds for a long, slow stretch of scroll while its 3D makes one move (water: from the whole piece in rain to its corner, behind the cladding: rain running off the face, the drained cavity, the dry wall; thermal: down to the foot of the façade, looking up the cavity as air rises behind the see-through column, in front of the unbroken insulation; structure: in to the cut end from the side, the panel flexing a little clear of its rails, the rail riding in its slotted bracket, the wind coming right up to the panels and running up them, stopping at the cut). Each outcome drops into a yellow row under the header (the last while the structure still holds, all three rows then standing a moment); the rows leave with the section. The building drawn as the Unitized block is (corridors, doors, party walls, windows with mullions, stair core, roof plant) |
| 3 | Wall to skin | warm white | Slab to slab's spacing: a small bay given brackets, mineral wool with its dowels, vertical rails, then the horizontal hanger profile (the films' order); the block comes in (thick-line X-ray, its ends closed by corner posts, nothing past the cladding), the crane (standing only a little above the roof, its jib just long enough for the lift) lifts a 12 mm panel by its head and it hooks on; as it settles it is seen through to RTARIUM; from there the rest of the façade goes up with the scroll, floor by floor, and the crane goes; the step bar |
| 4 | Trade-offs | warm white, black rising | "A concrete façade is the architect's first choice."; as the black rises over it the line becomes "Every material has its trade-offs." (one screen, the title never repeated); precast concrete, natural stone, GRC, UHPC and metal / ACP come in from the right one at a time, each settling one tab below the last, so the tabs (name, thickness, weight) build a comparison read down the columns; each card has its photograph, a turning 3D sample cut open, Gives / Costs; the names on the left appear one by one; the deck recedes before the next section |
| 5 | RTARIUM bridges the gap | yellow | The Unitized answers' stage, six answers, the panel kept inside its room: A real concrete face; 12 mm, light to hang (the edge, then a fluted relief for "+ design depth"); Under 30 kg/m² (one square metre marked out); Anchors cast in; Nothing to age or rust (the same panel, framed as its face was: inside a 30 mm concrete border its face lifts away, RTARIUM shows through the whole panel in 3D, then the face settles back); Up to 6 m (it grows in one piece; grown, RTARIUM in its cut and its 12 mm edge are marked, the height being in the words) |
| 6 | Two more ways | warm white | The systems block with Unitized and Stud Frame (`More current="rainscreen"`) |

Owner's second round (28 October 2026): the barrier on yellow, its boxes opening diagonally a third of the
way in, the 3D smaller, held while the scroll plays it (rain, cavity, wind with flexing panels and slotted
brackets), the same layout for all three, rows on yellow that leave with the section; wall to skin at slab to
slab's spacing with thicker lines and the hanger-profile step, no tag line on the lift; panels 12 mm (+ design
depth); five materials with thickness and weight (published figures, behind `?review`); the bridge's weight
("under 30 kg/m²", density assumed, behind `?review`) and durability answers. Time-based 3D now wakes on
scroll (a canvas built off screen had stopped asking for frames).

Owner's third round (28 October 2026): the hero's lag fixed (the page was building its other canvases, each
repainting the same textures, while the piece settled: the textures are now drawn once per page, the
idle building of canvases waits for the opening, and the piece settles only once the textile is in; long
frames during the fall went from several 1–1.6 s stalls to none); the barrier as three separate pages, each
with its own 3D and hold (Enerblock's system page reverse-engineered: Lenis smooth scroll, a sticky stage
held for about four screens while its drawing plays); the 3D larger and centred in its box; a long, slow
scrub; the structure seen from the side, the panel flexing outwards only, clear of its rails; the
building drawing at the Unitized block's detail; wall to skin filling the façade with the scroll; the
textile answer as a 3D sample; the header following the page's grounds (the page was missing from the
header's list of pages that set their own ground).

Owner's fourth round (28 October 2026): the barrier's 3D kept to the middle of its black box, the labels
rewritten to say what is shown (rain running off the face, drained cavity, dry wall; ventilated cavity, unbroken
insulation; panel flexes, slotted bracket); the listings handing over continuously, after the overview's Lineage
boxes (one closes as the next opens); the rows no longer riding into the next section; wall to skin's right end
cleaned up (the slabs stopped past the cladding, corner posts added); the trade-offs' first line turning into the
title under the black; the textile answer back on the full panel; the 6 m length dimensioned. In passing: the
structure's wind no longer wraps round the cut end (it drew a line across the section in the close-up).

Owner's fifth round (28 October 2026): the barrier's 3D without the faded window edges (the owner: no "smoke",
nothing that says the 3D only belongs in its box): each scene is now cut down in 3D to what its view frames, so it
stays in the middle of the black at every step of its move; the structure's wind brought close against the panels;
the third outcome row drawn in while the structure still holds, then a short wait before the section moves on; the
crane lower (about 7 m above the roof, was 12) with a 19 m jib (was 28); the 6 m answer marks RTARIUM and the 12 mm
edge instead of dimensioning the height (the owner confirmed the panel stays 12 mm at 6 m).

Owner decisions on 28 October 2026: hero line in the spirit of "a perfect weather-resistance barrier", matching the
other openings; the RTARIUM moment is a small lean in on the textile, the page never held; trade-off cards carry both
a photograph and a 3D sample; panels go up to 6 m (not 8 m); "Deflects 90 % rainwater and wind" is published as the
client's line (its source question stays behind `?review`). The ACP, precast and granite photographs are from Wikimedia Commons (Temdor, CC BY-SA 4.0; Achim
Hering, CC BY 3.0; Eurico Zimbres, CC BY-SA 2.5), credited on their cards.

## 13. Wall Panels (2 November 2026)

One page, `/wall-panels` (`src/walls/`, its own chunk; styles `walls.css`, `wp-` prefix), built in the Façade &
Cladding grammar from the client's wall-panel brief and the 100 mm panel's section, plan and tie-plate sketches
(28 October 2026). In order:

- **Opening** (yellow, the Unitized form): "Solid. Insulated. Interlocked."; one 2.4 m panel on its long edge that
  swells from the 30 mm solid panel to the 100 mm SIP panel and back on a loop (the core grows between its halves;
  nothing is opened), its thickness marked at the far end.
- **Two walls → RTARIUM** (the overview's Lineage boxes, now reusable: `facade/Lineage.tsx` takes versions, a model
  and words, the façade's by default): precast concrete ("Heavy, slow, welded on site."), the insulated metal panel
  ("Dents, rusts, no muscle."), then RTARIUM's own layout: "The muscle of solid concrete, at the weight and speed of
  cladding." with the client's facts under it. Photos: Achim Hering (CC BY 3.0), Mesadbal (CC0), RTARIUM's own test bay.
- **RTARIUM's answers** (the Unitized answers stage): the client's six points over one 5.8 m bay between drawn
  columns, cut to a section box for each close-up (span, zoned walls to the door head, the joint traced edge on,
  bolts through the flange into the ferrules, the floor given back seen from above, the face lifted off the mesh).
- **Solid panel** (black): the name, then the client's USP word by word with the scroll.
- **The panels** (yellow, pinned): the 30 mm panel grows to 5.8 m, opens (covers, 15 mm RTARIUM, ferrules), splits
  into two 15 mm leaves round the EPS/SPS core (stay-in-place) to make the 100 mm SIP panel, opens (7 + 6 + 2 each
  side, GI tie-clips, 3 mm GRP rods, 20 mm recess). "Technical details" opens each panel's sheet: section, plan,
  the tie plate, construction, dimensions and dynamics.
- **Streams** (warm white): choose Affordable housing (G+1 row homes on an RC frame), Industrial building (a PEB
  shed, SIP to the door head, solid to the eaves) or Frame structure (G+3, RC | PEB switch); the build is drawn
  step by step and its case study opens over the page.

Owner's decisions (2 November 2026): the core is published as EPS/SPS (the sketch), not the brief's XPS; the
100 mm panel is a SIP (stay-in-place) panel; case studies drafted from the brief's figures only and flagged under
`?review`; the 30 mm panel's ferrule grid and tongue follow the 100 mm plan (no 30 mm drawing yet). `site.ts` now
says 30 mm solid and 100 mm SIP, up to 5.8 m (it said 80 mm and 5 m).

### The owner's rounds on the Wall Panels page (2 November 2026)

Round 2 replaced most of the first build; round 3 set the envelope's motion. What stands now:

- **The story** (Lineage boxes): no "what it replaces". Five positive blocks from the client's paragraph (concrete
  muscle at cladding weight, the mineral mesh, zoned engineering, 30 mm + 100 mm interlocked, factory-made and bolted),
  each with one of RTARIUM's own photographs and its own 3D piece; passed blocks stay as numbered rows.
- **Built for the envelope.** (the Unitized answers stage, seven slides): one 3.6 m panel (the client's 30 mm plan)
  stands on end and grows to 5.8 m, counted and marked, comes back and turns down to lie along the wall; its
  ferrules are X-rayed (RTARIUM, the 120 mm GRP grid, the inserts set onto the mesh), then the whole panel is marked;
  a window of its face lifts off the basalt; the steel stands (columns 3.6 m apart, a beam at the zone's top), the
  panel is lifted by eye bolts in its ferrules onto the beam and bolted through its tie holes (a lens draws the
  bolt); two more panels interlock on it (a lens draws the tapered tongue taking the third into line, and the wind
  shared); three 100 mm SIPs come in under the beam; a 230 mm masonry wall closes in and draws back, a rack moves into
  the floor it gives back. The wall stays whole in its room; the camera moves only between slides.
- **The panels**: an upright 600 × 1200 piece, centred; it bursts all at once through its depth, seen from the side
  (the Unitized unit's burst), is marked, closes, divides, takes its core and joins as the 100 mm SIP, and bursts the
  same way. Six screens of scroll, so every stretch of it moves the panel.
- **Panel facts**: GRP at 120 mm as the plan; ferrules 1000 mm from each end, then every 1600–2000 mm, two per line
  100 mm in from the edges (`FERRULE_LINES`); 100 mm panel: GRP rods along the length only, plus one across at each
  tie-clip line to lock the clips.
- **Streams**: cards carry a still rendered from each finished build (owner: our own renders, no stock photographs).
  Each build starts close on one wall with the building's frame faint behind it, draws the frame out from it, puts
  the panels up where the building needs them, then the rest and the finish: a single-storey home of storey-high
  SIP panels (no rooms); a logistics hub (SIP to the docks' head at 4.8 m, solid to 9 m, four docks); an RC frame
  (G+3, SIP infill within the frame, a window band in every bay) or a steel portal (tapered members, purlins, girts,
  bracing; the panels outside the frame). Each opens an illustrative case study: brief, challenge, the RTARIUM wall,
  quantities counted off the 3D building and the panels' figures, how it goes up, a drawing, the still, needs,
  advantages and limits; no programme or cost is claimed.

### The owner's fourth round on the Wall Panels page (2 November 2026)

- **The story** is three blocks, not five (zoning and interlocking are left to the envelope, so nothing is said
  twice), and each block shows its two facts as two small 3D scenes side by side, playing on a loop in time while on
  screen (the page is never held): *Concrete muscle* (a piece hung by its ferrules, loaded to 125 kg per point; a
  square metre on a scale, 70 kg, then the SIP's, 74 kg), *Mineral mesh* (a lifting magnet takes a steel nut off a
  panel and leaves the panel; a piece standing in a burner's flames), *To the millimetre* (a caliper closing on the
  edge, 30.0 mm; a square metre gathered into the 0.03 m³ of concrete it holds: lower carbon). `Lineage` takes a
  second model for the photograph's box (`second`); the façade's story is unchanged.
- **Built for the envelope** is six slides, every frame cropped to the 3D's room (a close look shows the room's edge
  while the camera is in, never spills over the words or the bar), and no round lenses:
  1. spanning: the camera holds still while the panel grows from 3.6 to 5.8 m beside its counted dimension, so the
     growth is seen; it comes back and is laid down about its foot;
  2. weld-free and rust-proof in one: the X-ray, a close look at the basalt (water runs over it, nothing rusts), the
     ferrule inserts set onto the mesh, back out, the ferrules and tie holes marked;
  3. bolt-down: two columns rise beyond the panel's ends (not in front of it); it is lifted by eye bolts in its upper
     ferrules, carried back between them and lowered to their foot; in close, a steel angle at each tie hole is bolted
     to the column and the panel is bolted to it, washer and nut run on;
  4. interlocking: a second panel, then a third are lowered on; in close on a section through the wall (the RTARIUM
     zone tinted in the cut), the third's groove comes down over the tapered tongue below and the taper takes it into
     line; a 1.5 mm seam shows each joint;
  5. zoned capex: the three lower panels swell into 100 mm SIPs (seen on a section, the core growing between the
     leaves), the horizontal beam goes on over them, and three 30 mm panels are lowered on above it, no close look;
  6. internal space, as before.
- **The panels** (the burst): the build-up stands on the left (the name, the thickness as a figure that counts from
  30 to 100 mm, the section drawn to scale as a strip that parts with the burst, every part in a numbered list); each
  part's number comes up on the model as its row lights. The layers part one after another, the outermost first; the
  SIP's stand further apart; the ferrules come off the mesh as a part of their own.
- **Streams**: courses go up from the ground a course at a time and each is only lowered onto one that has landed
  (the hub and portal had panels hanging mid-air); every build puts its frame up first, then one wall close, then the
  rest; the RC frame and the steel portal share one footprint and bay grid (4 × 2 bays of 5.8 m); the close look is
  cropped to its room. Once a build is finished, a space of its own follows with what was built, its figures counted
  off the model and "View the case study" (the button left the header). The cards' stills were rendered again, and the
  steel portal's case study has its own.
- **Concrete**: new seamless maps matched to the owner's photographs: the mould face (light, fine sand, pinholes),
  the outer face (sandy, mottled, open pores) and the cast edge, each with a normal map; panels take three materials
  (inner face, edges, outer face).
- **The full-screen photograph**: a 3D stage that failed (a lost WebGL context, an error) switched for good to its
  fallback photograph, which on these stages covers the whole screen. `Stage3D` now makes a failed or lost canvas
  again (up to three times), hides its labels if it gives up, and the Wall Panels stages have no photograph fallback.

## V3 revisions (November 2026): the client marketing team's PDF

Source: `V.3 RTARIUM REVISIONS.pdf` (57 pages: twelve site-wide comments G1 to G12, then every copy and layout change by
navbar section). The owner's instructions on top of it: use the team's wording, do only the told changes, change no
images, keep the home page's flight through the mesh and the timeline of how the mesh is woven.

**Scroll, everywhere.** No snap and no hold on the home page (`src/lib/scroll.ts`): Lenis at `lerp 0.07`,
`wheelMultiplier 0.7`, so the wheel moves less and glides longer, and nothing is ever taken from the visitor.

**Site-wide comments, as built:**

| Comment | Here |
|---|---|
| G1 one anatomy format | The Six layers format (black studio box, numbered balloons on the layers' top edges, read-out top left, arrows top right, track along the foot) on Wall Panels too |
| G2 skip | `StepBar` has a Skip button that goes to the end of its section; its steps stay clickable |
| G3, G4 problems in one scroll, no red | Unitized `Flaws` and the warehouse and semiconductor `FailStage`: one screen, a list that plays through by itself (`usePlay`) and can be clicked; the failure scenes alert in yellow or warm white, no red anywhere |
| G5 cut text | `.word` masks have room for descenders and overhang, rising from 136 % so no glyph top peeks in |
| G6 title weight | `--t-title`, `--t-kind`, `--t-line`: the page's name leads each hero, its line a step down |
| G7 no sibling links | Heroes of the sub-pages carry no links to their sisters (they stay at the page's end) |
| G8 instructor voice | Process steps take the team's imperative copy |
| G9 no way back | Every "Back to the ..." link is gone |
| G10 view all details | Home's Tech Space is a summary, a data sheet to download (`public/rtarium-data-sheet.pdf`, printed from `content/technical.ts`) and a "View all details" sheet; Wall Panels' tables keep theirs |
| G11 left to right | `Lineage`, `Layer` and the statements on the left read left to right |
| G12 uniform statements | Flooring's and Wall Panels' statements use the home page's (`Say`, on black) |

**Structure changes:** Home's "Concrete, better than ever." is gone (its screen stays empty, for the mesh's move); "What
it replaces" is a table at a glance (`.ledger`); the Façade story's rows are an index, nothing struck; Rainscreen's,
Data & AI Centres' and Semiconductor's comparisons are one table (`facade/Compare.tsx`); Stud Frame loses its white
boxes and "Made in the factory"; Flooring's landing loses its links in the hero; the warehouse's Frame to floor plays
from one scroll (`usePlay`), the only one of the three that was told to.

**Wall Panels:** the story's 3D stands still at the moment that says it, with fixed words (`FactScenes`: `useClock` holds);
the magnet's band and the fire's heat are yellow and amber, no red; "Fire-rated: 4 hours" is said once. The hero says
100 mm, not the PDF's 80 mm (owner: the panel's layers add up to 100). The panels (`Panels.tsx`) keep the Six layers
format, table on the left, studio box on the right, but the PDF's single static screen hid the second panel, so on the
owner's word they are two bursts, one after the other, on a short pinned run (3.4 screens): the solid panel stands
whole, opens and rests; it closes, divides, takes its core, joins and opens as the SIP panel, which rests. At each rest
a row shows its part on the model. A bar under both names the two panels from the start and takes the page to either.

**No red, in the 3D too:** the Unitized firestop band is graphite; the warehouse's failure scenes alert in yellow, the
semiconductor's in warm white; the magnet's band and the wall's heat are yellow and amber.

**Kept against the letter of the PDF, on the owner's word:** the timeline (p. 10 said remove), the steel fibre image
(p. 17 said replace), 100 mm in the Wall Panels hero (p. 49 said 80), and a short run for the two panels (pp. 54 and 55
said static).

**Checked:** every page's flow at 1270 × 713 against the PDF, the key screens at 1440 × 900 and 1920 × 1080, reduced
motion, no console errors on any of the ten routes, `tsc` and the production build. The phone layout was left out of this
round on the owner's word: a first look found the larger titles touching the 3D on the Unitized, Rainscreen, Data & AI
Centres and Wall Panels heroes, the models were moved down on phones for that, and the result has not been seen.

## Owner's round after V3 (11 November 2026): the openings placed alike, the Wall Panels bursts

**Every opening but Home's** (the Façade and Flooring overviews, their six system and application pages, Wall Panels)
puts its model where the owner's reference image (an AI render of the Façade opening) puts its panel: the middle of the
model's box 0.657 of the way across the screen and 0.549 down, its height 0.477 of the screen's; a long, low model
(Stud Frame's cornice, Flooring's sample, Wall Panels' panel) no wider than 0.34 of the screen; the three application
floors, with their racks and tools drawn on them, a little taller, 0.52 (owner: "it has height", so a little larger than
the reference, but smaller than before). Only the desktop shots moved (distance and the point of the screen the target
is set on); poses, angles and the phone's shots are unchanged. Measured in the page by projecting each model, checked
within 0.001 at 1270 × 713, 1440 × 900 and 1920 × 1080. Wall Panels' camera, going in on the far end, keeps the panel in
the same place and height.

**The models turn slowly:** 14° either side and back, once in 26 s, eased in as the page opens (`HERO_TURN`,
`ScrubRig`'s `turn`); its clock runs only while the opening is seen, so it never jumps when the visitor comes back. A turn
back and forth rather than all the way round: a full turn would show the panels' backs and take the RTARIUM labels off
the parts they name. Wall Panels' opening does not turn (owner: it has its own animation).

**Wall Panels' bursts** (`Panels.tsx`), both panels: each section comes in with the panel whole, then the panel opens on
its own clock, slowly (the solid panel 2.4 s; the SIP panel 4.6 s, first dividing, taking its core and joining), never
with the page's glide. Two stops: opened, then, one scroll on, closed up whole; the next scroll goes on; back up, the
same the other way (whole, opened, the section before). No part-by-part scrolling and no arrows: a part picked on the
bar, or by its number on the model, is seen alone, the rest faded back, and its words come up on the left; picked again,
every part is seen. The numbers stand in a row over the layers (each layer's at its top edge) and a row under them (what
is cast in a layer), in order, each over or under its point, with fine straight leaders, never on a layer; one picked
shows its number alone. The three figure boxes are gone (every figure is in the sheet) and the button reads "View all
technical details"; with them went their styles, which had been boxing the sheet's own dimension rows.

**The bursts' frame rate (same day):** the RTARIUM mesh in the burst was the homepage's yarn model, 45,000 cells a sheet
(12 million triangles a frame, 25 million in the SIP panel), and it stuttered as the panels opened. It is now drawn from one
period of the same model, drawn into a texture as it is seen from the camera, lit by the scene, and taken four samples a
pixel as the canvas's multisampling took the model's (`RtariumSheet` in `walls/three/Panel.tsx`): measured against the model
in the same view, the same colour and grain within a few per cent, and 60 frames a second. With it: the scenes' reflections
are no longer made over each time a section draws itself again (`Lights` memoised), what is hidden at first is compiled with
the rest (`Warm`), the burst's canvas is never drawn at fewer pixels while it moves (`Stage3D` `sharp`), and the page no longer
leaves a burst until its panel has closed (or, going back, opened): `data-busy` and the steps' `hold`.
A part picked while the burst stood still was not drawn until something else moved (the canvas draws only when asked):
it now asks, so the part lights and its number comes up at once, every time. The black statement screens (`Say`) hold the
page, the same way, until their words have arrived (0.2 s, then 95 ms a word, 0.62 s each).

## Wall Panels becomes Insulated Curtain Walls (20 December 2026)

Source: the client's two PDFs of 20 December 2026, "Changes to the WALL PANELS page" (copy, six sections, page meta) and
"Insulated Wall Panel - Curtain Wall - Data Sheet" (figures). Branch `rtarium-corrections`. The menu label, the address
(`/wall-panels`) and the enquiry form's "Wall Panels" stay: the page still covers the solid panels, and the ad platforms'
area name is built on it.

| Section | Here |
|---|---|
| Opening | `Hero`, `HeroPanel insulated`: the insulated panel alone, its decorative face to the front, its layers standing off each other and closing |
| 1 A smarter approach | `Answers` with `three/CurtainScene`: the hub's last panels lifted in, fixed from behind, then through the wall to the concrete inside and the four icons. The old six slides and the story's three blocks are gone |
| 2 The concrete muscle | `Muscle`, `three/TestsTrio`: the three tests, each shown as it is made |
| 3 3-in-1 | `Say`, `Panels which={100}` as three layers (it turns about for its inner face), `Performance` |
| 4 Factory precision | `Precision`, `three/CaliperScene`: 100.0 mm |
| 5 Solid wall panels | `Partitions`, then `Panels which={30}` |
| 6 Built with insulated curtain walls | `Streams`: two tiles. The hub (6 m) and the steel portal (5.4 m eaves) clad in insulated panels one high, fixed back to the frame's beams; affordable housing retired, its address redirected (`RETIRED` in `scripts/seo-pages.mjs`) |

**Owner's decisions (20 December 2026):** the impact results are held until there is a laboratory report on the RTARIUM
panel (`Test.result` in `walls/content.ts` is where they go); the panel is 100 mm; the exploded views stay; the scene is
live 3D.

**To confirm with the client** (shown under `?review`): the R-value, STC or Rw, the fire class, the anchor figures and the
weight for this panel, 6 m and the width, the solid panel's fire and sound. **Stand-ins:** the fluted finish
(`three/finish.ts`) and the bracket in the scene.

## The brochures' models and figures (21 December 2026)

Source: the RTARIUM brochures (detailed, 28 pages, and lean, 18 pages, FINAL, December 2026), with the two PDFs of
20 December. Branch `Changes`, built on `rtarium-corrections` with `main` merged in.

**Owner's decisions (21 December 2026):** the brochure's figures throughout where they and the data sheet differ: panels
up to 5.8 m long and 1.2 m wide, in 50, 75 or 100 mm, about 66–67 kg/m² (the thermal, sound, fire and anchor figures stay
the data sheet's, for the 100 mm panel); the impact results stay held; two case studies, as before.

| What | Here |
|---|---|
| Figures | `walls/content.ts` (PAIRED, PERFORMANCE, PRECISION, SIZES), `scripts/seo-pages.mjs`; in 3D, panels 1.2 m wide (`buildings.ts`: PANEL_W) and the hub's walls 5.8 m |
| Plain or decorative (brochure "Wall panels"; made again on 21 December, below) | `Finishes`, built from `three/brochure.ts` (two 15 mm skins, a cream core, the fluted face modelled: 50 mm rib, 8 mm proud) |
| The fluted face, modelled | the opening's panel (`HeroPanel`) and the 3-in-1 outer layer (`PanelPiece`); buildings seen whole keep the shader, at the same rib |
| Flushed mounting (brochure "Slim insulated walls") | `three/CurtainScene`: galvanised Z purlins all round, stainless L-brackets on their top flange, an M8 cap screw from behind into the cast-in ferrule |
| 50, 75 or 100 mm; 5.8 × 1.2 m beside a person | `Sizes`, `three/SizesScene`, its scale drawn in SVG |
| Cast in, lift, bolt from behind (brochure "Fixed from behind") | `Fixing`, `three/FixingTrio`: one canvas over three yellow discs |

Where there is no 3D, the three new sections show stills (`public/img/walls/sizes.webp`, `fixing.webp`),
made with `scripts/still-record.mjs` (Edge's own WebP; no ffmpeg).

**Still to do:** the fallback films recorded before this round (`public/video/fallback/wp-*`, and the stills
`public/img/walls/streams/*.webp`) show the 600 mm panels, the 6 m hub and the old bracket. They are recorded with
`scripts/film-record.mjs`, which needs ffmpeg, not installed on the machine this round was made on.

## The building out of the panel, the comforts, the tests, the finishes (21 and 22 December 2026)

Owner's review of the page, with screenshots. Branch `Changes`.

| Asked | Here |
|---|---|
| The opening's panel upright, its middle layer like concrete | `Hero`, `three/StandingPanel` (a phone's); a wide screen's is the building's own first panel |
| The next section's building to grow out of it, stitched to it; and to look real | `Opening`: one pinned stage under the opening and the approach; `three/CurtainScene` (`open`, the growth's clock), `three/Grown` (each part's way in), `three/hubSite` (coping, docks, roof, lorry, slab), `three/finish.ts` `wallSkin` (joints, tone by panel, weathering) |
| Heat, sound, fire and load told as the Façade's "1 steel bar, 2 GFRC", all in the first's colours, all as quiet as its hot and cool air | `Comforts` on `Lineage` (`steady`), `three/ComfortScene`: streams of light along fine lines |
| The impact tests as the Stud Frame's "Built to breathe with the heat" | `Muscle` on `facade/Listings` (the Stud Frame's own section, now shared), `three/TestScene`, its move played by the scroll. No result is drawn |
| Plain or decorative as Home's three elements, with buttons | `Finishes`, `three/FinishStack` |

**Canvases.** A phone's browser keeps eight live 3D contexts, a computer's sixteen. A story's boxes are let go once far
behind (`Stage3D release`). On a phone the page has eight: the tests are drawn in lines, `Sizes` and `Fixing` are pictures.

**With no 3D** the new sections show pictures (`public/img/walls/approach-*`, `comfort-*`, `test-*`, `finish-*`,
`panel-upright`). The films `wp-hero*`, `wp-answers*` and `wp-tests-wide` are no longer used; the other `wp-` films still show
the panels as they were before this round (they need ffmpeg to record again).

## The Wall Panels page, reviewed again (22 December 2026, evening)

Owner's nine points. Branch `Changes`.

| Asked | Here |
|---|---|
| The building in a box | `Opening`/`.wp-box`: closes round it as it grows out of the panel; `CurtainScene` is cropped to it (`boxAt`), its whole yard inside (`BOXED`) |
| The shelves inside, picture and words, gone | `ANSWERS` is two steps; the way through the wall and the inner face are out of `CurtainScene` |
| Hot, cool and fire as the Stud Frame's breeze, in their own colours | `ComfortScene`: `Air` (fine straight streaks) |
| Sound as blue convex lines passing | `ComfortScene`: `Sound` |
| The load, minimal | `ComfortScene`: `Load`, one weight on one bolt in its ferrule |
| The impacts in "Where the screed fails" layout | `Muscle` on `FailGrid` (flooring/FailCards); a phone keeps its held screen in that style |
| The two finishes as just the panel | `three/FinishPanel` (was `FinishStack`) |
| Removed | Performance at a glance, Factory precision, Fixed from behind, Solid wall panels (both screens). The data-sheet figures stay in the technical sheet and the four comforts |

The stills for no 3D were taken again. No longer used: the films `wp-precision*`, `wp-panel30*`, `wp-answers*`.

## The brochure's panel, and on site in line (23 December 2026)

Owner's review, with five reference pictures. Branch `Changes`.

| Asked | Here |
|---|---|
| The brochure's panel in the opening and wherever a panel is shown | `three/Upright`, `three/kit.ts` (`tex/cast.webp`, a grey cast concrete, vertical ribs and a cream core): the opening, the site, the comforts, the finishes, the tests, the 3-in-1 panel, the case studies' buildings, Home's card |
| The second section as the Stud Frame's "On site", its animations stitched, a wireframe building, on white | `Site`, `three/SiteScene`, `three/site.ts`: six steps on the page's warm white. On a wide screen one pinned stage (`Opening`) carries the opening's panel into the first step: it closes, and is the one the crane lifts |
| Hot and cool air, sound, fire and load redrawn | `ComfortScene`; drawn again in the second review below |
| Plain or decorative with the reference's panels | `three/FinishPanel`: the two side by side, the one chosen forward and lit |
| Removed | "Slim insulated walls" (`Sizes`, `three/SizesScene`), and what the section before `Site` was made of: `Answers`, `three/CurtainScene`, `three/Grown`, `three/hubSite`, with their pictures and films (`approach-*`, `answer-step-*`, `wp-answers*`) |

The stills for no 3D, Home's card film and the `wp-` films still in use were recorded again.

### Second review, the same day

| Asked | Here |
|---|---|
| The second section's building simpler, as the reference photograph | `three/site.ts`: one low, long hall, 18 by 7.2 m, of plain 5.8 m panels from kerb to coping, dark sealed joints, a louvre high on a few, one grey door with a lamp; its middle bay ribbed. A light steel frame in line first. The opening's panel grows to 5.8 m as it goes over to it |
| Hot and cool air as soft, thin lines | `ComfortScene` (`Strokes`): fine warm lines drift to the outer face, turn up it and fade; cool ones go round the room and stay in it |
| A speaker as the sound's source | The speaker symbol at the left; fine waves leave it, are sent back faint, and hardly pass |
| The fire from a shorted wire | A broken cable: current runs to the break, it arcs and sparks, and the fire starts there as the page scrolls |
| These sections in the Stud Frame's layout | `Comforts` now uses `facade/Listings` (`Listing.labels` is new: words on a listing's 3D). A phone: `ListingScreen` with `ComfortDrawings`, in line, so the page stays within a phone's canvases |
| The statement screens as text that flows in | `components/Say`: the words come in each time the screen is come to, once it is mostly in view, the small line above them too |
| The footer | `shell.css`, every page's: the name is the full width at any window size, and on a laptop's height the footer is one screen, so the header no longer covers its headline |
| Sections arriving without a pause | `three/Asleep`: on a wide screen a scene is drawn only within a screen or so of its section, each frame sent to the graphics card at once. The finishes used to stop the page for some 0.9 s as they arrived, and no longer do; the longest left on a whole walk of the page is about 0.2 s. `Listings` rests while it is off the screen |
| No 3D, on a wide screen | The building's six steps are pictures now (`site-wide-*`), changing with the bar |
| Plain or decorative: one panel, changing from the bottom | `FinishPanel` is one panel now. Its ribs rise out of the smooth concrete from its foot to its head, or sink back the same way (`three/grow.ts`: the relief itself grows, with its shade and its shadow); changed back half way, it goes back down. With no 3D, the two stills change over the same way |

`comfort-*`, `site-*` stills taken again. Data sheet figures and copy unchanged.
