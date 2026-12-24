import { useIsCompact } from '../../lib/motion'
import { AnchorScene, DayScene, NightScene } from '../three/stud/ComponentScenes'
import { TrackFilm } from '../films'
import { REVIEW } from '../content'
import { ReviewNote } from '../../components/Media'
import { Listings, type Listing } from '../Listings'
import { ListingScreen, type ListingPoint } from '../ListingScreen'

/**
 * The design stage: how the skin is held and how it moves through the day, three listings in the rainscreen barrier's
 * grammar (Listings, on a wide screen; ListingScreen on a phone), each making one move (see `ComponentScenes`).
 */

const LISTINGS: Listing[] = [
  {
    id: 'anchor',
    row: ['Architectural skin', '16–20\u00a0mm'],
    head: (
      <>
        <h3 className="fr-name">
          Fixed on <br />
          flex anchors
        </h3>
        <p className="fr-say">A 16–20&nbsp;mm concrete skin, held to the steel stud frame by flexible L&#8288;-&#8288;plates.</p>
        <ReviewNote>{REVIEW.skin}</ReviewNote>
      </>
    ),
    Scene: AnchorScene,
  },
  {
    id: 'day',
    row: ['Steel stud frame', 'Flex-anchored'],
    head: (
      <>
        <h3 className="fr-name">
          Expands <br />
          in the heat
        </h3>
        <p className="fr-say">The façade expands in the heat. Flexible L&#8288;-&#8288;plates accommodate the shift.</p>
        <ReviewNote>{REVIEW.heat}</ReviewNote>
      </>
    ),
    Scene: DayScene,
  },
  {
    id: 'night',
    row: ['Cool nights', 'No cracks'],
    head: (
      <>
        <h3 className="fr-name">
          Cools <br />
          at night
        </h3>
        <p className="fr-say">As temperatures fall, the façade contracts and the flexible plates move with it, maintaining a stable, even surface.</p>
      </>
    ),
    Scene: NightScene,
  },
]

/** a phone: the three as the flooring pages' "Where the screed fails" (ListingScreen), each point its own scene */
const PHONE_POINTS: ListingPoint[] = [
  { id: 'anchor', head: 'Fixed on flex anchors', stops: [0, 1], tag: LISTINGS[0].row[0], line: 'A 16–20\u00a0mm concrete skin, held to the steel stud frame by flexible L⁠-⁠plates.', Scene: AnchorScene },
  { id: 'day', head: 'Expands in the heat', stops: [0, 1], tag: LISTINGS[1].row[0], line: 'The façade expands in the heat. Flexible L⁠-⁠plates accommodate the shift.', Scene: DayScene },
  { id: 'night', head: 'Cools at night', stops: [0, 1], tag: LISTINGS[2].row[0], line: 'As temperatures fall, the façade contracts and the flexible plates move with it, maintaining a stable, even surface.', Scene: NightScene },
]

export function Components() {
  // (no 3D: the points' film, each point's move its stretch of it, played by the scroll: films.tsx PointFilm)
  return useIsCompact() ? <ListingScreen id="components" title="Built to breathe with the heat" points={PHONE_POINTS} shadows snap film={{ name: 'stud-components', frames: 48 }} /> : (
    <Listings id="components" title="Built to breathe with the heat" label="How the skin moves with the heat" listings={LISTINGS} fallback={(k, t) => <TrackFilm name={`stud-components-${k + 1}-wide`} t={t} from={0} to={1} frames={48} />} />
  )
}
