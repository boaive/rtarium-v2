import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Anchor, KEY } from '../../facade/three/Stage3D'
import type { LabelBus } from '../../facade/three/kit'
import { smooth, type Progress } from '../../facade/progress'
import { useIsCompact } from '../../lib/motion'
import { prefersReducedMotion } from '../../lib/motion'
import { Lines } from '../../flooring/data/three/dc'
import { ink, useDrawing, useInkResolution } from '../../flooring/data/three/draw'
import { hub, HUB, PANEL_W, RAIL, T, type Mat } from './buildings'
import { wallSkin } from './finish'
import { flutedFace } from './brochure'
import { between, fit, type Box, type Room } from './fit'
import { fade, slab, useWallTextures } from './kit'
import { foldAt, Grown, type Growers, type Move, type Solid } from './Grown'
import { DOCKS, numbersTexture, seamsTexture, site, WHEELS, YARD, yardTexture, type SiteMat } from './hubSite'
import { material } from './StreamScene'

/**
 * A smarter approach to wall systems: the client's scene (20 Dec 2026), on the logistics hub of the case studies. `t`
 * runs 0..3 with the scroll, slide k over k..k+1 (a phone's card plays each to 0.76 of it, the last to 0.9), the camera one
 * unbroken move from the first view to the last:
 *
 *   the opening     one panel stands alone, upright, on the page's yellow: its fluted outer skin, its core and its inner
 *                   skin standing off one another and closing again (`open` 0, the page's opening on a wide screen)
 *   0  outside      it closes, grows to its full height where it stands, and the building grows out of it: it is the
 *                   building's third panel. The panels either side swing out from its edges and close flat against it, a
 *                   yellow line stitching each joint, and so on round the building, the steel going up ahead of them;
 *                   then its roof, its docks, what stands on its yard; and its last panel, at the corner, craned in
 *   1  behind       in close on the bay: the panels turn to glass for a moment, so the fixing is seen, the brochure's
 *                   flushed mounting: at each of the frame's rails, a galvanised Z purlin, a stainless L-bracket seated
 *                   on its top flange and an M8 cap screw run in from behind into the ferrule cast in the panel; they
 *                   close again, and nothing shows
 *   2  inside       straight at the wall: it opens, its section in view (concrete, RTARIUM, concrete, the insulated core,
 *                   and the same again), and the camera goes through it and turns to the inner face: plain, smooth
 *                   concrete with shelves, a cabinet, pipes and a cooling unit mounted on it, no sub-frame
 *
 * Every frame is cropped to the stage's room. The fixing is the RTARIUM brochure's "Flushed mounting" (detailed, FINAL,
 * Dec 2026: "A stainless steel L-bracket joins the panel to a horizontal girt or Z purlin. It bolts into M6, M8 or M10
 * ferrules cast in the panel, so nothing shows on the face."). The fluted finish is finish.ts's, at the brochure's rib.
 * Sizes in metres; the screws are drawn larger than they are, so they read.
 */

export const SLIDES = 3

type V3 = [number, number, number]
const DEG = Math.PI / 180
const { w: W, d: D, top: TOP, eaves: EAVES, ridge: RIDGE, clear: P, bay: B } = HUB
/** the front wall: its outer and its inner face; the side wall the camera turns to: its inner face */
const ZF = D + P + T
const ZI = D + P
const XI = -P
/** a panel's width (1.2 m), and where the front's first one starts */
const C = PANEL_W
const X0 = -P - T

/** the front's first panels, by their place along it: seen through, and gone through, in the next slides */
const BAYS = [0, 1, 2, 3]
/** the one the page opens on: the building grows out of it */
const FIRST = 2
/** the last one, at the corner: craned in, and when */
const LAST = 0
const LIFT: [number, number] = [0.66, 0.88]
/** those the fixing is shown on */
const FIXED = [1, 2, 3]
/** how high over its place the last panel is lowered from */
const DROP = 7
/** the middle of the first panel along the front */
const XH = X0 + (FIRST + 0.5) * C
/** how tall the first panel stands in the opening, of its height; how far its skins stand off its core there (m) */
const SHORT = 0.52
const APART = 0.25
/** the opening's own clock (s): the skins standing off and closing again */
const PARTS = { out: [1.4, 3.0], back: [7.4, 8.8], loop: 12.5 } as const
/** where on the first slide the building is done, and how much of its growth plays on the way to it from the opening */
const GROWN = 0.56
const EARLY = 0.2
/** where the camera goes through, and how far the wall opens there (across, up) */
const GATE = { x: XH, y: 1.55, w: 1.9, h: 2.5 }
/** the wall's section, outside in: how deep each layer is (mm), and what it is */
const SECTION: [number, 'concrete' | 'basalt' | 'core'][] = [
  [7, 'concrete'],
  [6, 'basalt'],
  [2, 'concrete'],
  [70, 'core'],
  [2, 'concrete'],
  [6, 'basalt'],
  [7, 'concrete'],
]
/** the frame's two beams the panels are fixed back to (their middles) */
const RAILS = [RAIL.mid, EAVES - RAIL.h / 2]
/** a bracket's screw drawn this much larger than it is */
const BIG = 2.2
/**
 * The Z purlin, as the brochure draws it (galvanised, run along the wall inside it): its web upright, `back` in from the
 * panels' inner face; its top flange reaching towards the panels and lipped down at their side, `gap` short of them; its
 * bottom flange reaching away, lipped up. Its depth is the rail's (RAIL.h).
 */
const ZP = { back: 0.115, gap: 0.03, flange: 0.075, lip: 0.02, t: 0.003 }
/** the stainless L-bracket: its width along the wall, its leg up the panel's back, its leg along the flange, its plate */
const LB = { w: 0.07, up: 0.085, along: 0.1, t: 0.005 }

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)
/** on from a to b, off from c to d */
const span = (p: number, a: number, b: number, c: number, d: number) => smooth(a, b, p) * (1 - smooth(c, d, p))

/** how far the camera is in (0..1): the room shows its edge while what it sees fills it */
export const zoomAt = (p: number) => smooth(1.02, 1.14, p)

/* ---- the camera ---------------------------------------------------------------------------------------------- */

interface Look {
  target: V3
  dist: number
  azim: number
  elev: number
  fov: number
}
interface View {
  box: Box
  azim: number
  elev: number
  fill: number
}
const WHOLE: View = { box: [[-0.6, 0, -0.6], [W + 0.6, TOP, D + 1.2]], azim: 26, elev: 12, fill: 1.12 }
const BAY: View = { box: [[-1.6, 0, ZF - 1.4], [6.6, TOP + 1.3, ZF + 0.2]], azim: 27, elev: 7, fill: 0.95 }
/** the opening: the first panel, large; and what grows out of it first, on the way to the first slide */
const ALONE: View = { box: [[XH - 0.72, -0.05, ZF - 0.32], [XH + 0.72, TOP * SHORT + 0.1, ZF + 0.25]], azim: 50, elev: 15, fill: 0.98 }
const NEAR: View = { box: [[-0.8, 0, ZF - 1.0], [7.4, TOP + 0.5, ZF + 0.4]], azim: 33, elev: 10, fill: 0.94 }
/** the opening's own room, clear of its words: the page's right (a phone's scene keeps to its card) */
const HERO_ROOM: Room = { x: 0.5, y: 0.13, w: 0.46, h: 0.76 }
const CLOSE: View = { box: [[2.0, 3.0, ZF - 0.2], [3.3, 3.75, ZF]], azim: 32, elev: 17, fill: 1 }
const FACE: Look = { target: [GATE.x, GATE.y + 0.12, ZF], dist: 8.6, azim: 2, elev: 1, fov: 30 }
/** at the opening's edge, close enough to read the wall's layers */
const EDGE: Look = { target: [GATE.x - GATE.w / 2 + 0.06, 1.72, ZF - 0.04], dist: 1.25, azim: 40, elev: 4, fov: 40 }
const THROUGH: Look = { target: [1.1, 1.78, 21.4], dist: 3.4, azim: 48, elev: 2, fov: 42 }
const INSIDE: Look = { target: [XI, 1.84, 21.5], dist: 6.9, azim: 73, elev: 3, fov: 40 }
/** when the camera goes from the close look to the opening's edge, and from there through it to the inside */
const TO_EDGE: [number, number] = [1.9, 2.3]
const TO_INSIDE: [number, number] = [2.37, 2.74]

/** through several looks in one move (a Catmull–Rom spline) */
function along(k: Look[], u: number): Look {
  const x = clamp01(u) * (k.length - 1)
  const i = Math.min(k.length - 2, Math.floor(x))
  const f = x - i
  const at = (n: number) => k[Math.min(k.length - 1, Math.max(0, n))]
  const s = (g: (l: Look) => number) => {
    const [a, b, c, d] = [g(at(i - 1)), g(at(i)), g(at(i + 1)), g(at(i + 2))]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)
  }
  return {
    target: [s((l) => l.target[0]), s((l) => l.target[1]), s((l) => l.target[2])],
    dist: Math.exp(s((l) => Math.log(l.dist))),
    azim: s((l) => l.azim),
    elev: s((l) => l.elev),
    fov: s((l) => l.fov),
  }
}

/* ---- what stands on the building ----------------------------------------------------------------------------- */

/** plain boxes in one draw, each between two corners */
function Boxes({ list, material: m, cast = true }: { list: Solid[]; material: THREE.Material; cast?: boolean }) {
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  useEffect(() => () => geo.dispose(), [geo])
  const ref = (el: THREE.InstancedMesh | null) => {
    if (!el) return
    const mx = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    list.forEach(({ a, b }, i) => el.setMatrixAt(i, mx.compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]))))
    el.instanceMatrix.needsUpdate = true
  }
  return <instancedMesh ref={ref} args={[geo, m, list.length]} castShadow={cast} receiveShadow frustumCulled={false} />
}

/* ---- the growth: when each part goes in, by how far round the walls it is from the first panel ---- */

const ROUND = { left: XH - X0, right: W + P + T - XH, side: ZF + P + T }
const FAR = (ROUND.left + ROUND.right + 2 * ROUND.side + W + 2 * P) / 2
/** the growth's clock (0..1) as the wall reaches `d` m round from the first panel */
const reach = (d: number) => 0.03 + 0.72 * Math.pow(clamp01(d / FAR), 0.82)
/** which wall a part stands in, how far round it is, and the way the growth passes along it (its axis, and which way) */
function placeOf({ a, b }: Solid) {
  const x = (a[0] + b[0]) / 2
  const z = (a[2] + b[2]) / 2
  if (a[2] > ZI - 0.2) return { d: Math.abs(x - XH), along: 'x' as const, dir: x >= XH ? 1 : -1, out: 1 }
  if (b[0] < XI + 0.2) return { d: ROUND.left + ZF - z, along: 'z' as const, dir: -1, out: -1 }
  if (a[0] > W + P - 0.2) return { d: ROUND.right + ZF - z, along: 'z' as const, dir: -1, out: 1 }
  const l = ROUND.left + ROUND.side + x - X0
  const r = ROUND.right + ROUND.side + W + P - x
  return { d: Math.min(l, r), along: 'x' as const, dir: l < r ? 1 : -1, out: -1 }
}
/** a panel folded out from the one before it */
function foldOf(s: Solid): Move {
  const { d, along, dir, out } = placeOf(s)
  const t0 = reach(Math.max(0, d - 0.6))
  const k = along === 'x' ? 0 : 2
  const edge = dir > 0 ? s.a[k] : s.b[k]
  const face = along === 'x' ? (out > 0 ? s.b[2] : s.a[2]) : out > 0 ? s.b[0] : s.a[0]
  // (turned from along the wall out of it: about y, the way of `along` crossed with the way out)
  const turn = along === 'x' ? -dir * out : dir * out
  return { way: 'fold', t0, t1: t0 + 0.13, pivot: along === 'x' ? [edge, face] : [face, edge], turn }
}
/** the line its joint is stitched along, as it closes */
function seamOf(s: Solid, m: Move): { solid: Solid; move: Move } {
  const [x, z] = m.pivot!
  const { along, out, d } = placeOf(s)
  // (wider the further round it is, and so the further off it is seen from)
  const w = 0.011 + 0.05 * clamp01(d / 30)
  const [dx, dz] = along === 'x' ? [w, 0.03] : [0.03, w]
  const [ox, oz] = along === 'x' ? [0, out * 0.02] : [out * 0.02, 0]
  return { solid: { a: [x + ox - dx, s.a[1], z + oz - dz], b: [x + ox + dx, s.b[1], z + oz + dz] }, move: { way: 'seam', t0: m.t1 - 0.05, t1: m.t1 + 0.07 } }
}
const riseBy = (s: Solid, late: number, dur = 0.1): Move => {
  const t0 = Math.max(0.03, reach(placeOf(s).d) + late)
  return { way: 'rise', t0, t1: Math.min(1, t0 + dur) }
}

/** the frame, solid: its columns, the two beams round the walls, and its rafters */
function steel() {
  const out: Solid[] = []
  const add = (a: V3, b: V3) => out.push({ a, b })
  const xs = Array.from({ length: 7 }, (_, i) => i * B)
  const zs = Array.from({ length: 6 }, (_, i) => i * 4.8)
  // an I-section, its web along z (or x)
  const post = (x: number, z: number, across: 'x' | 'z') => {
    const [hb, hd] = across === 'z' ? [0.11, 0.2] : [0.15, 0.09]
    const f = 0.016
    if (across === 'z') {
      add([x - hb, 0, z - hd], [x + hb, EAVES, z - hd + f])
      add([x - hb, 0, z + hd - f], [x + hb, EAVES, z + hd])
      add([x - 0.006, 0, z - hd + f], [x + 0.006, EAVES, z + hd - f])
    } else {
      add([x - hb, 0, z - hd], [x - hb + f, EAVES, z + hd])
      add([x + hb - f, 0, z - hd], [x + hb, EAVES, z + hd])
      add([x - hb + f, 0, z - 0.006], [x + hb - f, EAVES, z + 0.006])
    }
  }
  for (const x of xs) for (const z of [0, D]) post(x, z, 'z')
  for (const x of [0, W]) for (const z of zs.slice(1, -1)) post(x, z, 'x')
  return out
}

/**
 * The rails the panels are fixed back to, all round inside the walls at each of the two heights: Z purlins (`ZP`). Each
 * wall's: along `along` from u0 to u1, its panels' inner face at `face`, the inside towards `inward` (±1).
 */
function purlins() {
  const out: Solid[] = []
  const { back, gap, flange, lip, t } = ZP
  const run = (along: 'x' | 'z', u0: number, u1: number, face: number, inward: 1 | -1) => {
    // (n: how far in from the panels' face; a box from n0 to n1 in, y0 to y1 up)
    const box = (y0: number, y1: number, n0: number, n1: number) => {
      const [w0, w1] = [face + inward * n0, face + inward * n1]
      const [p, q] = [Math.min(w0, w1), Math.max(w0, w1)]
      out.push(along === 'x' ? { a: [u0, y0, p], b: [u1, y1, q] } : { a: [p, y0, u0], b: [q, y1, u1] })
    }
    for (const y of RAILS) {
      const [y0, y1] = [y - RAIL.h / 2, y + RAIL.h / 2]
      box(y0, y1, back - t / 2, back + t / 2)
      box(y1 - t, y1, gap, back)
      box(y1 - lip, y1, gap, gap + t)
      box(y0, y0 + t, back, back + flange)
      box(y0, y0 + lip, back + flange - t, back + flange)
    }
  }
  const moves: Move[] = []
  const grown = (axis: 'x' | 'z', from: number, t0: number, t1: number) => {
    while (moves.length < out.length) moves.push({ way: 'run', axis, from, t0, t1 })
  }
  run('x', XI + 0.12, W + P - 0.12, ZI, -1)
  grown('x', XH, 0.03, 0.42)
  run('z', -P + 0.12, ZI - 0.12, XI, 1)
  grown('z', ZI, 0.12, 0.5)
  run('z', -P + 0.12, ZI - 0.12, W + P, -1)
  grown('z', ZI, 0.4, 0.66)
  run('x', XI + 0.12, W + P - 0.12, -P, 1)
  grown('x', W * 0.4, 0.62, 0.84)
  return { list: out, moves }
}

/** the docks' number plates: one texture, a third of it to each */
function numberPlates() {
  return [0, 1, 2].map((i) => {
    const g = new THREE.PlaneGeometry(0.95, 0.95)
    const uv = g.getAttribute('uv')
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 3)
    return g
  })
}

/** what is mounted on the inner face, in the corner bay: straight onto the concrete, nothing under it */
const SHELF = { z0: 20.1, z1: 22.5, d: 0.38, y: [1.22, 1.78] }
const FIT = {
  /** the shelves' boards and their brackets */
  black: [
    ...SHELF.y.map((y): Solid => ({ a: [XI, y - 0.03, SHELF.z0], b: [XI + SHELF.d, y, SHELF.z1] })),
    ...SHELF.y.flatMap((y) => [20.35, 21.3, 22.25].map((z): Solid => ({ a: [XI, y - 0.24, z - 0.02], b: [XI + 0.02, y - 0.03, z + 0.02] }))),
    ...SHELF.y.flatMap((y) => [20.35, 21.3, 22.25].map((z): Solid => ({ a: [XI, y - 0.06, z - 0.02], b: [XI + SHELF.d - 0.04, y - 0.03, z + 0.02] }))),
    // the cooling unit's outlet
    { a: [XI + 0.2, 2.5, 20.45], b: [XI + 0.232, 2.54, 21.35] } as Solid,
  ],
  carton: [
    { a: [XI + 0.04, 1.22, 20.2], b: [XI + 0.34, 1.5, 20.6] },
    { a: [XI + 0.05, 1.22, 20.66], b: [XI + 0.35, 1.46, 21.05] },
    { a: [XI + 0.05, 1.78, 21.5], b: [XI + 0.34, 2.06, 21.95] },
    { a: [XI + 0.06, 1.78, 20.3], b: [XI + 0.33, 1.99, 20.75] },
  ] as Solid[],
  yellow: [
    { a: [XI + 0.04, 1.22, 21.4], b: [XI + 0.36, 1.42, 21.9] },
    { a: [XI + 0.04, 1.42, 21.43], b: [XI + 0.34, 1.6, 21.87] },
    { a: [XI + 0.05, 1.78, 22.02], b: [XI + 0.35, 1.96, 22.42] },
  ] as Solid[],
  white: [
    // a cooling unit, and an electrical cabinet
    { a: [XI, 2.5, 20.4], b: [XI + 0.22, 2.82, 21.4] },
    { a: [XI, 1.1, 22.75], b: [XI + 0.16, 1.85, 23.2] },
  ] as Solid[],
  pipe: [
    // pipes along the wall to the unit, and a conduit down to the cabinet
    { a: [XI + 0.03, 2.98, 19.4], b: [XI + 0.075, 3.025, 23.9] },
    { a: [XI + 0.03, 3.06, 19.4], b: [XI + 0.075, 3.105, 23.9] },
    { a: [XI + 0.03, 2.82, 20.9], b: [XI + 0.065, 2.98, 20.935] },
    { a: [XI + 0.03, 1.85, 22.96], b: [XI + 0.06, 2.98, 22.99] },
  ] as Solid[],
}

/**
 * `t`: the slides' run. `open`: the page's opening on a wide screen, 0 on it, 1 as the first slide arrives, the panel
 * alone playing its own clock while `live`; without it (a phone's card) the first slide starts from the panel alone.
 */
export function CurtainScene({ t, bus, room, open, live }: { t: Progress; bus: LabelBus; room: { current: Room }; open?: Progress; live?: { current: boolean } }) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const scene = useThree((s) => s.scene)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const compact = useIsCompact()
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const tex = useWallTextures()
  const emblem = useTexture('/brand/rtarium-emblem.png')
  const growers = useMemo<Growers>(() => ({ at: 0, moves: new Set() }), [])
  useEffect(() => {
    gl.localClippingEnabled = true
    return () => gl.setScissorTest(false)
  }, [gl])

  const building = useMemo(hub, [])
  /** the hub's parts: its walls but the front's first panels, the seals in their joints, the lines they are stitched
   *  along, and the rest by what it is made of; each with when and how it goes in */
  const parts = useMemo(() => {
    const wall: Solid[] = []
    const folds: Move[] = []
    const seams: Solid[] = []
    const stitches: Move[] = []
    const by = new Map<Mat, { list: Solid[]; moves: Move[] }>()
    const stitch = (s: Solid, m: Move) => {
      const { solid, move } = seamOf(s, m)
      seams.push(solid)
      stitches.push(move)
    }
    /** the front's first panels, in their places */
    const bays = BAYS.map((k): Solid => ({ a: [X0 + k * C + 0.004, 0.004, ZI], b: [X0 + (k + 1) * C - 0.004, TOP - 0.004, ZF] }))
    const bayMoves = bays.map(foldOf)
    bays.forEach((s, k) => k !== FIRST && k !== LAST && stitch(s, bayMoves[k]))
    for (const p of building.parts) {
      if (p.mat !== 'insulated') {
        if (!by.has(p.mat)) by.set(p.mat, { list: [], moves: [] })
        const x = (p.a[0] + p.b[0]) / 2
        const m = by.get(p.mat)!
        m.list.push(p)
        m.moves.push(p.mat === 'steel' ? riseBy(p, 0.02) : { way: 'rise', t0: 0.8 + 0.1 * clamp01(x / W), t1: 0.88 + 0.1 * clamp01(x / W) })
        continue
      }
      const front = p.b[2] > ZF - 0.01 && p.a[2] > ZI - 0.01
      const k = Math.round((p.a[0] - X0) / C)
      if (front && p.b[1] - p.a[1] > 5 && BAYS.includes(k)) continue
      const m = foldOf(p)
      wall.push(p)
      folds.push(m)
      if (p.b[1] - p.a[1] > 2) stitch(p, m)
    }
    // a seal in every joint, a little in from both faces, so no daylight shows between two panels
    const seal: Solid[] = []
    const gate: Solid[] = []
    const z0 = ZI + 0.035
    const z1 = ZF - 0.035
    for (let x = X0 + C; x < W + P; x += C) {
      const k = Math.round((x - X0) / C)
      ;(k <= BAYS.length ? gate : seal).push({ a: [x - 0.006, x > 2 * B - 3 ? 2.5 : 0.02, z0], b: [x + 0.006, TOP - 0.02, z1] })
    }
    // (and over each horizontal panel, on the openings)
    for (const { a, b } of wall) {
      if (b[0] - a[0] > 1.5) seal.push({ a: [a[0], b[1] - 0.002, a[2] + 0.035], b: [b[0], b[1] + 0.01, b[2] - 0.035] })
      if (b[2] - a[2] > 1.5) seal.push({ a: [a[0] + 0.035, b[1] - 0.002, a[2]], b: [b[0] - 0.035, b[1] + 0.01, b[2]] })
    }
    for (let z = -P + C; z < D + P; z += C) seal.push({ a: [X0 + 0.035, 0.02, z - 0.006], b: [XI - 0.035, TOP - 0.02, z + 0.006] })
    for (let x = X0 + C; x < W + P; x += C) seal.push({ a: [x - 0.006, 0.02, -P - T + 0.035], b: [x + 0.006, TOP - 0.02, -P - 0.035] })
    return { wall, folds, seams, stitches, bayMoves, rest: [...by.entries()], seal, sealed: seal.map((s) => riseBy(s, 0.12, 0.05)), gate }
  }, [building])
  const frame = useMemo(steel, [])
  const frameMoves = useMemo(() => frame.map((s) => riseBy(s, -0.05)), [frame])
  const rails = useMemo(purlins, [])
  const extras = useMemo(() => Object.entries(site()) as [SiteMat, { list: Solid[]; moves: Move[] }][], [])

  /** the wall's opening: what is inside it is cut away from the panels there */
  const cut = useMemo(() => [new THREE.Plane(new THREE.Vector3(-1, 0, 0)), new THREE.Plane(new THREE.Vector3(1, 0, 0)), new THREE.Plane(new THREE.Vector3(0, -1, 0)), new THREE.Plane(new THREE.Vector3(0, 1, 0))], [])
  const m = useMemo(() => {
    const CONCRETE = '#efece4'
    const middle: [number, number] = [W / 2, D / 2]
    const w = C - 0.008
    const h = TOP - 0.008
    /** a panel modelled in metres, its foot's middle on the wall's face at `x`: its body, and its ribs */
    const one = (x: number, ribs: boolean, tone: number, p: THREE.MeshStandardMaterialParameters = {}, plain = false) =>
      wallSkin(new THREE.MeshStandardMaterial({ color: CONCRETE, roughness: 0.92, ...p }), { face: tex.face, centre: middle, at: [x, 0, ZF], half: [w / 2, h / 2, T / 2], mid: [0, h / 2, -T / 2], tone, ribs, plain })
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)
    const opening = { clippingPlanes: cut, clipIntersection: true }
    const floorTex = tex.face.clone()
    floorTex.repeat.set(W / 3, D / 3)
    const seams = seamsTexture()
    seams.repeat.set((W + 2 * P) / 0.6, 1)
    const yard = yardTexture()
    const numbers = numbersTexture()
    return {
      wall: wallSkin(new THREE.MeshStandardMaterial({ color: CONCRETE, roughness: 0.92 }), { face: tex.face, centre: middle }),
      bays: BAYS.map((k) => {
        const x = X0 + (k + 0.5) * C
        const tone = [0.3, 0.75, 0.5, 0.15][k]
        return { body: one(x, false, tone, { transparent: true, ...opening }), ribs: one(x, true, tone, { transparent: true, ...opening }) }
      }),
      // the first panel alone: its two skins, and its core, a lighter concrete, open-pored, darker than the skins
      first: { body: one(XH, false, 0.5), ribs: one(XH, true, 0.5), inner: one(XH, false, 0.62, {}, true) },
      core: one(XH, false, 0.35, { color: '#d6cfc1', map: tex.edge, normalMap: tex.edgeN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 1 }, true),
      stitch: new THREE.MeshBasicMaterial({ color: '#fdd001', toneMapped: false }),
      seal: std({ color: '#75726b', roughness: 1 }),
      gate: std({ color: '#75726b', roughness: 1, transparent: true, ...opening }),
      section: {
        concrete: std({ color: '#cfcbc3', roughness: 0.95 }),
        basalt: std({ color: '#5d432d', roughness: 0.85 }),
        core: std({ color: '#f5f3ec', roughness: 1, emissive: '#45443f' }),
      },
      steel: std({ color: '#50565d', metalness: 0.45, roughness: 0.5 }),
      roof: std({ color: '#cfd0cc', map: seams, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide }),
      seams,
      yardTex: yard,
      yard: std({ color: '#ffffff', map: yard, roughness: 0.96 }),
      kerb: std({ color: '#8f8c84', roughness: 0.95 }),
      numbersTex: numbers,
      numbers: std({ color: '#ffd23c', map: numbers, roughness: 0.6 }),
      mark: std({ color: '#ffb800', map: emblem, emissive: '#e8a800', emissiveMap: emblem, emissiveIntensity: 0.22, roughness: 0.5, transparent: true, alphaTest: 0.35 }),
      site: {
        coping: std({ color: '#3b4046', metalness: 0.55, roughness: 0.42 }),
        dark: std({ color: '#24282c', metalness: 0.4, roughness: 0.5 }),
        white: std({ color: '#f1efe9', metalness: 0.05, roughness: 0.55 }),
        lamp: new THREE.MeshBasicMaterial({ color: '#fff2c4', toneMapped: false }),
        glassy: std({ color: '#b9cad3', metalness: 0.4, roughness: 0.18 }),
        plant: std({ color: '#c3c7c8', metalness: 0.45, roughness: 0.45 }),
        rubber: std({ color: '#17181a', roughness: 0.9 }),
        cab: std({ color: '#f0ac00', metalness: 0.1, roughness: 0.4 }),
      } as Record<SiteMat, THREE.Material>,
      floorTex,
      floor: std({ color: '#c9c7c1', map: floorTex, roughness: 0.85, transparent: true }),
      // (the brochure's: a stainless bracket, a galvanised purlin, a dark cap screw and its socket)
      bracket: std({ color: '#c9cdd1', metalness: 0.85, roughness: 0.28 }),
      galv: std({ color: '#b3b9be', metalness: 0.7, roughness: 0.38 }),
      screw: std({ color: '#3a3d40', metalness: 0.6, roughness: 0.35 }),
      socket: std({ color: '#0d0e0f', roughness: 0.8 }),
      zinc: std({ color: '#fdd001', metalness: 0.25, roughness: 0.4 }),
      black: std({ color: '#24272a', metalness: 0.35, roughness: 0.5 }),
      carton: std({ color: '#c6a577', roughness: 0.95 }),
      yellow: std({ color: '#fdd001', roughness: 0.6 }),
      white: std({ color: '#f3f2ed', roughness: 0.5 }),
      pipe: std({ color: '#a9afb4', metalness: 0.65, roughness: 0.35 }),
      ground: new THREE.ShadowMaterial({ color: '#4a3000', transparent: true, opacity: 0.22, depthWrite: false }),
      rest: new Map(parts.rest.map(([mat]) => [mat, material(mat, building.colors[mat] ?? '#cccccc')])),
    }
  }, [tex, cut, parts, building, emblem])
  const g = useMemo(() => {
    // a square ring looking inward, a metre either way and a metre deep, for each layer the opening shows
    const ring = () => {
      const p: number[] = []
      const n: number[] = []
      const c = [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5],
      ]
      for (let i = 0; i < 4; i++) {
        const [a, b] = [c[i], c[(i + 1) % 4]]
        const q = [
          [a[0], a[1], 0],
          [b[0], b[1], 0],
          [b[0], b[1], -1],
          [a[0], a[1], 0],
          [b[0], b[1], -1],
          [a[0], a[1], -1],
        ]
        const nx = -(a[0] + b[0])
        const ny = -(a[1] + b[1])
        for (const v of q) {
          p.push(...v)
          n.push(nx, ny, 0)
        }
      }
      const r = new THREE.BufferGeometry()
      r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      r.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
      return r
    }
    const hex = new THREE.CylinderGeometry(0.0032, 0.0032, 0.0012, 6).rotateX(Math.PI / 2).translate(0, 0, -0.0006)
    return {
      panel: new THREE.BoxGeometry(C - 0.008, TOP - 0.008, T).translate(0, (TOP - 0.008) / 2, -T / 2),
      // (a hair proud of the panel's flat face, so the two never fight)
      ribs: flutedFace(C - 0.008, TOP - 0.008).translate(-(C - 0.008) / 2, 0, 0.0008),
      skin: slab(-(C - 0.008) / 2, (C - 0.008) / 2, 0, TOP - 0.008, -0.015, 0),
      core: slab(-(C - 0.008) / 2 + 0.004, (C - 0.008) / 2 - 0.004, 0.004, TOP - 0.012, -0.085, -0.015, 2),
      wheel: new THREE.CylinderGeometry(0.5, 0.5, 0.3, 28).rotateZ(Math.PI / 2),
      hub: new THREE.CylinderGeometry(0.24, 0.24, 0.31, 20).rotateZ(Math.PI / 2),
      plate: numberPlates(),
      ring: ring(),
      // the L-bracket, from the purlin's top (y = 0) and the panels' inner face (z = 0): its leg up the panel's back, its
      // leg out along the flange, and a fillet in its corner
      up: new THREE.BoxGeometry(LB.w, LB.up, LB.t).translate(0, LB.up / 2, -LB.t / 2),
      along: new THREE.BoxGeometry(LB.w, LB.t, LB.along).translate(0, LB.t / 2, -LB.along / 2),
      fillet: new THREE.CylinderGeometry(LB.t * 1.4, LB.t * 1.4, LB.w, 12, 1, false, 0, Math.PI / 2).rotateZ(Math.PI / 2).rotateX(Math.PI).translate(0, LB.t, -LB.t),
      // an M8 socket cap screw, its head (13 mm across, 8 mm) at z <= 0, its shank into +z; its hex socket in the head's face
      head: new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 24).rotateX(Math.PI / 2).translate(0, 0, -0.004),
      hex,
      washer: new THREE.CylinderGeometry(0.009, 0.009, 0.0016, 24).rotateX(Math.PI / 2).translate(0, 0, -0.0008),
      shank: new THREE.CylinderGeometry(0.004, 0.004, 0.026, 16).rotateX(Math.PI / 2).translate(0, 0, 0.013),
      // the ferrule cast in the panel's inner skin, its mouth flush with the face
      ferrule: new THREE.CylinderGeometry(0.0075, 0.0075, 0.013, 20).rotateX(Math.PI / 2).translate(0, 0, 0.0065),
      rafter: new THREE.BoxGeometry(0.14, 0.3, Math.hypot(D / 2, RIDGE - EAVES)),
      roof: new THREE.PlaneGeometry(W + 2 * P, Math.hypot(D / 2 + P, RIDGE - EAVES)).rotateX(-Math.PI / 2),
    }
  }, [])
  useEffect(
    () => () => {
      Object.values(g).flat().forEach((x) => x.dispose())
      const all = (x: unknown): void => {
        // (the maps shared with other scenes, the concrete's and the mark, are kept)
        if (x instanceof THREE.Material || x instanceof THREE.Texture) x.dispose()
        else if (x instanceof Map) x.forEach(all)
        else if (x && typeof x === 'object') Object.values(x).forEach(all)
      }
      all(m)
    },
    [g, m],
  )

  const mats = useMemo(() => ({ sling: ink(1.3), joints: ink(1, '#080808', 0.5) }), [])
  useInkResolution(useMemo(() => [mats.sling, mats.joints], [mats]))
  const slingL = useMemo(() => {
    const l = new Lines()
    for (const x of [-0.18, 0.18]) l.seg([x, TOP, -T / 2], [0, TOP + 0.9, -T / 2])
    l.box([-0.05, TOP + 0.9, -T / 2 - 0.04], [0.05, TOP + 1.04, -T / 2 + 0.04])
    l.seg([0, TOP + 1.04, -T / 2], [0, TOP + 16, -T / 2])
    return l
  }, [])
  const sling = useDrawing(slingL, mats.sling)
  const joints = useDrawing(building.finish, mats.joints)

  const panels = useRef<(THREE.Group | null)[]>([])
  const first = useRef<THREE.Group>(null)
  const skins = useRef<(THREE.Group | null)[]>([])
  const roofs = useRef<(THREE.Mesh | null)[]>([])
  const rafters = useRef<(THREE.Group | null)[]>([])
  const late = useRef<THREE.Group>(null)
  const slabUnder = useRef<THREE.Group>(null)
  const under = useRef<THREE.Mesh>(null)
  /** the opening's own clock (s), and the growth last drawn */
  const clock = useRef(0)
  const grownAt = useRef(-1)
  const gate = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Group>(null)
  const fixings = useRef<THREE.Group>(null)
  const mounted = useRef<THREE.Group>(null)
  const bolts = useRef<(THREE.Group | null)[]>([])
  const sun = useRef<THREE.DirectionalLight>(null)
  useEffect(() => {
    const l = sun.current
    if (!l) return
    scene.add(l.target)
    return () => void scene.remove(l.target)
  }, [scene])

  useEffect(() => {
    const on = () => invalidate()
    t.listeners.add(on)
    open?.listeners.add(on)
    return () => {
      t.listeners.delete(on)
      open?.listeners.delete(on)
    }
  }, [t, open, invalidate])

  useFrame((_, delta) => {
    let p = Math.min(SLIDES - 1e-4, Math.max(0, t.value))
    /** from the panel alone (0) to the building begun (1) */
    let h = open ? open.value : clamp01(p / 0.17)
    // (gone back up to the opening from a slide further on: that slide is held as it was left until it is out of sight,
    // the opening shown from then on; the stage goes clear as they change places, Opening.tsx)
    if (open && p > 0.02 && h < 0.999) {
      if (h < 0.5) p = 0
      else h = 1
    }
    // (in development: held at a moment of its own, to look at it there: window.__approach = { h, p, c })
    const held = import.meta.env.DEV ? (window as { __approach?: { h: number; p: number; c?: number } }).__approach : undefined
    if (held) {
      h = held.h
      p = held.p
      invalidate()
    }
    const away = ease(h)
    /** the growth's clock */
    const g = p >= GROWN ? 1 : Math.min(1, EARLY * ease(clamp01((h - 0.3) / 0.7)) + (1 - EARLY) * clamp01(open ? p / GROWN : (p - 0.12) / (GROWN - 0.12)))
    const alone = open ? h < 0.999 : p < 0.17
    if (alone && !reduced && (!open || live?.current)) {
      if (open) clock.current = (clock.current + Math.min(delta, 1 / 20)) % PARTS.loop
      if (open) invalidate()
    }
    const c = held?.c ?? clock.current

    // the camera: the whole building, in on the bay, in close, then through the wall and round to the inner face
    const aspect = size.width / Math.max(1, size.height)
    const shotOf = (v: View) => fit(v.box, v.azim, v.elev, room.current, aspect, v.fill)
    const bay = shotOf(BAY)
    const close = shotOf(CLOSE)
    let look: Look
    let frame: [number, number] = [room.current.x + room.current.w / 2, room.current.y + room.current.h / 2]
    if (p < TO_EDGE[0]) {
      const hero = open ? HERO_ROOM : room.current
      const s =
        h < 1
          ? between(fit(ALONE.box, ALONE.azim + (open && !reduced ? 9 * Math.sin((c / PARTS.loop) * Math.PI * 2) * (1 - away) : 0), ALONE.elev, hero, aspect, ALONE.fill), shotOf(NEAR), away)
          : p < 0.6
            ? between(shotOf(NEAR), shotOf(WHOLE), ease(clamp01((p - (open ? 0 : 0.17)) / (open ? 0.42 : 0.3))))
            : p < 1
              ? between(shotOf(WHOLE), bay, ease(clamp01((p - 0.6) / 0.28)))
              : between(bay, close, ease(smooth(1.0, 1.18, p)))
      look = { target: s.target, dist: s.dist, azim: s.azim, elev: s.elev, fov: 26 }
      frame = s.frame!
    } else {
      look = along([{ target: close.target, dist: close.dist, azim: close.azim, elev: close.elev, fov: 26 }, FACE, EDGE, THROUGH, INSIDE], 0.5 * smooth(...TO_EDGE, p) + 0.5 * smooth(...TO_INSIDE, p))
    }
    const A = look.azim * DEG
    const E = look.elev * DEG
    const [tx, ty, tz] = look.target
    const r = room.current
    // (the widest views keep their height whatever the room's shape: a narrow card sees as much up and down)
    camera.fov = look.fov
    camera.near = Math.min(0.3, Math.max(0.04, look.dist * 0.012))
    camera.far = look.dist * 3 + 90
    camera.position.set(tx + look.dist * Math.cos(E) * Math.sin(A), ty + look.dist * Math.sin(E), tz + look.dist * Math.cos(E) * Math.cos(A))
    camera.lookAt(tx, ty, tz)
    camera.setViewOffset(size.width, size.height, -(frame[0] - 0.5) * size.width, -(frame[1] - 0.5) * size.height, size.width, size.height)
    camera.updateProjectionMatrix()
    // cropped to its room only while the camera is in close; until then the building stands free on the page
    const z = zoomAt(p)
    gl.setScissorTest(z > 0)
    if (z > 0) gl.setScissor(r.x * size.width * z, (1 - (r.y + r.h)) * size.height * z, size.width * (1 - z) + r.w * size.width * z, size.height * (1 - z) + r.h * size.height * z)

    // the daylight: from the front outside; once through the wall, from within the building onto its inner face. Its
    // shadows as fine as what is looked at
    const l = sun.current
    if (l) {
      const k = smooth(2.12, 2.3, p)
      const inn = smooth(2.4, 2.58, p)
      const reach = Math.min(27, Math.max(4.5, look.dist * 0.34))
      // (alone, the panel is lit from the right, across its ribs and onto its layers' edges; the building from the left)
      const lone = 1 - away
      const o: V3 = [-15 + 36 * k + 31 * lone, 27 - 5 * k - 6 * lone, 22 - 13 * k - 6 * inn - 5 * lone]
      l.position.set(tx + o[0], ty + o[1], tz + o[2])
      l.target.position.set(tx, ty, tz)
      l.target.updateMatrixWorld()
      const c = l.shadow.camera
      if (Math.abs(c.right - reach) > 1e-3) {
        c.left = c.bottom = -reach
        c.right = c.top = reach
        c.updateProjectionMatrix()
      }
    }

    // the first panel: alone, its skins off its core and back; closed and grown to its height as the building begins; then
    // one of the wall's, as those beside it
    const f = first.current
    const built = g > 0.9
    if (f) {
      f.visible = !built
      const tall = SHORT + (1 - SHORT) * ease(clamp01(h / 0.72))
      f.scale.y = tall
      for (const x of Object.values(m.first)) (x.userData.grow as { value: number }).value = tall
      const off = open ? smooth(PARTS.out[0], PARTS.out[1], c) * (1 - smooth(PARTS.back[0], PARTS.back[1], c)) : 1
      const d = APART * (reduced ? 1 : off) * (1 - ease(clamp01(h / 0.4)))
      skins.current[0]?.position.set(0, 0, d)
      skins.current[1]?.position.set(0, 0, -d)
    }
    // the building, out of it
    if (Math.abs(g - grownAt.current) > 1e-6) {
      grownAt.current = g
      growers.at = g
      growers.moves.forEach((move) => move(g))
      // the slab it all stands on, spread out from under the panel; the page's ground a slab's depth below it
      const s = Math.max(1e-3, ease(clamp01((g - 0.004) / 0.3)))
      if (slabUnder.current) {
        slabUnder.current.visible = g > 0.004
        slabUnder.current.scale.set(s, Math.min(1, s * 5), s)
      }
      if (under.current) under.current.position.y = -0.002 - YARD.deep * clamp01(g / 0.04)
      fade(m.floor, smooth(0.16, 0.34, g))
      const e = ease(clamp01((g - 0.68) / 0.2))
      roofs.current.forEach((el) => {
        if (!el) return
        el.visible = e > 0.001
        el.scale.x = Math.max(1e-3, e)
        el.position.x = -P + (W / 2 + P) * e
      })
      rafters.current.forEach((el, i) => {
        if (!el) return
        const k = easeOut(clamp01((g - 0.5 - i * 0.025) / 0.12))
        el.visible = k > 0.001
        el.position.y = (1 - k) * 2.6
        el.scale.y = Math.max(1e-3, k)
      })
      fade(mats.joints, 0.5 * smooth(0.93, 1, g))
      if (late.current) {
        const k = easeOut(clamp01((g - 0.94) / 0.06))
        late.current.visible = k > 0.001
        late.current.children.forEach((el) => el.scale.setScalar(Math.max(1e-3, k)))
      }
      BAYS.forEach((k) => {
        const el = panels.current[k]
        if (!el || k === LAST) return
        if (k === FIRST) return void (el.visible = built)
        const v = parts.bayMoves[k]
        const u = clamp01((g - v.t0) / (v.t1 - v.t0))
        const { up, swing } = foldAt(u)
        // (swung about the edge it shares with the panel before it)
        const edge = k > FIRST ? -C / 2 : C / 2
        const a = swing * (v.turn ?? 1)
        el.visible = u > 0
        el.scale.y = Math.max(1e-3, up)
        el.rotation.y = a
        el.position.set(X0 + (k + 0.5) * C + edge - edge * Math.cos(a), 0, ZF + edge * Math.sin(a))
      })
    }
    // the last panel, craned into its corner
    const [la, lb] = LIFT
    const lifted = panels.current[LAST]
    if (lifted) {
      lifted.visible = p > la - 0.02
      lifted.position.y = DROP * (1 - ease(smooth(la, lb, p)))
    }
    fade(mats.sling, 0.9 * span(p, la - 0.02, la, lb + 0.01, lb + 0.05))
    if (gate.current) gate.current.visible = p > lb

    // 1: the bay's panels seen through; the bolts run in from behind; closed again
    const glass = span(p, 1.2, 1.32, 1.62, 1.74)
    for (const x of m.bays) {
      fade(x.body, 1 - 0.74 * glass)
      fade(x.ribs, 1 - 0.86 * glass)
    }
    fade(m.gate, 1 - 0.74 * glass)
    if (fixings.current) fixings.current.visible = p > 1.02
    // (what is mounted inside waits for the inside: through the glass it would only be in the way)
    if (mounted.current) mounted.current.visible = p > 1.85
    bolts.current.forEach((el, i) => {
      if (!el) return
      // (the bolt looked at first, its neighbours with it)
      const k = easeOut(smooth(1.32 + 0.02 * (i % 6), 1.48 + 0.02 * (i % 6), p))
      el.position.z = -0.2 * (1 - k)
      el.rotation.z = (1 - k) * Math.PI * 5
    })

    // 2: the wall opens, its section round the opening, as the camera comes to it; closed again behind it
    const gap = ease(clamp01((p - 1.99) / 0.17)) * (1 - smooth(2.68, 2.76, p))
    const [gw, gh] = [GATE.w * gap, GATE.h * gap]
    cut[0].constant = GATE.x - gw / 2
    cut[1].constant = -(GATE.x + gw / 2)
    cut[2].constant = GATE.y - gh / 2
    cut[3].constant = -(GATE.y + gh / 2)
    const rg = ring.current
    if (rg) {
      rg.visible = gap > 0.002
      rg.scale.set(Math.max(1e-3, gw), Math.max(1e-3, gh), 1)
    }
  }, -1)

  /** the opening's section, outside in */
  const layers = useMemo(() => {
    let z = 0
    return SECTION.map(([mm, what]) => {
      const at = z
      z += mm / 1000
      return { at, deep: mm / 1000, what }
    })
  }, [])
  const roofTilt = Math.atan2(RIDGE - EAVES, D / 2 + P)

  return (
    <group>
      <directionalLight
        ref={sun}
        intensity={KEY.intensity * 1.2}
        color={KEY.color}
        castShadow
        shadow-mapSize={compact ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />

      {/* ---- the building ---- */}
      <Grown list={parts.wall} moves={parts.folds} material={m.wall} growers={growers} homed />
      <Grown list={parts.seams} moves={parts.stitches} material={m.stitch} growers={growers} cast={false} receive={false} />
      <Grown list={parts.seal} moves={parts.sealed} material={m.seal} growers={growers} cast={false} />
      {parts.rest.map(([mat, { list, moves }]) => (
        <Grown key={mat} list={list} moves={moves} material={m.rest.get(mat)!} growers={growers} cast={mat !== 'glass'} />
      ))}
      {extras.map(([mat, { list, moves }]) => list.length > 0 && <Grown key={mat} list={list} moves={moves} material={m.site[mat]} growers={growers} cast={mat !== 'lamp'} />)}
      <primitive object={joints.obj} />
      <Grown list={frame} moves={frameMoves} material={m.steel} growers={growers} />
      <Grown list={rails.list} moves={rails.moves} material={m.galv} growers={growers} />
      {Array.from({ length: 7 }, (_, i) => (
        <group key={i} ref={(el) => void (rafters.current[i] = el)}>
          {[1, -1].map((s) => (
            <mesh key={s} geometry={g.rafter} material={m.steel} position={[i * B, (EAVES + RIDGE) / 2 - 0.2, D / 2 + (s * D) / 4]} rotation={[s * Math.atan2(RIDGE - EAVES, D / 2), 0, 0]} />
          ))}
        </group>
      ))}
      {/* (the roof lets the daylight in: it casts nothing, so the inside is never a dark box) */}
      {[1, -1].map((s, i) => (
        <mesh key={s} ref={(el) => void (roofs.current[i] = el)} geometry={g.roof} material={m.roof} position={[W / 2, (EAVES + RIDGE) / 2 + 0.02, D / 2 + (s * (D / 2 + P)) / 2]} rotation={[s * roofTilt, 0, 0]} receiveShadow />
      ))}
      {/* the docks' numbers, the mark on the wall, the lorry's wheels */}
      <group ref={late} visible={false}>
        {DOCKS.map((x, i) => (
          <mesh key={x} geometry={g.plate[i]} material={m.numbers} position={[x, 4.72, ZF + 0.035]} receiveShadow />
        ))}
        <mesh material={m.mark} position={[31.2, 3.75, ZF + 0.03]} receiveShadow>
          <planeGeometry args={[2.7, 2.7]} />
        </mesh>
        {WHEELS.map((at, i) => (
          <group key={i} position={at}>
            <mesh geometry={g.wheel} material={m.site.rubber} castShadow />
            <mesh geometry={g.hub} material={m.site.plant} />
          </group>
        ))}
      </group>
      <mesh position={[W / 2, 0.004, D / 2]} rotation={[-Math.PI / 2, 0, 0]} material={m.floor} receiveShadow>
        <planeGeometry args={[W + 2 * P + T, D + 2 * P + T]} />
      </mesh>
      <group ref={slabUnder} position={[XH, 0, ZF]} visible={false}>
        <mesh position={[YARD.x - XH, -YARD.deep / 2, YARD.z - ZF]} material={[m.kerb, m.kerb, m.yard, m.kerb, m.kerb, m.kerb]} receiveShadow castShadow>
          <boxGeometry args={[YARD.w, YARD.deep, YARD.d]} />
        </mesh>
      </group>
      <mesh ref={under} position={[W / 2, -0.002, D / 2]} rotation={[-Math.PI / 2, 0, 0]} material={m.ground} receiveShadow>
        <planeGeometry args={[W + 60, D + 60]} />
      </mesh>

      {/* ---- the panel the page opens on: its outer skin and its ribs, its core, its inner skin ---- */}
      <group ref={first} position={[XH, 0, ZF]}>
        <group ref={(el) => void (skins.current[0] = el)}>
          <mesh geometry={g.skin} material={m.first.body} castShadow receiveShadow />
          <mesh geometry={g.ribs} material={m.first.ribs} castShadow receiveShadow />
        </group>
        <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
        <group ref={(el) => void (skins.current[1] = el)}>
          <mesh geometry={g.skin} material={m.first.inner} position={[0, 0, -T + 0.015]} castShadow receiveShadow />
        </group>
      </group>

      {/* ---- the front's first panels, each its own: folded out as the rest, the last one on its slings ---- */}
      {BAYS.map((k) => (
        <group key={k} ref={(el) => void (panels.current[k] = el)} position={[X0 + (k + 0.5) * C, 0, ZF]} visible={false}>
          <mesh geometry={g.panel} material={m.bays[k].body} castShadow receiveShadow frustumCulled={false} />
          <mesh geometry={g.ribs} material={m.bays[k].ribs} receiveShadow frustumCulled={false} />
          {k === LAST && (
            <>
              <primitive object={sling.obj} />
              {/* (its length of the parapet's coping comes down with it) */}
              <mesh material={m.site.coping} position={[-0.0225, TOP + 0.02, -T / 2 + 0.0125]} castShadow>
                <boxGeometry args={[C + 0.045, 0.1, T + 0.065]} />
              </mesh>
              <Anchor bus={bus} id="c-lift" position={[0.3, TOP * 0.86, 0]} />
            </>
          )}
        </group>
      ))}
      <group ref={gate} visible={false}>
        <Boxes list={parts.gate} material={m.gate} cast={false} />
      </group>

      {/* ---- fixed from behind: at each rail, a stainless L-bracket on the Z purlin, its cap screw run in from the
           inside into the ferrule cast in the panel (two to a panel, a quarter in from each edge) ---- */}
      <group ref={fixings} visible={false}>
        {RAILS.flatMap((y, n) =>
          FIXED.flatMap((k, i) =>
            [-0.25, 0.25].map((f, j) => (
              <group key={`${n}${k}${j}`} position={[X0 + (k + 0.5 + f) * C, y + RAIL.h / 2, ZI]}>
                <mesh geometry={g.up} material={m.bracket} castShadow />
                <mesh geometry={g.along} material={m.bracket} castShadow />
                <mesh geometry={g.fillet} material={m.bracket} />
                {/* the ferrule, in the panel (seen while the panel is glass) */}
                <mesh geometry={g.ferrule} material={m.zinc} position={[0, LB.up * 0.6, 0]} />
                {/* the screw down through the bracket into the purlin's flange: set before the panel comes */}
                <group position={[0, LB.t, -LB.along * 0.62]} rotation={[Math.PI / 2, 0, 0]} scale={[BIG * 0.8, BIG * 0.8, 1.2]}>
                  <mesh geometry={g.head} material={m.screw} castShadow />
                  <mesh geometry={g.hex} material={m.socket} position={[0, 0, -0.008]} />
                </group>
                {/* the screw into the ferrule, run in from behind */}
                <group position={[0, LB.up * 0.6, -LB.t]}>
                  <group scale={[BIG, BIG, 1.4]}>
                    <group ref={(el) => void (bolts.current[(n * FIXED.length + i) * 2 + j] = el)}>
                      <mesh geometry={g.washer} material={m.bracket} />
                      <group position={[0, 0, -0.0016]}>
                        <mesh geometry={g.head} material={m.screw} castShadow />
                        <mesh geometry={g.hex} material={m.socket} position={[0, 0, -0.008]} />
                      </group>
                      <mesh geometry={g.shank} material={m.screw} />
                    </group>
                  </group>
                </group>
              </group>
            )),
          ),
        )}
        <Anchor bus={bus} id="c-bolt" position={[X0 + 2.25 * C, RAIL.mid + RAIL.h / 2 + LB.up * 0.6, ZI - 0.02]} />
      </group>
      <Anchor bus={bus} id="c-clean" position={[X0 + 2.5 * C, RAIL.mid + 0.2, ZF]} />

      {/* ---- the opening's section ---- */}
      <group ref={ring} position={[GATE.x, GATE.y, ZF]} visible={false}>
        {layers.map((l, i) => (
          <mesh key={i} geometry={g.ring} material={m.section[l.what]} position={[0, 0, -l.at]} scale={[1, 1, l.deep]} receiveShadow />
        ))}
        {/* (on the core, at the edge the camera goes by) */}
        <Anchor bus={bus} id="c-section" position={[-0.5, 0.14, -T / 2]} />
      </group>

      {/* ---- the inner face, and what is mounted on it ---- */}
      <group ref={mounted} visible={false}>
        <Boxes list={FIT.black} material={m.black} />
        <Boxes list={FIT.carton} material={m.carton} />
        <Boxes list={FIT.yellow} material={m.yellow} />
        <Boxes list={FIT.white} material={m.white} />
        <Boxes list={FIT.pipe} material={m.pipe} />
      </group>
      <Anchor bus={bus} id="c-load" position={[XI + SHELF.d, SHELF.y[0] - 0.015, 21.9]} />
      <Anchor bus={bus} id="c-thermal" position={[XI + 0.22, 2.7, 20.62]} />
      <Anchor bus={bus} id="c-sound" position={[XI, 2.3, 22.2]} />
      <Anchor bus={bus} id="c-fire" position={[XI, 0.78, 20.6]} />
    </group>
  )
}
