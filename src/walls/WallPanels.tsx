import { useEffect } from 'react'
import '../facade/facade.css'
import '../facade/unitized.css'
import '../facade/overview.css'
import '../facade/overview-mobile.css'
import '../facade/rainscreen.css'
import './walls.css'
import { setShared, type Ground } from '../three/stageStore'
import { FacadePage, usePageMeta } from '../facade/Shell'
import { usePageSteps } from '../facade/pageSteps'
import { useIsCompact } from '../lib/motion'
import { Opening } from './Opening'
import { Comforts } from './Comforts'
import { Muscle } from './Muscle'
import { Say } from '../components/Say'
import { Panels } from './Panels'
import { Finishes } from './Finishes'
import { Sizes } from './Sizes'
import { Fixing } from './Fixing'
import { Performance } from './Performance'
import { Precision } from './Precision'
import { Partitions } from './Partitions'
import { Streams, SystemRoute } from './Streams'
import { MUSCLE, STREAMS, THREE_IN_ONE, WALLS } from './content'
import { useRoute } from '../lib/router'

/**
 * Insulated Curtain Walls (the Wall Panels page): one page, one continuous scroll, in the client's six sections (20 Dec
 * 2026), the grounds taking turns as on the other pages:
 *
 *   the opening        yellow: one panel, upright, its three layers standing off each other and closing again
 *   1 the approach     yellow, pinned: the building grows out of that panel, its last one lifted in, the fixing made from
 *                      behind, then through the wall to the concrete inside
 *                      then what the wall does for the building, a screen each: heat, sound, fire, load
 *   2 concrete muscle  black: its line; yellow: the three impact tests, as the Stud Frame components, played by the
 *                      scroll
 *   3 3-in-1           black: its line; yellow, pinned: the panel opened as its three layers; black: the brochure's two
 *                      finishes, plain and decorative, to choose, on the panel pulled apart; yellow: 50, 75 or 100 mm, and the panel's
 *                      size against a person; black: its figures
 *   4 factory precision  yellow: how it is made, and a caliper on its edge; warm white: fixed from behind, the
 *                      brochure's three steps (cast in, lift, bolt from behind)
 *   5 solid wall panels  black: what they are for; yellow, pinned: the solid panel opened, its parts
 *   6 built with them  warm white: choose a building; it is drawn as the panels go on; its case study
 *
 * Everything on the page moves with the scroll; only the 3D has motion of its own, in time.
 */
/** the section whose run plays with the scroll itself, left to the scroll: the approach */
const FREE = ['wall-answers']
const NONE: string[] = []

export default function WallPanels() {
  const { path } = useRoute()
  const stream = STREAMS.find((s) => s.path === path) ?? null
  usePageMeta(
    stream ? `${stream.name} · ${WALLS.title}` : WALLS.title,
    stream?.description ?? WALLS.description,
  )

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
      setShared({ ground, chapter: 'walls' })
    }
    let raf = 0
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read)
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

  // one scroll, one step, the whole page through, as the façade pages (usePageSteps), the answers playing with the scroll
  // (a phone plays its build's steps in a card by themselves, not with the scroll: nothing of it runs free there. Left
  // free, its one stop and the free run's hold kept pulling the page back to its top)
  const compact = useIsCompact()
  usePageSteps(compact ? NONE : FREE)

  // a system's own address: on a phone its own page; a wide screen, the page with that system chosen
  if (stream && compact)
    return (
      <FacadePage>
        <SystemRoute id={stream.id} />
      </FacadePage>
    )
  return (
    <FacadePage>
      <Opening />
      <div className="fu" data-ground="yellow">
        <Comforts />
      </div>
      <div className="fu" data-ground="black">
        <Say kicker={MUSCLE.title.replace('.', '')} label={MUSCLE.title} text={MUSCLE.line} />
      </div>
      <div className="fu" data-ground="yellow">
        <Muscle />
      </div>
      <div className="fu" data-ground="black">
        <Say kicker={THREE_IN_ONE.kicker} label={THREE_IN_ONE.kicker} text={THREE_IN_ONE.text} />
      </div>
      <div className="fu" data-ground={compact ? 'light' : 'yellow'}>
        <Panels which={100} />
      </div>
      <div className="fu" data-ground="black">
        <Finishes />
      </div>
      <div className="fu" data-ground="yellow">
        <Sizes />
      </div>
      <div className="fu" data-ground="black">
        <Performance />
      </div>
      <div className="fu" data-ground="yellow">
        <Precision />
      </div>
      <div className="fu" data-ground="light">
        <Fixing />
      </div>
      <div className="fu" data-ground="black">
        <Partitions />
      </div>
      <div className="fu" data-ground={compact ? 'light' : 'yellow'}>
        <Panels which={30} />
      </div>
      <div className="fu" data-ground="light">
        <Streams initial={stream?.id ?? null} />
      </div>
    </FacadePage>
  )
}
