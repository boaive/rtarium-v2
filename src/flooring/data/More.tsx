import { useRef, useState, type RefObject } from 'react'
import '../../facade/overview.css'
import { Link } from '../../lib/router'
import { Arrow } from '../../facade/Shell'
import { Words, useInView } from '../../facade/Story'
import { Stage3D } from '../../facade/three/Stage3D'
import { useLive } from '../../facade/unitized/live'
import { FLOORING, FLOORING_APPS, type FlooringAppId } from '../content'
import { FlooringTrio } from '../three/FlooringTrio'
import { PhonePick } from '../../facade/PhonePick'
import { useIsCompact } from '../../lib/motion'
import { WaysCards } from '../../facade/WaysCards'
import { LoopFilm } from '../../facade/films'

/**
 * Two more ways onto a floor, in the Façade system pages' close (`fu-more`, the overview's `fct`
 * block): the heading and the way back to the overview in the first column, the other two
 * applications in the next two, each with its floor over it as the overview shows it, its number, its
 * line and Explore. Pointing at a column fills it yellow and turns its floor towards the visitor.
 */
type MoreProps = {
  current: FlooringAppId | null
  id?: string
  sectionRef?: RefObject<HTMLElement | null>
  /** a phone with no 3D: the floors' films in the cards (always on the overview); without, their still */
  films?: boolean
}

export function More(props: MoreProps) {
  return useIsCompact() ? <MoreCards {...props} /> : <MoreWide {...props} />
}

/** On a phone: Home's row of cards, as the façade pages' close (WaysCards), a floor on each */
function MoreCards({ current, id, sectionRef, films }: MoreProps) {
  const pick = FLOORING_APPS.map((_, n) => n).filter((n) => FLOORING_APPS[n].id !== current)
  const all = pick.length === FLOORING_APPS.length
  return (
    <WaysCards
      id={id ?? 'fdc-more'}
      sectionRef={sectionRef}
      lines={all ? ['Three ways', 'onto a floor.'] : ['Two more ways', 'onto a floor.']}
      overview={all ? undefined : { to: FLOORING.path, label: 'Advanced Flooring overview' }}
      label="The flooring applications"
      items={pick.map((n) => ({ id: FLOORING_APPS[n].id, title: FLOORING_APPS[n].title, path: FLOORING_APPS[n].path, num: n + 1, of: FLOORING_APPS.length }))}
      model={(i, front, play, live) => (
        // (no 3D on the overview, or a page that asks for them (`films`): the floor's film, its sway on a loop, played while
        // its card is in front: facade/films.tsx; the other application pages' cards keep their still)
        <Stage3D shadows keyLight={false} fallback={(films ?? all) ? <LoopFilm name={`flooring-${FLOORING_APPS[pick[i]].id}`} front={front} /> : <img className="ways__still" src="/img/flooring/dc-site-strip.webp" alt="" />}>
          <FlooringTrio play={play} hover={front ? 0 : null} live={live} pick={[pick[i]]} />
        </Stage3D>
      )}
    />
  )
}

function MoreWide({ current, id, sectionRef }: MoreProps) {
  const pick = FLOORING_APPS.map((_, n) => n).filter((n) => FLOORING_APPS[n].id !== current)
  // with none left out (the overview itself): all three, "Three ways onto a floor", and no way back
  const all = pick.length === FLOORING_APPS.length
  const [ref, inView] = useInView<HTMLDivElement>('0px 0px -20% 0px')
  const own = useRef<HTMLElement>(null)
  const section = sectionRef ?? own
  const live = useLive(section)
  const [hover, setHover] = useState<number | null>(null)
  // a phone: one chosen at a time, its floor lit, picked by its number or a swipe (PhonePick)
  const compact = useIsCompact()
  const [chosen, setChosen] = useState(0)
  const stage = useRef<HTMLDivElement>(null)

  return (
    <section ref={section} id={id} className={`fct fu-more ${all ? 'fu-more--all' : ''} on-light`} aria-labelledby="fdc-more-title">
      <div ref={ref} className={`fu-more__grid fc-reveal ${inView ? 'is-in' : ''}`}>
        <header className="fu-more__head">
          <Words id="fdc-more-title" className="fct__title fu-more__title" lines={all ? ['Three ways', 'onto a floor.'] : ['Two more ways', 'onto a floor.']} />
          {!all && (
            <Link to={FLOORING.path} className="fu-more__overview">
              Advanced Flooring overview
            </Link>
          )}
        </header>
        <div ref={stage} className="fct__stage fu-more__stage">
          <div className="fct__canvas" aria-hidden="true">
            <Stage3D shadows keyLight={false} fallback={<LoopFilm name={all ? 'flooring-more-wide' : `flooring-more-${current}-wide`} front />}>
              {compact ? (
                // a phone: the chosen one alone, large in the middle, rising in each time another is chosen
                <FlooringTrio key={chosen} play={inView} hover={0} live={live} pick={[pick[Math.min(chosen, pick.length - 1)]]} />
              ) : (
                <FlooringTrio play={inView} hover={hover} live={live} pick={pick} />
              )}
            </Stage3D>
          </div>
          <ol className="fct__cols fu-more__cols">
            {pick.map((n, i) => {
              const a = FLOORING_APPS[n]
              return (
                <li
                  key={a.id}
                  className={`fct-col ${hover === i ? 'is-hover' : ''}`}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover((h) => (h === i ? null : h))}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover((h) => (h === i ? null : h))}
                >
                  <div className="fct-col__text">
                    <span className="fct-col__num num">0{n + 1}</span>
                    <h3 className="fct-col__name">{a.title}</h3>
                    <p className="fct-col__line">{a.line}</p>
                    <Link to={a.path} className="fc-go fct-col__go">
                      <span className="fc-go__label">Explore</span>
                      <span className="fc-go__cell" aria-hidden="true">
                        <Arrow />
                      </span>
                    </Link>
                  </div>
                </li>
              )
            })}
          </ol>
          {compact && (
            <PhonePick items={pick.map((n) => ({ n: n + 1, title: FLOORING_APPS[n].title, line: FLOORING_APPS[n].line, path: FLOORING_APPS[n].path }))} at={Math.min(chosen, pick.length - 1)} onPick={setChosen} swipeRef={stage} />
          )}
        </div>
      </div>
    </section>
  )
}
