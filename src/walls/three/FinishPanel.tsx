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
 * The change is gone through from close by (owner, 24 Dec 2026: "the same, but with more immersiveness"): the view comes
 * down to the panel's foot, climbs its face with the ribs as they rise, and draws back from its head to the whole of it.
 * It is drawn at its full length, 5.8 m to its 1.2 m, in the brochure's own proportion; its thickness alone is drawn
 * twice what it is, so its two skins and its insulation read.
 */

/** the panel's width, height and thickness, each skin's; how many lengths its ribs rise in */
const W = 1.2
const H = 5.8
const T = 0.2
const SKIN = 0.036
const ROWS = 72
/** the room it is given at rest, and what is looked at */
const SIZE: [number, number] = [1.6, 5.94]
const TARGET: [number, number, number] = [0, H / 2, 0.1]
/** seconds for the whole of a change, and the shares of it over which the face itself changes */
const TURN = 4.6
const RISE: [number, number] = [0.13, 0.86]

const ease = (t: number) => t * t * (3 - 2 * t)
const smooth = (a: number, b: number, v: number) => ease(Math.min(1, Math.max(0, (v - a) / (b - a))))
/** how far up the change is, and how close the view, when it is this far through (evenly in time) */
const risen = (at: number) => {
  const u = Math.min(1, Math.max(0, (at - RISE[0]) / (RISE[1] - RISE[0])))
  return u + (ease(u) - u) * 0.6
}
const closeAt = (at: number) => smooth(0, 0.27, at) * (1 - smooth(0.74, 1, at))

const DEG = Math.PI / 180
/** the light on it: how far round to the side it stands and how high (deg), how far it drifts either way, and how long that takes (s) */
const RAKE = { side: -46, up: 30, drift: 15, round: 16 }
/** the view at rest, and close by: round and up (deg; from the panel's foot to its head), lens, how much of its length it
 * sees (m) and the most of its place the panel takes up, how far aside it stands (of the screen), and its light's turn */
const REST = { azim: 33, elev: 4, fov: 26, zoom: 1.15, sway: 3 }
const CLOSE = { azim: [58, 38], elev: [-26, 15], fov: 42, sees: 1.6, wide: 0.6, aside: -0.045, side: -20 }

/** where the panel stands at rest, in the canvas (px, from its top left) */
export interface Place {
  x: number
  y: number
  w: number
  h: number
}

/**
 * The view: the whole panel, in its place; and through a change (`change`: how far through, 0..1), from close by. `dusk`:
 * the shade over the picture's top and foot, which comes with it, so the panel runs out into the dark and not to an edge.
 */
export function FinishView({ change, place, dusk, live }: { change: { current: number }; place: { current: Place | null }; dusk: RefObject<HTMLElement | null>; live: { current: boolean } }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const still = useMemo(() => prefersReducedMotion(), [])
  const cur = useRef<number[] | null>(null)
  useFrame((_, delta) => {
    const at = change.current
    const c = still ? 0 : closeAt(at)
    const p = place.current ?? { x: 0, y: 0, w: size.width, h: size.height }
    const tall = Math.max(1, size.height)
    const lens = (deg: number) => 2 * Math.tan((deg / 2) * DEG)
    // at rest, the whole of it fits its place, seen through a lens of its own there
    const k = Math.max(48, p.h) / lens(REST.fov)
    const rest = Math.max((SIZE[0] * k) / (0.78 * Math.max(48, p.w)), (SIZE[1] * k) / (0.8 * Math.max(48, p.h))) / REST.zoom
    const fov0 = (2 * Math.atan(tall / k / 2)) / DEG
    // close by, the rise is kept in the middle of the picture, from the foot of the panel to its head
    const up = Math.min(1, Math.max(0, frontAt(risen(at))))
    const sees = Math.max(CLOSE.sees, (1.3 * tall) / ((place.current ? CLOSE.wide : 0.85) * Math.max(48, p.w)))
    const near = sees / lens(CLOSE.fov)
    const y = sees * 0.42 + (H - sees * 0.84) * up
    const l = (a: number, b: number) => a + (b - a) * c
    const climb = ([a, b]: number[]) => a + (b - a) * up
    const fx = (p.x + p.w / 2) / Math.max(1, size.width)
    const to = [l(TARGET[1], y), Math.exp(l(Math.log(rest), Math.log(near))), l(REST.azim, climb(CLOSE.azim)), l(REST.elev, climb(CLOSE.elev)), l(fov0, CLOSE.fov), l(fx, place.current ? fx + CLOSE.aside : fx), l((p.y + p.h / 2) / tall, 0.5), c]
    // (eased a little, so a change turned back half way turns the view round softly)
    if (!cur.current || still || (c === 0 && cur.current[7] < 0.002)) cur.current = to
    let moving = false
    const lag = 1 - Math.exp(-9 * Math.min(delta, 1 / 20))
    cur.current = cur.current.map((v, i) => {
      if (Math.abs(to[i] - v) < 1e-4) return to[i]
      moving = true
      return v + (to[i] - v) * lag
    })
    const [ty, dist, azim, elev, fov, cx, cy, close] = cur.current
    // (in before the panel has grown past the picture's edge, and out after it is back inside it)
    if (dusk.current) dusk.current.style.opacity = smooth(0, 0.3, close).toFixed(3)
    const t = performance.now() / 1000
    const idle = !still && live.current
    const az = (azim + (still ? 0 : REST.sway * Math.sin((t * Math.PI * 2) / 14))) * DEG
    const el = (elev + (still ? 0 : REST.sway * 0.22 * Math.sin((t * Math.PI * 2) / 19 + 1.3))) * DEG
    camera.fov = fov
    camera.near = Math.max(0.05, dist * 0.1)
    camera.far = dist + 20
    camera.position.set(TARGET[0] + dist * Math.cos(el) * Math.sin(az), ty + dist * Math.sin(el), TARGET[2] + dist * Math.cos(el) * Math.cos(az))
    camera.lookAt(TARGET[0], ty, TARGET[2])
    camera.setViewOffset(size.width, size.height, -(cx - 0.5) * size.width, -(cy - 0.5) * size.height, size.width, size.height)
    camera.updateProjectionMatrix()
    if (moving || idle) invalidate()
  }, -1)
  return null
}

/**
 * Its light, low across the ribs from the left, so each has a lit side and a shaded one; it drifts a little, slowly, and the
 * relief is seen to be relief. A second, faint, from the right, keeps the skins and the insulation on the cut edge clear.
 * (Neither casts a shadow: there is nothing for one to fall on, and in grooves this fine a shadow map only breaks them up.)
 * Through a change it goes lower still across the face, and the ribs are seen to stand up out of it.
 */
export function FinishLight({ change, live }: { change: { current: number }; live: { current: boolean } }) {
  const still = useMemo(() => prefersReducedMotion(), [])
  const key = useRef<THREE.DirectionalLight>(null)
  const scene = useThree((s) => s.scene)
  const clock = useRef(0)
  const [, y, z] = TARGET
  useEffect(() => {
    const l = key.current
    if (!l) return
    l.target.position.set(0, y, z)
    scene.add(l.target)
    return () => void scene.remove(l.target)
  }, [scene, y, z])
  useFrame((_, delta) => {
    if (!still && live.current) clock.current += Math.min(delta, 1 / 20)
    const a = (RAKE.side + RAKE.drift * Math.sin((clock.current * 2 * Math.PI) / RAKE.round) + (still ? 0 : CLOSE.side * closeAt(change.current))) * DEG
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

export function FinishPanel({ decorative, change }: { decorative: boolean; change: { current: number } }) {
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
    change.current = at.current
    grow.uGrow.value = risen(at.current)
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
