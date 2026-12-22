import { useEffect, useMemo, useRef, useState } from 'react'
import { useIsCompact } from '../lib/motion'
import { Stage3D, LabelProjector, Labels } from '../facade/three/Stage3D'
import { createBus } from '../facade/three/kit'
import { useScrollProgress, type Progress } from '../facade/progress'
import { useLive } from '../facade/unitized/live'
import { boxAt, CurtainScene } from './three/CurtainScene'
import type { Room } from './three/fit'
import { Hero, HeroOver } from './Hero'
import { Answers, AnswersWide, LABELS, type ApproachStage } from './Answers'

/** with no 3D: the panel alone, the building, the fixing, one giving way to the next as the page goes */
function Pictures({ open, t }: { open: Progress; t: Progress }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const show = () => {
      const k = open.value < 0.6 ? 0 : 1 + Math.min(1, Math.floor(t.value))
      ;[...(box.current?.children ?? [])].forEach((el, i) => ((el as HTMLElement).style.opacity = i === k ? '1' : '0'))
    }
    show()
    open.listeners.add(show)
    t.listeners.add(show)
    return () => {
      open.listeners.delete(show)
      t.listeners.delete(show)
    }
  }, [open, t])
  return (
    <div ref={box} className="wp-open__stills">
      {[0, 1, 2].map((i) => (
        <img key={i} src={`/img/walls/approach-${i}.webp`} alt="" loading={i ? 'lazy' : undefined} />
      ))}
    </div>
  )
}

/**
 * The opening and the approach as one move (owner, 21 Dec 2026: the building is to grow out of the opening's panel, stitched
 * to it). On a wide screen one stage is pinned under both: the panel the page opens on is the building's own first panel,
 * seen close. As the opening's words go up it stays, closes, grows to its height, and the building unrolls from its edges;
 * the approach's slides carry on from there, in a box that closes round the building as it grows (CurtainScene). The two sections keep their own places in the page, so its
 * stepper knows them as it did.
 *
 * Gone back up to from a slide further on, that slide is held as it was left while it goes out of sight: the stage goes
 * clear for a moment as the one gives way to the other, rather than playing the whole approach backwards.
 */
function OpeningWide() {
  const hero = useRef<HTMLElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [open] = useScrollProgress(hero, 1, 'height')
  const t = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const bus = useMemo(createBus, [])
  const room = useRef<Room>({ x: 0.36, y: 0.2, w: 0.6, h: 0.62 })
  const [shown, setShown] = useState<string[]>([])
  const live = useLive(box)

  useEffect(() => {
    const clear = () => {
      const el = stage.current
      if (!el) return
      const h = open.value
      const k = t.value > 0.02 && h < 0.999 ? Math.min(1, Math.abs(h - 0.5) * 3.2) : 1
      el.style.opacity = k > 0.995 ? '' : k.toFixed(3)
      el.toggleAttribute('data-opening', h < 0.999)
      el.style.setProperty('--box', boxAt(h).toFixed(3))
    }
    clear()
    open.listeners.add(clear)
    t.listeners.add(clear)
    return () => {
      open.listeners.delete(clear)
      t.listeners.delete(clear)
    }
  }, [open, t])

  const shared = useMemo<ApproachStage>(() => ({ t, bus, room, frame: stage, shown, setShown }), [t, bus, shown])
  return (
    <div ref={box} className="wp-open">
      <div className="wp-open__pin" aria-hidden="true">
        <div ref={stage} className="wp-open__stage fu-ans wp-ans">
          <div className="wp-box" />
          <Stage3D shadows keyLight={false} fallback={<Pictures open={open} t={t} />}>
            <CurtainScene t={t} bus={bus} room={room} open={open} live={live} />
            <LabelProjector bus={bus} bottom={110} />
          </Stage3D>
          <Labels bus={bus} labels={LABELS} shown={shown} />
        </div>
      </div>
      <div className="fu" data-ground="yellow">
        <HeroOver sectionRef={hero} />
      </div>
      <div className="fu" data-ground="yellow">
        <AnswersWide stage={shared} />
      </div>
    </div>
  )
}

export function Opening() {
  return useIsCompact() ? (
    <>
      <div className="fu" data-ground="yellow">
        <Hero />
      </div>
      <div className="fu" data-ground="yellow">
        <Answers />
      </div>
    </>
  ) : (
    <OpeningWide />
  )
}
