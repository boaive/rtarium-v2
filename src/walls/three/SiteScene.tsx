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
import { B, bracketGeometry, cornerGeometry, CORNERS, EX, EY, finished, groundwork, I0, isFollowed, JX, KERB, lintelGeometry, panelGeometry, railGeometry, RAILS, scanLine, screwGeometry, SCREW_Y, SCREWS_X, SLOT, slots, TALL, wires, type Kind } from './site'
import { Upright, UPRIGHT } from './Upright'

/**
 * On site (Insulated Curtain Walls), after the Stud Frame page's (owner, 23 Dec 2026): the building a drawing on warm white,
 * the panels solid. One unbroken move from the page's opening to its end; the panel the page opens on is the very one the
 * crane lifts.
 *
 *   `open`  0     the panel alone, standing on the page's yellow, its skins standing off its insulation and closing again
 *           0..1  the page goes on to the white: the panel keeps its place, closes, grows to the 5.8 m it is made to, and
 *                 the view draws back; a scan rises from the ground, the hall drawn behind it, its first panels already up
 *   `t`     0..1  1  the rails and their brackets run on to the next bay
 *                 2  the tower crane lifts the panel off the ground and in against its brackets
 *                 3  round its edge, past its insulation, to behind it: a screw through each bracket into the ferrules cast in it
 *                 4  back outside: the joint with the panel before it is sealed
 *                 5  the rest go up, on along the front and round the hall, the view going round to its other end
 *                 6  a scan rises: below it the drawing gives way to the building, its door and louvres in, and the crane goes
 *
 * Everything follows the scroll or the play; sizes and details show the principle, they are not a product drawing.
 */

export const STEPS = {
  rails: [0.025, 0.1],
  crane: [0.05, 0.12],
  lift: [0.12, 0.3],
  hook: [0.3, 0.33],
  behind: [0.325, 0.425],
  screw: [0.415, 0.5],
  front: [0.5, 0.58],
  bead: [0.565, 0.66],
  wide: [0.655, 0.74],
  fill: [0.675, 0.86],
  finish: [0.865, 0.965],
  out: [0.9, 0.985],
} as const

type V3 = [number, number, number]
const T = UPRIGHT.t
const YELLOW = '#fdd001'
/** where the panel stands before it is lifted: on the ground, in front of its slot */
const START_Z = 6
const START: V3 = [EX, 0, START_Z]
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

/** the camera, the whole way: from the opening (`open` 0) to the finished building (`t` 1) */
export function siteShot(open: number, t: number, compact: boolean): View {
  /** (a wide screen: a little right of the middle, clear of the words) */
  const side = compact ? 0.5 : 0.575
  const mid = EY + TALL / 2
  const fov = LENS
  const alone: View = { target: [EX, 1.72, START_Z + T / 2], dist: 10.3, azim: 38, elev: 8, frame: [0.735, 0.515], fov }
  const ground: View = { target: [B.w * 0.5, 3.5, -0.5], dist: compact ? 34 : 38, azim: 30, elev: 8, frame: [side, compact ? 0.56 : 0.53], fov }
  const seat: View = { target: [EX + 0.2, mid + 0.25, 0.1], dist: compact ? 15 : 18.5, azim: 29, elev: 7, frame: [compact ? 0.5 : 0.6, compact ? 0.55 : 0.49], fov }
  const behind: View = { target: [EX - 0.05, EY + (RAILS[1] + RAILS[2]) / 2 + 0.24, 0], dist: compact ? 6.2 : 7, azim: 151, elev: 10, frame: [side, compact ? 0.55 : 0.475], fov }
  const seal: View = { target: [JX + 0.1, mid, T], dist: compact ? 13 : 15.4, azim: 16, elev: 4, frame: [side, compact ? 0.55 : 0.485], fov }
  const wide: View = { target: [B.w * 0.5, 4.6, -B.d / 2], dist: compact ? 47 : 46, azim: -30, elev: 9, frame: [compact ? 0.5 : 0.57, compact ? 0.56 : 0.54], fov }
  const done: View = { target: [B.w * 0.46, 2.9, -B.d * 0.3], dist: compact ? 30.5 : 24.5, azim: -44, elev: 4, frame: [compact ? 0.545 : 0.645, compact ? 0.56 : 0.5], fov: 38 }
  let s = between(alone, ground, smooth(0.04, 0.98, open))
  s = between(s, seat, smooth(STEPS.lift[0] + 0.02, STEPS.lift[1] - 0.01, t))
  s = between(s, behind, smooth(...STEPS.behind, t))
  s = between(s, seal, smooth(...STEPS.front, t))
  s = between(s, wide, smooth(...STEPS.wide, t))
  return between(s, done, smooth(STEPS.finish[0] - 0.02, STEPS.out[1], t))
}

const NEVER: Progress = { value: 0, listeners: new Set() }
const OPENED: Progress = { value: 1, listeners: new Set() }
const DEG = Math.PI / 180

/**
 * The scene. `open`: the page's opening, on a wide screen; without it (a phone, whose opening has a canvas of its own) the
 * site stands from the start. Come back up to the opening from a site played through, the one gives way to the other half
 * way (the page fades the stage as it does: Opening.tsx), never played backwards.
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
  /** the scans: `rise` as the building is drawn, `sweep` as it is finished, `run` the rails' along their length */
  const cut = useMemo(() => {
    const up = () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const down = () => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    return { risen: down(), below: down(), above: up(), run: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), head: new THREE.Plane(new THREE.Vector3(1, 0, 0), 0) }
  }, [])
  const m = useMemo(() => {
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...p })
    const cast = castKit(tex, { clippingPlanes: [cut.risen] })
    farRibs(cast.ribs, { w: UPRIGHT.w })
    // (each panel its own stretch of the cast's cloud, by where it stands: no two alike)
    cast.face.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#if defined(USE_INSTANCING) && defined(USE_MAP)\n vMapUv += fract(vec2(instanceMatrix[3].x * 0.731 + instanceMatrix[3].z * 0.417, instanceMatrix[3].x * 0.293 + instanceMatrix[3].z * 0.853));\n#endif')
    }
    cast.face.customProgramCacheKey = () => 'cast-lots'
    const steel = { metalness: 0.25, roughness: 0.5 }
    return {
      ...cast,
      // (a copied material's planes are copies too: given the scan's own again)
      far: farRibs(Object.assign(cast.face.clone(), { clippingPlanes: [cut.risen] }), { w: UPRIGHT.w, painted: true }),
      farOne: farRibs(Object.assign(cast.face.clone(), { clippingPlanes: null }), { w: UPRIGHT.w, painted: true }),
      rail: std('#8b9096', { ...steel, clippingPlanes: [cut.risen] }),
      next: std('#8b9096', { ...steel, clippingPlanes: [cut.run] }),
      bracket: std('#c9cdd0', { metalness: 0.3, roughness: 0.42, clippingPlanes: [cut.risen] }),
      nextBracket: std('#c9cdd0', { metalness: 0.3, roughness: 0.42, clippingPlanes: [cut.run] }),
      scan: new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false, clippingPlanes: [cut.run, cut.head], polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
      screw: std('#e4e7e9', { metalness: 0.4, roughness: 0.35 }),
      ferrule: new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false }),
      rings: [0, 1, 2, 3, 4, 5].map(() => new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false, transparent: true, opacity: 0, depthWrite: false })),
      bead: std('#33312e', { roughness: 0.5 }),
      nozzle: new THREE.MeshBasicMaterial({ color: YELLOW, toneMapped: false }),
      kerb: std('#d6d1ca', { roughness: 0.95, clippingPlanes: [cut.risen] }),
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
    frame.clippingPlanes = [cut.risen, cut.above]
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
      hero: panelGeometry('far', seg, UPRIGHT.h),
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
    const all = slots().filter((s) => !isFollowed(s))
    const of = (kind: Kind) => all.filter((s) => s.kind === kind)
    return { ribs: of('ribs'), plain: of('plain'), door: of('door') }
  }, [])

  const panel = useRef<THREE.Group>(null)
  /** the panel's height, from the opening's to the hall's */
  const grown = useRef<THREE.Group>(null)
  const cast = useRef<THREE.Group>(null)
  const apart = useRef(0)
  const ribsMesh = useRef<THREE.InstancedMesh>(null)
  const farMesh = useRef<THREE.InstancedMesh>(null)
  const near = useRef<THREE.Group>(null)
  const afar = useRef<THREE.Mesh>(null)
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
  /** the camera as it stands: its shot's numbers, eased to the scroll's */
  const cam = useRef<number[] | null>(null)
  const was = useRef({ hero: true, fill: -1 })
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
    const cutTo = back && open.value < 0.5 !== was.current.hero
    was.current.hero = open.value < 0.5

    // the opening's own clock: the skins stand off, and close as the page goes on
    if (!reduced && live.current && o < 0.6) clock.current = (clock.current + dt) % LOOP.all
    const c = reduced ? LOOP.still : clock.current
    apart.current = o < 0.6 ? APART * smooth(...LOOP.out, c) * (1 - smooth(...LOOP.back, c)) * (1 - smooth(0, 0.26, o)) : 0

    // and it grows to the height it is made to for the hall
    const tall = smooth(0.14, 0.72, o)
    grown.current?.scale.set(1, 1 + (TALL / UPRIGHT.h - 1) * tall, 1)
    afar.current?.scale.set(1, 1 + (TALL / UPRIGHT.h - 1) * tall, 1)
    if (cast.current) cast.current.visible = tall >= 1

    // the building drawn, from the ground up, under a yellow line
    const rise = smooth(0.3, 0.97, o)
    const yRise = rise >= 1 ? 1e3 : -0.6 + (MAST_H + 3) * rise
    cut.risen.constant = yRise
    if (site.current) site.current.visible = rise > 0.001

    // 1. the rails run on to the next slot, their brackets on them
    const run = smooth(...STEPS.rails, p)
    const x0 = (I0 + 0.1) * SLOT
    const xRun = run >= 1 ? 1e3 : x0 - 0.02 + 2.95 * SLOT * run
    cut.run.constant = xRun
    cut.head.constant = -(xRun - 0.22)
    if (scanning.current) scanning.current.visible = run > 0.001 && run < 0.999

    // 2. the crane: the panel hoisted off the ground, brought in, lowered to its brackets, drawn up against them
    const craneIn = smooth(...STEPS.crane, p)
    const craneOut = smooth(...STEPS.out, p)
    const l = smooth(...STEPS.lift, p)
    const up = smooth(0, 0.5, l)
    const inward = smooth(0.36, 0.84, l)
    const down = smooth(0.74, 0.95, l)
    const set = smooth(0.92, 1, l)
    const hooked = smooth(...STEPS.hook, p)
    const y = (EY + 0.9) * up - 0.9 * down
    const z = START[2] + (0.22 - START[2]) * inward - 0.22 * set
    const now = performance.now() / 1000
    const el = panel.current
    if (el) {
      el.position.set(EX, y, z)
      // (it turns a touch as it hangs, and is still once it is set)
      const loose = smooth(0, 0.12, l) * (1 - smooth(0.78, 0.95, l))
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

    // 3. behind it: a screw through each bracket into its ferrule, one after another, a ring as each bites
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

    // 4. the joint sealed, from its foot to its head
    const f = smooth(...STEPS.bead, p)
    if (bead.current) {
      bead.current.visible = f > 0.001
      bead.current.scale.y = Math.max(1e-3, TALL * f)
    }
    if (nozzle.current) {
      nozzle.current.visible = f > 0.001 && f < 0.999
      nozzle.current.position.y = EY + TALL * f
    }

    // 5. the rest go up, on along the front and round
    const fill = Math.min(1, Math.max(0, (p - STEPS.fill[0]) / (STEPS.fill[1] - STEPS.fill[0])))
    if (fill !== was.current.fill) {
      was.current.fill = fill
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
          mesh.setMatrixAt(i, tmp.mx.compose(tmp.p, tmp.q, tmp.s))
        })
        mesh.instanceMatrix.needsUpdate = true
      }
      const cm = cornerMesh.current
      if (cm) {
        CORNERS.forEach((x, i) => cm.setMatrixAt(i, seat(x.when) > 0.6 ? tmp.mx.makeTranslation(x.x, KERB, x.z) : tmp.mx.makeScale(0, 0, 0)))
        cm.instanceMatrix.needsUpdate = true
      }
    }

    // 6. finished, under a second scan
    const fin = smooth(...STEPS.finish, p)
    const yFin = fin <= 0 ? -1e3 : fin >= 1 ? 1e3 : -0.1 + (B.h + 0.6) * fin
    cut.below.constant = yFin
    cut.above.constant = -yFin
    if (building.current) building.current.visible = fin > 0.001
    const line = rise > 0.001 && rise < 1 ? smooth(0, 0.05, rise) * (1 - smooth(0.62, 0.72, rise)) : smooth(0, 0.05, fin) * (1 - smooth(0.84, 0.92, fin))
    draw.scan.opacity = line
    draw.scan.visible = line > 0.003
    if (scan.current) scan.current.position.y = rise < 1 ? yRise : yFin

    // the camera
    const shot = siteShot(o, p, compact)
    const pull = Math.max(1, (compact ? 1 : 1.5) / (size.width / Math.max(1, size.height)))
    const to = [...shot.target, Math.log(shot.dist * pull), shot.azim, shot.elev, ...shot.frame!, shot.fov]
    if (!cam.current || reduced || cutTo) cam.current = to
    let moving = false
    const k = 1 - Math.exp(-9 * dt)
    cam.current = cam.current.map((v, i) => {
      const d = to[i] - v
      if (Math.abs(d) < 1e-4) return to[i]
      moving = true
      return v + d * k
    })
    const [tx, ty, tz, ld, az, elv, fx, fy, fov] = cam.current
    const dist = Math.exp(ld)
    const on = !reduced && live.current
    // (a held view is never quite still)
    const a = (az + (on ? 1.6 * Math.sin((now * Math.PI * 2) / 14) * (o < 0.02 ? 2.4 : 1) : 0)) * DEG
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
    if (near.current) near.current.visible = !off
    if (afar.current) afar.current.visible = off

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

      {/* the panel the page opens on, and the crane lifts */}
      <group ref={panel} position={START}>
        <group ref={near}>
          <group ref={grown}>
            <Upright apart={apart} />
          </group>
          <group ref={cast} visible={false}>
            {RAILS.flatMap((y) => SCREWS_X.map((x) => <mesh key={`${x}${y}`} geometry={g.ferrule} material={m.ferrule} position={[x, y + SCREW_Y, -0.0016]} />))}
          </group>
        </group>
        <mesh ref={afar} geometry={g.hero} material={farOne} visible={false} castShadow receiveShadow />
      </group>

      <group ref={site} visible={false}>
        <FatLines geometry={g.wires} material={draw.frame} renderOrder={1} />
        <instancedMesh key={`r${compact}`} ref={ribsMesh} args={[g.ribs, group4, lots.ribs.length]} frustumCulled={false} castShadow receiveShadow />
        <instancedMesh key={`f${compact}`} ref={farMesh} args={[g.far, groupFar, lots.ribs.length]} frustumCulled={false} castShadow receiveShadow visible={false} />
        <instancedMesh key={`p${compact}`} ref={plainMesh} args={[g.plain, group4, lots.plain.length]} frustumCulled={false} castShadow receiveShadow />
        <instancedMesh key={`d${compact}`} ref={doorMesh} args={[g.lintel, group4, lots.door.length]} frustumCulled={false} castShadow receiveShadow />
        <mesh geometry={g.kerb} material={m.kerb} castShadow receiveShadow />
        <instancedMesh ref={cornerMesh} args={[g.corner, m.face, CORNERS.length]} frustumCulled={false} castShadow receiveShadow />
        {/* the rails, their brackets, and the scan that runs them on */}
        <mesh geometry={g.rail} material={m.rail} receiveShadow />
        <mesh geometry={g.brackets} material={m.bracket} receiveShadow />
        <mesh geometry={g.next} material={m.next} castShadow receiveShadow />
        <mesh geometry={g.nextBrackets} material={m.nextBracket} castShadow receiveShadow />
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
