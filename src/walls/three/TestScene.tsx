import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Anchor } from '../../facade/three/Stage3D'
import type { LabelBus } from '../../facade/three/kit'
import type { CellShot } from '../../facade/three/CellRig'
import { prefersReducedMotion } from '../../lib/motion'
import { Lines } from '../../flooring/data/three/dc'
import { ink, useDrawing, useInkResolution } from '../../flooring/data/three/draw'
import { slab, slabs, useWallTextures } from './kit'
import type { Test } from '../content'

/**
 * One of the three impact tests, large (the concrete muscle's boxes): a soft bag let go on its cable, a steel ball on its
 * line, a weight down its guide rails, onto a piece of the insulated panel. Let go, it swings or falls at its true speed;
 * as it meets the panel time all but stops, and the camera goes in on the point; a wave runs out from it across the face,
 * lighting the mesh in the concrete as it passes; the panel gives a hair and springs back; then time runs on, it comes to
 * rest, and is drawn back up. It shows how the test is made and where the force goes, never what a laboratory found: no
 * mark, crack or result is drawn (content: REVIEW.tests). The movement of the panel, and the ball, are drawn larger than
 * they are, so they read.
 *
 * `clock` is the test's own time (s), slowed at the blow: the drawing beside it keeps to it (Muscle: HowMade).
 */

const DEG = Math.PI / 180
const G = 9.81
/** a test's loop, let go at, drawn back up over (s of its own time) */
export const LOOP = 7.6
export const GO = 0.8
const BACK: [number, number] = [5.2, 6.9]

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const ramp = (a: number, b: number, v: number) => clamp01((v - a) / (b - a))

const PIVOT_Y = 2.6
const HALF = 0.05
const BAG = { r: 0.19, h: 0.82, l: 1.45, top: 50 * DEG }
const BALL = { r: 0.08, l: 1.5, top: 62 * DEG }
const WEIGHT = { r: 0.15, h: 0.26, top: 1.35 }
const BAG_X = HALF + BAG.r
const BALL_X = HALF + BALL.r
const LIE = 0.62

/** when each strikes (s) */
export const HIT: Record<Test['id'], number> = {
  bag: GO + (Math.PI / 2) * Math.sqrt(BAG.l / G),
  ball: GO + (Math.PI / 2) * Math.sqrt(BALL.l / G),
  weight: GO + Math.sqrt((2 * WEIGHT.top) / G),
}
/** how fast time runs at s: a ninth as it strikes, eased into and out of */
export function paceAt(id: Test['id'], s: number) {
  const u = s - HIT[id]
  if (u < -0.12 || u > 0.34) return 1
  const into = clamp01((u + 0.12) / 0.09)
  const out = 1 - clamp01((u - 0.14) / 0.2)
  return 1 - 0.89 * into * out
}

/** a pendulum let go from `top` (rad) against a wall: how far off it at s; `keep`: how much of its swing each knock leaves */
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
  return at + (top - at) * ease(ramp(...BACK, s))
}
/** a weight let go from `top` (m) over the panel: how high it is over it at s */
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
  return at + (top - at) * ease(ramp(...BACK, s))
}
/** where it is at s, of its whole way: 1 as it is let go, 0 at the panel */
export function offAt(id: Test['id'], s: number) {
  if (id === 'bag') return swing(s, BAG.l, BAG.top, 0.3) / BAG.top
  if (id === 'ball') return swing(s, BALL.l, BALL.top, 0.42) / BALL.top
  return fall(s, WEIGHT.top, 0.06) / WEIGHT.top
}

/** the rig turned so the struck face and the swing towards it are both seen */
const TURN = -36 * DEG
type V3 = [number, number, number]
/** where each strikes, in the rig */
const POINT: Record<Test['id'], V3> = { bag: [HALF, PIVOT_Y - BAG.l, 0], ball: [HALF, PIVOT_Y - BALL.l, 0], weight: [0, LIE + HALF, 0] }
const inWorld = ([x, y, z]: V3): V3 => [x * Math.cos(TURN) + z * Math.sin(TURN), y, -x * Math.sin(TURN) + z * Math.cos(TURN)]
const WHOLE: Record<Test['id'], V3> = { bag: [0.45, 1.36, 0], ball: [0.45, 1.36, 0], weight: [0, 1.36, 0] }
export const TEST_SIZE: [number, number] = [2.7, 2.72]

/** the camera's shot at the test's time: the whole rig; in on the point as it strikes; back out */
export function testShot(id: Test['id'], s: number): CellShot {
  const u = s - HIT[id]
  const k = ease(clamp01((u + 0.3) / 0.28)) * (1 - ease(clamp01((u - 0.5) / 1.1)))
  const w = WHOLE[id]
  const p = inWorld(POINT[id])
  const l = (a: number, b: number) => a + (b - a) * k * 0.86
  return { target: [l(w[0], p[0]), l(w[1], p[1]), l(w[2], p[2])], azim: id === 'weight' ? 6 : 4, elev: id === 'weight' ? 13 + 9 * k : 9 - 2 * k, zoom: 1 + 0.95 * k, sway: 2.5 }
}

/** the wave from the blow, over the struck face: a ring running out, the mesh in the concrete lit where it passes */
const WAVE = `uniform float uAge; uniform float uHard; uniform vec2 uPoint; varying vec2 vP;
float line(float x, float w) { float f = abs(fract(x) - 0.5); float a = fwidth(x); return 1.0 - smoothstep(w, w + a * 1.4, 0.5 - f); }
void main() {
  if (uAge <= 0.0) discard;
  float r = length(vP - uPoint);
  float R = 1.75 * (1.0 - exp(-uAge * 3.4));
  float gone = exp(-uAge * 2.7);
  float edge = exp(-pow((r - R) / 0.035, 2.0));
  float wake = exp(-pow((r - R + 0.13) / 0.16, 2.0));
  float grid = max(line(vP.x / 0.05, 0.075), line(vP.y / 0.05, 0.075));
  float core = exp(-pow(r / mix(0.2, 0.07, uHard), 2.0)) * exp(-uAge * 6.0);
  float a = (edge * 0.85 + wake * grid + core * 0.55) * gone * 1.7;
  if (a < 0.012) discard;
  vec3 c = mix(vec3(0.99, 0.62, 0.0), vec3(0.32, 0.17, 0.05), clamp(wake * grid * 0.75 - edge, 0.0, 1.0));
  gl_FragColor = vec4(c, clamp(a, 0.0, 0.92));
  #include <colorspace_fragment>
}`

/** a dashed arc about the pivot, from the wall out to where it is let go, and a tick at its end */
function arc(x: number, l: number, top: number) {
  const L = new Lines()
  const at = (a: number, r = l): V3 => [x + r * Math.sin(a), PIVOT_Y - r * Math.cos(a), 0]
  for (let i = 0; i < 30; i += 2) L.seg(at((top * i) / 30), at((top * (i + 1)) / 30))
  L.seg(at(top, l - 0.09), at(top, l + 0.09))
  return L
}
const PATHS: Record<Test['id'], () => Lines> = { bag: () => arc(BAG_X, BAG.l, BAG.top), ball: () => arc(BALL_X, BALL.l, BALL.top), weight: () => new Lines() }

const GHOSTS = 5

export function TestScene({ kind, live, clock, bus, dark }: { kind: Test['id']; live: { current: boolean }; clock: { current: number }; bus: LabelBus; dark: boolean }) {
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const tex = useWallTextures()
  const m = useMemo(() => {
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, ...p })
    const face = (color: string) => std(color, { map: tex.face, normalMap: tex.faceN, roughness: 0.92 })
    return {
      concrete: face('#fbf8f0'),
      edge: std('#d9d4c8', { map: tex.edge, normalMap: tex.edgeN, roughness: 0.96 }),
      outer: face('#ece8de'),
      core: std('#e6dcc4', { map: tex.edge, normalMap: tex.edgeN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 1 }),
      steel: std(dark ? '#6a7178' : '#3a3e42', { metalness: 0.55, roughness: 0.42 }),
      bright: std('#d3d8dc', { metalness: 0.95, roughness: 0.16 }),
      bag: std('#b79a6e', { roughness: 0.95 }),
      seam: std('#8a7048', { roughness: 1 }),
      band: std('#f3b900', { roughness: 0.55 }),
      cable: std(dark ? '#9aa0a5' : '#191a1b', { roughness: 0.6 }),
      ghosts: Array.from({ length: GHOSTS }, () => new THREE.MeshBasicMaterial({ color: kind === 'bag' ? '#c4a679' : dark ? '#e6e9ea' : '#7d848a', transparent: true, opacity: 0, depthWrite: false })),
      ground: new THREE.ShadowMaterial({ color: dark ? '#000000' : '#2a241a', transparent: true, opacity: dark ? 0.4 : 0.2, depthWrite: false }),
      wave: new THREE.ShaderMaterial({
        uniforms: { uAge: { value: 0 }, uHard: { value: kind === 'bag' ? 0 : 1 }, uPoint: { value: new THREE.Vector2(0, kind === 'weight' ? 0 : POINT[kind][1] - 0.08) } },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: WAVE,
        transparent: true,
        depthWrite: false,
      }),
    }
  }, [tex, kind, dark])
  const arcInk = useMemo(() => ink(1.2, dark ? '#fdd001' : '#080808', 0.75), [dark])
  useInkResolution(useMemo(() => [arcInk], [arcInk]))
  const g = useMemo(() => {
    const TT = 2 * HALF
    const F = 0.015
    /** a piece of the panel, w across (z), h up, its struck face towards +x */
    const piece = (w: number, h: number) => ({
      leaves: slabs([slab(-w / 2, w / 2, 0, h, TT / 2 - F, TT / 2), slab(-w / 2, w / 2, 0, h, -TT / 2, -TT / 2 + F)]).rotateY(Math.PI / 2),
      core: slab(-w / 2 + 0.002, w / 2 - 0.002, 0.002, h - 0.002, -TT / 2 + F, TT / 2 - F).rotateY(Math.PI / 2),
    })
    const up = piece(1.2, 2.1)
    const flat = piece(0.9, 1.3)
    for (const x of [flat.leaves, flat.core]) x.translate(0, -0.65, 0).rotateZ(Math.PI / 2)
    const turned = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 48)
    const k = BAG.h / 2
    return {
      upLeaves: up.leaves,
      upCore: up.core,
      flatLeaves: flat.leaves,
      flatCore: flat.core,
      bag: turned([
        [0, -k],
        [0.07, -k],
        [0.1, -k * 0.86],
        [0.15, -k * 0.45],
        [BAG.r * 0.97, -0.06],
        [BAG.r, 0],
        [BAG.r * 0.97, 0.06],
        [0.145, k * 0.45],
        [0.08, k * 0.86],
        [0.05, k],
        [0, k],
      ]),
      belt: new THREE.CylinderGeometry(BAG.r + 0.003, BAG.r + 0.003, 0.07, 48, 1, true),
      stitch: new THREE.TorusGeometry(0.128, 0.006, 8, 48).rotateX(Math.PI / 2),
      ball: new THREE.SphereGeometry(BALL.r, 48, 32),
      eye: new THREE.TorusGeometry(0.022, 0.006, 8, 24),
      weight: turned([
        [0, 0],
        [0.05, 0.008],
        [0.085, 0.034],
        [0.1, 0.075],
        [WEIGHT.r - 0.012, 0.085],
        [WEIGHT.r, 0.097],
        [WEIGHT.r, 0.085 + WEIGHT.h - 0.012],
        [WEIGHT.r - 0.012, 0.085 + WEIGHT.h],
        [0, 0.085 + WEIGHT.h],
      ]),
      cable: new THREE.CylinderGeometry(0.008, 0.008, 1, 10).translate(0, -0.5, 0),
      box: new THREE.BoxGeometry(1, 1, 1),
      rail: new THREE.CylinderGeometry(0.018, 0.018, 1, 18).translate(0, 0.5, 0),
      // the struck face, a hair in front of it (its x across, its y up)
      wave: kind === 'weight' ? new THREE.PlaneGeometry(1.3, 0.9) : new THREE.PlaneGeometry(1.2, 2.1).translate(0, 1.05, 0),
      floor: new THREE.CircleGeometry(2.6, 64),
    }
  }, [kind])
  useEffect(
    () => () => {
      Object.values(g).forEach((x) => x.dispose())
      Object.values(m)
        .flat()
        .forEach((x) => x.dispose())
    },
    [g, m],
  )
  const path = useDrawing(useMemo(() => PATHS[kind](), [kind]), arcInk)

  const struck = useRef<THREE.Group>(null)
  const striker = useRef<THREE.Group>(null)
  const soft = useRef<THREE.Group>(null)
  const ghosts = useRef<(THREE.Group | null)[]>([])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20)
    if (!reduced && live.current) clock.current = (clock.current + dt * paceAt(kind, clock.current)) % LOOP
    const s = reduced ? 0 : clock.current
    const u = s - HIT[kind]
    const place = (el: THREE.Group | null, at: number) => {
      if (!el) return
      if (kind === 'weight') el.position.y = LIE + HALF + fall(at, WEIGHT.top, 0.06)
      else el.rotation.z = kind === 'bag' ? swing(at, BAG.l, BAG.top, 0.3) : swing(at, BALL.l, BALL.top, 0.42)
    }
    place(striker.current, s)
    // a soft bag flattens against the panel and comes back round
    if (soft.current) {
      const press = u > -0.01 ? Math.exp(-Math.max(0, u) * 9) * clamp01((u + 0.01) / 0.03) : 0
      soft.current.scale.set(1 - 0.2 * press, 1 + 0.05 * press, 1 + 0.12 * press)
      soft.current.position.x = -0.035 * press
    }
    // where it has just been, while it is fast
    const fast = s > GO + 0.18 && u < 0.02 ? clamp01((s - GO - 0.18) / 0.2) : 0
    ghosts.current.forEach((el, i) => {
      if (!el) return
      place(el, s - 0.028 * (i + 1))
      el.visible = fast > 0
      m.ghosts[i].opacity = fast * 0.24 * (1 - i / GHOSTS)
    })
    // the panel gives, and springs back
    const give = u > 0 ? Math.exp(-u * 8) * Math.sin(u * 40) * { bag: 0.02, ball: 0.007, weight: 0.012 }[kind] : 0
    struck.current?.position.set(kind === 'weight' ? 0 : -give, kind === 'weight' ? -give : 0, 0)
    m.wave.uniforms.uAge.value = u > 0 && u < 2.4 ? u * 2.1 : 0
    if (!reduced && live.current) invalidate()
  }, -2)

  const bar = (a: V3, b: V3, key: string) => (
    <mesh key={key} geometry={g.box} material={m.steel} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} scale={[b[0] - a[0], b[1] - a[1], b[2] - a[2]]} castShadow receiveShadow />
  )
  const concrete = [m.concrete, m.edge, m.outer]
  const reach = kind === 'bag' ? BAG_X : BALL_X
  /** the bag on its cable's end; a trace of it, all one shade */
  const bag = (trace: THREE.Material | null) => (
    <group position={[0, -BAG.l, 0]}>
      <group ref={trace ? undefined : soft}>
        <mesh geometry={g.bag} material={trace ?? m.bag} castShadow={!trace} receiveShadow={!trace} />
        {!trace && (
          <>
            <mesh geometry={g.belt} material={m.band} />
            {[-0.26, 0.26].map((y) => (
              <mesh key={y} geometry={g.stitch} material={m.seam} position={[0, y, 0]} />
            ))}
          </>
        )}
      </group>
    </group>
  )
  return (
    <group>
      <group rotation={[0, TURN, 0]}>
        {kind !== 'weight' ? (
          <>
            <group ref={struck}>
              <mesh geometry={g.upLeaves} material={concrete} position={[0, 0.08, 0]} castShadow receiveShadow />
              <mesh geometry={g.upCore} material={m.core} position={[0, 0.08, 0]} castShadow receiveShadow />
              <mesh geometry={g.wave} material={m.wave} position={[HALF + 0.003, 0.08, 0]} rotation={[0, Math.PI / 2, 0]} />
              <Anchor bus={bus} id="t-panel" position={[HALF, kind === 'ball' ? POINT.ball[1] : 0.42, kind === 'ball' ? 0 : 0.4]} />
            </group>
            {[-0.66, 0.66].flatMap((z) => [bar([-0.05, 0, z - 0.04], [0.05, PIVOT_Y + 0.08, z + 0.04], `p${z}`), bar([-0.75, 0, z - 0.04], [0.35, 0.06, z + 0.04], `f${z}`)])}
            {[-0.66, 0.66].map((z) => (
              <mesh key={`b${z}`} geometry={g.box} material={m.steel} position={[-0.36, 0.72, z]} rotation={[0, 0, -25 * DEG]} scale={[0.05, 1.5, 0.05]} castShadow />
            ))}
            {bar([-0.05, PIVOT_Y, -0.7], [0.05, PIVOT_Y + 0.08, 0.7], 'top')}
            {bar([0, PIVOT_Y, -0.035], [reach + 0.06, PIVOT_Y + 0.07, 0.035], 'arm')}
            {bar([-0.05, 0.02, -0.62], [0.05, 0.08, 0.62], 'sill')}
            {m.ghosts.map((x, i) => (
              <group key={i} ref={(el) => void (ghosts.current[i] = el)} position={[reach, PIVOT_Y, 0]} visible={false}>
                {kind === 'bag' ? bag(x) : <mesh geometry={g.ball} material={x} position={[0, -BALL.l, 0]} />}
              </group>
            ))}
            <group ref={striker} position={[reach, PIVOT_Y, 0]} rotation={[0, 0, kind === 'bag' ? BAG.top : BALL.top]}>
              <mesh geometry={g.cable} material={m.cable} scale={kind === 'bag' ? [1, BAG.l - BAG.h / 2, 1] : [0.7, BALL.l - BALL.r, 0.7]} castShadow />
              {kind === 'bag' ? (
                bag(null)
              ) : (
                <>
                  <mesh geometry={g.ball} material={m.bright} position={[0, -BALL.l, 0]} castShadow />
                  <mesh geometry={g.eye} material={m.bright} position={[0, -BALL.l + BALL.r + 0.014, 0]} />
                </>
              )}
              <Anchor bus={bus} id="t-body" position={[0, kind === 'bag' ? -BAG.l + 0.1 : -BALL.l, 0]} />
            </group>
            <primitive object={path.obj} />
          </>
        ) : (
          <>
            <group ref={struck}>
              <mesh geometry={g.flatLeaves} material={concrete} position={[0, LIE, 0]} castShadow receiveShadow />
              <mesh geometry={g.flatCore} material={m.core} position={[0, LIE, 0]} castShadow receiveShadow />
              <mesh geometry={g.wave} material={m.wave} position={[0, LIE + HALF + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} />
              <Anchor bus={bus} id="t-panel" position={[0.45, LIE + HALF, 0.3]} />
            </group>
            {[-0.52, 0.52].flatMap((x) => [
              bar([x - 0.05, LIE - 0.12, -0.48], [x + 0.05, LIE - HALF, 0.48], `b${x}`),
              ...[-0.42, 0.42].map((z) => bar([x - 0.04, 0, z - 0.04], [x + 0.04, LIE - 0.12, z + 0.04], `l${x}${z}`)),
              bar([x - 0.03, 0.12, -0.42], [x + 0.03, 0.17, 0.42], `t${x}`),
            ])}
            {[-0.24, 0.24].map((x) => (
              <mesh key={x} geometry={g.rail} material={m.bright} position={[x, LIE + 0.16, 0]} scale={[1, 1.94, 1]} castShadow />
            ))}
            {bar([-0.32, LIE + 2.08, -0.07], [0.32, LIE + 2.14, 0.07], 'head')}
            {bar([-0.32, LIE + 0.13, -0.05], [-0.18, LIE + 0.17, 0.05], 'fa')}
            {bar([0.18, LIE + 0.13, -0.05], [0.32, LIE + 0.17, 0.05], 'fb')}
            {bar([-0.04, 0, -0.64], [0.04, LIE + 2.14, -0.56], 'post')}
            {bar([-0.3, 0, -0.64], [0.3, 0.05, -0.56], 'sole')}
            {bar([-0.035, LIE + 2.08, -0.56], [0.035, LIE + 2.14, 0], 'yoke')}
            {m.ghosts.map((x, i) => (
              <group key={i} ref={(el) => void (ghosts.current[i] = el)} visible={false}>
                <mesh geometry={g.weight} material={x} />
              </group>
            ))}
            <group ref={striker} position={[0, LIE + HALF + WEIGHT.top, 0]}>
              <mesh geometry={g.weight} material={m.steel} castShadow receiveShadow />
              <mesh geometry={g.box} material={m.band} position={[0, 0.2, 0]} scale={[0.5, 0.05, 0.06]} castShadow />
              <Anchor bus={bus} id="t-body" position={[0.12, 0.26, 0.08]} />
            </group>
          </>
        )}
      </group>
      <mesh geometry={g.floor} material={m.ground} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} receiveShadow />
    </group>
  )
}
