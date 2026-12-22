import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Sun } from '../../facade/three/stud/Sun'
import type { Progress } from '../../facade/progress'
import { prefersReducedMotion } from '../../lib/motion'
import { Lines } from '../../flooring/data/three/dc'
import { ink, useDrawing, useInkResolution } from '../../flooring/data/three/draw'
import { slab, slabs, useWallTextures } from './kit'
import type { Test } from '../content'

/**
 * One of the three impact tests in its black box, as the Stud Frame components are shown (owner, 22 Dec 2026: "Built to
 * breathe with the heat"; Listings): over a fine grid going into the dark, it opens on the whole rig, the bag, the ball or
 * the weight drawn back, and while its listing holds makes one move, played by the scroll: let go, it swings or falls onto
 * a piece of the insulated panel as the camera comes in; at the blow the scroll goes slowly through a third of a second; a
 * wave runs out from the point across the face, lighting the mesh in the concrete as it passes; the panel gives a hair and
 * springs back. It stays there, the wave coming again now and then, faintly.
 *
 * It shows how the test is made and where the force goes, never what a laboratory found: no mark, crack or result is
 * drawn (content: REVIEW.tests). The movement of the panel, and the ball, are drawn larger than they are, so they read.
 */

const DEG = Math.PI / 180
const G = 9.81
/** let go at (s of the test's own time) */
const GO = 0.1

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

const PIVOT_Y = 2.6
const HALF = 0.05
const BAG = { r: 0.19, h: 0.82, l: 1.45, top: 50 * DEG }
const BALL = { r: 0.08, l: 1.5, top: 62 * DEG }
const WEIGHT = { r: 0.15, h: 0.26, top: 1.35 }
const BAG_X = HALF + BAG.r
const BALL_X = HALF + BALL.r
const LIE = 0.62

/** when each strikes, and when it has come to rest against the panel (s) */
const HIT: Record<Test['id'], number> = {
  bag: GO + (Math.PI / 2) * Math.sqrt(BAG.l / G),
  ball: GO + (Math.PI / 2) * Math.sqrt(BALL.l / G),
  weight: GO + Math.sqrt((2 * WEIGHT.top) / G),
}
const REST: Record<Test['id'], number> = { bag: HIT.bag + Math.PI * Math.sqrt(BAG.l / G), ball: HIT.ball + Math.PI * Math.sqrt(BALL.l / G), weight: HIT.weight + 0.7 }
/** the listing's move (0..1) as the test's own time: let go, the blow (a third of a second over nearly half the move), to rest */
const STRIKE = 0.44
const SLOW = 0.32
export function testTime(id: Test['id'], t: number) {
  if (t <= 0.06) return 0
  if (t < STRIKE) return GO + ((HIT[id] - GO) * (t - 0.06)) / (STRIKE - 0.06)
  if (t < 0.86) return HIT[id] + (SLOW * (t - STRIKE)) / (0.86 - STRIKE)
  return HIT[id] + SLOW + ((REST[id] - HIT[id] - SLOW) * (t - 0.86)) / 0.14
}
/** how long ago it struck at s (s; less than nothing before it) */
export const sinceHit = (id: Test['id'], s: number) => s - HIT[id]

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
  return at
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
  return Math.max(0, at)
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

/** the view each opens on, the same scale for all three, and the one it comes in to: the point struck */
interface View {
  target: V3
  dist: number
  azim: number
  elev: number
}
const OPEN: Record<Test['id'], View> = {
  bag: { target: [0.36, 1.3, 0], dist: 10.2, azim: 0, elev: 11 },
  ball: { target: [0.36, 1.3, 0], dist: 10.2, azim: 0, elev: 11 },
  weight: { target: [0, 1.32, 0], dist: 10.2, azim: 4, elev: 13 },
}
const near = (id: Test['id'], off: V3, dist: number, azim: number, elev: number): View => {
  const p = inWorld(POINT[id])
  return { target: [p[0] + off[0], p[1] + off[1], p[2] + off[2]], dist, azim, elev }
}
const CLOSE: Record<Test['id'], View> = {
  bag: near('bag', [0.02, -0.02, 0], 5.4, 14, 7),
  ball: near('ball', [-0.04, -0.02, 0], 4.7, 16, 7),
  weight: near('weight', [0, 0.16, 0], 5.2, 10, 24),
}
/** the shape of the black box on a wide screen; a narrower one stands the camera further off */
const ASPECT = 1.05

/** the wave from the blow, over the struck face: a ring running out, the mesh in the concrete lit where it passes */
const WAVE = `uniform float uAge; uniform float uGain; uniform float uHard; uniform vec2 uPoint; varying vec2 vP;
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
  gl_FragColor = vec4(c, clamp(a, 0.0, 0.92) * uGain);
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

/** the studio's: the sun from the right, in front, across the struck face; the floor's grid (the Stud Frame components') */
const LIGHT: V3 = [5, 9, 7]
const GRID: [number, number, string, string] = [14, 56, '#2e2e2e', '#232323']
const GHOSTS = 5
/** the wave coming again, once it stands: how often (s), at what share of the blow's own pace, and how strongly */
const AGAIN = { every: 4.2, pace: 0.2, gain: 0.8 }

export function TestScene({ kind, t, live }: { kind: Test['id']; t: Progress; live: { current: boolean } }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const scene = useThree((s) => s.scene)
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
      steel: std('#6a7178', { metalness: 0.55, roughness: 0.42 }),
      bright: std('#d3d8dc', { metalness: 0.95, roughness: 0.16 }),
      bag: std('#b79a6e', { roughness: 0.95 }),
      seam: std('#8a7048', { roughness: 1 }),
      band: std('#f3b900', { roughness: 0.55 }),
      cable: std('#9aa0a5', { roughness: 0.6 }),
      ghosts: Array.from({ length: GHOSTS }, () => new THREE.MeshBasicMaterial({ color: kind === 'bag' ? '#c4a679' : '#e6e9ea', transparent: true, opacity: 0, depthWrite: false })),
      ground: new THREE.ShadowMaterial({ color: '#000000', transparent: true, opacity: 0.42, depthWrite: false }),
      wave: new THREE.ShaderMaterial({
        uniforms: { uAge: { value: 0 }, uGain: { value: 1 }, uHard: { value: kind === 'bag' ? 0 : 1 }, uPoint: { value: new THREE.Vector2(0, kind === 'weight' ? 0 : POINT[kind][1] - 0.08) } },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: WAVE,
        transparent: true,
        depthWrite: false,
      }),
    }
  }, [tex, kind])
  const arcInk = useMemo(() => ink(1.2, '#fdd001', 0.75), [])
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
      floor: new THREE.PlaneGeometry(14, 14),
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
  /** its own clock, once it stands: the wave's coming again (s) */
  const idle = useRef(0)
  /** where the light falls, and how far its shadows reach (Sun) */
  const focus = useRef(new THREE.Vector3())
  const reach = useRef(3)
  useEffect(() => {
    const f = () => invalidate()
    t.listeners.add(f)
    return () => void t.listeners.delete(f)
  }, [t, invalidate])
  // the floor's grid goes into the dark
  useEffect(() => {
    const fog = new THREE.Fog('#080808', 12, 22)
    scene.fog = fog
    return () => void (scene.fog = null)
  }, [scene])
  useFrame((_, delta) => {
    const v = clamp01(t.value)
    const s = testTime(kind, v)
    const u = sinceHit(kind, s)
    const on = !reduced && live.current
    // the camera: the whole rig, then in on the point as it is struck, and held there
    const k = ease(clamp01((v - 0.12) / 0.36))
    const [a, b] = [OPEN[kind], CLOSE[kind]]
    const mix = (x: number, y: number) => x + (y - x) * k
    const target = [0, 1, 2].map((i) => mix(a.target[i], b.target[i])) as V3
    const pull = Math.max(1, ASPECT / (size.width / Math.max(1, size.height)))
    const d = Math.exp(mix(Math.log(a.dist), Math.log(b.dist))) * pull
    const az = (mix(a.azim, b.azim) + (on ? 0.8 * Math.sin((performance.now() / 1000) * ((Math.PI * 2) / 13)) : 0)) * DEG
    const el = mix(a.elev, b.elev) * DEG
    camera.fov = 26
    camera.position.set(target[0] + d * Math.cos(el) * Math.sin(az), target[1] + d * Math.sin(el), target[2] + d * Math.cos(el) * Math.cos(az))
    camera.lookAt(...target)
    camera.clearViewOffset()
    camera.updateProjectionMatrix()
    focus.current.set(...target)
    reach.current = Math.max(1.6, d * 0.32)
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = d + 1.5
      scene.fog.far = d + 11
    }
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
    const fast = u < 0.02 ? clamp01((s - GO - 0.18) / 0.2) : 0
    ghosts.current.forEach((el, i) => {
      if (!el) return
      place(el, s - 0.028 * (i + 1))
      el.visible = fast > 0
      m.ghosts[i].opacity = fast * 0.24 * (1 - i / GHOSTS)
    })
    // the panel gives, and springs back
    const give = u > 0 ? Math.exp(-u * 8) * Math.sin(u * 40) * { bag: 0.02, ball: 0.007, weight: 0.012 }[kind] : 0
    struck.current?.position.set(kind === 'weight' ? 0 : -give, kind === 'weight' ? -give : 0, 0)
    // the wave: the blow's own; and once it stands, the same again now and then, fainter
    const stands = v > 0.985 && on
    idle.current = stands ? idle.current + Math.min(delta, 1 / 20) : 0
    const again = idle.current > 0.6 ? ((idle.current - 0.6) % AGAIN.every) * AGAIN.pace : 0
    m.wave.uniforms.uAge.value = stands ? again : u > 0 ? u * 2.6 : 0
    m.wave.uniforms.uGain.value = stands ? AGAIN.gain : 1
    if (on) invalidate()
  }, -2)

  const bar = (a: V3, b: V3, key: string) => (
    <mesh key={key} geometry={g.box} material={m.steel} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} scale={[b[0] - a[0], b[1] - a[1], b[2] - a[2]]} castShadow receiveShadow />
  )
  const concrete = [m.concrete, m.edge, m.outer]
  const hangs = kind === 'bag' ? BAG_X : BALL_X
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
      <Sun focus={focus} reach={reach} offset={LIGHT} intensity={3} />
      <gridHelper args={GRID} position={[0, -0.006, 0]} />
      <group rotation={[0, TURN, 0]}>
        {kind !== 'weight' ? (
          <>
            <group ref={struck}>
              <mesh geometry={g.upLeaves} material={concrete} position={[0, 0.08, 0]} castShadow receiveShadow />
              <mesh geometry={g.upCore} material={m.core} position={[0, 0.08, 0]} castShadow receiveShadow />
              <mesh geometry={g.wave} material={m.wave} position={[HALF + 0.003, 0.08, 0]} rotation={[0, Math.PI / 2, 0]} />
            </group>
            {[-0.66, 0.66].flatMap((z) => [bar([-0.05, 0, z - 0.04], [0.05, PIVOT_Y + 0.08, z + 0.04], `p${z}`), bar([-0.75, 0, z - 0.04], [0.35, 0.06, z + 0.04], `f${z}`)])}
            {[-0.66, 0.66].map((z) => (
              <mesh key={`b${z}`} geometry={g.box} material={m.steel} position={[-0.36, 0.72, z]} rotation={[0, 0, -25 * DEG]} scale={[0.05, 1.5, 0.05]} castShadow />
            ))}
            {bar([-0.05, PIVOT_Y, -0.7], [0.05, PIVOT_Y + 0.08, 0.7], 'top')}
            {bar([0, PIVOT_Y, -0.035], [hangs + 0.06, PIVOT_Y + 0.07, 0.035], 'arm')}
            {bar([-0.05, 0.02, -0.62], [0.05, 0.08, 0.62], 'sill')}
            {m.ghosts.map((x, i) => (
              <group key={i} ref={(el) => void (ghosts.current[i] = el)} position={[hangs, PIVOT_Y, 0]} visible={false}>
                {kind === 'bag' ? bag(x) : <mesh geometry={g.ball} material={x} position={[0, -BALL.l, 0]} />}
              </group>
            ))}
            <group ref={striker} position={[hangs, PIVOT_Y, 0]} rotation={[0, 0, kind === 'bag' ? BAG.top : BALL.top]}>
              <mesh geometry={g.cable} material={m.cable} scale={kind === 'bag' ? [1, BAG.l - BAG.h / 2, 1] : [0.7, BALL.l - BALL.r, 0.7]} castShadow />
              {kind === 'bag' ? (
                bag(null)
              ) : (
                <>
                  <mesh geometry={g.ball} material={m.bright} position={[0, -BALL.l, 0]} castShadow />
                  <mesh geometry={g.eye} material={m.bright} position={[0, -BALL.l + BALL.r + 0.014, 0]} />
                </>
              )}
            </group>
            <primitive object={path.obj} />
          </>
        ) : (
          <>
            <group ref={struck}>
              <mesh geometry={g.flatLeaves} material={concrete} position={[0, LIE, 0]} castShadow receiveShadow />
              <mesh geometry={g.flatCore} material={m.core} position={[0, LIE, 0]} castShadow receiveShadow />
              <mesh geometry={g.wave} material={m.wave} position={[0, LIE + HALF + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} />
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
            </group>
          </>
        )}
      </group>
      <mesh geometry={g.floor} material={m.ground} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.004, 0]} receiveShadow />
    </group>
  )
}
