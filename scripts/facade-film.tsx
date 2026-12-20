// Development only (never in a build): the façade pages' scenes alone, each drawn a frame at a time on a clock of its own,
// to be recorded as the films a phone plays where it has no 3D (the fallback: src/facade/films.tsx), as Home's are
// (src/dev/FilmCard.tsx). Served by the dev server at /scripts/facade-film.html?scene=<scene>; recorded with Home's own
// recorder, which sets the window to the scene's size and reads each frame off the canvas, its ground painted under it:
//
//   GPU=1 node scripts/film-record.mjs "http://localhost:5180/scripts/facade-film.html?scene=<scene>" <master.mp4> \
//     --size <WxH> --dpr 2 --fps 24 --crf 8
//
// then encoded for phones (600 px wide, H.264, its first frame the poster): the commands are in src/facade/films.tsx.
//
// Scenes:
//   overview-hero   the Façade & Cladding opening, a phone's screen (--size 300x650): the panel settling and the
//                   concrete poured across the textile (OPEN s, as it plays as the page opens), then the camera's move
//                   down the opening's height of scroll, one shot a frame (SCRUB_FRAMES, each settled), the panel still
//   systems-<id>    a system's model in its card (More: MoreCards), the card's window (--size 300x406): risen and turned
//                   towards the visitor as the card in front is, then one whole sway (16 s) so the film loops seamlessly
//   unitized-hero   the Unitized opening, as overview-hero (--size 300x650): the unit settling and its cover drawn back
//                   off the cut (OPEN s), then its height of scroll
//   unitized-layers the six layers' card on a phone (Layers: LayersPhone, RunStations), the card's window (--size 300x236):
//                   all eight steps one after another, each played as the card's step clock plays it (stepClock.ts: eased
//                   from where the last left off over its time less its hold, then held), on one clock, so step k is its
//                   stretch of the film (StepFilm)
//   unitized-hang   slab to slab on a phone (Hang: HangLive on StepFloor), the whole screen (--size 300x650): its five
//                   steps as HangLive plays them, the last held on while the façade goes up and the crane goes
//   rainscreen-hero the Rainscreen opening, as the others (--size 300x650): the piece settling, its cut opening and the
//                   camera's lean in on RTARIUM and back (6 s), then its height of scroll
//   rainscreen-barrier-<n>  the barrier's point n (1..3) on a phone (ListingScreen), its box (--size 300x394): its one
//                   move, 48 frames from where it starts to where it has made it, on the section's black; the rain, the
//                   air and the wind held at one moment (the film is played by the scroll). The three are joined into
//                   one film, the points one after another (PointFilm)
//   rainscreen-install      the install's steps on a phone (Install: InstallLive on StepFloor), the whole screen
//                   (--size 300x650), as unitized-hang, each step at its own zoom
//   rainscreen-bridge       the bridge's answers' card on a phone (Bridge: BridgeLive on Stations), the card's window
//                   (--size 300x236), as unitized-layers, each answer at its own zoom
//   stud-hero       the Stud Frame opening, as rainscreen-hero (--size 300x650): its lean in on RTARIUM (6.5 s)
//   stud-components-<n>     the components' point n (1..3) on a phone (ListingScreen), as rainscreen-barrier-<n>, shadows on
//   stud-cast       the casting's steps' card on a phone (Cast: CastLive on Stations), as unitized-layers (--size 300x236)
//   stud-site       on site's steps on a phone (Site: SiteLive on StepFloor), the whole screen, as rainscreen-install
//   flooring-hero   the Advanced Flooring opening, as overview-hero (--size 300x650): the sample settling and the screed
//                   poured across RTARIUM (OPEN s), then its height of scroll
//   flooring-features       the core features' card on a phone (Features: FeaturesPhone, RunStations), the card's window
//                   (--size 300x236), as unitized-layers, each feature at its own zoom
//   flooring-<id>   an application's floor in its card (data/More: MoreCards), as systems-<id> (--size 300x406)
//   dc-hero         the Data & AI Centres opening, as overview-hero (--size 300x650): the piece settling and the rack
//                   drawn up from its feet (OPEN s), then its height of scroll
//   dc-build        the build's card on a phone (data/Build: RunStations), as flooring-features (--size 300x236)
//   dc-frame        floor to facility on a phone (data/FloorFrame: FrameStations on StepFloor), the whole screen
//                   (--size 300x650), as rainscreen-install, without shadows
//   aw-hero         the Automated Warehouse opening, as dc-hero (--size 300x650): the truck drawn up from its feet
//   aw-fail         where the screed fails on a phone (FailCards: FailScreen), the whole screen (--size 300x650): its
//                   whole run of scroll, 48 frames a reason, played as one point (PointFilm), the aisle running on with
//                   the frames
//   aw-solution     how RTARIUM holds on a phone (warehouse/Solution: RunStations), as dc-build (--size 300x236),
//                   each step at its own zoom
//   aw-frame        frame to floor on a phone (warehouse/FloorFrame: FrameStations), as dc-frame (--size 300x650)
//   sc-hero         the Semiconductor Plant opening, as dc-hero (--size 300x650): the process tool drawn up
//   sc-threat       where yield is lost on a phone (FailCards: FailScreen), as aw-fail (--size 300x650)
//   sc-build        how yield is maintained on a phone (semi/Stage: RunStations), as dc-build (--size 300x236)
//   sc-frame        floor to facility on a phone (semi/FloorFrame: FrameStations), as dc-frame (--size 300x650)
//   wp-hero         the Wall Panels opening (--size 300x650): the insulated panel held whole, through its height of scroll
//   wp-answers      the Wall Panels approach's card on a phone (walls/Answers: RunStations), as dc-build (--size 300x236)
//   wp-precision    the caliper in its box on a phone (walls/Precision), played once (--size 340x272)
//   wp-tests-wide   the three impact tests over their columns (walls/Muscle), one loop (--size 1440x509)
//   wp-panel30, wp-panel100 the panels' cards on a phone (walls/Panels: PanelsPhone), on the grey card (--size 300x226)
//   wp-<stream>     a stream's building in its card (walls/Streams: StreamsCards), as systems-<id> (--size 300x406)
//
// Everything that moves is on the film's clock: R3F's `advance(seconds)` for the scene and performance.now (the models'
// sway, the panel's float) while it records.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { advance } from '@react-three/fiber'
import '../src/styles/tokens.css'
import '../src/facade/facade.css'
import { Stage3D, MovingKeyLight } from '../src/facade/three/Stage3D'
import { createBus } from '../src/facade/three/kit'
import { ScrubRig, mixShot } from '../src/facade/three/ScrubRig'
import { HeroPanel } from '../src/facade/three/HeroPanel'
import { SystemsTrio } from '../src/facade/three/SystemsTrio'
import { SYSTEMS } from '../src/facade/content'
import { heroShots } from '../src/facade/pages/Overview'
import type { Progress } from '../src/facade/progress'
import type { Shot } from '../src/facade/three/kit'
import { Zoom } from '../src/facade/unitized/Zoom'
import { shots as unitShots } from '../src/facade/unitized/Hero'
import { HERO_TARGET, HeroUnit } from '../src/facade/three/unit/HeroUnit'
import { LayerRun } from '../src/facade/unitized/Layers'
import { CLIP_MS, PHASES } from '../src/facade/unitized/Hang'
import { HangScene, hangShot } from '../src/facade/three/unit/HangScene'
import { FlawPanel, type FlawMix } from '../src/facade/three/unit/FlawPanel'
import { TradePanel } from '../src/facade/three/rain/TradePanel'
import { shots as rainShots } from '../src/facade/rainscreen/Hero'
import { HERO_FOCUS as RAIN_FOCUS, HERO_TARGET as RAIN_TARGET, HeroWall } from '../src/facade/three/rain/HeroWall'
import { StructureScene, ThermalScene, WaterScene } from '../src/facade/three/rain/BarrierScenes'
import { PHASES as INSTALL_PHASES, STEP_MS as INSTALL_MS, ZOOM as INSTALL_ZOOM } from '../src/facade/rainscreen/Install'
import { INSTALL_FOCUS, INSTALL_REACH, InstallScene, installShot } from '../src/facade/three/rain/InstallScene'
import { BRIDGE_ZOOM, LAST_AT as BRIDGE_LAST, STEP_MS as BRIDGE_MS } from '../src/facade/rainscreen/Bridge'
import { BridgeScene, type BridgeAxis } from '../src/facade/three/rain/BridgeScene'
import { AnswerScene } from '../src/facade/three/unit/AnswerScene'
import { smooth } from '../src/facade/progress'
import { shots as studShots } from '../src/facade/studframe/Hero'
import { HERO_FOCUS as STUD_FOCUS, HeroCornice } from '../src/facade/three/stud/HeroCornice'
import { AnchorScene, DayScene, NightScene } from '../src/facade/three/stud/ComponentScenes'
import { CAST_ZOOM, STEP_MS as CAST_MS } from '../src/facade/studframe/Cast'
import { CastScene, castShot, type RoomAxis } from '../src/facade/three/stud/CastScene'
import { PHASES as SITE_PHASES, STEP_MS as SITE_MS, ZOOM as SITE_ZOOM } from '../src/facade/studframe/Site'
import { INSTALL_FOCUS as SITE_FOCUS, INSTALL_REACH as SITE_REACH, InstallScene as SiteScene, installShot as siteShot } from '../src/facade/three/stud/InstallScene'
import { heroShots as floorShots } from '../src/flooring/pages/Overview'
import { FloorHero } from '../src/flooring/three/FloorHero'
import { PHONE_ZOOM as FEATURE_ZOOM, STRETCH as FEATURE_STRETCH } from '../src/flooring/Features'
import { FeatureScene, type FeatureAxis } from '../src/flooring/three/FeatureScene'
import { FlooringTrio } from '../src/flooring/three/FlooringTrio'
import { FLOORING_APPS } from '../src/flooring/content'
import { shots as dcShots } from '../src/flooring/data/Hero'
import { HERO_TARGET as DC_TARGET, HeroFloor as DcHeroFloor } from '../src/flooring/data/three/HeroFloor'
import { STRETCH as DC_STRETCH } from '../src/flooring/data/Build'
import { BuildScene, type BuildRoom } from '../src/flooring/data/three/BuildScene'
import { PHASES as DC_PHASES, PLAY as DC_PLAY } from '../src/flooring/data/FloorFrame'
import { FrameScene as DcFrameScene } from '../src/flooring/data/three/FrameScene'
import { shots as awShots } from '../src/flooring/warehouse/Hero'
import { HERO_TARGET as AW_TARGET, HeroFloor as AwHeroFloor } from '../src/flooring/warehouse/three/HeroFloor'
import { BEATS as AW_BEATS } from '../src/flooring/pages/AutomatedWarehouse'
import { FailScene as AwFailScene } from '../src/flooring/warehouse/three/FailScene'
import { PHONE_ZOOM as AW_ZOOM, STRETCH as AW_STRETCH } from '../src/flooring/warehouse/Solution'
import { SolveScene as AwSolveScene } from '../src/flooring/warehouse/three/SolveScene'
import { PHASES as AW_PHASES, PLAY as AW_PLAY } from '../src/flooring/warehouse/FloorFrame'
import { FrameScene as AwFrameScene } from '../src/flooring/warehouse/three/FrameScene'
import { shots as scShots } from '../src/flooring/semi/Hero'
import { HERO_TARGET as SC_TARGET, HeroFloor as ScHeroFloor } from '../src/flooring/semi/three/HeroFloor'
import { BUILD_STRETCH as SC_STRETCH, BUILD_ZOOM as SC_ZOOM, THREAT_BEATS as SC_BEATS } from '../src/flooring/pages/SemiconductorPlant'
import { ThreatScene as ScThreatScene } from '../src/flooring/semi/three/ThreatScene'
import { BuildScene as ScBuildScene } from '../src/flooring/semi/three/BuildScene'
import { PHASES as SC_PHASES, PLAY as SC_PLAY } from '../src/flooring/semi/FloorFrame'
import { FrameScene as ScFrameScene } from '../src/flooring/semi/three/FrameScene'
import { shots as wpShots } from '../src/walls/Hero'
import { HERO_TARGET as WP_TARGET, HERO_WHOLE as WP_WHOLE, HeroPanel as WpHeroPanel, LOOP_INSULATED as WP_LOOP } from '../src/walls/three/HeroPanel'
import { PHONE_ROOM as WP_ANSWER_ROOM, PHONE_STRETCH as WP_ANSWER_STRETCH, PHONE_ZOOM as WP_ANSWER_ZOOM } from '../src/walls/Answers'
import { CurtainScene, SLIDES as WP_SLIDES } from '../src/walls/three/CurtainScene'
import { TESTS as WP_TESTS } from '../src/walls/Muscle'
import { TEST_LOOP, TestsTrio } from '../src/walls/three/TestsTrio'
import { CALIPER_SHOT } from '../src/walls/Precision'
import { CALIPER_SIZE, CALIPER_STILL, CaliperScene } from '../src/walls/three/CaliperScene'
import { CellRig } from '../src/facade/three/CellRig'
import { CLOSE_S as WP_CLOSE, OPEN_S as WP_OPEN, PARTS100 as WP_PARTS100, PARTS30 as WP_PARTS30, PanelRun as WpPanelRun, tAt as wpTAt } from '../src/walls/Panels'
import { TRIO as WP_TRIO } from '../src/walls/Streams'
import { STREAMS as WP_STREAMS } from '../src/walls/content'
import { WallsTrio } from '../src/walls/three/WallsTrio'
import { BurstUnit, burstShot } from '../src/facade/three/unit/BurstUnit'
import { PieceStage } from '../src/walls/three/PieceStage'
import { StreamScene } from '../src/walls/three/StreamScene'
import { buildingOf, type BuildId } from '../src/walls/three/buildings'

declare global {
  interface Window {
    __cardFilm?: { frame: (seconds: number, take?: boolean) => Promise<string>; ready: () => boolean; length: number; warm: number }
  }
}

const FPS = 24
/** the opening's pour, played as it is in time (s): settled 0.9 s, poured 1.7 s from just past half of that, then still */
export const OPEN = 2.5
/** the scroll's frames: 0 to the whole opening's height, 48 a screen (as Home's tour film), the last at 1 exactly */
export const SCRUB_FRAMES = 49
/** the systems' models sway once in this long (SystemsTrio: 16 s) */
const SWAY = 16

const asked = new URLSearchParams(window.location.search).get('scene') ?? 'overview-hero'
/** `<scene>-wide`: the scene as a wide screen shows it (its wide shots, framing and box), for a wide screen's film */
const WIDE = asked.endsWith('-wide')
const scene = WIDE ? asked.slice(0, -'-wide'.length) : asked

/** the yellow the page's openings stand on (tokens.css --yellow) */
function yellow(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#fdd001'
  g.fillRect(0, 0, w, h)
}

/** a phone card's window (more-cards.css `.ways__model`: radial-gradient(ellipse 90% 70% at 50% 28%, #fff 0%, #f2f1ee 72%)) */
function cardWindow(g: CanvasRenderingContext2D, w: number, h: number) {
  g.save()
  g.fillStyle = '#f2f1ee'
  g.fillRect(0, 0, w, h)
  g.translate(w * 0.5, h * 0.28)
  g.scale(w * 0.9, h * 0.7)
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  r.addColorStop(0, '#ffffff')
  r.addColorStop(0.72, '#f2f1ee')
  r.addColorStop(1, '#f2f1ee')
  g.fillStyle = r
  g.fillRect(-1, -1, 2, 2)
  g.restore()
}

const raf = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

type Ground = (g: CanvasRenderingContext2D, w: number, h: number) => void

/**
 * every film's page: the clock, the frame, and the ground painted under the canvas as it is read. `clockAt`: where the
 * clocks read off performance.now stand at a moment of the film (s)
 */
function useFilm(length: number, warm: number, ground: Ground, step: (seconds: number) => void, clockAt: (seconds: number) => number) {
  useEffect(() => {
    const real = performance.now.bind(performance)
    let out: HTMLCanvasElement | undefined
    // (a far-off start for the clocks read off performance.now, as on a visit)
    let virt: number | null = null
    performance.now = () => virt ?? real()
    window.__cardFilm = {
      length,
      warm,
      ready: () => !!document.querySelector('.film-stage canvas'),
      frame: async (seconds: number, take = false) => {
        virt = 1e6 + clockAt(seconds) * 1000
        await raf()
        step(seconds)
        if (!take) return 'ok'
        const gl = document.querySelector<HTMLCanvasElement>('.film-stage canvas')
        if (!gl) return ''
        const c = (out ??= document.createElement('canvas'))
        c.width = gl.width
        c.height = gl.height
        const g = c.getContext('2d')!
        ground(g, c.width, c.height)
        g.drawImage(gl, 0, 0)
        return c.toDataURL('image/png')
      },
    }
    return () => {
      performance.now = real
      delete window.__cardFilm
    }
  }, [length, warm, ground, step, clockAt])
}

function Frame({ background, children }: { background: string; children: ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background }}>
      <style>{'.film-stage .fc-canvas, .film-stage canvas { position: absolute !important; inset: 0; width: 100% !important; height: 100% !important; }'}</style>
      <div className="film-stage" style={{ position: 'absolute', inset: 0 }}>
        {children}
      </div>
    </div>
  )
}

/**
 * a page's opening on a phone, its turn and sway still (the film is played by the scroll): its opening in time, then the
 * camera's move down the opening's height of scroll. `shots`: the page's own phone shots (its Hero's), `children`: its
 * model and light
 */
function ScrollHero({
  shots,
  open = OPEN,
  shotFor,
  children,
}: {
  shots: [Shot, Shot]
  /** how long its opening plays in time (s) */
  open?: number
  /** the page's own shot over the scroll's (the Rainscreen's lean in on RTARIUM: `focus`, set by its model) */
  shotFor?: (s: Shot, p: number, focus: { current: number }) => Shot
  children: (bus: ReturnType<typeof createBus>, focus: { current: number }) => ReactNode
}) {
  const bus = useMemo(createBus, [])
  const progress = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const still = useMemo(() => ({ current: false }), [])
  const focus = useMemo(() => ({ current: 0 }), [])
  const [hs0, hs1] = shots
  const shotAt = useMemo(() => (p: number) => (shotFor ? shotFor(mixShot(hs0, hs1, p), p, focus) : mixShot(hs0, hs1, p)), [hs0, hs1, shotFor, focus])
  // (the scene's own clock: it only ever runs on, the scroll's frames each settled with steps of their own)
  const clock = useMemo(() => ({ t: 0 }), [])
  const step = useMemo(
    () => (seconds: number) => {
      if (seconds <= open + 1e-6) {
        progress.value = 0
        clock.t = seconds
        advance(seconds)
        return
      }
      // the camera's shot at this frame of the scroll, eased (ScrubRig, 7 a second) until it has come to rest there
      progress.value = Math.min(1, Math.round((seconds - open) * FPS) / (SCRUB_FRAMES - 1))
      for (let k = 0; k < 36; k++) advance((clock.t += 0.05))
    },
    [progress, clock, open],
  )
  // (the model's float, read off performance.now, held where the opening leaves it while the scroll's frames are drawn)
  const clockAt = useMemo(() => (s: number) => Math.min(s, open), [open])
  useFilm(open + SCRUB_FRAMES / FPS, 0, yellow, step, clockAt)
  return (
    <Frame background="#fdd001">
      <Stage3D shadows keyLight={false} film>
        <ScrubRig progress={progress} shotAt={shotAt} sway={0} live={still} aspect={WIDE ? 1.6 : 0.56} />
        {children(bus, focus)}
      </Stage3D>
    </Frame>
  )
}

/** Façade & Cladding's opening (pages/Overview.tsx) */
function OverviewHero() {
  const shots = useMemo(() => heroShots(!WIDE), [])
  return (
    <ScrollHero shots={shots}>
      {(bus) => (
        <>
          <MovingKeyLight focus={[0, 0, 0]} reach={0.9} />
          <HeroPanel bus={bus} play />
        </>
      )}
    </ScrollHero>
  )
}

/** the Unitized opening (unitized/Hero.tsx) */
function UnitizedHero() {
  const shots = useMemo(() => unitShots(!WIDE), [])
  return (
    <ScrollHero shots={shots}>
      {(bus) => (
        <>
          <MovingKeyLight focus={HERO_TARGET} reach={4.2} offset={[6, 9, 7]} />
          <HeroUnit bus={bus} play />
        </>
      )}
    </ScrollHero>
  )
}

/**
 * Steps that play themselves, as a phone's cards play them: step k eased from where the last left off (`start` for the
 * first) to `to[k]` over `ease[k]` ms (stepClock.ts: in, then out, quadratically), then held for the rest of its `slot[k]`
 * ms, when the next comes; the last held on for `tail` ms. Each film frame is the progress at that moment of the run.
 */
interface StepPlan {
  to: number[]
  ease: number[]
  slot: number[]
  tail: number
  start?: number
}
const planLength = (p: StepPlan) => (p.slot.slice(0, -1).reduce((a, b) => a + b, 0) + p.tail) / 1000
function progressAt(p: StepPlan, seconds: number) {
  let t0 = 0
  for (let k = 0; k < p.to.length; k++) {
    const last = k === p.to.length - 1
    if (!last && seconds * 1000 >= t0 + p.slot[k]) {
      t0 += p.slot[k]
      continue
    }
    const from = k === 0 ? (p.start ?? 0) : p.to[k - 1]
    const e = Math.min(1, (seconds * 1000 - t0) / p.ease[k])
    return from + (p.to[k] - from) * (e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2)
  }
  return p.to[p.to.length - 1]
}
/** the step in play at a moment of the run */
function stepAt(p: StepPlan, seconds: number) {
  let t0 = 0
  for (let k = 0; k < p.to.length - 1; k++) {
    if (seconds * 1000 < t0 + p.slot[k]) return k
    t0 += p.slot[k]
  }
  return p.to.length - 1
}

/** a step film's page: the scene drawn with the run's progress set for each frame, its ground under it */
function StepRun({
  plan,
  ground,
  background,
  keyLight = false,
  shadows = true,
  children,
}: {
  plan: StepPlan
  ground: Ground
  background: string
  /** the stage's fixed key light, as the section's own Stage3D has it */
  keyLight?: boolean
  /** shadows, as the section's own Stage3D has them */
  shadows?: boolean
  children: (t: Progress, live: { current: boolean }, k: number) => ReactNode
}) {
  const t = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const live = useMemo(() => ({ current: true }), [])
  // (the step in play, for what the section sets a step at a time: its zoom; drawn before the frame that needs it)
  const [k, setK] = useState(0)
  const kNow = useRef(0)
  const step = useMemo(
    () => (seconds: number) => {
      const kk = stepAt(plan, seconds)
      if (kk !== kNow.current) {
        kNow.current = kk
        flushSync(() => setK(kk))
      }
      t.value = progressAt(plan, seconds)
      t.listeners.forEach((f) => f())
      advance(seconds)
    },
    [plan, t],
  )
  const clockAt = useMemo(() => (s: number) => s, [])
  // (a whole number of frames)
  useFilm(Math.round(planLength(plan) * FPS) / FPS, 0, ground, step, clockAt)
  return (
    <Frame background={background}>
      <Stage3D shadows={shadows} keyLight={keyLight} film>
        {children(t, live, k)}
      </Stage3D>
    </Frame>
  )
}

/** the six layers' card (unitized/stations.css `.fst--solution .fst__card`) */
const LAYERS_CARD = 'radial-gradient(75% 70% at 52% 46%, rgb(247, 246, 242) 0%, rgb(233, 231, 224) 55%, rgb(214, 211, 202) 100%)'
/** a solution's card (`.fst--solution .fst__card`): radial-gradient(75% 70% at 52% 46%, its stops) */
const solutionCard = (stops: [number, string][]) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.save()
  g.fillStyle = stops[stops.length - 1][1]
  g.fillRect(0, 0, w, h)
  g.translate(w * 0.52, h * 0.46)
  g.scale(w * 0.75, h * 0.7)
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  for (const [at, c] of stops) r.addColorStop(at, c)
  g.fillStyle = r
  g.fillRect(-2, -2, 4, 4)
  g.restore()
}
const layersCard = solutionCard([
  [0, 'rgb(247, 246, 242)'],
  [0.55, 'rgb(233, 231, 224)'],
  [1, 'rgb(214, 211, 202)'],
])
/** RunStations' times for the six layers' eight steps (stretch 1 each): 1800 ms a move, held 500 ms, the last 1200 ms */
const LAYER_STEPS = 8
const LAYERS_PLAN: StepPlan = {
  to: Array.from({ length: LAYER_STEPS }, (_, k) => k + (k === LAYER_STEPS - 1 ? 0.9 : 0.76)),
  ease: Array.from({ length: LAYER_STEPS }, () => 1800),
  slot: Array.from({ length: LAYER_STEPS }, (_, k) => 1800 + (k === LAYER_STEPS - 1 ? 1200 : 500)),
  tail: 3000,
}
function UnitizedLayers() {
  const bus = useMemo(createBus, [])
  return (
    <StepRun plan={LAYERS_PLAN} ground={layersCard} background={LAYERS_CARD}>
      {(t, live) => (
        <>
          <LayerRun t={t} bus={bus} live={live} />
          <Zoom by={1.6} />
        </>
      )}
    </StepRun>
  )
}

/** slab to slab's ground on a phone (step-floor.css `.fsf`, on the Unitized page: #f2f0e9) */
const HANG_GROUND = '#f2f0e9'
function hangGround(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = HANG_GROUND
  g.fillRect(0, 0, w, h)
}
/**
 * HangLive's steps: each eased over 0.85 of its clip's time to its phase's end; the last held on 4.3 s past its ease,
 * while the rest of the façade goes up (36 units, 2.25 s), the crane goes (0.9 s after 0.2 s) and the camera settles
 */
const HANG_PLAN: StepPlan = {
  to: PHASES.map((ph) => ph.to),
  ease: CLIP_MS.map((m) => m * 0.85),
  slot: CLIP_MS,
  tail: CLIP_MS[CLIP_MS.length - 1] * 0.85 + 4300,
}
function UnitizedHang() {
  const bus = useMemo(createBus, [])
  const settle = useMemo(() => ({ current: 0 }), [])
  const shotAt = useMemo(() => (p: number) => hangShot(p, true, settle.current), [settle])
  return (
    <StepRun plan={HANG_PLAN} ground={hangGround} background={HANG_GROUND}>
      {(t, live) => (
        <>
          <ScrubRig progress={t} shotAt={shotAt} sway={1} live={live} aspect={1.6} />
          <MovingKeyLight focus={[12, 12, -2]} reach={24} />
          <HangScene progress={t} bus={bus} live={live} settle={settle} />
        </>
      )}
    </StepRun>
  )
}

/** one system's model in its phone card, as the card in front shows it (More: MoreCards) */
function SystemCard({ id }: { id: string }) {
  const n = Math.max(0, SYSTEMS.findIndex((s) => s.id === id))
  const live = useMemo(() => ({ current: true }), [])
  const step = useMemo(() => (seconds: number) => advance(seconds), [])
  const clockAt = useMemo(() => (s: number) => s, [])
  useFilm(SWAY, 4, cardWindow, step, clockAt)
  return (
    <Frame background="radial-gradient(ellipse 90% 70% at 50% 28%, #ffffff 0%, #f2f1ee 72%)">
      <Stage3D shadows keyLight={false} film>
        <SystemsTrio play hover={0} live={live} pick={[n]} fill={0.86} headroom={0.02} />
      </Stage3D>
    </Frame>
  )
}

/** the Rainscreen opening (rainscreen/Hero.tsx), its lean in on RTARIUM as the page's own shot makes it */
function RainscreenHero() {
  const shots = useMemo(() => rainShots(!WIDE), [])
  const shotFor = useMemo(
    () => (s: Shot, p: number, focus: { current: number }) => {
      const f = focus.current * 0.3 * (1 - Math.min(1, p * 3))
      if (f <= 0) return s
      return mixShot(s, { ...s, target: RAIN_FOCUS, dist: s.dist * 0.6, azim: s.azim + 4 }, f)
    },
    [],
  )
  return (
    <ScrollHero shots={shots} open={6} shotFor={shotFor}>
      {(bus, focus) => (
        <>
          <MovingKeyLight focus={RAIN_TARGET} reach={7} offset={[-8, 11, 8]} />
          <HeroWall bus={bus} play focus={focus} />
        </>
      )}
    </ScrollHero>
  )
}

/** a listing point's frames: its move from where it starts (0) to where it has made it (1) */
const POINT_FRAMES = 48
/** the listing's black (minimal.css `.ffail`: rgb 8 8 8) */
const LISTING_BLACK = '#080808'
/**
 * a listing's point `n` (ListingScreen's Layer: the barrier's, no shadows; the components', with shadows; neither zoomed),
 * its own motion in time (the rain, the air, the wind, the heat) held at one moment
 */
const BARRIER = [WaterScene, ThermalScene, StructureScene]
const COMPONENTS = [AnchorScene, DayScene, NightScene]
function ListingPointFilm({ scenes, n, shadows = false, ground = LISTING_BLACK, keyLight = false }: { scenes: typeof BARRIER | typeof COMPONENTS; n: number; shadows?: boolean; ground?: string; /** a wide screen's barrier box keeps the key light (Barrier: ListingView) */ keyLight?: boolean }) {
  const Scene = scenes[n]
  const bus = useMemo(createBus, [])
  const t = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const live = useMemo(() => ({ current: false }), [])
  const step = useMemo(
    () => (seconds: number) => {
      t.value = Math.min(1, Math.round(seconds * FPS) / (POINT_FRAMES - 1))
      t.listeners.forEach((f) => f())
      advance(seconds)
    },
    [t],
  )
  // (one moment of the weather for every frame)
  const clockAt = useMemo(() => () => 2.4, [])
  const paint = useMemo(
    () => (g: CanvasRenderingContext2D, w: number, h: number) => {
      g.fillStyle = ground
      g.fillRect(0, 0, w, h)
    },
    [ground],
  )
  useFilm(POINT_FRAMES / FPS, 0, paint, step, clockAt)
  return (
    <Frame background={ground}>
      <Stage3D shadows={shadows} keyLight={keyLight} film>
        <Scene t={t} bus={bus} live={live} compact={!WIDE} />
      </Stage3D>
    </Frame>
  )
}

/** the install's steps (Install: InstallLive): each eased over its time less 0.7 s; the last on 0.8 s, the camera settling */
const INSTALL_PLAN: StepPlan = {
  to: INSTALL_PHASES.map((ph) => ph.to),
  ease: INSTALL_MS.map((m) => Math.max(400, m - 700)),
  slot: INSTALL_MS,
  tail: INSTALL_MS[INSTALL_MS.length - 1] + 800,
}
function RainscreenInstall() {
  const settle = useMemo(() => ({ current: 0 }), [])
  const shotAt = useMemo(() => (p: number) => installShot(p, true, settle.current), [settle])
  return (
    <StepRun plan={INSTALL_PLAN} ground={hangGround} background={HANG_GROUND}>
      {(t, live, k) => (
        <>
          <ScrubRig progress={t} shotAt={shotAt} sway={1} live={live} aspect={1.6} />
          <MovingKeyLight focus={INSTALL_FOCUS} reach={INSTALL_REACH} />
          <InstallScene progress={t} live={live} settle={settle} />
          <Zoom by={INSTALL_ZOOM[k]} />
        </>
      )}
    </StepRun>
  )
}

/** the bridge's card (`.fst--yellow.fst--solution .fst__card`) */
const BRIDGE_CARD = 'radial-gradient(75% 70% at 52% 46%, rgb(255, 233, 138) 0%, rgb(255, 216, 74) 50%, rgb(242, 189, 18) 100%)'
const bridgeCard = solutionCard([
  [0, 'rgb(255, 233, 138)'],
  [0.5, 'rgb(255, 216, 74)'],
  [1, 'rgb(242, 189, 18)'],
])
/** the bridge's answers (Bridge: BridgeLive): each to its stop (the last to LAST_AT) over its time less its hold */
const BRIDGE_N = BRIDGE_MS.length
const BRIDGE_PLAN: StepPlan = {
  to: BRIDGE_MS.map((_, k) => k + (k === BRIDGE_N - 1 ? BRIDGE_LAST : 0.76)),
  ease: BRIDGE_MS.map((m, k) => Math.max(400, m - (k === BRIDGE_N - 1 ? 1200 : 400))),
  slot: BRIDGE_MS,
  tail: BRIDGE_MS[BRIDGE_N - 1],
}
function RainscreenBridge() {
  const bus = useMemo(createBus, [])
  const axis = useMemo<{ current: BridgeAxis }>(() => ({ current: { x: 0.5, y: 0.5 } }), [])
  return (
    <StepRun plan={BRIDGE_PLAN} ground={bridgeCard} background={BRIDGE_CARD} keyLight>
      {(t, _live, k) => (
        <>
          <BridgeScene t={t} bus={bus} compact axis={axis} />
          <Zoom by={BRIDGE_ZOOM[k]} />
        </>
      )}
    </StepRun>
  )
}

/** the Stud Frame opening (studframe/Hero.tsx), its lean in on RTARIUM's window as the page's own shot makes it */
function StudHero() {
  const shots = useMemo(() => studShots(!WIDE), [])
  const shotFor = useMemo(
    () => (s: Shot, p: number, focus: { current: number }) => {
      const f = focus.current * 0.42 * (1 - Math.min(1, p * 3))
      if (f <= 0) return s
      return mixShot(s, { ...s, target: STUD_FOCUS, dist: s.dist * 0.42, azim: s.azim + 12, elev: s.elev + 4 }, f)
    },
    [],
  )
  return (
    <ScrollHero shots={shots} open={6.5} shotFor={shotFor}>
      {(bus, focus) => <HeroCornice bus={bus} play focus={focus} />}
    </ScrollHero>
  )
}

/** the casting's card (`.fst__card` on the Stud Frame page) */
const CAST_CARD = 'radial-gradient(75% 70% at 52% 46%, rgb(255, 233, 138) 0%, rgb(255, 216, 74) 50%, rgb(242, 189, 18) 100%)'
const castCard = solutionCard([
  [0, 'rgb(255, 233, 138)'],
  [0.5, 'rgb(255, 216, 74)'],
  [1, 'rgb(242, 189, 18)'],
])
/** the casting's steps (Cast: CastLive): a fifth of the run each, to 0.8 of it (the last 0.97), over its time less its hold */
const CAST_N = CAST_MS.length
const CAST_PLAN: StepPlan = {
  to: CAST_MS.map((_, k) => (k + (k === CAST_N - 1 ? 0.97 : 0.8)) / CAST_N),
  ease: CAST_MS.map((m, k) => Math.max(400, m - (k === CAST_N - 1 ? 1000 : 400))),
  slot: CAST_MS,
  tail: CAST_MS[CAST_N - 1],
}
function StudCast() {
  const axis = useMemo<{ current: RoomAxis }>(() => ({ current: { x: 0.5, y: 0.5 } }), [])
  const shotAt = useMemo(() => (p: number) => castShot(p, true, axis.current), [axis])
  return (
    <StepRun plan={CAST_PLAN} ground={castCard} background={CAST_CARD}>
      {(t, live, k) => (
        <>
          <ScrubRig progress={t} shotAt={shotAt} sway={0.6} live={live} aspect={1.27} />
          <CastScene progress={t} live={live} />
          <Zoom by={CAST_ZOOM[k]} />
        </>
      )}
    </StepRun>
  )
}

/** on site's ground on a phone (step-floor.css `.fsf` on the Stud Frame page) */
const SITE_GROUND = '#f2f0e9'
function siteGround(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = SITE_GROUND
  g.fillRect(0, 0, w, h)
}
/** on site's steps (Site: SiteLive): as the Rainscreen install's, its own shot (the tower clear of the words) */
const SITE_PLAN: StepPlan = {
  to: SITE_PHASES.map((ph) => ph.to),
  ease: SITE_MS.map((m) => Math.max(400, m - 700)),
  slot: SITE_MS,
  tail: SITE_MS[SITE_MS.length - 1] + 800,
}
function StudSite() {
  const settle = useMemo(() => ({ current: 0 }), [])
  // (SiteLive's shot: installShot, SITE_BACK 1, framed a little under the middle for a close look, the tower whole above)
  const shotAt = useMemo(
    () => (p: number) => {
      const s = siteShot(p, true, settle.current)
      return { ...s, frame: [0.5, 0.62 - 0.06 * smooth(15, 40, s.dist)] as [number, number] }
    },
    [settle],
  )
  return (
    <StepRun plan={SITE_PLAN} ground={siteGround} background={SITE_GROUND}>
      {(t, live, k) => (
        <>
          <ScrubRig progress={t} shotAt={shotAt} sway={1} live={live} aspect={1.6} />
          <MovingKeyLight focus={SITE_FOCUS} reach={SITE_REACH} />
          <SiteScene progress={t} live={live} settle={settle} />
          <Zoom by={SITE_ZOOM[k]} />
        </>
      )}
    </StepRun>
  )
}

/** the Advanced Flooring opening (flooring/pages/Overview.tsx) */
function FlooringHero() {
  const shots = useMemo(() => floorShots(!WIDE), [])
  return (
    <ScrollHero shots={shots}>
      {(bus) => (
        <>
          <MovingKeyLight focus={[0, 0, 0]} reach={0.9} />
          <FloorHero bus={bus} play />
        </>
      )}
    </ScrollHero>
  )
}

/** RunStations' times for the core features (Features: STRETCH): 1800 ms a screen of a feature's stretch, held 500 ms, the last 1200 ms */
const FEATURE_N = FEATURE_STRETCH.length
const FEATURE_HOLD = FEATURE_STRETCH.map((_, k) => (k === FEATURE_N - 1 ? 1200 : 500))
const FEATURE_MS = FEATURE_STRETCH.map((st, k) => Math.round(st * 1800 + FEATURE_HOLD[k]))
const FEATURES_PLAN: StepPlan = {
  to: FEATURE_MS.map((_, k) => k + (k === FEATURE_N - 1 ? 0.9 : 0.76)),
  ease: FEATURE_MS.map((m, k) => Math.max(400, m - FEATURE_HOLD[k])),
  slot: FEATURE_MS,
  tail: FEATURE_MS[FEATURE_N - 1],
}
/** the core features' card on a phone (FeaturesPhone, on the yellow solution card, the stage's key light), the scene kept to the middle */
function FlooringFeatures() {
  const bus = useMemo(createBus, [])
  const axis = useMemo<{ current: FeatureAxis }>(() => ({ current: { x: 0.5, y: 0.5 } }), [])
  return (
    <StepRun plan={FEATURES_PLAN} ground={bridgeCard} background={BRIDGE_CARD} keyLight>
      {(t, _live, k) => (
        <>
          <FeatureScene t={t} bus={bus} compact axis={axis} />
          <Zoom by={FEATURE_ZOOM[k]} />
        </>
      )}
    </StepRun>
  )
}

/** one application's floor in its phone card, as the card in front shows it (data/More: MoreCards), as SystemCard */
function FlooringCard({ id }: { id: string }) {
  const n = Math.max(0, FLOORING_APPS.findIndex((a) => a.id === id))
  const live = useMemo(() => ({ current: true }), [])
  const step = useMemo(() => (seconds: number) => advance(seconds), [])
  const clockAt = useMemo(() => (s: number) => s, [])
  // (FlooringTrio sways once in 16 s, as SystemsTrio)
  useFilm(SWAY, 4, cardWindow, step, clockAt)
  return (
    <Frame background="radial-gradient(ellipse 90% 70% at 50% 28%, #ffffff 0%, #f2f1ee 72%)">
      <Stage3D shadows keyLight={false} film>
        <FlooringTrio play hover={0} live={live} pick={[n]} />
      </Stage3D>
    </Frame>
  )
}

/** the Data & AI Centres opening (flooring/data/Hero.tsx): the piece settling and the rack drawn up from its feet */
function DcHero() {
  const shots = useMemo(() => dcShots(!WIDE), [])
  return (
    <ScrollHero shots={shots}>
      {(bus) => (
        <>
          <MovingKeyLight focus={DC_TARGET} reach={2.2} offset={[-4, 7, 5]} />
          <DcHeroFloor bus={bus} play />
        </>
      )}
    </ScrollHero>
  )
}

/** RunStations' room for the scene in its card (RunStations.tsx CARD_ROOM) */
const CARD_ROOM: BuildRoom = { x: 0.08, y: 0.1, w: 0.84, h: 0.8 }
/** a run of RunStations' steps (its times: 1800 ms a screen of a step's stretch, held 500 ms, the last 1200 ms) */
function runPlan(stretch: number[]): StepPlan {
  const n = stretch.length
  const hold = stretch.map((_, k) => (k === n - 1 ? 1200 : 500))
  const ms = stretch.map((st, k) => Math.round(st * 1800 + hold[k]))
  return { to: ms.map((_, k) => k + (k === n - 1 ? 0.9 : 0.76)), ease: ms.map((m, k) => Math.max(400, m - hold[k])), slot: ms, tail: ms[n - 1] }
}
/** the data centre's build on a phone (data/Build: RunStations, on the yellow solution card, at its default zoom) */
function DcBuild() {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: CARD_ROOM }), [])
  const plan = useMemo(() => runPlan(DC_STRETCH), [])
  return (
    <StepRun plan={plan} ground={bridgeCard} background={BRIDGE_CARD} keyLight>
      {(t) => (
        <>
          <BuildScene t={t} bus={bus} compact={false} room={room} />
          <Zoom by={1.45} />
        </>
      )}
    </StepRun>
  )
}

/** FrameStations' room for the scene on a phone (FrameStations.tsx PHONE_ROOM), and its hold after each step (HOLD) */
const FRAME_ROOM: BuildRoom = { x: 0.02, y: 0.31, w: 0.96, h: 0.52 }
const FRAME_HOLD = 700
/** a frame to floor's steps (FrameStations: FrameLive): each eased over its share of the play, held 700 ms; the last on 0.8 s, the camera settling */
function framePlan(phases: { to: number }[], play: number): StepPlan {
  const ms = phases.map((ph, i) => Math.round((ph.to - (i ? phases[i - 1].to : 0)) * play * 1000 + FRAME_HOLD))
  return { to: phases.map((ph) => ph.to), ease: ms.map((m) => Math.max(400, m - FRAME_HOLD)), slot: ms, tail: ms[ms.length - 1] + 800 }
}
/** the data centre's floor to facility on a phone (data/FloorFrame: FrameStations on StepFloor), the whole screen, no shadows */
function DcFrame() {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: FRAME_ROOM }), [])
  const plan = useMemo(() => framePlan(DC_PHASES, DC_PLAY), [])
  return (
    <StepRun plan={plan} ground={hangGround} background={HANG_GROUND} keyLight shadows={false}>
      {(t) => <DcFrameScene progress={t} bus={bus} room={room} />}
    </StepRun>
  )
}

/** the Automated Warehouse opening (flooring/warehouse/Hero.tsx): the piece settling and the truck drawn up from its feet */
function AwHero() {
  const shots = useMemo(() => awShots(!WIDE), [])
  return (
    <ScrollHero shots={shots}>
      {(bus) => (
        <>
          <MovingKeyLight focus={AW_TARGET} reach={2.2} offset={[-4, 7, 5]} />
          <AwHeroFloor bus={bus} play />
        </>
      )}
    </ScrollHero>
  )
}

/** FailCards' room for the scene on a phone (FailCards.tsx PHONE_ROOM) */
const FAIL_ROOM: BuildRoom = { x: 0.04, y: 0.3, w: 0.92, h: 0.52 }
/**
 * where the screed fails on a phone (FailCards: FailScreen), the whole screen on its black: the screen's whole run of
 * scroll, POINT_FRAMES frames a reason, each frame a step of the run (j / (frames - 1)), its scene's time as FailScreen
 * plays it there (each reason's stretch, its beat's start to the next one's, an equal share of the run); played as one
 * point (PointFilm) by where the page is in the run. The aisle's machines, the wheel and the beacon run on with the
 * frames, so they move as the page is scrolled
 */
function AwFail() {
  return <FailRun beats={AW_BEATS}>{(t, bus, room, live) => <AwFailScene t={t} bus={bus} compact={false} room={room} live={live} />}</FailRun>
}

/** a FailCards phone screen's whole run (FailScreen), as AwFail describes: `beats` its reasons' beats, `children` its scene */
function FailRun({ beats, children }: { beats: [number, number][]; children: (t: Progress, bus: ReturnType<typeof createBus>, room: { current: BuildRoom }, live: { current: boolean }) => ReactNode }) {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: FAIL_ROOM }), [])
  const live = useMemo(() => ({ current: true }), [])
  const t = useMemo<Progress>(() => ({ value: beats[0][0], listeners: new Set() }), [beats])
  const n = beats.length
  const step = useMemo(
    () => (seconds: number) => {
      const j = Math.round(seconds * FPS)
      const x = Math.min(n - 1e-4, (j / (n * POINT_FRAMES - 1)) * n)
      const i = Math.floor(x)
      const a = x - i
      const from = beats[i][0]
      const to = i < n - 1 ? beats[i + 1][0] : beats[i][1]
      t.value = from + (to - from) * a
      t.listeners.forEach((f) => f())
      advance(seconds)
    },
    [t, n, beats],
  )
  const clockAt = useMemo(() => (s: number) => s, [])
  const paint = useMemo(
    () => (g: CanvasRenderingContext2D, w: number, h: number) => {
      g.fillStyle = LISTING_BLACK
      g.fillRect(0, 0, w, h)
    },
    [],
  )
  useFilm((n * POINT_FRAMES) / FPS, 0, paint, step, clockAt)
  return (
    <Frame background={LISTING_BLACK}>
      <Stage3D shadows keyLight film>
        {children(t, bus, room, live)}
      </Stage3D>
    </Frame>
  )
}

/** how RTARIUM holds on a phone (warehouse/Solution: RunStations, on the yellow solution card), each step at its own zoom; the last runs the aisle */
function AwSolution() {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: CARD_ROOM }), [])
  const plan = useMemo(() => runPlan(AW_STRETCH), [])
  return (
    <StepRun plan={plan} ground={bridgeCard} background={BRIDGE_CARD} keyLight>
      {(t, live, k) => (
        <>
          <AwSolveScene t={t} bus={bus} compact={false} room={room} live={live} />
          <Zoom by={AW_ZOOM[k]} />
        </>
      )}
    </StepRun>
  )
}

/** the warehouse's frame to floor on a phone (warehouse/FloorFrame: FrameStations on StepFloor), as dc-frame */
function AwFrame() {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: FRAME_ROOM }), [])
  const plan = useMemo(() => framePlan(AW_PHASES, AW_PLAY), [])
  return (
    <StepRun plan={plan} ground={hangGround} background={HANG_GROUND} keyLight shadows={false}>
      {(t) => <AwFrameScene progress={t} bus={bus} room={room} />}
    </StepRun>
  )
}

/** the Semiconductor Plant opening (flooring/semi/Hero.tsx): the piece settling and the process tool drawn up from its feet */
function ScHero() {
  const shots = useMemo(() => scShots(!WIDE), [])
  return (
    <ScrollHero shots={shots}>
      {(bus) => (
        <>
          <MovingKeyLight focus={SC_TARGET} reach={2.6} offset={[-4, 7, 5]} />
          <ScHeroFloor bus={bus} play />
        </>
      )}
    </ScrollHero>
  )
}

/** where yield is lost on a phone (FailCards: FailScreen), as aw-fail: the vehicle, the shake, the vapour and the dust run on with the frames */
function ScThreat() {
  return <FailRun beats={SC_BEATS}>{(t, bus, room, live) => <ScThreatScene t={t} bus={bus} compact={false} room={room} live={live} />}</FailRun>
}

/** how yield is maintained on a phone (semi/Stage: RunStations, on the yellow solution card), each step at its zoom */
function ScBuild() {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: CARD_ROOM }), [])
  const plan = useMemo(() => runPlan(SC_STRETCH), [])
  return (
    <StepRun plan={plan} ground={bridgeCard} background={BRIDGE_CARD} keyLight>
      {(t, _live, k) => (
        <>
          <ScBuildScene t={t} bus={bus} compact={false} room={room} />
          <Zoom by={SC_ZOOM[k]} />
        </>
      )}
    </StepRun>
  )
}

/** the plant's floor to facility on a phone (semi/FloorFrame: FrameStations), as dc-frame */
function ScFrame() {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: FRAME_ROOM }), [])
  const plan = useMemo(() => framePlan(SC_PHASES, SC_PLAY), [])
  return (
    <StepRun plan={plan} ground={hangGround} background={HANG_GROUND} keyLight shadows={false}>
      {(t) => <ScFrameScene progress={t} bus={bus} room={room} />}
    </StepRun>
  )
}

/** the Wall Panels opening (walls/Hero.tsx): a phone holds the panel whole (HERO_WHOLE), its float still (the film is
 * played by the scroll), through its height of scroll; it has no opening of its own */
function WpHero() {
  const shots = useMemo(() => {
    const [a, b] = wpShots(!WIDE)
    return [a, b] as [Shot, Shot]
  }, [])
  const still = useMemo(() => ({ current: false }), [])
  const zoom = useMemo(() => ({ current: 0 }), [])
  return (
    <ScrollHero shots={shots} open={0}>
      {(bus) => (
        <>
          <MovingKeyLight focus={WP_TARGET} reach={3.2} offset={[-4, 9, 6]} />
          <WpHeroPanel bus={bus} live={still} onPhase={() => {}} zoom={zoom} hold={WP_WHOLE} insulated />
        </>
      )}
    </ScrollHero>
  )
}

/**
 * the Wall Panels opening on a wide screen: its panel's own loop in time (in on the far end, its layers standing off each
 * other, closed, back out: LOOP_INSULATED s), the camera following it in and out, at the top of the page; one whole loop, so
 * it loops without a seam (recorded at 25 fps, the loop being a whole number of frames there)
 */
function WpHeroLoop() {
  const [s0, s1, s2] = useMemo(() => wpShots(false), [])
  const bus = useMemo(createBus, [])
  const zoom = useMemo(() => ({ current: 0 }), [])
  const live = useMemo(() => ({ current: true }), [])
  const still = useMemo(() => ({ current: false }), [])
  const progress = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const shotAt = useMemo(() => (p: number) => mixShot(mixShot(s0, s1, p), s2, zoom.current), [s0, s1, s2, zoom])
  const step = useMemo(() => (seconds: number) => advance(seconds), [])
  const clockAt = useMemo(() => (s: number) => s, [])
  useFilm(WP_LOOP, 0, yellow, step, clockAt)
  return (
    <Frame background="#fdd001">
      <Stage3D shadows keyLight={false} film>
        <ScrubRig progress={progress} shotAt={shotAt} sway={0} live={still} aspect={1.6} />
        <MovingKeyLight focus={WP_TARGET} reach={3.2} offset={[-4, 9, 6]} />
        <WpHeroPanel bus={bus} live={live} onPhase={() => {}} zoom={zoom} insulated />
      </Stage3D>
    </Frame>
  )
}

/** the answers' card on a phone (walls/Answers: RunStations, on the yellow solution card), each slide at its zoom, filling the card */
function WpAnswers() {
  const bus = useMemo(createBus, [])
  const plan = useMemo(() => runPlan(WP_ANSWER_STRETCH), [])
  return (
    <StepRun plan={plan} ground={bridgeCard} background={BRIDGE_CARD} keyLight>
      {(t, _live, k) => (
        <>
          <CurtainScene t={t} bus={bus} room={WP_ANSWER_ROOM} />
          <Zoom by={WP_ANSWER_ZOOM[k]} />
        </>
      )}
    </StepRun>
  )
}

/** a panel's card on a phone (walls/Panels: PanelsPhone, RunStations on the grey card): opened, each part alone, closed whole */
function WpPanel({ which }: { which: 30 | 100 }) {
  const parts = which === 30 ? WP_PARTS30 : WP_PARTS100
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: CARD_ROOM }), [])
  const plan = useMemo(() => runPlan([WP_OPEN[which] / 1.6, ...parts.map(() => 0.9), WP_CLOSE / 1.4]), [which, parts])
  return (
    <StepRun plan={plan} ground={layersCard} background={LAYERS_CARD}>
      {(t, live) => (
        <>
          <WpPanelRun which={which} n={parts.length} parts={parts} t={t} bus={bus} room={room} live={live} />
          <Zoom by={1.35} />
        </>
      )}
    </StepRun>
  )
}

/** one stream's building in its phone card, as the card in front shows it (walls/Streams: StreamsCards), as SystemCard */
function WpCard({ id }: { id: string }) {
  const n = Math.max(0, WP_STREAMS.findIndex((s) => s.id === id))
  const live = useMemo(() => ({ current: true }), [])
  const step = useMemo(() => (seconds: number) => advance(seconds), [])
  const clockAt = useMemo(() => (s: number) => s, [])
  // (WallsTrio sways once in 16 s, as SystemsTrio; a phone's card has no spin)
  useFilm(SWAY, 4, cardWindow, step, clockAt)
  return (
    <Frame background="radial-gradient(ellipse 90% 70% at 50% 28%, #ffffff 0%, #f2f1ee 72%)">
      <Stage3D shadows keyLight={false} film>
        <WallsTrio ids={[WP_TRIO[n]]} play hover={0} live={live} fill={0.9} />
      </Stage3D>
    </Frame>
  )
}

/**
 * a wide screen's view that follows a progress of its own (TrackFilm): `frames` frames, the progress from `from` to `to`
 * uniformly, each frame settled (the camera's easing run out over `settle` short steps, the scene's own time held while it
 * is), then the scene's own time one frame on, so what moves in time moves with the frames; its ground painted under it
 */
function Track({
  from,
  to,
  frames,
  ground,
  background,
  shadows = true,
  keyLight = true,
  settle = 0,
  children,
}: {
  from: number
  to: number
  frames: number
  ground: Ground
  background: string
  shadows?: boolean
  keyLight?: boolean
  /** short steps (0.05 s) a frame for the camera to come to rest where the progress stands */
  settle?: number
  children: (t: Progress, live: { current: boolean }) => ReactNode
}) {
  const t = useMemo<Progress>(() => ({ value: from, listeners: new Set() }), [from])
  const live = useMemo(() => ({ current: true }), [])
  const clock = useMemo(() => ({ t: 0 }), [])
  const step = useMemo(
    () => (seconds: number) => {
      const j = Math.round(seconds * FPS)
      t.value = from + (to - from) * Math.min(1, j / Math.max(1, frames - 1))
      t.listeners.forEach((f) => f())
      live.current = false
      for (let k = 0; k < settle; k++) advance((clock.t += 0.05))
      live.current = true
      advance((clock.t += 1 / FPS))
    },
    [t, from, to, frames, settle, live, clock],
  )
  const clockAt = useMemo(() => (s: number) => s, [])
  useFilm(frames / FPS, 0, ground, step, clockAt)
  return (
    <Frame background={background}>
      <Stage3D shadows={shadows} keyLight={keyLight} film>
        {children(t, live)}
      </Stage3D>
    </Frame>
  )
}

/** a wide screen's measured rooms and axes at 1440x900 (each component measures its own from the layout) */
const WIDE_AXIS = { x: 0.655, y: 0.5569 }
const WIDE_SPACE = { x: 0.3742, y: 0.2008, w: 0.5838, h: 0.6852 }
const WIDE_SPACE_SC = { x: 0.4242, y: 0.2008, w: 0.5338, h: 0.6852 }
const WIDE_FRAME = { x: 0.0903, y: 0.2036, w: 0.8194, h: 0.6764 }
const WIDE_WALLS = { x: 0.437, y: 0.2052, w: 0.521, h: 0.6763 }
const WIDE_STREAM = { x: 0.0903, y: 0.1991, w: 0.8194, h: 0.6853 }

/** the wide pinned runs (TrackFilm): a feature, a step a unit, 32 frames a unit; a frame to floor, its whole play */
function WideRun({ name }: { name: string }) {
  const bus = useMemo(createBus, [])
  const axis = useMemo(() => ({ current: WIDE_AXIS }), [])
  const space = useMemo(() => ({ current: WIDE_SPACE }), [])
  const spaceSc = useMemo(() => ({ current: WIDE_SPACE_SC }), [])
  const frame = useMemo(() => ({ current: WIDE_FRAME }), [])
  const walls = useMemo(() => ({ current: WIDE_WALLS }), [])
  const units = (n: number) => n * 32 + 1
  if (name === 'flooring-features')
    return (
      <Track from={0} to={6} frames={units(6)} ground={yellow} background="#fdd001">
        {(t) => <FeatureScene t={t} bus={bus} compact={false} axis={axis} />}
      </Track>
    )
  if (name === 'dc-build')
    return (
      <Track from={0} to={6} frames={units(6)} ground={yellow} background="#fdd001" settle={24}>
        {(t) => <BuildScene t={t} bus={bus} compact={false} room={space} />}
      </Track>
    )
  if (name === 'aw-solution')
    return (
      <Track from={0} to={7} frames={units(7)} ground={yellow} background="#fdd001" keyLight={false} settle={24}>
        {(t, live) => <AwSolveScene t={t} bus={bus} compact={false} room={space} live={live} />}
      </Track>
    )
  if (name === 'sc-build')
    return (
      <Track from={0} to={7} frames={units(7)} ground={yellow} background="#fdd001" settle={24}>
        {(t) => <ScBuildScene t={t} bus={bus} compact={false} room={spaceSc} />}
      </Track>
    )
  if (name === 'wp-answers')
    return (
      <Track from={0} to={WP_SLIDES} frames={193} ground={yellow} background="#fdd001" keyLight={false}>
        {(t) => <CurtainScene t={t} bus={bus} room={walls} />}
      </Track>
    )
  if (name === 'rainscreen-bridge')
    return (
      <Track from={0} to={6} frames={units(6)} ground={yellow} background="#fdd001" settle={24}>
        {(t) => <BridgeScene t={t} bus={bus} compact={false} axis={axis} />}
      </Track>
    )
  if (name === 'unitized-answers')
    return (
      <Track from={0} to={5} frames={units(5)} ground={yellow} background="#fdd001" settle={24}>
        {(t) => <AnswerScene t={t} bus={bus} compact={false} axis={axis} />}
      </Track>
    )
  if (name === 'stud-cast')
    return (
      <Track from={0} to={1} frames={units(5)} ground={yellow} background="#fdd001" keyLight={false} settle={24}>
        {(t, live) => <WideCast t={t} live={live} />}
      </Track>
    )
  if (name === 'rainscreen-install' || name === 'stud-site')
    return (
      <Track from={0} to={1} frames={(name === 'stud-site' ? 12 : 11) * FPS + 1} ground={hangGround} background={HANG_GROUND} keyLight={false} settle={24}>
        {(t, live) => <WideInstall t={t} live={live} stud={name === 'stud-site'} />}
      </Track>
    )
  if (name === 'unitized-hang')
    return (
      <Track from={0} to={1} frames={units(6)} ground={hangGround} background={HANG_GROUND} keyLight={false} settle={24}>
        {(t, live) => <WideHang t={t} live={live} bus={bus} />}
      </Track>
    )
  const Frames = { 'dc-frame': DcFrameScene, 'aw-frame': AwFrameScene, 'sc-frame': ScFrameScene }[name]
  if (Frames)
    return (
      <Track from={0} to={1} frames={9 * FPS + 1} ground={hangGround} background={HANG_GROUND} shadows={false} settle={24}>
        {(t) => <Frames progress={t} bus={bus} room={frame} />}
      </Track>
    )
  return null
}

/** the casting as a wide screen frames it (Cast: CastWide): its shot from the room right of the words */
function WideCast({ t, live }: { t: Progress; live: { current: boolean } }) {
  const shotAt = useMemo(() => (p: number) => castShot(p, false, WIDE_AXIS), [])
  return (
    <>
      <ScrubRig progress={t} shotAt={shotAt} sway={0} live={live} />
      <CastScene progress={t} live={live} />
    </>
  )
}

/** the install (Rainscreen) or on site (Stud Frame) as a wide screen frames it (InstallWide, SiteWide) */
function WideInstall({ t, live, stud }: { t: Progress; live: { current: boolean }; stud: boolean }) {
  const settle = useMemo(() => ({ current: 0 }), [])
  const shotAt = useMemo(() => (p: number) => (stud ? siteShot : installShot)(p, false, settle.current), [settle, stud])
  return (
    <>
      <ScrubRig progress={t} shotAt={shotAt} sway={0} live={live} aspect={1.6} />
      {stud ? (
        <>
          <MovingKeyLight focus={SITE_FOCUS} reach={SITE_REACH} />
          <SiteScene progress={t} live={live} settle={settle} />
        </>
      ) : (
        <>
          <MovingKeyLight focus={INSTALL_FOCUS} reach={INSTALL_REACH} />
          <InstallScene progress={t} live={live} settle={settle} />
        </>
      )}
    </>
  )
}

/** slab to slab as a wide screen frames it (Hang: HangWide on HangStage) */
function WideHang({ t, live, bus }: { t: Progress; live: { current: boolean }; bus: ReturnType<typeof createBus> }) {
  const settle = useMemo(() => ({ current: 0 }), [])
  const shotAt = useMemo(() => (p: number) => hangShot(p, false, settle.current), [settle])
  return (
    <>
      <ScrubRig progress={t} shotAt={shotAt} sway={0} live={live} aspect={1.6} />
      <MovingKeyLight focus={[12, 12, -2]} reach={24} />
      <HangScene progress={t} bus={bus} live={live} settle={settle} />
    </>
  )
}

/** a card on black (unitized.css `.fu-prob__frame`): radial-gradient(60% 50% at 50% 42%, rgb(242 240 233 / 0.07), transparent 72%) on --black */
const CARD_ON_BLACK = 'radial-gradient(60% 50% at 50% 42%, rgba(242, 240, 233, 0.07), rgba(242, 240, 233, 0) 72%), #080808'
function cardOnBlack(g: CanvasRenderingContext2D, w: number, h: number) {
  g.save()
  g.fillStyle = '#080808'
  g.fillRect(0, 0, w, h)
  g.translate(w * 0.5, h * 0.42)
  g.scale(w * 0.6, h * 0.5)
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  r.addColorStop(0, 'rgba(242, 240, 233, 0.07)')
  r.addColorStop(0.72, 'rgba(242, 240, 233, 0)')
  r.addColorStop(1, 'rgba(242, 240, 233, 0)')
  g.fillStyle = r
  g.fillRect(-2, -2, 4, 4)
  g.restore()
}
/** a card's loop, played (CardOpen LOOP.play: 3.4 s), a frame for each 24th of a second */
const CARD_FRAMES = 82
/** FailCards' room in a card: the scene keeps to the whole of it */
const FAIL_CARD_ROOM: BuildRoom = { x: 0.05, y: 0.06, w: 0.9, h: 0.86 }

/** a card of a wide screen's row (Flaws, Trade, FailCards: Card), its loop's play from start to played out */
function WideCard({ kind, k }: { kind: string; k: number }) {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: FAIL_CARD_ROOM }), [])
  if (kind === 'unitized-flaw')
    return (
      <Track from={0} to={1} frames={CARD_FRAMES} ground={cardOnBlack} background={CARD_ON_BLACK} keyLight={false}>
        {(t, live) => <WideFlaw t={t} k={k} bus={bus} live={live} />}
      </Track>
    )
  if (kind === 'rainscreen-trade')
    return (
      <Track from={0} to={1} frames={CARD_FRAMES} ground={cardOnBlack} background={CARD_ON_BLACK} keyLight={false}>
        {(t, live) => <WideTrade t={t} k={k} bus={bus} live={live} />}
      </Track>
    )
  const beat = (kind === 'aw-fail-card' ? AW_BEATS : SC_BEATS)[k]
  return (
    <Track from={beat[0]} to={beat[1]} frames={CARD_FRAMES} ground={cardOnBlack} background={CARD_ON_BLACK}>
      {(t, live) => (kind === 'aw-fail-card' ? <AwFailScene t={t} bus={bus} compact={false} room={room} live={live} /> : <ScThreatScene t={t} bus={bus} compact={false} room={room} live={live} />)}
    </Track>
  )
}

/** a problem's card (unitized/Flaws: Card), its panel showing its own flaw as it plays */
function WideFlaw({ t, k, bus, live }: { t: Progress; k: number; bus: ReturnType<typeof createBus>; live: { current: boolean } }) {
  const mix = useRef<FlawMix>({ w: [0, 1, 2, 3].map((i) => Number(i === k)), act: [0, 0, 0, 0] })
  useEffect(() => {
    const on = () => void (mix.current.act = [0, 1, 2, 3].map((i) => (i === k ? t.value : 0)))
    on()
    t.listeners.add(on)
    return () => void t.listeners.delete(on)
  }, [t, k])
  return (
    <>
      <MovingKeyLight focus={[0, 0, 0]} reach={1.6} />
      <FlawPanel mix={mix} hover={null} bus={bus} live={live} compact={false} card />
    </>
  )
}

/** a material's card (rainscreen/Trade: Card), its panel showing what it costs as it plays */
function WideTrade({ t, k, bus, live }: { t: Progress; k: number; bus: ReturnType<typeof createBus>; live: { current: boolean } }) {
  const act = useRef(0)
  useEffect(() => {
    const on = () => void (act.current = t.value)
    on()
    t.listeners.add(on)
    return () => void t.listeners.delete(on)
  }, [t])
  return (
    <>
      <MovingKeyLight focus={[0, 0, 0]} reach={1.6} />
      <TradePanel k={k} act={act} hover={false} bus={bus} live={live} compact={false} card />
    </>
  )
}

/** a ground painted as a CSS radial-gradient(rx% ry% at cx% cy%, stops) is */
const radialGround = (rx: number, ry: number, cx: number, cy: number, stops: [number, string][]) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.save()
  g.fillStyle = stops[stops.length - 1][1]
  g.fillRect(0, 0, w, h)
  g.translate(w * cx, h * cy)
  g.scale(w * rx, h * ry)
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  for (const [at, c] of stops) r.addColorStop(at, c)
  g.fillStyle = r
  g.fillRect(-4, -4, 8, 8)
  g.restore()
}
/** a wide screen's black box (unitized.css `.fu-box__clip`): the six layers' and the panels' */
const BOX_GROUND = 'radial-gradient(120% 90% at 50% 34%, #1e1e1d 0%, #151515 52%, #101010 100%)'
const boxGround = radialGround(1.2, 0.9, 0.5, 0.34, [
  [0, '#1e1e1d'],
  [0.52, '#151515'],
  [1, '#101010'],
])

/** the six layers in a wide screen's box (unitized/Layers: LayersWide), put together by the run of scroll, 0..1 */
function WideLayers() {
  const bus = useMemo(createBus, [])
  // (LayersWide's shot: burstShot, its distance by the box's ROOM, 1.08)
  const shotAt = useMemo(
    () => (p: number) => {
      const s = burstShot(p, false)
      return { ...s, dist: s.dist * 1.08 }
    },
    [],
  )
  return (
    <Track from={0} to={1} frames={8 * FPS + 1} ground={boxGround} background={BOX_GROUND} keyLight={false} settle={24}>
      {(t, live) => (
        <>
          <ScrubRig progress={t} shotAt={shotAt} sway={0} live={live} />
          <MovingKeyLight focus={[1.2, 1.6, 1.6]} reach={6.5} offset={[-5, 10, 8]} />
          <BurstUnit progress={t} focus={null} bus={bus} live={live} />
        </>
      )}
    </Track>
  )
}

/** PanelsWide's room in its box: clear of the read-out at the top left, its rows of numbers, the hint at the foot */
const WIDE_PANEL_ROOM = { x: 0.04, y: 0.15, w: 0.92, h: 0.66 }

/** a panel in a wide screen's box (walls/Panels: PanelsWide), its story's clock from coming in (0) to opened (1) to closed (2) */
function WidePanel({ which }: { which: 30 | 100 }) {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: WIDE_PANEL_ROOM }), [])
  const focus = useMemo<{ current: string | null }>(() => ({ current: null }), [])
  return (
    <Track from={0} to={2} frames={Math.round((WP_OPEN[which] + WP_CLOSE) * FPS) + 1} ground={boxGround} background={BOX_GROUND} keyLight={false} settle={24}>
      {(s, live) => <PanelStory s={s} which={which} bus={bus} room={room} focus={focus} live={live} />}
    </Track>
  )
}
function PanelStory({ s, which, bus, room, focus, live }: { s: Progress; which: 30 | 100; bus: ReturnType<typeof createBus>; room: { current: typeof WIDE_PANEL_ROOM }; focus: { current: string | null }; live: { current: boolean } }) {
  const t = useMemo<Progress>(() => ({ value: wpTAt(which, 0), listeners: new Set() }), [which])
  useEffect(() => {
    const on = () => {
      t.value = wpTAt(which, s.value)
      t.listeners.forEach((f) => f())
    }
    on()
    s.listeners.add(on)
    return () => void s.listeners.delete(on)
  }, [s, t, which])
  return <PieceStage t={t} bus={bus} room={room} focus={focus} live={live} />
}

/** the concrete muscle's three tests on a wide screen (walls/Muscle), one whole loop, on the page's ground */
function WpTests() {
  const live = useMemo(() => ({ current: true }), [])
  const step = useMemo(() => (seconds: number) => advance(seconds), [])
  const clockAt = useMemo(() => (s: number) => s, [])
  useFilm(TEST_LOOP, TEST_LOOP, hangGround, step, clockAt)
  return (
    <Frame background={HANG_GROUND}>
      <Stage3D shadows keyLight={false} film>
        <TestsTrio ids={WP_TESTS} play live={live} />
      </Stage3D>
    </Frame>
  )
}

/** the caliper's black box (walls.css `.wp-made__box`: radial-gradient(70% 60% at 50% 45%, #26241f, #080808 78%)) */
function caliperGround(g: CanvasRenderingContext2D, w: number, h: number) {
  g.save()
  g.fillStyle = '#080808'
  g.fillRect(0, 0, w, h)
  g.translate(w * 0.5, h * 0.45)
  g.scale(w * 0.7, h * 0.6)
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  r.addColorStop(0, '#26241f')
  r.addColorStop(0.78, '#080808')
  r.addColorStop(1, '#080808')
  g.fillStyle = r
  g.fillRect(-1, -1, 2, 2)
  g.restore()
}
/** factory precision (walls/Precision): the caliper closing on the panel's edge, twice, then held on its reading; a phone's box or a wide screen's */
function WpPrecision() {
  const live = useMemo(() => ({ current: true }), [])
  const shot = useMemo(() => () => CALIPER_SHOT, [])
  const step = useMemo(() => (seconds: number) => advance(seconds), [])
  const clockAt = useMemo(() => (s: number) => s, [])
  useFilm(Math.ceil(CALIPER_STILL) + 1, 0, caliperGround, step, clockAt)
  return (
    <Frame background="#080808">
      <Stage3D shadows keyLight={false} film>
        <CellRig shotAt={shot} size={CALIPER_SIZE} live={live} />
        <MovingKeyLight focus={CALIPER_SHOT.target} reach={0.8} offset={[-4, 10, 7.5]} />
        <CaliperScene live={live} />
      </Stage3D>
    </Frame>
  )
}

/** a stream's building going up on a wide screen (walls/Streams: BuildPinned), its whole play (9 s) */
function WideStreamBuild({ id }: { id: BuildId }) {
  const bus = useMemo(createBus, [])
  const room = useMemo(() => ({ current: WIDE_STREAM }), [])
  const building = useMemo(() => buildingOf(id), [id])
  return (
    <Track from={0} to={1} frames={9 * FPS + 1} ground={hangGround} background={HANG_GROUND} keyLight={false} settle={24}>
      {(t) => <StreamScene progress={t} bus={bus} room={room} building={building} />}
    </Track>
  )
}

/** the systems', the floors' or the streams' band on a wide screen (unitized/More: MoreColumns; data/More: MoreWide;
 * walls/Streams: StreamsColumns): all but the
 * page's own (`current`), each swaying once in 16 s on the page's ground, as the band shows them once risen */
function WideMore({ kind, current }: { kind: 'systems' | 'flooring' | 'wp-streams'; current: string | null }) {
  const live = useMemo(() => ({ current: true }), [])
  const step = useMemo(() => (seconds: number) => advance(seconds), [])
  const clockAt = useMemo(() => (s: number) => s, [])
  useFilm(SWAY, 4, hangGround, step, clockAt)
  const ids: string[] = kind === 'systems' ? SYSTEMS.map((s) => s.id) : kind === 'flooring' ? FLOORING_APPS.map((a) => a.id) : WP_STREAMS.map((s) => s.id)
  const pick = ids.map((_, n) => n).filter((n) => ids[n] !== current)
  return (
    <Frame background={HANG_GROUND}>
      <Stage3D shadows keyLight={false} film>
        {kind === 'systems' ? (
          <SystemsTrio play hover={null} live={live} pick={pick} fill={pick.length === ids.length ? 0.62 : 0.7} headroom={0.13} />
        ) : kind === 'flooring' ? (
          <FlooringTrio play hover={null} live={live} pick={pick} />
        ) : (
          <WallsTrio ids={pick.map((n) => WP_TRIO[n])} play hover={null} live={live} />
        )}
      </Stage3D>
    </Frame>
  )
}

function Film() {
  const more = WIDE ? /^(systems|flooring|wp-streams)-more(?:-(\w+))?$/.exec(scene) : null
  if (more) return <WideMore kind={more[1] as 'systems' | 'flooring' | 'wp-streams'} current={more[2] ?? null} />
  if (WIDE && scene === 'unitized-layers') return <WideLayers />
  if (WIDE && (scene === 'wp-panel30' || scene === 'wp-panel100')) return <WidePanel which={scene === 'wp-panel30' ? 30 : 100} />
  const build = WIDE ? /^wp-(hub|rc|peb)-build$/.exec(scene) : null
  if (build) return <WideStreamBuild id={build[1] as BuildId} />
  const card = WIDE ? /^(unitized-flaw|rainscreen-trade|aw-fail-card|sc-threat-card)-(\d)$/.exec(scene) : null
  if (card) return <WideCard kind={card[1]} k={Number(card[2]) - 1} />
  if (WIDE && ['flooring-features', 'dc-build', 'aw-solution', 'sc-build', 'wp-answers', 'dc-frame', 'aw-frame', 'sc-frame', 'rainscreen-bridge', 'unitized-answers', 'stud-cast', 'rainscreen-install', 'stud-site', 'unitized-hang'].includes(scene)) return <WideRun name={scene} />
  if (scene === 'wp-hero') return WIDE ? <WpHeroLoop /> : <WpHero />
  if (scene === 'wp-tests') return <WpTests />
  if (scene === 'wp-precision') return <WpPrecision />
  if (scene === 'wp-answers') return <WpAnswers />
  if (scene === 'wp-panel30') return <WpPanel which={30} />
  if (scene === 'wp-panel100') return <WpPanel which={100} />
  if (scene.startsWith('wp-')) return <WpCard id={scene.slice('wp-'.length)} />
  if (scene === 'sc-hero') return <ScHero />
  if (scene === 'sc-threat') return <ScThreat />
  if (scene === 'sc-build') return <ScBuild />
  if (scene === 'sc-frame') return <ScFrame />
  if (scene === 'aw-hero') return <AwHero />
  if (scene === 'aw-fail') return <AwFail />
  if (scene === 'aw-solution') return <AwSolution />
  if (scene === 'aw-frame') return <AwFrame />
  if (scene === 'dc-hero') return <DcHero />
  if (scene === 'dc-build') return <DcBuild />
  if (scene === 'dc-frame') return <DcFrame />
  if (scene === 'flooring-hero') return <FlooringHero />
  if (scene === 'flooring-features') return <FlooringFeatures />
  if (scene.startsWith('flooring-')) return <FlooringCard id={scene.slice('flooring-'.length)} />
  if (scene.startsWith('systems-')) return <SystemCard id={scene.slice('systems-'.length)} />
  if (scene === 'unitized-hero') return <UnitizedHero />
  if (scene === 'unitized-layers') return <UnitizedLayers />
  if (scene === 'unitized-hang') return <UnitizedHang />
  if (scene === 'rainscreen-hero') return <RainscreenHero />
  if (scene.startsWith('rainscreen-barrier-')) return <ListingPointFilm scenes={BARRIER} n={Number(scene.slice(-1)) - 1} keyLight={WIDE} />
  if (scene === 'rainscreen-install') return <RainscreenInstall />
  if (scene === 'rainscreen-bridge') return <RainscreenBridge />
  if (scene === 'stud-hero') return <StudHero />
  if (scene.startsWith('stud-components-')) return <ListingPointFilm scenes={COMPONENTS} n={Number(scene.slice(-1)) - 1} shadows ground="#080808" />
  if (scene === 'stud-cast') return <StudCast />
  if (scene === 'stud-site') return <StudSite />
  return <OverviewHero />
}

createRoot(document.getElementById('root')!).render(<Film />)
