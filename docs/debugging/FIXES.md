# Fixes log

Every fix made while debugging the site, newest page pair last. One line per fix: what a visitor saw, what was done, and
the file it is in. What is still open, and what turned out not to be a bug, is in [CHECKLIST.md](CHECKLIST.md).

**So far: 69 fixes, every page done.** Branch `debugging`, merged to `main` on 1 January 2027.

## 1. Home and Façade & Cladding (24 Dec 2026)

| # | Page | Section | Layout | What was wrong | What was done | File |
|---|---|---|---|---|---|---|
| 1 | Home | About, Material | Desktop, tablet sideways | "Skip" stood on the mesh and could not be read | It stands on the step bar's own ground | `src/styles/shell.css` |
| 2 | Home | About, In concrete | Desktop | The three notes were up to a pixel out of line | Placed from the exact point, so their edges match | `src/three/StageScene.tsx` |
| 3 | Home | Innovation, 1 | Large desktop | "Three-Dimensional" broke at its hyphen | Its column is wide enough for one line | `src/styles/story.css` |
| 4 | Home | About, going back up | Phone | A swipe up from just under About's top slid the page back down | Up to 60 px under it counts as at the top, so the swipe goes on into the opening | `src/sections/Hero.tsx` |
| 5 | Façade & Cladding * | Three systems | Desktop, tablet sideways | The first number and name stood 28 px higher than the others | The columns share their rows, so everything stays level | `src/facade/overview.css` |
| 6 | Home, Façade * | Closing cards | Phone, tablet upright | The dashes under the cards were unevenly spaced | Each takes its line and the same gap | `src/facade/unitized/more-cards.css` |
| 7 | Home, Façade * | Closing cards | Phone, tablet upright | A card with a short name had its number a line lower than the next | Every name takes the room of the longest | `src/lib/levelNames.ts` (new), `WaysCards.tsx`, `Applications.tsx` |
| 8 | Home, Façade * | Closing cards | Tablet upright | The models were cut off at the top or foot | The card is no wider than its picture allows | `src/facade/unitized/more-cards.css` |
| 9 | Every page * | Footer | Phone | "reserved." stood alone on the last line | "All rights reserved." moves down whole | `src/components/Footer.tsx`, `src/styles/mobile.css` |
| 10 | Façade & Cladding * | What RTARIUM replaces | Phone, reduced motion | The cards were too short for their words | With reduced motion, changes now apply at once, so sizes are read correctly | `src/styles/base.css` |
| 11 | Advanced Flooring | Leaving the page | All | An error each time the page was left | Its clean-up skips what is not a material | `src/flooring/three/floor.ts` |
| 12 | Every page with 3D * | Leaving the page | All | An error when a page was left while its 3D was loading | A safe way to prepare the 3D, which can be left at any time | `src/three/compile.ts` (new), `Stage3D.tsx`, `StageScene.tsx`, `HeroWall.tsx`, `HeroCornice.tsx` |

\* A shared part: other pages get the fix too.

## 2. Unitized Façade and Rainscreen (24 Dec 2026)

| # | Page | Section | Layout | What was wrong | What was done | File |
|---|---|---|---|---|---|---|
| 13 | Unitized Façade | Six layers, 6 | Desktop | The "20 mm" note lay over the gasket's number 4 | The note stands lower, clear of it | `src/facade/unitized/Layers.tsx` |
| 14 | Unitized Façade | Six layers, closed | Desktop | The finished unit stood behind the box's words and "Skip" | It stands a little further off and lower | `src/facade/three/unit/BurstUnit.tsx` |
| 15 | Unitized Façade | Six layers | Tablet sideways | The lines over the layers' names ran through "Scroll or use the arrows" | The hint always stands above them | `src/facade/unitized/Layers.tsx`, `src/facade/unitized.css` |
| 16 | Unitized Façade, Rainscreen * | Step by step scenes | Tablet upright | The drawing's lines ran through "Skip to the end" | It stands on the section's own ground | `src/facade/unitized/step-floor.css` |
| 17 | Unitized Façade | Six layers, The RTARIUM Solution | Phone, tablet upright | Both stood 4 px further in than the rest of the page | They stand on the page's margin | `src/facade/unitized/stations.css` |
| 18 | Rainscreen | RTARIUM bridges the gap, 2 | Desktop | The notes "RTARIUM" and "12 mm" were 6 px out of line | They share one left edge | `src/facade/three/Stage3D.tsx`, `src/facade/rainscreen/Bridge.tsx` |
| 19 | Rainscreen | RTARIUM bridges the gap, 2 | Tablet sideways, laptop | The panel reached the section's heading | The view stands further off on squarer screens | `src/facade/three/rain/BridgeScene.tsx` |
| 20 | Rainscreen * | Every material has its trade-offs | Phone | "Length to weight ratio" ran up to its icon | The icon stands a little higher | `src/styles/minimal.css` |
| 21 | Rainscreen | Weather-resistance barrier | Tablet sideways | A dotted line of the words behind showed between the rows | Each row is a whole number of pixels tall | `src/facade/rainscreen.css` |
| 22 | Every page with a step bar * | Step by step scenes | Tablet sideways | One swipe jumped past all the steps, though the bar says "Scroll to play it step by step" | A swipe plays one step | `src/lib/scroll.ts` |
| 23 | Unitized Façade, Rainscreen * | Step by step scenes | Small phone | A long step name, and the count beside it, ran off the right edge | The name takes its own line | `src/facade/unitized/step-floor.css` |
| 24 | Rainscreen | Opening | Short phones | The wall touched the line of words above it | It stands a little lower on short phones | `src/facade/three/ScrubRig.tsx`, `src/facade/rainscreen/Hero.tsx` |
| 25 | Unitized Façade * | Six layers, 6 | Desktop | The page paused for a quarter of a second as the thin panel arrived, every time | The mesh in it is made ready as it loads, not when it is first seen | `src/facade/three/MeshInset.tsx`, `src/three/compile.ts` |

\* A shared part: other pages get the fix too.

## 3. Stud Frame and Advanced Flooring (24 Dec 2026)

Advanced Flooring needed no fix of its own: every step, link and layout with 3D worked. What is left there is a question of
pictures (CHECKLIST.md, 13 and 14).

| # | Page | Section | Layout | What was wrong | What was done | File |
|---|---|---|---|---|---|---|
| 26 | Stud Frame | Opening | Desktop, phone | The model's shadow lay under "Scroll to explore" for the first seconds, and ran off a phone's right edge | The sun stands higher, so the shadow ends short of the words, and it is lighter while the view leans in | `src/facade/three/stud/HeroCornice.tsx` |
| 27 | Stud Frame, Rainscreen * | On site, From structure to façade | Desktop, tablet sideways | The drawing's lines ran through "Skip" | It stands on the step bar's own ground | `src/styles/shell.css` |
| 28 | Every page with 3D * | Step by step scenes | All | Parts that start out see-through were left out as the page was made ready, so three of them were made in the middle of a scroll | They are made ready behind the loading screen with the rest | `src/facade/three/Stage3D.tsx` |
| 29 | Stud Frame | Expands in the heat, Cools at night | Tablet upright, small phone | The steel frame was cut off in a straight line and the number "02" or "03" stood on it | The close view is a little smaller and higher on short windows; other phones keep theirs | `src/facade/three/stud/ComponentScenes.tsx` |

\* A shared part: other pages get the fix too.

## 4. Data & AI Centres and Automated Warehouse (24 Dec 2026)

| # | Page | Section | Layout | What was wrong | What was done | File |
|---|---|---|---|---|---|---|
| 30 | Data & AI Centres, Automated Warehouse, Rainscreen, Stud Frame, Advanced Flooring, Semiconductor Plant * | Every step by step build | Desktop, tablet sideways | Some turns of the wheel stopped between two steps, on a screen with no words or blurred ones, and some steps' notes never showed by scrolling | A turn that would stop between two steps now rests where the nearer step's words are | `src/lib/scroll.ts`, `src/facade/pageSteps.ts` and each build |
| 31 | Automated Warehouse | How RTARIUM holds, 1 | All | The anchors were set only after the step had ended, so pressing step 1 never showed them and a phone's note pointed at a bare slab | They are set within the step, and the note comes up with them | `src/flooring/warehouse/three/SolveScene.tsx`, `src/flooring/warehouse/Solution.tsx` |
| 32 | Automated Warehouse | How RTARIUM holds, 3 | Desktop | Pressing the step stopped with the film closing, the pump fading and the notes gone | It stops a little earlier, with all of them up | `src/flooring/warehouse/Solution.tsx` |
| 33 | Automated Warehouse, Data & AI Centres | How RTARIUM holds, Built up from the slab | Desktop, tablet sideways | Some notes' ground bit a piece out of the slab's edge | The notes stand clear of the slab, on a large screen too | `src/flooring/warehouse/Solution.tsx`, `src/flooring/data/Build.tsx` |
| 34 | Every page with a step bar * | Step bar | Tablet sideways | Long step names were cut with "…" | Less space round the names, and three lines on the narrowest | `src/styles/stepbar.css` |
| 35 | Every page with the falling words * | Statement | Phone, tablet upright | A swipe that began on a fallen word dragged the word, and the page did not move | An up or down swipe on a word now moves the page | `src/components/FallingText.css` |
| 36 | Automated Warehouse, Semiconductor Plant * | Where the screed fails | Phone, tablet upright | Between two reasons the last one's name and note stayed up over the next one's picture, the note pointing at nothing | The name changes with the picture, and a note is up only while its own picture is | `src/flooring/FailCards.tsx` |
| 37 | Automated Warehouse | How RTARIUM holds, 7 | Laptop, tablet sideways | A dark grey patch in the middle of the long floor: the sample slab showed through it | The slab goes once the floor has covered it | `src/flooring/warehouse/three/SolveScene.tsx` |
| 38 | Automated Warehouse | How RTARIUM holds, 2 and 3 | Phone | "RTARIUM, 10 mm" lay over its own point and line. In 3 the slab was cut off by the foot of its card | The words stand under the block, and step 3's picture is a little smaller | `src/flooring/warehouse/Solution.tsx` |
| 39 | Automated Warehouse | Where the screed fails, 4 | Phone, tablet | "Micro-cracks" covered the slab's front corner | It stands beside the slab, further out on a tablet, where the slab is larger | `src/flooring/pages/AutomatedWarehouse.tsx`, `src/flooring/FailCards.tsx` |
| 40 | Every page with 3D notes * | From floor to facility, 1 | Phone | The end of a note's line showed as a dot after its words | The line stops at the words | `src/facade/three/Stage3D.tsx` |
| 41 | Data & AI Centres | Three problems, 1 | Phone, tablet upright | Two sentences ran together: "20 mm instead of 50 Up to 60% less…" | A full stop between them | `src/flooring/data/Problems.tsx` |

\* A shared part: other pages get the fix too.

## 5. Semiconductor Plant and Insulated Curtain Walls (24 Dec 2026)

| # | Page | Section | Layout | What was wrong | What was done | File |
|---|---|---|---|---|---|---|
| 42 | Semiconductor Plant | How yield is maintained, 2, 6 and 7 | Desktop, laptop, tablet sideways | Some notes' ground bit a piece out of the slab's feet, and in 2 one note's line ran across the laser's point | The notes stand clear of the slab, and as much further out on a larger screen as the slab is larger | `src/flooring/pages/SemiconductorPlant.tsx`, `src/flooring/semi/Stage.tsx` |
| 43 | Semiconductor Plant | How yield is maintained, 4 | Desktop, tablet sideways | The pump was half gone when the step came to rest, its note pointing at nothing | It stays whole until the step is left | `src/flooring/semi/three/BuildScene.tsx` |
| 44 | Semiconductor Plant | How yield is maintained, 3 and 5 | Laptop, tablet sideways | The round close view ran up to the screen's edge, or was cut off by it | It ends where the step bar ends; the slab stands a little further left there | `src/flooring/semi/three/BuildScene.tsx` |
| 45 | Semiconductor Plant | How yield is maintained, 4 | Laptop | The "On site" film touched the step bar | Its text keeps to three lines, so the film ends clear of the bar | `src/flooring/semi.css` |
| 46 | Semiconductor Plant | Where yield is lost, 4 | Phone, tablet upright | "Pumps, chillers, air handlers" lay over the corner of the topping | It stands under the plant | `src/flooring/pages/SemiconductorPlant.tsx` |
| 47 | Insulated Curtain Walls | Opening | Small phone, tablet upright | The panel ran up into the introduction, the words printed over it | It stands lower and a little smaller on short screens; other phones keep theirs | `src/walls/Hero.tsx`, `src/facade/three/ScrubRig.tsx` |
| 48 | Insulated Curtain Walls | Technical details, the drawings | All | "200" and "800" were printed over the key, "70 mm EPS / SPS" ran over the next column, and a line went through "20" | Each has its own room | `src/walls/Diagrams.tsx` |
| 49 | Insulated Curtain Walls | Frame structure, case study | All | "3.45 m" stood on the drawing's edge and "Slab" was larger than its slab | The drawing has room for the first, and the second stands under the slab | `src/walls/Diagrams.tsx` |
| 50 | Insulated Curtain Walls | Industrial building, Frame structure, case study | Desktop | The boxes side by side ended at different heights | They end on one line | `src/walls/walls.css` |
| 51 | Insulated Curtain Walls | Industrial building, Frame structure, built | Desktop | "m²" touched the line beside it | The three figures share the width by their length | `src/walls/walls.css` |
| 52 | Insulated Curtain Walls | Industrial building, Frame structure, 1 to 3 | Desktop, tablet sideways | A step's name turned grey on black when it was picked | It stays white | `src/walls/Streams.tsx` |
| 53 | Insulated Curtain Walls | Industrial building, 2 | Desktop, tablet sideways | The close view was cut off in a straight line with no frame round it | The frame of the first step comes back for it, and the drawing ends exactly on it | `src/walls/Streams.tsx`, `src/walls/three/StreamScene.tsx` |
| 54 | Insulated Curtain Walls | Industrial building, Frame structure, 1 and 2 | Phone, tablet upright | The close view ended a few pixels short of the screen's sides | It runs to the sides | `src/walls/three/StreamScene.tsx`, `src/walls/Streams.tsx` |
| 55 | Insulated Curtain Walls | The other system | Phone, tablet upright | A slider mark under a single card, which did nothing | No mark when there is one card | `src/facade/WaysCards.tsx` |
| 56 | Semiconductor Plant * | How yield is maintained, the step bar | Tablet sideways | Step 6's name was cut: "Grind the surface to a…" | It takes a third line, as on the smaller tablets | `src/styles/stepbar.css` |
| 57 | Insulated Curtain Walls * | Industrial building, Frame structure, opened by their own address | Desktop, tablet sideways | The build began behind the loading screen, so its first step was never seen | It waits until the loading screen lifts. Every section that plays by itself follows this | `src/facade/progress.ts` |
| 58 | Insulated Curtain Walls | The same two addresses | Desktop, tablet sideways | On this test copy only, the page stayed at its top instead of going to the building. The published site was not affected | It goes there in both | `src/walls/Streams.tsx` |

\* A shared part: other pages get the fix too.

## 6. Contact and Privacy, and what every page shares (24 Dec 2026)

| # | Page | Section | Layout | What was wrong | What was done | File |
|---|---|---|---|---|---|---|
| 59 | Contact, Privacy * | Footer: About RTARIUM, Innovation, Tech Space | Desktop | The links opened Home and stayed at its top instead of going to the chapter | They land on it. The scroll reads the new page's height before it sets off | `src/lib/scroll.ts` |
| 60 | Every page | Menu, the lists under Façade & Cladding and Advanced Flooring | Desktop, keyboard | Escape did not close the list | It closes, and the keyboard is back on the menu's word | `src/components/Nav.tsx` |
| 61 | Every page | Menu, open | Tablet sideways | The word CLOSE was cut at its end, and the cross had a third line through its middle | The whole word, and a plain cross | `src/styles/nav.css` |
| 62 | Contact | The form's foot | Desktop, tablet sideways | The menu's ground turned yellow while it still stood on the white form | It turns yellow when the yellow footer is under it | `src/pages/Planned.tsx` |
| 63 | Privacy, Page not found | Footer | Short laptop screen | The menu kept a white ground over the yellow footer | The same rule as Contact's | `src/pages/Planned.tsx`, `src/pages/Privacy.tsx`, `src/components/Nav.tsx` |
| 64 | Contact | Photograph and form | Desktop, 1201 to 1400 px wide | The menu's white ground stuck out over the dark photograph | The form's half is as wide as the menu needs | `src/styles/pages.css` |
| 65 | Contact | Form, steps 2 and 3 | All | Back and Next stood one above the other, both at full width | They share a line, Back the smaller | `src/styles/pages.css` |
| 66 | Contact | Form | All | After Next, the field to correct, the next step's first line or the final Thank you could open behind the header | It is brought out just below the header | `src/pages/ContactForm.tsx` |
| 67 | Every page | Cookie notice | Keyboard | After closing it, the keyboard lost its place on the page | It returns to the button that opened the notice | `src/components/Consent.tsx` |
| 68 | Every page | Text | All | A number could be parted from its unit at a line's end: "20 / mm" | Numbers and units stay together in the text. The words themselves are unchanged | The text files of each page |
| 69 | Façade & Cladding | Leaving the page | All | An error, which no visitor sees, when the page was left while it was still scrolling | It stops reading its sections once they are gone | `src/facade/pages/Overview.tsx` |

\* A shared part: other pages get the fix too.
