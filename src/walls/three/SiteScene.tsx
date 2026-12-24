import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { smooth, type Progress } from '../../facade/progress'
import type { Shot } from '../../facade/three/kit'
import { craneLines } from '../../facade/three/rain/building'
import { FatLines, fatMaterial } from '../../facade/three/rain/lines'
import { prefersReducedMotion, useIsCompact } from '../../lib/motion'
import { WIRE } from '../../three/wire'
import { farRibs } from './brochure'
import { castKit, useWallTextures } from './kit'
import { B, bracketGeometry, cornerGeometry, CORNERS, EX, EY, finished, groundwork, I0, isFollowed, isOpener, JX, KERB, lintelGeometry, OX, panelGeometry, railGeometry, RAILS, scanLine, screwGeometry, SCREW_Y, SCREWS_X, SLOT, slots, TALL, wires, type Kind } from './site'
import { Upright, UPRIGHT } from './Upright'

/**
 * On site (Insulated Curtain Walls), after the Stud Frame page's (owner, 23 Dec 2026): the building a drawing on warm white,
 * the panels solid. One unbroken move from the page's opening to its end; the hall comes out of the very panel the page
 * opens on (owner, 24 Dec 2026).
 *
 *   `open`  0     the panel alone, on the page's yellow, its skins standing off its insulation and closing again
 *           0..1  it keeps its place on the screen, its middle where it was, and the white opens out from behind it
 *                 (Opening.tsx). It closes and grows to the 5.8 m it is made to; the panels before it slide out of its
 *                 one side, the hall's steel, drawn, runs out of the other, and then back, to the hall's whole depth; last,
 *                 the rails and their brackets run on from it to the next bay
 *   `t`     0..1  1  the tower crane swings the next panel in, and lowers it against its brackets
 *                 2  round its edge, past its insulation, to behind it: a screw through each bracket into the ferrules cast
 *                    in it; and back outside, where the joint between the two is sealed
 *                 3  the rest go up, on along the front and round the hall, the view going round to its other end
 *                 4  a scan rises: below it the drawing gives way to the building, its door and louvres in, and the crane goes
 *
 * Everything follows the scroll or the play; sizes and details show the principle, they are not a product drawing.
 */

/** (each of the four starts where the one before has come to rest, and nothing of it before: Site.tsx) */
export const STEPS = {
  crane: [0.005, 0.075],
  swing: [0.01, 0.215],
  lift: [0.07, 0.295],
  hook: [0.295, 0.33],
  behind: [0.33, 0.43],
  screw: [0.42, 0.505],
  front: [0.505, 0.585],
  bead: [0.57, 0.66],
  wide: [0.66, 0.745],
  fill: [0.68, 0.865],
  finish: [0.87, 0.965],
  out: [0.9, 0.99],
} as const

type V3 = [number, number, number]
const T = UPRIGHT.t
const YELLOW = '#fdd001'
/** where the panel the page opens on is on a wide screen, across and down: it keeps to it all the while the hall comes out of it */
export const ANCHOR: [number, number] = [0.735, 0.515]
/** where the next panel hangs as the crane swings it in, off the screen, from its slot: along the front, up, and out before it */
const HUNG: V3 = [11.5, 1.9, 3.6]
/** the tower crane: its mast behind the hall, its jib over it */
const MAST: V3 = [B.w * 0.5, 0, -B.d - 2.6]
const MAST_H = 12.5
const HEAD = 3
const JIB = 18
/** how far apart the opening's skins stand, and its clock (s): out, back, the loop */
const APART = 0.2
const LOOP = { out: [1.4, 3.2], back: [8.2, 9.8], all: 13, still: 5 } as const

/** a shot, and how wide its lens is (degrees) */
type View = Shot & { fov: number }
const LENS = 26

/** a shot between two others, its distance by ratio, so a long move back is as even as a short one */
function between(a: View, b: View, k: number): View {
  const l = (x: number, y: number) => x + (y - x) * k
  return {
    target: [l(a.target[0], b.target[0]), l(a.target[1], b.target[1]), l(a.target[2], b.target[2])],
    dist: Math.exp(l(Math.log(a.dist), Math.log(b.dist))),
    azim: l(a.azim, b.azim),
    elev: l(a.elev, b.elev),
    frame: [l(a.frame![0], b.frame![0]), l(a.frame![1], b.frame![1])],
    fov: l(a.fov, b.fov),
  }
}

/**
 * how far the hall has come out of the panel, at a point of the page's opening: the panel grown to its height, and the
 * view drawn back by as much, so it stands as tall on the screen; then the hall, out along the front, and back from it
 */
const held = (open: number) => smooth(0.08, 0.7, open)
const along = (open: number) => smooth(0.2, 0.9, open)
const deep = (open: number) => smooth(0.42, 1, open)
/** the rails to the next bay, run on from the hall's own as it settles: there before the first step (owner, 24 Dec 2026) */
const rails = (open: number) => smooth(0.8, 1, open)

/** the camera, the whole way: from the opening (`open` 0) to the finished building (`t` 1) */
export function siteShot(open: number, t: number, compact: boolean): View {
  /** (a wide screen: a little right of the middle, clear of the words) */
  const side = compact ? 0.5 : 0.575
  const mid = EY + TALL / 2
  const fov = LENS
  /** (the panel's middle held where it is on the screen, from the one to the other: `held`) */
  const at: [number, number] = compact ? [0.5, 0.56] : ANCHOR
  const alone: View = { target: [OX, UPRIGHT.h / 2, T / 2], dist: compact ? 11 : 10.3, azim: 38, elev: 8, frame: at, fov }
  const flown: View = { target: [OX, KERB + TALL / 2, T / 2], dist: compact ? 32 : 21, azim: 31, elev: 7, frame: at, fov }
  const seat: View = { target: [EX + 0.2, mid + 0.25, 0.1], dist: compact ? 15 : 19.5, azim: 29, elev: 7, frame: [compact ? 0.5 : 0.715, compact ? 0.55 : 0.5], fov }
  const behind: View = { target: [EX - 0.05, EY + (RAILS[1] + RAILS[2]) / 2 + 0.24, 0], dist: compact ? 6.2 : 7, azim: 151, elev: 10, frame: [side, compact ? 0.55 : 0.475], fov }
  const seal: View = { target: [JX + 0.1, mid, T], dist: compact ? 13 : 15.4, azim: 16, elev: 4, frame: [side, compact ? 0.55 : 0.485], fov }
  const wide: View = { target: [B.w * 0.5, 4.6, -B.d / 2], dist: compact ? 47 : 46, azim: -30, elev: 9, frame: [compact ? 0.5 : 0.57, compact ? 0.56 : 0.54], fov }
  const done: View = { target: [B.w * 0.46, 2.9, -B.d * 0.3], dist: compact ? 30.5 : 25.5, azim: -44, elev: 4, frame: [compact ? 0.545 : 0.712, compact ? 0.56 : 0.5], fov: 38 }
  let s = between(alone, flown, held(open))
  s = between(s, seat, smooth(STEPS.lift[0] + 0.02, STEPS.lift[1] - 0.01, t))
  s = between(s, behind, smooth(...STEPS.behind, t))
  s = between(s, seal, smooth(...STEPS.front, t))
  s = between(s, wide, smooth(...STEPS.wide, t))
  return between(s, done, smooth(STEPS.fill[1], STEPS.out[1], t))
}

const NEVER: Progress = { value: 0, listeners: new Set() }
const OPENED: Progress = { value: 1, listeners: new Set() }
const DEG = Math.PI / 180

/**
 * The scene. `open`: the page's opening, on a wide screen, or a phone's own few seconds of it before the first step
 * (Site.tsx: SiteLive); without it the hall stands from the start. Come back up to the opening from a site played through,
 * the one gives way to the other half way (the page fades the stage as it does: Opening.tsx), never played backwards.
 */
export function SiteScene({ t = NEVER, open = OPENED, live }: { t?: Progress; open?: Progress; live: { current: boolean } }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const compact = useIsCompact()
  const reduced = useMemo(() => prefersReducedMotion(), [])
  useEffect(() => {
    gl.localClippingEnabled = true
  }, [gl])
  useEffect(() => {
    const f = () => invalidate()
    for (const p of [t, open]) p.listeners.add(f)
    return () => {
      for (const p of [t, open]) p.listeners.delete(f)
    }
  }, [t, open, invalidate])

  const tex = useWallTextures()
  /** the scans: `below` and `above` it as the building is finished, `run` and `head` the rails' along their length */
  const cut = useMemo(() => {
    const up = () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const down = () => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    return { below: down(), above: up(), run: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), head: new THREE.Plane(new THREE.Vector3(1, 0, 0), 0) }
  }, [])
  const m = useMemo(() => {
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...p })
    const cast = castKit(tex)
    farRibs(cast.ribs, { w: UPRIGHT.w })
    // (each panel its own stretch of the cast's cloud, by where it stands: no two alike)
    cast.face.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#if defined(USE_INSTANCING) && defined(USE_MAP)\n vMapUv += fract(vec2(instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 0.417, instanceMatrix[3].x * 0.293 + instanceMatrix[3].z * 0.853));\n#endif')
    }
    cast.face.customProgramCacheKey = () => 'cast-lots'
    const steel = { metalness: 0.25, roughness: 0.5 }
    return {
      ...cast,
      far: farRibs(cast.face.clone(), { w: UPRIGHT.w, painted: true }),
      // (the same, for the two panels that stand alone: one material drawn both ways would be looked up twice a frame)
      farOne: farRibs(cast.face.clone(), { w: UPRIGHT.w, painted: true }),
      rail: std('#8b9096', steel),
      next: std('#8b9096', { ...steel, clippingPlanes: [cut.run] }),
      bracket: std('#c9cdd0', { metalness: 0.3, roughness: 0.42 }),
      nextBracket: std('#c9cdd0', { metalness: 0.3, roughness: 0.42, clippingPlanes: [cut.run] }),
      scan: new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false, clippingPlanes: [cut.run, cut.head], polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      screw: std('#e4e7e9', { metalness: 0.4, roughness: 0.35 }),
      ferrule: new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false }),
      rings: [0, 1, 2, 3, 4, 5].map(() => new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false, transparent: true, opacity: 0, depthWrite: false })),
      bead: std('#33312e', { roughness: 0.5 }),
      nozzle: new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false }),
      kerb: std('#d6d1ca', { roughness: 0.95 }),
      door: std('#80858a', { metalness: 0.15, roughness: 0.55, clippingPlanes: [cut.below] }),
      trim: std('#9b9d9e', { metalness: 0.2, roughness: 0.5, clippingPlanes: [cut.below] }),
      slats: std('#8c8f91', { metalness: 0.2, roughness: 0.5, clippingPlanes: [cut.below] }),
      dark: std('#2b2c2d', { roughness: 0.6, clippingPlanes: [cut.below] }),
      lining: new THREE.MeshBasicMaterial({ color: '#4a4743', clippingPlanes: [cut.below] }),
      roof: std('#b9b4ae', { roughness: 0.95, clippingPlanes: [cut.below] }),
      ground: new THREE.ShadowMaterial({ color: '#241a08', transparent: true, opacity: 0.2, depthWrite: false }),
      hook: new THREE.MeshBasicMaterial({ color: WIRE.color, transparent: true, opacity: 0 }),
    }
  }, [tex, cut])
  const draw = useMemo(() => {
    const frame = fatMaterial(WIRE.color, WIRE.width, 1)
    frame.clippingPlanes = [cut.above]
    frame.clipping = true
    const crane = fatMaterial(WIRE.color, WIRE.width, 0)
    return { frame, crane, scan: fatMaterial(YELLOW, 3, 0), rig: new THREE.LineBasicMaterial({ color: WIRE.color, transparent: true, opacity: 0 }) }
  }, [cut])

  const g = useMemo(() => {
    const seg = compact ? 2 : 4
    return {
      ribs: panelGeometry('ribs', seg),
      plain: panelGeometry('plain', seg),
      far: panelGeometry('far', seg),
      hero: panelGeometry('far', seg),
      lintel: lintelGeometry(seg),
      kerb: groundwork(),
      corner: cornerGeometry(),
      wires: wires(),
      scan: scanLine(),
      rail: railGeometry(0, I0 + 0.1),
      brackets: bracketGeometry(0, I0),
      next: railGeometry(I0 + 0.1, I0 + 3),
      nextBrackets: bracketGeometry(I0, I0 + 1),
      screw: screwGeometry(),
      ferrule: new THREE.RingGeometry(0.036, 0.056, 40).rotateY(Math.PI),
      ring: new THREE.RingGeometry(0.9, 1, 56).rotateY(Math.PI),
      bead: new THREE.BoxGeometry(0.022, 1, 0.02).translate(0, 0.5, 0),
      nozzle: new THREE.CylinderGeometry(0.03, 0.012, 0.12, 20).rotateX(Math.PI / 2).translate(0, 0, 0.07),
      floor: new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
      rig: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 2 * 4), 3)),
    }
  }, [compact])
  const crane = useMemo(() => craneLines(MAST_H, HEAD, JIB, 6), [])
  const whole = useMemo(finished, [])
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g])
  useEffect(
    () => () => {
      crane.mast.dispose()
      crane.jib.dispose()
      Object.values(whole).forEach((x) => x.dispose())
    },
    [crane, whole],
  )
  useEffect(
    () => () => {
      Object.values(m)
        .flat()
        .forEach((x) => x.dispose())
      Object.values(draw).forEach((x) => x.dispose())
    },
    [m, draw],
  )

  /** the panels: where each stands, and when it goes up (its place in the fill, 0..1; -1: up from the start) */
  const lots = useMemo(() => {
    const all = slots().filter((s) => !isFollowed(s) && !isOpener(s))
    const of = (kind: Kind) => all.filter((s) => s.kind === kind)
    return { ribs: of('ribs'), plain: of('plain'), door: of('door') }
  }, [])

  /** the panel the page opens on, and its height, from the opening's to the hall's */
  const first = useRef<THREE.Group>(null)
  const grown = useRef<THREE.Group>(null)
  /** the panel the crane brings */
  const panel = useRef<THREE.Group>(null)
  /** the hall's own drawing and steel, drawn out of the panel the page opens on */
  const hall = useRef<THREE.Group>(null)
  const apart = useRef(0)
  const ribsMesh = useRef<THREE.InstancedMesh>(null)
  const farMesh = useRef<THREE.InstancedMesh>(null)
  /** the two panels, modelled near and drawn far: the one the page opens on, the one the crane brings */
  const near = useRef<(THREE.Group | null)[]>([])
  const afar = useRef<(THREE.Mesh | null)[]>([])
  const plainMesh = useRef<THREE.InstancedMesh>(null)
  const doorMesh = useRef<THREE.InstancedMesh>(null)
  const cornerMesh = useRef<THREE.InstancedMesh>(null)
  const site = useRef<THREE.Group>(null)
  const building = useRef<THREE.Group>(null)
  const scanning = useRef<THREE.Group>(null)
  const scan = useRef<THREE.Group>(null)
  const screws = useRef<(THREE.Group | null)[]>([])
  const rings = useRef<(THREE.Mesh | null)[]>([])
  const bead = useRef<THREE.Mesh>(null)
  const nozzle = useRef<THREE.Mesh>(null)
  const jib = useRef<THREE.Group>(null)
  const block = useRef<THREE.Mesh>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const inside = useRef<THREE.DirectionalLight>(null)
  const clock = useRef(0)
  /** the camera as it stands, its shot's numbers, and the hall as it has come out so far: eased to the scroll's as one */
  const cam = useRef<number[] | null>(null)
  const was = useRef({ hero: true, fill: -1, out: -1, open: 0 })
  const tmp = useMemo(() => ({ mx: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), c: new THREE.Color(), v: new THREE.Vector3() }), [])

  // each panel cast a touch lighter or darker than the next, as real ones are
  useEffect(() => {
    const shade = (el: THREE.InstancedMesh | null, n: number, from: number) => {
      if (!el) return
      for (let i = 0; i < n; i++) {
        const r = Math.sin((i + from) * 12.9898) * 43758.5453
        el.setColorAt(i, tmp.c.setScalar(0.95 + 0.075 * (r - Math.floor(r))))
      }
      if (el.instanceColor) el.instanceColor.needsUpdate = true
    }
    shade(ribsMesh.current, lots.ribs.length, 1)
    shade(farMesh.current, lots.ribs.length, 1)
    shade(plainMesh.current, lots.plain.length, 401)
    shade(doorMesh.current, lots.door.length, 701)
    shade(cornerMesh.current, CORNERS.length, 801)
    was.current.fill = -1
  }, [lots, tmp, g, m])
  useEffect(() => {
    const l = sun.current
    if (!l) return
    scene.add(l.target)
    return () => void scene.remove(l.target)
  }, [scene])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20)
    // the opening or the site: gone back up to the opening from a site begun, one gives way to the other half way
    const back = t.value > 0.02 && open.value < 0.999
    const o = back ? (open.value < 0.5 ? open.value : 1) : open.value
    const p = back && open.value < 0.5 ? 0 : t.value
    // (and a phone's played again from its start)
    const cutTo = (back && open.value < 0.5 !== was.current.hero) || o < was.current.open - 0.6
    was.current.hero = open.value < 0.5
    was.current.open = o

    // the opening's own clock: the skins stand off, and close as the page goes on
    if (!reduced && live.current && o < 0.6) clock.current = (clock.current + dt) % LOOP.all
    const c = reduced ? LOOP.still : clock.current
    const stood = apart.current
    apart.current = o < 0.6 ? APART * smooth(...LOOP.out, c) * (1 - smooth(...LOOP.back, c)) * (1 - smooth(0, 0.2, o)) : 0

    // the view, and the hall as it comes out of the panel, eased to the scroll's together so the panel's middle never moves
    const shot = siteShot(o, p, compact)
    const shape = size.width / Math.max(1, size.height)
    // (a squarer window sees the hall from a little further off, clear of the words)
    const clear = compact ? 0 : Math.min(1.75 / 1.5, Math.max(1, 1.75 / shape)) - 1
    const pull = Math.max(1, (compact ? 1 : 1.5) / shape) * (1 + clear * held(o))
    const to = [...shot.target, Math.log(shot.dist * pull), shot.azim, shot.elev, ...shot.frame!, shot.fov, held(o), along(o), deep(o)]
    if (!cam.current || reduced || cutTo) cam.current = to
    // (the skins are set at the start of a frame, so a change in how far apart they stand shows in the next)
    let moving = apart.current !== stood
    const lag = 1 - Math.exp(-9 * dt)
    cam.current = cam.current.map((v, i) => {
      const d = to[i] - v
      if (Math.abs(d) < 1e-4) return to[i]
      moving = true
      return v + d * lag
    })
    const [tx, ty, tz, ld, az, elv, fx, fy, fov, tall, out, depth] = cam.current

    // the panel grows to the height it is made to for the hall, and up onto its kerb
    const high = (UPRIGHT.h + (TALL - UPRIGHT.h) * tall) / TALL
    first.current?.position.set(OX, KERB * tall, 0)
    grown.current?.scale.set(1, (high * TALL) / UPRIGHT.h, 1)
    afar.current[0]?.scale.set(1, high, 1)
    // the hall's kerb, steel and lines drawn out of it, along the front and then back
    if (site.current) site.current.visible = out > 0.002
    hall.current?.scale.set(Math.max(0.002, out), high, Math.max(0.02, depth))

    // the rails run on to the next slot, their brackets on them
    const run = rails(o)
    const x0 = (I0 + 0.1) * SLOT
    const xRun = run >= 1 ? 1e3 : x0 - 0.02 + 2.95 * SLOT * run
    cut.run.constant = xRun
    cut.head.constant = -(xRun - 0.22)
    if (scanning.current) scanning.current.visible = run > 0.001 && run < 0.999

    // 1. the crane: the next panel swung in along the front, brought in, lowered to its brackets, drawn up against them
    const craneIn = smooth(...STEPS.crane, p)
    const craneOut = smooth(...STEPS.out, p)
    const l = smooth(...STEPS.lift, p)
    const swung = smooth(...STEPS.swing, p)
    const inward = smooth(0.3, 0.84, l)
    const down = smooth(0.7, 0.95, l)
    const set = smooth(0.92, 1, l)
    const hooked = smooth(...STEPS.hook, p)
    const y = EY + HUNG[1] + (0.7 - HUNG[1]) * swung - 0.7 * down
    const z = HUNG[2] + (0.22 - HUNG[2]) * inward - 0.22 * set
    const now = performance.now() / 1000
    const el = panel.current
    if (el) {
      el.visible = p > STEPS.swing[0]
      el.position.set(EX + HUNG[0] * (1 - swung), y, z)
      // (it turns a touch as it hangs, and is still once it is set)
      const loose = 1 - smooth(0.7, 0.95, l)
      el.rotation.set(0, reduced ? 0 : 0.045 * Math.sin(now * 0.9) * loose, reduced ? 0 : 0.012 * Math.sin(now * 1.3) * loose)
      el.updateWorldMatrix(true, false)
    }
    draw.crane.opacity = 0.5 * WIRE.opacity * craneIn * (1 - craneOut)
    draw.crane.visible = draw.crane.opacity > 0.003
    const rigged = craneIn * (1 - hooked)
    draw.rig.opacity = 0.75 * rigged
    draw.rig.visible = m.hook.visible = rigged > 0.003
    m.hook.opacity = 0.75 * rigged
    if (el && draw.crane.visible) {
      const top = tmp.v.set(0, TALL, T / 2)
      el.localToWorld(top)
      const [hx, hy, hz] = [top.x, top.y + 1.35 + 3 * hooked, top.z]
      if (jib.current) jib.current.rotation.y = Math.atan2(-(hz - MAST[2]), hx - MAST[0])
      const yb = MAST_H + 0.4
      const a = el.localToWorld(new THREE.Vector3(-0.42, TALL, T / 2))
      const b = el.localToWorld(new THREE.Vector3(0.42, TALL, T / 2))
      const at = g.rig.getAttribute('position') as THREE.BufferAttribute
      ;(at.array as Float32Array).set([hx - 0.07, yb, hz, hx - 0.07, hy, hz, hx + 0.07, yb, hz, hx + 0.07, hy, hz, hx, hy, hz, a.x, a.y, a.z, hx, hy, hz, b.x, b.y, b.z])
      at.needsUpdate = true
      block.current?.position.set(hx, hy + 0.15, hz)
    }

    // 2. behind it: a screw through each bracket into its ferrule, one after another, a ring as each bites
    const s = (p - STEPS.screw[0]) / (STEPS.screw[1] - STEPS.screw[0])
    for (let i = 0; i < 6; i++) {
      const k = smooth(i * 0.14, i * 0.14 + 0.4, s)
      const sc = screws.current[i]
      if (sc) {
        sc.visible = p > STEPS.behind[0] + 0.03
        sc.position.z = -0.016 - 0.2 * (1 - k)
        sc.rotation.z = -k * Math.PI * 7
      }
      const ring = rings.current[i]
      const w = Math.min(1, Math.max(0, (s - i * 0.14 - 0.34) / 0.4))
      if (ring) {
        ring.scale.setScalar(0.06 + 0.17 * w)
        ring.visible = w > 0.001 && w < 0.999
        m.rings[i].opacity = Math.sin(Math.PI * Math.min(1, w * 1.15)) * 0.9
      }
    }

    // and the joint sealed, from its foot to its head
    const f = smooth(...STEPS.bead, p)
    if (bead.current) {
      bead.current.visible = f > 0.001
      bead.current.scale.y = Math.max(1e-3, TALL * f)
    }
    if (nozzle.current) {
      nozzle.current.visible = f > 0.001 && f < 0.999
      nozzle.current.position.y = EY + TALL * f
    }

    // 3. the rest go up, on along the front and round
    const fill = Math.min(1, Math.max(0, (p - STEPS.fill[0]) / (STEPS.fill[1] - STEPS.fill[0])))
    if (fill !== was.current.fill || out !== was.current.out) {
      was.current.fill = fill
      was.current.out = out
      const LAND = 0.12
      const seat = (when: number) => (when < 0 ? 1 : smooth(0, LAND, fill - when * (1 - LAND)))
      for (const [mesh, list] of [
        [ribsMesh.current, lots.ribs],
        [farMesh.current, lots.ribs],
        [plainMesh.current, lots.plain],
        [doorMesh.current, lots.door],
      ] as const) {
        if (!mesh) continue
        list.forEach((x, i) => {
          const k = seat(x.when)
          const d = 2.6 * (1 - k)
          tmp.q.setFromAxisAngle(tmp.up, x.turn)
          tmp.p.set(x.at[0] + x.out[0] * d, x.at[1] + 0.35 * (1 - k), x.at[2] + x.out[1] * d)
          tmp.s.setScalar(k <= 0 ? 0 : Math.min(1, 0.4 + k * 2.4))
          // (those up from the start slide out of the panel the page opens on, each from behind the one before it)
          if (x.when < 0 && out < 1) {
            tmp.p.set(OX + (x.at[0] - OX) * out, KERB * tall, (-0.03 * Math.abs(x.at[0] - OX) * (1 - out)) / SLOT)
            tmp.s.set(1, high, 1)
          }
          mesh.setMatrixAt(i, tmp.mx.compose(tmp.p, tmp.q, tmp.s))
        })
        mesh.instanceMatrix.needsUpdate = true
      }
      const cm = cornerMesh.current
      if (cm) {
        CORNERS.forEach((x, i) => {
          if (seat(x.when) <= 0.6) return cm.setMatrixAt(i, tmp.mx.makeScale(0, 0, 0))
          const w = x.when < 0 ? out : 1
          tmp.p.set(OX + (x.x - OX) * w, KERB * tall, x.z - 0.2 * (1 - w))
          cm.setMatrixAt(i, tmp.mx.compose(tmp.p, tmp.q.identity(), tmp.s.set(1, w < 1 ? high : 1, 1)))
        })
        cm.instanceMatrix.needsUpdate = true
      }
    }

    // 4. finished, under a second scan
    const fin = smooth(...STEPS.finish, p)
    const yFin = fin <= 0 ? -1e3 : fin >= 1 ? 1e3 : -0.1 + (B.h + 0.6) * fin
    cut.below.constant = yFin
    cut.above.constant = -yFin
    if (building.current) building.current.visible = fin > 0.001
    const line = smooth(0, 0.05, fin) * (1 - smooth(0.84, 0.92, fin))
    draw.scan.opacity = line
    draw.scan.visible = line > 0.003
    if (scan.current) scan.current.position.y = yFin

    // the camera
    const dist = Math.exp(ld)
    const on = !reduced && live.current
    // (a held view is never quite still)
    const a = (az + (on ? 1.6 * Math.sin((now * Math.PI * 2) / 14) * (2.4 - 1.4 * smooth(0, 0.3, o)) : 0)) * DEG
    const e = elv * DEG
    camera.position.set(tx + dist * Math.cos(e) * Math.sin(a), ty + dist * Math.sin(e), tz + dist * Math.cos(e) * Math.cos(a))
    camera.lookAt(tx, ty, tz)
    camera.fov = fov
    camera.near = Math.max(0.1, dist * 0.04)
    camera.far = 700
    camera.setViewOffset(size.width, size.height, -(fx - 0.5) * size.width, -(fy - 0.5) * size.height, size.width, size.height)
    camera.updateProjectionMatrix()
    // the drawing goes back a little when it is seen close, so what is being done stands out
    draw.frame.opacity = WIRE.opacity * (0.32 + 0.6 * smooth(9, 30, dist))
    // the ribs modelled near, drawn far
    const off = (2 * dist * Math.tan((fov / 2) * DEG)) / Math.max(1, size.height) > 0.0165
    if (ribsMesh.current) ribsMesh.current.visible = !off
    if (farMesh.current) farMesh.current.visible = off
    for (const x of near.current) if (x) x.visible = !off
    for (const x of afar.current) if (x) x.visible = off

    // the sun, high on the right in front; its shadows reach as far as is seen
    const lamp = sun.current
    if (lamp) {
      const reach = Math.max(3.4, Math.min(24, dist * 0.34))
      const at = Math.min(ty, 14)
      lamp.position.set(tx + 0.34 * 60, at + 0.7 * 60, tz + 0.78 * 60)
      lamp.target.position.set(tx, at, tz)
      lamp.target.updateMatrixWorld()
      const sc = lamp.shadow.camera
      if (Math.abs(sc.right - reach) > 0.02) {
        sc.left = sc.bottom = -reach
        sc.right = sc.top = reach
        sc.updateProjectionMatrix()
      }
      lamp.shadow.normalBias = reach * 0.004
    }
    // (and a lamp that comes with the camera where the sun does not reach: behind the panel, and along the hall's far end)
    if (inside.current) {
      const w = smooth(95, 150, az)
      const end = smooth(-8, -40, az)
      inside.current.intensity = 1.9 * w + 0.95 * end
      if (end > 0) inside.current.position.set(-4, 1.4, 0.5)
      else inside.current.position.set(3 * Math.sin(a - 0.5), 1.6, 3 * Math.cos(a - 0.5))
    }
    if (moving || on) invalidate()
  }, -1)

  // (kept from one render to the next: a new list would have the instanced panels made again, with nowhere to stand)
  const group4 = useMemo(() => [m.face, m.edge, m.core, m.ribs], [m])
  const groupFar = useMemo(() => [m.face, m.edge, m.core, m.far], [m])
  const farOne = useMemo(() => [m.face, m.edge, m.core, m.farOne], [m])
  return (
    <group>
      <directionalLight ref={sun} intensity={2.3} color="#fff6e8" castShadow shadow-mapSize={compact ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0003} shadow-camera-near={10} shadow-camera-far={130} />
      <directionalLight ref={inside} intensity={0} color="#fff3e0" />
      <mesh geometry={g.floor} material={m.ground} position={[EX, -0.004, 0]} receiveShadow />

      {/* the panel the page opens on, which the hall comes out of */}
      <group ref={first} position={[OX, 0, 0]}>
        <group ref={(el) => void (near.current[0] = el)}>
          <group ref={grown}>
            <Upright apart={apart} />
          </group>
        </group>
        <mesh ref={(el) => void (afar.current[0] = el)} geometry={g.hero} material={farOne} visible={false} castShadow receiveShadow />
      </group>

      <group ref={site} visible={false}>
        {/* the hall's lines, kerb and rails, scaled out of that panel's place */}
        <group ref={hall} position={[OX, 0, 0]}>
          <group position={[-OX, 0, 0]}>
            <FatLines geometry={g.wires} material={draw.frame} renderOrder={1} />
            <mesh geometry={g.kerb} material={m.kerb} castShadow receiveShadow />
            <mesh geometry={g.rail} material={m.rail} receiveShadow />
            <mesh geometry={g.brackets} material={m.bracket} receiveShadow />
          </group>
        </group>
        {/* the next panel, the crane's */}
        <group ref={panel} position={[EX, EY, 0]} visible={false}>
          <group ref={(el) => void (near.current[1] = el)}>
            <Upright h={TALL} />
            {RAILS.flatMap((y) => SCREWS_X.map((x) => <mesh key={`${x}${y}`} geometry={g.ferrule} material={m.ferrule} position={[x, y + SCREW_Y, -0.0016]} />))}
          </group>
          <mesh ref={(el) => void (afar.current[1] = el)} geometry={g.hero} material={farOne} visible={false} castShadow receiveShadow />
        </group>
        <instancedMesh key={`r${compact}`} ref={ribsMesh} args={[g.ribs, group4, lots.ribs.length]} frustumCulled={false} castShadow receiveShadow />
        <instancedMesh key={`f${compact}`} ref={farMesh} args={[g.far, groupFar, lots.ribs.length]} frustumCulled={false} castShadow receiveShadow visible={false} />
        <instancedMesh key={`p${compact}`} ref={plainMesh} args={[g.plain, group4, lots.plain.length]} frustumCulled={false} castShadow receiveShadow />
        <instancedMesh key={`d${compact}`} ref={doorMesh} args={[g.lintel, group4, lots.door.length]} frustumCulled={false} castShadow receiveShadow />
        <instancedMesh ref={cornerMesh} args={[g.corner, m.face, CORNERS.length]} frustumCulled={false} castShadow receiveShadow />
        {/* the rails and their brackets run on, and the scan that runs them (no shadow: it would run ahead of them) */}
        <mesh geometry={g.next} material={m.next} receiveShadow />
        <mesh geometry={g.nextBrackets} material={m.nextBracket} receiveShadow />
        <group ref={scanning} visible={false}>
          <mesh geometry={g.next} material={m.scan} />
          <mesh geometry={g.nextBrackets} material={m.scan} />
        </group>
        {/* (the two rows that are seen driven first) */}
        {[RAILS[1], RAILS[2], RAILS[0]].flatMap((y) => SCREWS_X.map((x) => [x, y] as const)).map(([x, y], i) => (
          <group key={i} position={[EX + x, EY + y + SCREW_Y, 0]}>
            <group ref={(el) => void (screws.current[i] = el)} visible={false}>
              <mesh geometry={g.screw} material={m.screw} castShadow />
            </group>
            <mesh ref={(el) => void (rings.current[i] = el)} geometry={g.ring} material={m.rings[i]} position={[0, 0, -0.02]} visible={false} />
          </group>
        ))}
        <mesh ref={bead} geometry={g.bead} material={m.bead} position={[JX, EY, T - 0.006]} visible={false} />
        <mesh ref={nozzle} geometry={g.nozzle} material={m.nozzle} position={[JX, EY, T]} visible={false} />
        {/* the building itself, under its scan */}
        <group ref={building} visible={false}>
          <mesh geometry={whole.lining} material={m.lining} />
          <mesh geometry={whole.roof} material={m.roof} receiveShadow />
          <mesh geometry={whole.trim} material={m.trim} castShadow receiveShadow />
          <mesh geometry={whole.slats} material={m.slats} />
          <mesh geometry={whole.dark} material={m.dark} castShadow />
          <mesh geometry={whole.door} material={m.door} receiveShadow />
        </group>
        <group ref={scan}>
          <FatLines geometry={g.scan} material={draw.scan} />
        </group>
        {/* the tower crane, a drawing; its rope and slings in the world */}
        <group position={MAST}>
          <FatLines geometry={crane.mast} material={draw.crane} />
          <group ref={jib}>
            <FatLines geometry={crane.jib} material={draw.crane} />
          </group>
        </group>
        <lineSegments geometry={g.rig} material={draw.rig} frustumCulled={false} />
        <mesh ref={block} material={m.hook}>
          <boxGeometry args={[0.26, 0.3, 0.2]} />
        </mesh>
      </group>
    </group>
  )
}
