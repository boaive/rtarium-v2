import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { approach } from '../../facade/three/kit'
import { MovingKeyLight } from '../../facade/three/Stage3D'
import { prefersReducedMotion } from '../../lib/motion'
import { Lines } from '../../flooring/data/three/dc'
import { ink, useDrawing, useInkResolution } from '../../flooring/data/three/draw'
import { disposeWallKit, slab, slabs, useWallTextures, wallKit } from './kit'
import type { Test } from '../content'

/**
 * The concrete muscle: the three impact tests side by side, each above its column, as the streams' buildings stand over
 * theirs (WallsTrio: its camera, its rise). Each is the test itself, on a piece of the insulated panel, on a loop: a soft
 * bag let go on its cable, a steel ball on its line, a weight down its guide rails; it comes to rest and is drawn back
 * up. They show how each test is made, never what it found: no result is drawn (content: REVIEW.tests). The rigs are
 * drawn from the tests' names; the ball is larger than it is, so it reads.
 */

const DEG = Math.PI / 180
const FOV = 10
const DIST = 14.6
const TARGET_Y = 0.2
const ELEV = 0.17
/** a rig's own room (m): how wide and how tall it stands */
const RIG = { w: 3.0, h: 2.75 }
/** a test's loop (s) */
export const TEST_LOOP = 8
/** let go at, and drawn back up over */
const GO = 0.9
const BACK: [number, number] = [5.6, 7.4]
const G = 9.81

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const ramp = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)))

/** a pendulum let go from `top` (rad) against a wall: how far off it, at s; `keep`: how much of its swing each knock leaves */
function swing(s: number, length: number, top: number, keep: number) {
  if (s < GO) return top
  const w = Math.sqrt(G / length)
  let x = (s - GO) * w
  let a = top
  let at: number
  if (x < Math.PI / 2) at = a * Math.cos(x)
  else {
    x -= Math.PI / 2
    a *= keep
    while (x > Math.PI && a > 0.004) {
      x -= Math.PI
      a *= keep
    }
    at = a > 0.004 ? a * Math.sin(x) : 0
  }
  return at + (top - at) * ease(ramp(BACK[0], BACK[1], s))
}
/** a weight let go from `top` (m) over the panel: how high it is over it, at s */
function fall(s: number, top: number, keep: number) {
  if (s < GO) return top
  let x = s - GO
  let h = top
  let at = 0
  const down = Math.sqrt((2 * h) / G)
  if (x < down) at = h - 0.5 * G * x * x
  else {
    x -= down
    h *= keep
    while (h > 0.002) {
      const t = 2 * Math.sqrt((2 * h) / G)
      if (x < t) {
        at = Math.sqrt(2 * G * h) * x - 0.5 * G * x * x
        break
      }
      x -= t
      h *= keep
    }
  }
  at = Math.max(0, at)
  return at + (top - at) * ease(ramp(BACK[0], BACK[1], s))
}

/** where the cable hangs from, and how long it is to the middle of the bag (or the ball) */
const PIVOT_Y = 2.6
/** half the panel: its struck face, from its middle */
const HALF = 0.05
const BAG = { r: 0.19, h: 0.82, l: 1.45, top: 46 * DEG }
const BALL = { r: 0.075, l: 1.5, top: 58 * DEG }
const WEIGHT = { r: 0.15, h: 0.26, top: 1.35 }
const BAG_X = HALF + BAG.r
const BALL_X = HALF + BALL.r
/** the drop test's panel: how high it lies */
const LIE = 0.62

/** a dashed arc about the pivot, from the wall out to where it is let go, and a tick at its end */
function arc(x: number, l: number, top: number) {
  const L = new Lines()
  const at = (a: number, r = l): [number, number, number] => [x + r * Math.sin(a), PIVOT_Y - r * Math.cos(a), 0]
  const n = 26
  for (let i = 0; i < n; i += 2) L.seg(at((top * i) / n), at((top * (i + 1)) / n))
  L.seg(at(top, l - 0.09), at(top, l + 0.09))
  return L
}

export function TestsTrio({ ids, play, live }: { ids: Test['id'][]; play: boolean; live: { current: boolean } }) {
  const size = useThree((s) => s.size)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const tex = useWallTextures()
  const m = useMemo(() => wallKit(tex, 'natural'), [tex])
  useEffect(() => () => disposeWallKit(m), [m])
  const mats = useMemo(
    () => ({
      steel: new THREE.MeshStandardMaterial({ color: '#3a3e42', metalness: 0.5, roughness: 0.45 }),
      bright: new THREE.MeshStandardMaterial({ color: '#c9ced3', metalness: 0.9, roughness: 0.2 }),
      bag: new THREE.MeshStandardMaterial({ color: '#b79a6e', roughness: 0.95 }),
      band: new THREE.MeshStandardMaterial({ color: '#fdd001', roughness: 0.55 }),
      cable: new THREE.MeshStandardMaterial({ color: '#191a1b', roughness: 0.6 }),
      arc: ink(1.2),
    }),
    [],
  )
  useInkResolution(useMemo(() => [mats.arc], [mats]))
  const g = useMemo(() => {
    const T = 2 * HALF
    const F = 0.015
    /** a piece of the panel, w across (z), h up, its inner face towards +x */
    const piece = (w: number, h: number) => ({
      leaves: slabs([slab(-w / 2, w / 2, 0, h, T / 2 - F, T / 2), slab(-w / 2, w / 2, 0, h, -T / 2, -T / 2 + F)]).rotateY(Math.PI / 2),
      core: slab(-w / 2 + 0.002, w / 2 - 0.002, 0.002, h - 0.002, -T / 2 + F, T / 2 - F).rotateY(Math.PI / 2),
    })
    const up = piece(1.2, 2.1)
    const flat = piece(0.9, 1.3)
    for (const x of [flat.leaves, flat.core]) x.translate(0, -0.65, 0).rotateZ(Math.PI / 2)
    const turned = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 40)
    const k = BAG.h / 2
    return {
      upLeaves: up.leaves,
      upCore: up.core,
      flatLeaves: flat.leaves,
      flatCore: flat.core,
      // the bag: two cones, base to base, its ends blunt
      bag: turned([
        [0, -k],
        [0.07, -k],
        [0.1, -k * 0.86],
        [BAG.r * 0.97, -0.05],
        [BAG.r, 0],
        [BAG.r * 0.97, 0.05],
        [0.08, k * 0.86],
        [0.05, k],
        [0, k],
      ]),
      belt: new THREE.CylinderGeometry(BAG.r + 0.003, BAG.r + 0.003, 0.07, 40, 1, true),
      ball: new THREE.SphereGeometry(BALL.r, 40, 28),
      // the weight: a drum with a round nose, its nose at y = 0
      weight: turned([
        [0, 0],
        [0.05, 0.008],
        [0.085, 0.034],
        [0.1, 0.075],
        [WEIGHT.r, 0.085],
        [WEIGHT.r, 0.085 + WEIGHT.h],
        [0, 0.085 + WEIGHT.h],
      ]),
      cable: new THREE.CylinderGeometry(0.008, 0.008, 1, 8).translate(0, -0.5, 0),
      box: new THREE.BoxGeometry(1, 1, 1),
      rail: new THREE.CylinderGeometry(0.018, 0.018, 1, 14).translate(0, 0.5, 0),
    }
  }, [])
  useEffect(
    () => () => {
      Object.values(g).forEach((x) => x.dispose())
      for (const x of [mats.steel, mats.bright, mats.bag, mats.band, mats.cable]) x.dispose()
    },
    [g, mats],
  )
  const bagArc = useDrawing(useMemo(() => arc(BAG_X, BAG.l, BAG.top), []), mats.arc)
  const ballArc = useDrawing(useMemo(() => arc(BALL_X, BALL.l, BALL.top), []), mats.arc)

  const aspect = size.width / Math.max(1, size.height)
  const depth = DIST * Math.cos(ELEV)
  const viewW = 2 * depth * Math.tan((FOV / 2) * DEG) * aspect
  const viewH = 2 * depth * Math.tan((FOV / 2) * DEG)
  const colW = viewW / ids.length
  const scale = Math.min((colW * 0.82) / RIG.w, (viewH * 0.86) / RIG.h)
  useEffect(() => {
    camera.fov = FOV
    camera.position.set(0, TARGET_Y + DIST * Math.sin(ELEV), depth)
    camera.lookAt(0, camera.position.y, 0)
    camera.setViewOffset(size.width, size.height, 0, (Math.tan(ELEV) / Math.tan((FOV / 2) * DEG)) * (size.height / 2), size.width, size.height)
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, depth, invalidate])

  const groups = useRef<(THREE.Group | null)[]>([])
  const bag = useRef<THREE.Group>(null)
  const ball = useRef<THREE.Group>(null)
  const weight = useRef<THREE.Group>(null)
  const rise = useRef<Record<string, number>>({ r0: 0, r1: 0, r2: 0 })
  const since = useRef(0)
  const clock = useRef(0)
  useEffect(() => {
    if (play && !since.current) since.current = performance.now()
    invalidate()
  }, [play, invalidate])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20)
    const now = performance.now()
    let moving = false
    ids.forEach((_, i) => {
      const due = since.current && (reduced || now - since.current > 200 + i * 200)
      if (since.current && !due) moving = true
      if (approach(rise.current, `r${i}`, due ? 1 : 0, reduced ? 1e3 : 3.2, dt, 1e-3)) moving = true
      const el = groups.current[i]
      if (!el) return
      const r = 1 - Math.pow(1 - rise.current[`r${i}`], 3)
      el.visible = r > 0.002
      el.position.set((i - (ids.length - 1) / 2) * colW, TARGET_Y - (RIG.h * scale) / 2 - (1 - r) * 0.5, 0)
      el.scale.setScalar(scale * (0.95 + 0.05 * r))
    })
    const on = !reduced && live.current && since.current > 0
    if (on) clock.current += dt
    // (each a little after the one before it; under reduced motion each stands drawn back, ready)
    const at = (i: number) => (reduced ? 0 : (clock.current + 2 * TEST_LOOP - i * 1.1) % TEST_LOOP)
    ids.forEach((id, i) => {
      if (id === 'bag' && bag.current) bag.current.rotation.z = swing(at(i), BAG.l, BAG.top, 0.3)
      if (id === 'ball' && ball.current) ball.current.rotation.z = swing(at(i), BALL.l, BALL.top, 0.42)
      if (id === 'weight' && weight.current) weight.current.position.y = LIE + HALF + fall(at(i), WEIGHT.top, 0.06)
    })
    if (moving || on) invalidate()
  }, -2)

  /** a steel member between two corners */
  const bar = (a: [number, number, number], b: [number, number, number], key: string) => (
    <mesh key={key} geometry={g.box} material={mats.steel} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} scale={[b[0] - a[0], b[1] - a[1], b[2] - a[2]]} castShadow receiveShadow />
  )
  const concrete = [m.concrete, m.edge, m.outer]
  /** the upright panel in its stand, a gantry over it for the cable, reaching out to `x` */
  const stand = (x: number) => (
    <>
      <mesh geometry={g.upLeaves} material={concrete} position={[0, 0.08, 0]} castShadow receiveShadow />
      <mesh geometry={g.upCore} material={m.core} position={[0, 0.08, 0]} castShadow receiveShadow />
      {[-0.66, 0.66].flatMap((z) => [bar([-0.05, 0, z - 0.04], [0.05, PIVOT_Y + 0.08, z + 0.04], `p${z}`), bar([-0.75, 0, z - 0.04], [0.35, 0.06, z + 0.04], `f${z}`)])}
      {[-0.66, 0.66].map((z) => (
        <mesh key={`b${z}`} geometry={g.box} material={mats.steel} position={[-0.36, 0.72, z]} rotation={[0, 0, -25 * DEG]} scale={[0.05, 1.5, 0.05]} castShadow />
      ))}
      {bar([-0.05, PIVOT_Y, -0.7], [0.05, PIVOT_Y + 0.08, 0.7], 'top')}
      {bar([0, PIVOT_Y, -0.035], [x + 0.06, PIVOT_Y + 0.07, 0.035], 'arm')}
      {bar([-0.05, 0.02, -0.62], [0.05, 0.08, 0.62], 'sill')}
    </>
  )
  const rigs: Record<Test['id'], ReactNode> = {
    bag: (
      <>
        {stand(BAG_X)}
        <group ref={bag} position={[BAG_X, PIVOT_Y, 0]} rotation={[0, 0, BAG.top]}>
          <mesh geometry={g.cable} material={mats.cable} scale={[1, BAG.l - BAG.h / 2, 1]} castShadow />
          <group position={[0, -BAG.l, 0]}>
            <mesh geometry={g.bag} material={mats.bag} castShadow receiveShadow />
            <mesh geometry={g.belt} material={mats.band} />
          </group>
        </group>
        <primitive object={bagArc.obj} />
      </>
    ),
    ball: (
      <>
        {stand(BALL_X)}
        <group ref={ball} position={[BALL_X, PIVOT_Y, 0]} rotation={[0, 0, BALL.top]}>
          <mesh geometry={g.cable} material={mats.cable} scale={[0.7, BALL.l, 0.7]} castShadow />
          <mesh geometry={g.ball} material={mats.bright} position={[0, -BALL.l, 0]} castShadow />
        </group>
        <primitive object={ballArc.obj} />
      </>
    ),
    weight: (
      <>
        <mesh geometry={g.flatLeaves} material={concrete} position={[0, LIE, 0]} castShadow receiveShadow />
        <mesh geometry={g.flatCore} material={m.core} position={[0, LIE, 0]} castShadow receiveShadow />
        {/* its two bearers, and the tower its weight runs down */}
        {[-0.52, 0.52].flatMap((x) => [
          bar([x - 0.05, LIE - 0.12, -0.48], [x + 0.05, LIE - HALF, 0.48], `b${x}`),
          ...[-0.42, 0.42].map((z) => bar([x - 0.04, 0, z - 0.04], [x + 0.04, LIE - 0.12, z + 0.04], `l${x}${z}`)),
        ])}
        {[-0.24, 0.24].map((x) => (
          <mesh key={x} geometry={g.rail} material={mats.bright} position={[x, LIE + 0.16, 0]} scale={[1, 1.94, 1]} castShadow />
        ))}
        {bar([-0.32, LIE + 2.08, -0.07], [0.32, LIE + 2.14, 0.07], 'head')}
        {bar([-0.32, LIE + 0.13, -0.05], [-0.18, LIE + 0.17, 0.05], 'fa')}
        {bar([0.18, LIE + 0.13, -0.05], [0.32, LIE + 0.17, 0.05], 'fb')}
        {/* (the tower's post stands behind, so nothing is in front of the weight) */}
        {bar([-0.04, 0, -0.64], [0.04, LIE + 2.14, -0.56], 'post')}
        {bar([-0.3, 0, -0.64], [0.3, 0.05, -0.56], 'sole')}
        {bar([-0.035, LIE + 2.08, -0.56], [0.035, LIE + 2.14, 0], 'yoke')}
        <group ref={weight} position={[0, LIE + HALF + WEIGHT.top, 0]}>
          <mesh geometry={g.weight} material={mats.steel} castShadow receiveShadow />
          <mesh geometry={g.box} material={mats.band} position={[0, 0.2, 0]} scale={[0.5, 0.05, 0.06]} castShadow />
        </group>
      </>
    ),
  }

  return (
    <>
      <MovingKeyLight focus={[0, TARGET_Y, 0]} reach={viewW / 1.7} offset={[4.5, 12, 6.5]} />
      {ids.map((id, i) => (
        <group key={id} ref={(el) => void (groups.current[i] = el)} visible={false}>
          {/* (turned so the struck face and the swing towards it are both seen) */}
          <group rotation={[0, -33 * DEG, 0]} position={[id === 'weight' ? 0 : -0.42, 0, 0]}>
            {rigs[id]}
          </group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} receiveShadow>
            <circleGeometry args={[(colW * 0.5) / scale, 64]} />
            <shadowMaterial color="#2a241a" opacity={0.18} transparent depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  )
}
