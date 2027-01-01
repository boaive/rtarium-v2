import { ReviewNote } from '../components/Media'
import { useIsCompact } from '../lib/motion'
import { Listings, type Listing } from '../facade/Listings'
import { ListingScreen, type ListingPoint } from '../facade/ListingScreen'
import type { LabelSpec } from '../facade/three/Stage3D'
import { Asleep } from './three/Asleep'
import { ComfortScene } from './three/ComfortScene'
import { COMFORT_DRAWINGS } from './ComfortDrawings'
import { COMFORT_STORIES, COMFORT_WORDS, type ComfortStory } from './content'

/**
 * What the wall does for the building: thermal comfort, sound comfort, fire safety, and the load it carries, laid out as the
 * Stud Frame page's "Built to breathe with the heat" (owner, 23 Dec 2026): on yellow, each one's name, what does it and the
 * data sheet's figure at the left, its 3D in the black box at the right, playing as the page scrolls (Listings; the scenes:
 * ComfortScene). A phone: that page's one held black screen (ListingScreen), each drawn in lines rather than another four
 * live scenes, as the impact tests are (ComfortDrawings).
 */

/** where each one's words stand off the drawing (px) */
const AT: Record<ComfortStory['id'], [number, number][]> = {
  thermal: [
    [-40, -58],
    [-150, 96],
    [40, -58],
  ],
  sound: [
    [-20, -66],
    [-150, 96],
    [40, -96],
  ],
  fire: [
    [-90, 74],
    [190, -46],
    [84, 74],
  ],
  load: [
    [50, -62],
    [-190, 70],
  ],
}
const labelsOf = (c: ComfortStory): LabelSpec[] => c.marks.map((text, i) => ({ id: 'abc'[i], anchor: `c-${'abc'[i]}`, text, dx: AT[c.id][i][0], dy: AT[c.id][i][1], delay: i * 120 }))

const LISTINGS: Listing[] = COMFORT_STORIES.map((c) => ({
  id: c.id,
  row: [c.name, `${c.figure.value} ${c.figure.unit}`],
  labels: labelsOf(c),
  head: (
    <>
      <h3 className="fr-name">
        {c.head[0]} <br />
        {c.head[1]}
      </h3>
      <p className="fr-say">
        {c.by} {c.line}
      </p>
      <p className="wp-fact">
        <b className="num">{c.figure.value}</b> {c.figure.unit}
        <span>{c.figure.name}</span>
      </p>
      <ReviewNote>Confirm for this panel.</ReviewNote>
    </>
  ),
  Scene: ({ t, bus, live, compact }) => (
    <ComfortScene kind={c.id} t={t} bus={bus} live={live} compact={compact}>
      <Asleep />
    </ComfortScene>
  ),
}))

const POINTS: ListingPoint[] = COMFORT_STORIES.map((c) => ({ id: c.id, head: c.name, line: `${c.by} ${c.line}`, tag: c.marks[1], Drawing: COMFORT_DRAWINGS[c.id] }))

export function Comforts() {
  return useIsCompact() ? (
    <ListingScreen id="comforts" title={COMFORT_WORDS.title} points={POINTS} />
  ) : (
    <Listings id="comforts" title={COMFORT_WORDS.title} label={COMFORT_WORDS.rows} listings={LISTINGS} fallback={(k) => <img className="wp-fin__still" src={`/img/walls/comfort-${COMFORT_STORIES[k].id}.webp`} alt="" loading="lazy" />} />
  )
}
