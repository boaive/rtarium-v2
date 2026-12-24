import { useEffect, useMemo, useRef } from 'react'
import '../../facade/unitized.css'
import '../../facade/rainscreen.css'
import '../data.css'
import '../semi.css'
import { setShared, type Ground } from '../../three/stageStore'
import { FacadePage, usePageMeta } from '../../facade/Shell'
import { usePageSteps } from '../../facade/pageSteps'
import { useIsCompact } from '../../lib/motion'
import { Stage3D, LabelProjector, Labels, type LabelSpec } from '../../facade/three/Stage3D'
import { createBus } from '../../facade/three/kit'
import { useLive } from '../../facade/unitized/live'
import { Problems, type Problem } from '../data/Problems'
import { CARBON_BAND, Voices, type Band } from '../data/Voices'
import { More } from '../data/More'
import { Hero } from '../semi/Hero'
import { Stage, type SceneOf, type Step } from '../semi/Stage'
import { FailCards, type FailSceneOf, type Reason } from '../FailCards'
import { FloorFrame } from '../semi/FloorFrame'
import { ThreatScene } from '../semi/three/ThreatScene'
import { BuildScene } from '../semi/three/BuildScene'
import { BuildUp } from '../semi/three/BuildUp'

/**
 * Semiconductor Plant. One continuous scroll in the Data & AI Centres page's grammar, the grounds
 * taking turns:
 *
 *   the opening    yellow: a piece of a cleanroom's floor on its waffle slab, a process tool drawn on it
 *   three failures black: the line alone on a screen, then conventional screed against RTARIUM on micro-vibration, cleanroom
 *                  dust, chemicals and ESD, in one table
 *   the problem    black, one screen: a card to each of the five reasons, the nanometre a fab prints to, the
 *                  tremor that loses a die, the plant under the slab, the vapour and dust a screed lets through
 *   yield kept     yellow, pinned: how RTARIUM's floor answers each threat, in seven steps from the slab
 *   frame to floor warm white, pinned: the floor grows into the cleanroom, the fab drawn round it
 *   sign-offs      warm white: what it means for the consultant, the owner and the contractor, then
 *                  the sustainability win on black
 *   more ways      warm white: the other two applications
 *
 * Everything on the page moves with the scroll; only the 3D has motion of its own, in time.
 */

/*
 * The client's segment brief for semiconductor and electronics plants (RTARIUM Flooring Strategic
 * Briefing): vibration damping from the monolithic bond of 80 mm RC and a 20 mm RTARIUM screed; a
 * dense surface that does not dust; a stable, chemical-resistant sub-base under ESD resin coats.
 * Photographs of other fabs are open-licence and credited; RTARIUM's own are its site and studio.
 */
const PROBLEMS: Problem[] = [
  {
    id: 'vibration',
    name: 'Micro-vibration',
    problem: 'Building vibration misaligns lithography tools and destroys whole batches of wafers.',
    head: 'Damped at the slab.',
    line: '80\u00a0mm RC and 20\u00a0mm RTARIUM bond into one shock absorber, raising the floor’s damping ratio.',
  },
  {
    id: 'dust',
    name: 'Cleanroom dust',
    problem: 'Screeds delaminate over time, shedding fine dust that overwhelms the filters.',
    head: 'Dense. Zero dust.',
    line: 'An exceptionally dense surface matrix that will not dust under mechanical stress.',
  },
  {
    id: 'esd',
    name: 'Chemicals & ESD',
    problem: 'Washdowns crack and blister resin top-coats, breaking the path to ground.',
    head: 'Stable under the coat.',
    line: 'A chemical-resistant sub-base: no cracking, no bubbling, a continuous path to ground.',
  },
]

/* The client's scenes 1 and 2, as five reasons. */
const THREAT: Reason[] = [
  { id: 'standard', name: 'Printed to the nanometre', line: 'EUV scanners print circuits onto silicon wafers, under amber light.', labels: ['scanner', 'amhs'] },
  { id: 'line', name: 'One line, held still', line: 'The beam must hold its place while every line is printed.', labels: ['line'] },
  { id: 'shock', name: 'A tremor from the floor', line: 'A micro-vibration reaches the stage. The line blurs; the die is lost.', labels: ['wave', 'defect'] },
  { id: 'under', name: 'Pumps, chillers, slab creep', line: 'Plant shakes the slab, and a brittle topping passes all of it up.', labels: ['plant', 'topping'] },
  { id: 'dust', name: 'Vapour in, dust out', line: 'Moisture rises through the concrete; the screed sheds cement dust at its joints.', labels: ['vapour', 'dust'] },
]
/** the stretch of the scene each card plays: each ends on its own shot, before the scene cuts or moves to the next */
export const THREAT_BEATS: [number, number][] = [
  [0, 0.72],
  [1.05, 1.76],
  [2.05, 2.77],
  [3.05, 3.76],
  [4.1, 4.85],
]
const THREAT_LABELS: LabelSpec[] = [
  { id: 'scanner', anchor: 'tt-scanner', text: 'EUV scanner', dx: 70, dy: -60 },
  { id: 'amhs', anchor: 'tt-amhs', text: 'AMHS', dx: -50, dy: -60 },
  { id: 'line', anchor: 'tt-line', text: 'Circuit line', dx: 60, dy: -80 },
  { id: 'wave', anchor: 'tt-wave', text: 'Micro-vibration', dx: -60, dy: 70 },
  { id: 'defect', anchor: 'tt-defect', text: 'Defect', dx: 60, dy: -70 },
  { id: 'plant', anchor: 'tt-plant', text: 'Pumps, chillers, air handlers', dx: -50, dy: -70 },
  { id: 'topping', anchor: 'tt-topping', text: 'Brittle topping', dx: 60, dy: 80 },
  { id: 'vapour', anchor: 'tt-vapour', text: 'Moisture vapour', dx: 60, dy: 80 },
  { id: 'dust', anchor: 'tt-dust', text: 'Cement dust', dx: 60, dy: -70 },
]
/** a phone's: the long one under the plant, as there is no room for it beside the topping */
const THREAT_LABELS_PHONE = THREAT_LABELS.map((l) => (l.id === 'plant' ? { ...l, dx: 24, dy: 92 } : l))

/* The client's scenes 3 to 8, the first two of scene 3's actions taken as one step. */
const BUILD: Step[] = [
  { id: 'grind', name: 'Prepare the slab', head: ['Prepare', 'the slab'], line: 'Remove the old topping and grind the slab to a clean CSP-4 profile.', labels: ['csp', 'grinder'] },
  { id: 'seal', name: 'Set the barrier and levels.', head: ['Set the barrier', 'and levels.'], line: 'Apply an epoxy vapour barrier, then position the height buttons using a laser grid for millimetre-level accuracy.', labels: ['barrier', 'laser', 'button'] },
  { id: 'mesh', name: 'Lay the RTARIUM mesh', head: ['Lay the', 'RTARIUM mesh'], line: 'Set the mesh on the height buttons and secure it at the centre, leaving 5\u00a0mm of cover below and 5\u00a0mm above.', labels: ['mesh', 'low', 'mid', 'up'] },
  {
    id: 'pour',
    name: 'Pump the self-levelling screed',
    head: ['Pump the self-', 'levelling screed'],
    line: 'Pump graphene concrete using an enclosed mixer-pump, achieving an 800\u00a0mm slump flow for consistent delivery without pockets or seams.',
    labels: ['pump', 'flow'],
    clip: { src: '/video/dc-pour.mp4', poster: '/video/dc-pour.jpg', label: 'On site: concrete pumped onto the floor through the hose' },
  },
  { id: 'pore', name: 'Allow the surface to cure', head: ['Allow the', 'surface to cure'], line: 'As the concrete cures, graphene helps seal the capillaries, reducing the potential for outgassing and dust formation.', labels: ['pores'] },
  { id: 'flat', name: 'Grind the surface to a level finish', head: ['Grind the surface', 'to a level finish'], line: 'Create a single monolithic plate and grind it to an ultra-flat finish suitable for cleanroom environments.', labels: ['grinder5', 'joint'] },
  { id: 'esd', name: 'Apply the ESD coating', head: ['Apply the', 'ESD coating'], line: 'Apply a conductive primer, followed by a copper grounding grid and a high-gloss ESD top coat.', labels: ['cond', 'tape', 'coat'] },
]
const BUILD_LABELS: LabelSpec[] = [
  { id: 'csp', anchor: 'sb-csp', text: 'CSP-4 profile', dx: 60, dy: 80 },
  { id: 'grinder', anchor: 'sb-grinder', text: 'Planetary diamond grinder', dx: -50, dy: -70 },
  { id: 'barrier', anchor: 'sb-barrier', text: 'Epoxy vapour barrier', dx: 100, dy: -72 },
  { id: 'laser', anchor: 'sb-laser', text: 'Laser grid', dx: -50, dy: -80 },
  { id: 'button', anchor: 'sb-button', text: 'Height button', dx: 56, dy: 114 },
  { id: 'mesh', anchor: 'sb-mesh', text: 'RTARIUM, 10\u00a0mm', dx: -60, dy: -90 },
  { id: 'low', anchor: 'sb-low', text: '5\u00a0mm', dx: 14, dy: 0, wide: true },
  { id: 'mid', anchor: 'sb-mid', text: '10\u00a0mm', dx: 14, dy: 0, wide: true },
  { id: 'up', anchor: 'sb-up', text: '5\u00a0mm', dx: 14, dy: 0, wide: true },
  { id: 'pump', anchor: 'sb-pump', text: 'Enclosed mixer-pump', dx: -56, dy: -60 },
  { id: 'flow', anchor: 'sb-flow', text: '800\u00a0mm slump flow', dx: 60, dy: 90 },
  { id: 'pores', anchor: 'sb-pores', text: 'Capillaries sealed', dx: -40, dy: -70, wide: true },
  { id: 'grinder5', anchor: 'sb-grinder', text: 'Planetary grinder', dx: -50, dy: -70 },
  { id: 'joint', anchor: 'sb-joint', text: 'No joints', dx: 60, dy: 104 },
  { id: 'cond', anchor: 'sb-cond', text: 'Conductive primer', dx: -50, dy: 84 },
  { id: 'tape', anchor: 'sb-tape', text: 'Copper grounding grid', dx: 78, dy: 120 },
  { id: 'coat', anchor: 'sb-coat', text: 'High-gloss ESD top coat', dx: 60, dy: -90 },
]

/** screens of scroll for each build step, and each step's zoom in a phone's card */
export const BUILD_STRETCH = [1.4, 1.5, 1.5, 1.7, 1.5, 1.4, 1.6]
export const BUILD_ZOOM = [0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9]

const threatScene: FailSceneOf = (t, bus, compact, room, live) => <ThreatScene t={t} bus={bus} compact={compact} room={room} live={live} />
const buildScene: SceneOf = (t, bus, compact, room) => <BuildScene t={t} bus={bus} compact={compact} room={room} />

/* The client's messages for the three people who sign the floor off, then the sustainability win. */
const BANDS: Band[] = [
  {
    id: 'consultant',
    role: 'Fab Consultant & Process Engineer',
    head: 'Guarantee maximum vibration control.',
    line: 'The combined dampening properties of RTARIUM 3D Mesh and Graphene-SLC mute micro-vibrations to comfortably meet strict VC-D and VC-E standards, protecting high-yield lithography.',
    short: 'Mesh and Graphene-SLC damping, to VC-D and VC-E.',
    media: { kind: '3d' },
  },
  {
    id: 'owner',
    role: 'Semiconductor Developer & Facility Owner',
    head: 'Achieve absolute atmospheric containment.',
    line: 'A pore-refined, zero-outgassing matrix that completely eliminates sub-surface moisture transmission and concrete out-dusting to preserve critical ISO cleanroom classification.',
    short: 'No outgassing, no moisture, no dust: ISO class kept.',
    media: { kind: 'photo', src: '/img/flooring/sc-inspect.webp', alt: 'An engineer in a cleanroom suit at an inspection microscope under yellow light', credit: 'Photo: O. Usher, UCL MAPS, CC BY 2.0', pos: '50% 40%' },
  },
  {
    id: 'contractor',
    role: 'Specialized Sub-Contractor',
    head: 'Flawless millimetric execution.',
    line: 'A high-fluidity 800\u00a0mm slump mix that self-levels effortlessly over a lightweight, non-conductive, and non-magnetic 3D basalt mesh, cutting installation windows in half with zero risk of structural cracking.',
    short: 'Self-levels over a light, non-magnetic mesh, in half the time.',
    media: { kind: 'photo', src: '/img/flooring/dc-site-pump.webp', alt: 'RTARIUM on site: the mixer-pump, its hose across the slab and a crew levelling a strip of the floor', pos: '50% 50%' },
  },
  CARBON_BAND,
]

const MODEL_LABELS: LabelSpec[] = [
  { id: 'coat', anchor: 'su-coat', text: 'ESD top coat', dx: 56, dy: -70 },
  { id: 'mesh', anchor: 'su-mesh', text: 'RTARIUM, 10\u00a0mm', dx: -50, dy: -84 },
  { id: 'slc', anchor: 'su-slc', text: '20\u00a0mm graphene SLC', dx: -56, dy: 64 },
  { id: 'slab', anchor: 'su-slab', text: 'Post-tensioned waffle slab', dx: 50, dy: 70 },
]

function Model() {
  const host = useRef<HTMLDivElement>(null)
  const live = useLive(host)
  const bus = useMemo(createBus, [])
  return (
    <div ref={host} className="fdc-v__model" aria-hidden="true">
      <Stage3D shadows keyLight={false}>
        <BuildUp bus={bus} live={live} />
        <LabelProjector bus={bus} bottom={12} />
      </Stage3D>
      <Labels bus={bus} labels={MODEL_LABELS} shown={MODEL_LABELS.map((l) => l.id)} />
    </div>
  )
}

/** the section whose run plays with the scroll itself, left to the scroll: the build */
const FREE = ['build']
const NONE: string[] = []

export default function SemiconductorPlant() {
  usePageMeta(
    'Semiconductor Plant',
    'RTARIUM for semiconductor cleanroom floors: a 20 mm screed with non-metallic 3D basalt mesh. Micro-vibration damped, with zero outgassing and dusting.',
  )
  const hero = useRef<HTMLElement>(null)

  // the header takes the ground of whatever is under it, the footer included
  useEffect(() => {
    const read = () => {
      raf = 0
      let ground: Ground = 'light'
      document.querySelectorAll<HTMLElement>('[data-ground]').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.top <= 40 && r.bottom > 40) ground = el.dataset.ground as Ground
      })
      const footer = document.querySelector<HTMLElement>('.footer')
      if (footer && footer.getBoundingClientRect().top <= 40) ground = 'yellow'
      setShared({ ground, chapter: 'facade' })
    }
    let raf = 0
    // read a frame late: the sign-offs' ledger lays its bands out in the frame the scroll arrives in
    const on = () => {
      if (!raf) raf = requestAnimationFrame(() => (raf = requestAnimationFrame(read)))
    }
    document.documentElement.setAttribute('data-own-ground', '')
    read()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      cancelAnimationFrame(raf)
      document.documentElement.removeAttribute('data-own-ground')
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [])

  // one scroll, one step, the whole page through, as the façade pages (usePageSteps), the build playing with the scroll
  // (a phone plays its build's steps in a card by themselves, not with the scroll: nothing of it runs free there. Left
  // free, its one stop and the free run's hold kept pulling the page back to its top)
  const compact = useIsCompact()
  usePageSteps(compact ? NONE : FREE)

  return (
    <FacadePage>
      <div className="fu" data-ground="yellow">
        <Hero sectionRef={hero} />
      </div>
      <div className="fu" data-ground="black">
        <Problems
          problems={PROBLEMS}
          title="Traditional screeds were not built for semiconductor plants."
          answer="RTARIUM was."
        />
      </div>
      <div className="fu" data-ground="black">
        <FailCards
          id="threat"
          title="Where yield is lost"
          label="How a fab floor fails"
          reasons={THREAT}
          beats={THREAT_BEATS}
          labels={compact ? THREAT_LABELS_PHONE : THREAT_LABELS}
          scene={threatScene}
          fallback={<img className="fu-still" src="/img/flooring/sc-cleanroom.webp" alt="" />}
          film={{ name: 'sc-threat', frames: 240 }}
          wideFilm="sc-threat-card"
        />
      </div>
      <div className="fu" data-ground="yellow">
        <Stage
          id="build"
          title="How yield is maintained"
          steps={BUILD}
          stretch={BUILD_STRETCH}
          labels={BUILD_LABELS}
          barLabel="How the floor is built"
          fallback={<img className="fu-still" src="/img/flooring/dc-site-strip.webp" alt="" />}
          scene={buildScene}
          phoneZoom={BUILD_ZOOM}
          film="sc-build"
          wideFilm="sc-build-wide"
        />
      </div>
      <div className="fu" data-ground="light">
        <FloorFrame />
      </div>
      <div className="fu" data-ground="light">
        <Voices bands={BANDS} model={<Model />} />
      </div>
      <div className="fu" data-ground="light">
        <More current="semiconductor" films />
      </div>
    </FacadePage>
  )
}
