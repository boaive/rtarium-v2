---
name: page-debug
description: The RTARIUM site's page-by-page debugging process. Use whenever the user asks to debug, check or test a page, a section or an interaction of this site, to look for misalignments, page breaks or odd behaviour, to continue the debugging checklist, or says "next page", "next two pages" or "continue debugging".
---

# Page debugging

Two pages at a time. Inside a page, section by section. Inside a section, interaction by interaction. Only when a page's
sections are all done is it tested, and fixed, on every layout. The tracker is `docs/debugging/CHECKLIST.md`: read it
first, work from its first unticked line, and tick lines as they are done, never in advance.

## The flow

1. **Pick up.** Open the checklist. Take the pair marked "now". Make sure the site is running from this folder (port 5182;
   `curl -s localhost:5182/src/main.tsx | grep debugging` must find it, the main folder's older code also answers on 5180).
2. **Walk the page** on the owner's screen: `node .claude/skills/page-debug/tools/walk.mjs <page> owner`. Look at every
   contact sheet yourself. The printed list is only a set of hints: the eye decides.
3. **Section by section**, in the page's order: alignment, spacing, cut or covered words, type, colour on its ground, the
   3D in its room, the way in and the way out, scrolling back up.
4. **Interaction by interaction**: press, hover, tab to and type in everything the checklist lists for the section, with
   real mouse and touch events (`tools/browser.mjs`). Check what it does, that it can be undone, and what happens when it
   is pressed twice, fast, or mid-animation.
5. **Fix.** One cause at a time, in the source, the smallest change that cures it. Then walk that section again.
6. **Page complete: all layouts.** `owner`, `laptop`, `wide`, `phone`, `small`, `tablet`, `tabletwide`; then `--fallback`
   (no 3D) and `--reduced` (reduced motion) on `owner` and `phone`. Fix, and walk the layouts the fix can touch again.
7. **Close.** `npx tsc -b --noEmit`, tick the checklist, write each fix in `docs/debugging/FIXES.md` (what was
   wrong, what was done, which file; its count at the top) and each open question or non-bug in the checklist, and show the
   user before and after. Then the next page of the pair; the next pair only when the user says so.

## Fix it, or ask

- **Fix without asking**: something is broken or plainly unintended. Words cut, covered or unreadable, items that should
  share an edge and do not, a control that does nothing or cannot be reached, a jump, a stall, an error.
- **Ask first**: anything that changes wording, images, colours, the order of things, the pace of a motion, or a layout that
  works but could be nicer. List these for the user; do not restyle. Never cut Home's flight or the woven timeline.
- A shared component (footer, menu, `More`, `StepBar`, `Stage3D`) changes every page: say so, and walk one other page
  that uses it.
- Follow `CLAUDE.md`'s phone rules in every fix: only the browser moves a phone's page; nothing first happens mid-swipe.

## Tools (`tools/`)

| File | Use |
|---|---|
| `walk.mjs <page> <layouts>` | Scrolls the page as a visitor, a notch or a swipe at a time. Screenshots, contact sheets, findings. `--back` also goes up, `--fallback`, `--reduced`, `--max=`, `--wait=` |
| `map.mjs <pages> [layout]` | Lists each page's sections and everything that can be pressed |
| `browser.mjs` | `open(layout)`: goto, wheel, swipe, click, tap, at, shot, checks. For a script that tries one interaction |
| `checks.js` | The checks run at each rest: overflow, cut, covered or crossing words, near-miss edges, dead or tiny controls, broken media |
| `sheet.py <folder>` | Contact sheets from a folder of shots |

Pages are named without a leading slash (`home`, `facade-cladding/rainscreen-cladding`). Set `OUT` to a scratch folder,
never inside the project. The cookie notice is answered "decline", so no analytics are sent; test the notice itself with
`open(layout, { consent: null })`.

## What has caught us out

- The in-app browser pane pauses animation when hidden. Judge 3D and scrolling only with these tools.
- Three browsers at once is the most this computer runs without the 3D stalling. Judge speed with one browser alone.
- A finding on one run only is often the 3D still building. Walk that section again before calling it a bug.
- A tablet held upright shows the phone's layout, enlarged (`index.html`). Held sideways it shows the computer's.
- With reduced motion a computer's page scrolls freely, not a screen a notch: walk it with `--notches=6 --wait=900`.
- Walk three layouts at once, each on its own, in the background. Home on a phone with `--back` takes about three minutes.
- A phone's folded card text reads as "covered" by the card's foot. It is folded away, not a bug.
- The owner's screen is 1270 × 713. Check it first; short and wide is where things collide.
- With no 3D, the films stand in for the scenes. They keep the camera they were recorded with, and their ground is a shade off
  the page's: a moved camera or a patch of ground behind words will not match them.
- A pause that comes back at the same spot in every run is something made the first time it is seen. Count what the page
  makes as it scrolls (programs linked, pictures sent to the graphics card), then make that ready with its scene.
- Before a script presses a link, wait until the link stands still and the loading screen has gone.
- In Git Bash, a page path starting with `/` is turned into a Windows path: set `MSYS_NO_PATHCONV=1`.
- On a phone, start some swipes on things that can be dragged (fallen words, card rows), not only on empty ground.
- Do not edit source while a walk runs: the page reloads under it and shows stalls that are not there.
- Notes are placed in fixed pixels while a picture grows with its screen: look at every note on a tablet and a wide screen.
- The site lowers its 3D's sharpness after a pause: that follows the pause, it is not the cause (tested with it switched off).
- A script's page path needs both slashes, and a test that finds nothing must fail, not report "clean".
- Pause on a step by step card stops it going on to the next step. The step it is on plays out: not a bug.
- A card in a phone's row that is not in front is off the screen: swipe to it before pressing it.
- Before fixing a page, look whether a newer version of it has been pushed on another branch (`git fetch`, then
  `git log --oneline HEAD..origin/wall-panels-v2`): the fault may be mended there already.
- Files are CRLF: use the Edit tool, or Python with `newline=''`. Never `sed -i`.
- A press at the foot of a tall screen can leave what comes next above the header. After each press, ask where the new
  first line stands, not only whether it is there.
- Go from page to page as well, short to tall: the scroll remembers the last page's height.
- The loading screen's time on the development site means nothing. Build, `npx vite preview --port 5190`, one browser.
- Walk 1366 × 650 too (`short`): there the footer passes under the menu.
