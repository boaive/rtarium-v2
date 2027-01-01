import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { prefersReducedMotion } from '../../lib/motion'
import { farRibs, panelParts } from './brochure'
import { frontAt, growing, makeGrow } from './grow'
import { castKit, useWallTextures } from './kit'

/**
 * The brochure's panel, one of it, standing (owner, 23 Dec 2026: "only one panel must be displayed"): its two skins and the
 * cream insulation between read on its right edge. Its outer face is plain or decorative, and turns from the one to the
 * other from its foot up (grow.ts), whichever way it is changed. Changed back before it is done, it goes back down.
 * The change is one quick sweep: a line of light goes up the panel and the new finish is there behind it (owner, 24 Dec
 * 2026: no moving in and out, faster, simple). The view itself never moves for it.
 * It is drawn at its full length, 5.8 m to its 1.2 m, in the brochure's own proportion; its thickness alone is drawn
 * twice what it is, so its two skins and its insulation read.
 */

/** the panel's width, height and thickness, each skin's; how many lengths its ribs rise in */
const W = 1.2
const H = 5.8
const T = 0.2
const SKIN = 0.036
const ROWS = 72
export const FINISH_SIZE: [number, number] = [1.6, 5.94]
export const FINISH_TARGET: [number, number, number] = [0, H / 2, 0.1]
/** seconds for the whole of a change */
const TURN = 1.3
/** the panel's share of its picture's height, which the light behind it goes up by */
const TALL = 0.9

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** (off at once, all but evenly up, and eased as it goes off the top) */
const ease = (t: number) => 0.55 * t + 0.45 * smooth(0, 1, t)

const DEG = Math.PI / 180
/** the light on it: how far round to the side it stands and how high (deg), how far it drifts either way, and how long that takes (s) */
const RAKE = { side: -46, up: 30, drift: 15, round: 16 }

/**
 * Its light, low across the ribs from the left, so each has a lit side and a shaded one; it drifts a little, slowly, and the
 * relief is seen to be relief. A second, faint, from the right, keeps the skins and the insulation on the cut edge clear.
 * (Neither casts a shadow: there is nothing for one to fall on, and in grooves this fine a shadow map only breaks them up.)
 */
export function FinishLight({ live }: { live: { current: boolean } }) {
  const still = useMemo(() => prefersReducedMotion(), [])
  const key = useRef<THREE.DirectionalLight>(null)
  const scene = useThree((s) => s.scene)
  const clock = useRef(0)
  const [, y, z] = FINISH_TARGET
  useEffect(() => {
    const l = key.current
    if (!l) return
    l.target.position.set(0, y, z)
    scene.add(l.target)
    return () => void scene.remove(l.target)
  }, [scene, y, z])
  useFrame((_, delta) => {
    if (!still && live.current) clock.current += Math.min(delta, 1 / 20)
    const a = (RAKE.side + RAKE.drift * Math.sin((clock.current * 2 * Math.PI) / RAKE.round)) * DEG
    const e = RAKE.up * DEG
    key.current?.position.set(10 * Math.cos(e) * Math.sin(a), y + 10 * Math.sin(e), z + 10 * Math.cos(e) * Math.cos(a))
  }, -2)
  return (
    <>
      <directionalLight ref={key} intensity={2.35} color="#fff6e8" />
      <directionalLight position={[8, y + 2, 1.2]} intensity={0.4} color="#ffffff" />
    </>
  )
}

/** `glow`: the light it throws on the dark behind it, moved with the change */
export function FinishPanel({ decorative, glow }: { decorative: boolean; glow: RefObject<HTMLElement | null> }) {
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
    // (what rises lies on the plain face: always drawn over it, never through it)
    for (const x of [k.ribs, own.face, own.edge]) Object.assign(x, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
    return {
      ...k,
      ribs: growing(farRibs(k.ribs, { w: W, fine: true }), grow, { ...at, ribs: true }),
      margin: growing(own.face, grow, at),
      marginEdge: growing(own.edge, grow, at),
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
    const u = ease(at.current)
    grow.uGrow.value = u
    const light = still ? 0 : smooth(0, 0.08, at.current) * (1 - smooth(0.9, 1, at.current))
    grow.uLight.value = light
    if (glow.current) {
      glow.current.style.opacity = light.toFixed(3)
      glow.current.style.transform = `translateY(${((0.5 - Math.min(1.05, Math.max(0, frontAt(u)))) * TALL * 100).toFixed(2)}%)`
    }
    if (at.current !== end) invalidate()
  }, -3)

  const skins = [m.face, m.edge, m.face]
  return (
    <group>
      <mesh geometry={g.outer} material={skins} />
      <mesh geometry={g.ribs} material={m.ribs} />
      <mesh geometry={g.margins} material={[m.margin, m.marginEdge, m.margin]} />
      <mesh geometry={g.core} material={m.core} />
      <mesh geometry={g.inner} material={skins} />
    </group>
  )
}
