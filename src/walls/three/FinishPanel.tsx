import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { prefersReducedMotion } from '../../lib/motion'
import { farRibs, panelParts } from './brochure'
import { growing, growingDepth, makeGrow } from './grow'
import { castKit, useWallTextures } from './kit'

/**
 * The brochure's panel, one of it, standing (owner, 23 Dec 2026: "only one panel must be displayed"): its two skins and the
 * cream insulation between read on its right edge. Its outer face is plain or decorative, and turns from the one to the
 * other from its foot up (grow.ts), whichever way it is changed. Changed back before it is done, it goes back down.
 */

/** the panel's width, height and thickness, each skin's; how many lengths its ribs rise in */
const W = 1.18
const H = 3.1
const T = 0.21
const SKIN = 0.028
const ROWS = 56
export const FINISH_SIZE: [number, number] = [1.5, 3.24]
export const FINISH_TARGET: [number, number, number] = [0, H / 2, 0.1]
/** seconds for the whole of a change */
const TURN = 1.7

const ease = (t: number) => t * t * (3 - 2 * t)

export function FinishPanel({ decorative }: { decorative: boolean }) {
  const invalidate = useThree((s) => s.invalidate)
  const still = useMemo(() => prefersReducedMotion(), [])
  const tex = useWallTextures()
  // (the finish it is made with; each one after is a change)
  const first = useRef(decorative)
  const grow = useMemo(() => makeGrow(first.current ? 1 : 0), [])
  const m = useMemo(() => {
    const at = { w: W, h: H, z: T }
    const k = castKit(tex)
    const own = castKit(tex)
    own.core.dispose()
    return {
      ...k,
      ribs: growing(farRibs(k.ribs, { w: W }), grow, { ...at, ribs: true }),
      margin: growing(own.face, grow, at),
      marginEdge: growing(own.edge, grow, at),
      depth: growingDepth(grow, at),
    }
  }, [tex, grow])
  const g = useMemo(() => panelParts(W, H, T, SKIN, 6, ROWS), [])
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g])
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m])

  /** how far the change is, evenly in time, and which way it is going */
  const at = useRef(1)
  const way = useRef(1)
  const now = useRef(decorative)
  useEffect(() => {
    if (now.current === decorative) return
    now.current = decorative
    if (at.current > 0 && at.current < 1) way.current *= -1
    else {
      // (from the finish it has settled on)
      grow.uFrom.value = decorative ? 0 : 1
      grow.uTo.value = decorative ? 1 : 0
      grow.uGrow.value = at.current = 0
      way.current = 1
    }
    invalidate()
  }, [decorative, grow, invalidate])
  useFrame((_, delta) => {
    const end = way.current > 0 ? 1 : 0
    if (at.current === end) return
    at.current = still ? end : Math.min(1, Math.max(0, at.current + (way.current * Math.min(delta, 1 / 20)) / TURN))
    grow.uGrow.value = ease(at.current)
    if (at.current !== end) invalidate()
  }, -3)

  const skins = [m.face, m.edge, m.face]
  return (
    <group>
      <mesh geometry={g.outer} material={skins} castShadow receiveShadow />
      <mesh geometry={g.ribs} material={m.ribs} customDepthMaterial={m.depth} castShadow receiveShadow />
      <mesh geometry={g.margins} material={[m.margin, m.marginEdge, m.margin]} customDepthMaterial={m.depth} castShadow receiveShadow />
      <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
      <mesh geometry={g.inner} material={skins} castShadow receiveShadow />
    </group>
  )
}
