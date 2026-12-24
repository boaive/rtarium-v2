import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Lines } from '../../facade/three/rain/building'
import { FLUTE, panelParts } from './brochure'
import { slab, slabs } from './kit'
import { UPRIGHT } from './Upright'

/**
 * The building the insulated curtain walls go onto (SiteScene), after the owner's photograph (23 Dec 2026): one long, low
 * hall, its walls plain concrete panels from the kerb to the coping, a dark joint between two, a louvre high on a few, one
 * grey door with a lamp over it. Its front is the plane z = 0 from x = 0 to `B.w`, its depth back to -`B.d`. Its panels are
 * the brochure's 5.8 x 1.2 m; its middle bay is ribbed, the decorative finish, and the first of that bay is the panel the
 * page opens on: the rest of the hall comes out of it. It is a drawing first (`wires`), and the building itself last
 * (`finished`).
 */

export const SLOT = 1.2
/** the panels' height, and the kerb they stand on */
export const TALL = 5.8
export const KERB = 0.16
export const B = { cols: 15, deep: 6, w: 15 * SLOT, d: 6 * SLOT, h: KERB + TALL } as const
const T = UPRIGHT.t
type V3 = [number, number, number]

/** the panel the page opens on, the first of the front's middle bay: the hall comes out of it, those before it with it */
export const A0 = 6
export const OX = (A0 + 0.5) * SLOT
/** the panel followed as it goes up: the next to it */
export const I0 = A0 + 1
export const EX = (I0 + 0.5) * SLOT
export const EY = KERB
/** the joint it is sealed at: the one with the panel the page opens on */
export const JX = I0 * SLOT

export type Kind = 'ribs' | 'plain' | 'door'
export interface Slot {
  at: V3
  turn: number
  kind: Kind
  /** the way it faces, across the ground */
  out: [number, number]
  /** when it goes up, 0..1 of the fill; below 0: up before the panel followed */
  when: number
  louvre?: boolean
}
const DOOR = 10
/** the door's opening, up from the kerb */
const DOOR_H = 2.2

export function slots(): Slot[] {
  const out: Slot[] = []
  // the front first, on from the panel followed; its far end and its back as it does; last the end the view comes round to
  for (let i = 0; i < B.cols; i++) out.push({ at: [(i + 0.5) * SLOT, KERB, 0], turn: 0, kind: i === DOOR ? 'door' : i >= A0 && i < A0 + 3 ? 'ribs' : 'plain', out: [0, 1], when: i < I0 ? -1 : (0.56 * (i - I0)) / (B.cols - I0), louvre: i === 2 || i === 12 })
  for (let i = 0; i < B.deep; i++) out.push({ at: [B.w, KERB, -(i + 0.5) * SLOT], turn: Math.PI / 2, kind: 'plain', out: [1, 0], when: 0.4 + (0.3 * i) / B.deep, louvre: i === 1 })
  for (let i = 0; i < B.cols; i++) out.push({ at: [B.w - (i + 0.5) * SLOT, KERB, -B.d], turn: Math.PI, kind: 'plain', out: [0, -1], when: 0.3 + (0.6 * i) / B.cols })
  for (let i = 0; i < B.deep; i++) out.push({ at: [0, KERB, -(i + 0.5) * SLOT], turn: -Math.PI / 2, kind: 'plain', out: [-1, 0], when: 0.52 + (0.48 * i) / B.deep, louvre: i === 2 })
  return out
}
export const isFollowed = (s: Slot) => s.turn === 0 && s.at[0] === EX
export const isOpener = (s: Slot) => s.turn === 0 && s.at[0] === OX

/** the corners between two faces, closed by a post the panels' thickness square: where each stands, and when it goes up */
export const CORNERS: { x: number; z: number; when: number }[] = [
  { x: B.w, z: 0, when: 0.56 },
  { x: B.w, z: -B.d - T, when: 0.72 },
  { x: -T, z: -B.d - T, when: 1 },
  { x: -T, z: 0, when: -1 },
]
export const cornerGeometry = () => slab(0, T, 0, TALL, 0, T)

/** several geometries in one, each its own material (its index) */
function gather(list: [THREE.BufferGeometry, number][]) {
  const flat = list.map(([g]) => {
    const n = g.index ? g.toNonIndexed() : g.clone()
    n.clearGroups()
    if (!n.getAttribute('color')) n.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n.getAttribute('position').count * 3).fill(1), 3))
    return n
  })
  const out = mergeGeometries(flat)!
  let at = 0
  const groups: [number, number, number][] = []
  list.forEach(([g, mat], i) => {
    const count = flat[i].getAttribute('position').count
    // (a skin's own groups: its faces, its edges, its faces)
    if (mat < 0) for (const x of g.groups) groups.push([at + x.start, x.count, x.materialIndex === 1 ? 1 : 0])
    else groups.push([at, count, mat])
    at += count
  })
  for (const [s, c, m] of groups) if (c) out.addGroup(s, c, m)
  flat.forEach((g) => g.dispose())
  list.forEach(([g]) => g.dispose())
  return out
}
/**
 * a whole panel in one geometry, its materials `[face, edge, core, ribs]`, `h` tall, its foot at `y0`; `far`: a ribbed one
 * as a plain box, as far out as its ribs, which are drawn on it instead (brochure.ts: farRibs)
 */
export function panelGeometry(kind: 'ribs' | 'plain' | 'far', seg: number, h: number = TALL, y0 = 0) {
  if (kind === 'far') return gather([[slab(-UPRIGHT.w / 2, UPRIGHT.w / 2, y0, y0 + h, 0, UPRIGHT.t + FLUTE.depth), 3]])
  const p = panelParts(UPRIGHT.w, h, UPRIGHT.t, UPRIGHT.skin, seg)
  const list: [THREE.BufferGeometry, number][] = [
    [p.outer, -1],
    [p.inner, -1],
    [p.core, 2],
  ]
  if (kind === 'ribs') list.push([p.ribs, 3], [p.margins, -1])
  else {
    p.ribs.dispose()
    p.margins.dispose()
  }
  return gather(list).translate(0, y0, 0)
}
/** the panel over the door */
export const lintelGeometry = (seg: number) => panelGeometry('plain', seg, TALL - DOOR_H, DOOR_H)

/* ---- the frame, a drawing --------------------------------------------------------------------- */

/** the steel stands this far in from the panels' backs, clear of the rails */
const IN = 0.34
/** the frame's bay: three panels */
const BAY = 3 * SLOT
/** the roof's steel: under the coping, its depth */
const EAVES = B.h - 0.62
const DEEP = 0.34

function round(L: Lines, g: number, y: number) {
  const [x0, x1, z0, z1] = [-g, B.w + g, -B.d - g, g]
  L.seg([x0, y, z1], [x1, y, z1])
  L.seg([x1, y, z1], [x1, y, z0])
  L.seg([x1, y, z0], [x0, y, z0])
  L.seg([x0, y, z0], [x0, y, z1])
}
/** a rectangle on a slot's face: across `u0`..`u1` from its middle, up `y0`..`y1` from the panels' foot */
function rect(L: Lines, s: Slot, u0: number, u1: number, y0: number, y1: number) {
  const [c, n] = [Math.cos(s.turn), Math.sin(s.turn)]
  const at = (u: number, y: number): V3 => [s.at[0] + u * c, s.at[1] + y, s.at[2] - u * n]
  L.seg(at(u0, y0), at(u1, y0))
  L.seg(at(u1, y0), at(u1, y1))
  L.seg(at(u1, y1), at(u0, y1))
  L.seg(at(u0, y1), at(u0, y0))
}

/** the louvres: half their width, their foot and their head up the panel */
const LOUVRE = { u: 0.47, y0: 3.95, y1: 5.1 } as const

/** the building as a drawing, a steel frame kept light: columns, roof beams, the rails' lines, the coping, its openings */
export function wires() {
  const L = new Lines()
  const [xa, xb, za, zb] = [IN, B.w - IN, -IN, -B.d + IN]
  const cols = Array.from({ length: B.cols / 3 + 1 }, (_, i) => Math.min(xb, Math.max(xa, i * BAY)))
  const c = 0.11
  const post = (x: number, z: number) => {
    for (const [a, b] of [[-c, -c], [c, -c], [c, c], [-c, c]]) L.seg([x + a, KERB, z + b], [x + a, EAVES + DEEP, z + b])
  }
  for (const x of cols) {
    for (const z of [za, zb]) post(x, z)
    // a roof beam from front to back, its two flanges
    for (const y of [EAVES, EAVES + DEEP]) for (const dx of [-c, c]) L.seg([x + dx, y, za], [x + dx, y, zb])
  }
  for (const x of [xa, xb]) post(x, -B.d / 2)
  for (const y of [EAVES, EAVES + DEEP]) for (const z of [za, zb]) L.seg([xa, y, z], [xb, y, z])
  // the purlins
  for (let i = 1; i < 4; i++) L.seg([xa, EAVES + DEEP, za + ((zb - za) * i) / 4], [xb, EAVES + DEEP, za + ((zb - za) * i) / 4])
  // the back's two end bays braced
  for (const [p, q] of [[0, 1], [cols.length - 2, cols.length - 1]]) {
    L.seg([cols[p], KERB, zb], [cols[q], EAVES, zb])
    L.seg([cols[q], KERB, zb], [cols[p], EAVES, zb])
  }
  // the rails to come, all round
  for (const y of RAILS) round(L, -0.12, EY + y + RAIL_H)
  round(L, T, B.h + CAP)
  for (const s of slots()) {
    if (s.kind === 'door') rect(L, s, -SLOT / 2, SLOT / 2, 0, DOOR_H)
    if (s.louvre) rect(L, s, -LOUVRE.u, LOUVRE.u, LOUVRE.y0, LOUVRE.y1)
  }
  return L.geometry()
}

/** the outline a scan follows up the building */
export function scanLine() {
  const L = new Lines()
  round(L, T + 0.22, 0)
  return L.geometry()
}

/* ---- the rails, the brackets and their screws --------------------------------------------------- */

/** the three rails a panel is held to: their foot, above its own; how tall one stands */
export const RAILS = [0.5, 2.75, 5.0] as const
export const RAIL_H = 0.18
/** a bracket's screw, above its rail's foot; the brackets, either side of a panel's middle */
export const SCREW_Y = RAIL_H + 0.13
export const SCREWS_X = [-0.36, 0.36] as const

/** the front's rails, from slot `a` to slot `b`: a Z, its top flange towards the panels */
export function railGeometry(a: number, b: number) {
  const [x0, x1] = [a * SLOT, b * SLOT]
  const t = 0.014
  return slabs(
    RAILS.flatMap((y) => {
      const y0 = EY + y
      return [slab(x0, x1, y0, y0 + RAIL_H, -0.115, -0.115 + t), slab(x0, x1, y0 + RAIL_H - t, y0 + RAIL_H, -0.115, -0.03), slab(x0, x1, y0, y0 + t, -0.19, -0.115)]
    }),
  )
}
/** the L-brackets on them, for the panels in slots `a` to `b` */
export function bracketGeometry(a: number, b: number) {
  const parts: THREE.BufferGeometry[] = []
  // (drawn a little larger than they are, so they read)
  const [w, t] = [0.095, 0.014]
  for (let i = a; i < b; i++)
    for (const dx of SCREWS_X)
      for (const y of RAILS) {
        const x = (i + 0.5) * SLOT + dx
        const y0 = EY + y + RAIL_H
        parts.push(slab(x - w, x + w, y0, y0 + t, -0.13, -0.001), slab(x - w, x + w, y0, y0 + 0.215, -0.001 - t, -0.001))
        // (the bolt that holds it down to the rail)
        const bolt = new THREE.CylinderGeometry(0.024, 0.024, 0.02, 6).translate(x, y0 + t + 0.01, -0.08).toNonIndexed()
        parts.push(bolt)
      }
  return slabs(parts)
}
/** a screw, its tip towards the panel (+z), its head at z = 0 */
export function screwGeometry() {
  const shank = new THREE.CylinderGeometry(0.015, 0.015, 0.09, 18).rotateX(Math.PI / 2).translate(0, 0, 0.045).toNonIndexed()
  const head = new THREE.CylinderGeometry(0.036, 0.036, 0.026, 6).rotateX(Math.PI / 2).translate(0, 0, -0.013).toNonIndexed()
  const out = mergeGeometries([shank, head])!
  shank.dispose()
  head.dispose()
  return out
}

/* ---- the building itself ------------------------------------------------------------------------- */

/** the coping's height over the panels' heads */
const CAP = 0.07

/** the kerb and the floor within it: there from the start, what the panels stand on */
export function groundwork() {
  const p = 0.04
  return slab(-T - p, B.w + T + p, 0, KERB, -B.d - T - p, T + p)
}

/** finished: the coping, the roof, the louvres, the door and its lamp; and what is seen through the joints, a dark lining */
export function finished() {
  const trim: THREE.BufferGeometry[] = []
  const slats: THREE.BufferGeometry[] = []
  const dark: THREE.BufferGeometry[] = []
  const door: THREE.BufferGeometry[] = []
  const put = (s: Slot, g: THREE.BufferGeometry) => g.rotateY(s.turn).translate(...s.at)
  for (const s of slots()) {
    // the joint with the panel before it, sealed
    dark.push(put(s, slab(-SLOT / 2 - 0.011, -SLOT / 2 + 0.011, 0, TALL, T - 0.03, T - 0.005)))
    if (s.louvre) {
      const { u, y0, y1 } = LOUVRE
      const f = 0.055
      const z = T + 0.045
      dark.push(put(s, slab(-u + 0.01, u - 0.01, y0 + 0.01, y1 - 0.01, T - 0.01, T + 0.004)))
      trim.push(put(s, slab(-u, -u + f, y0, y1, T - 0.01, z)), put(s, slab(u - f, u, y0, y1, T - 0.01, z)), put(s, slab(-u, u, y0, y0 + f, T - 0.01, z)), put(s, slab(-u, u, y1 - f, y1, T - 0.01, z)))
      const n = 10
      for (let i = 0; i < n; i++) {
        const y = y0 + f + ((y1 - y0 - 2 * f) * (i + 0.5)) / n
        slats.push(put(s, slab(-u + f, u - f, -0.006, 0.006, -0.034, 0.034).rotateX(0.62).translate(0, y, T + 0.028)))
      }
    }
    if (s.kind === 'door') {
      const u = SLOT / 2 - 0.05
      const f = 0.07
      const h = DOOR_H - 0.02
      door.push(put(s, slab(-u + f, u - f, 0.012, h - f, 0.05, 0.095)))
      trim.push(put(s, slab(-u, -u + f, 0, h, 0.02, T + 0.012)), put(s, slab(u - f, u, 0, h, 0.02, T + 0.012)), put(s, slab(-u, u, h - f, h, 0.02, T + 0.012)))
      // its handle, and the lamp over it
      trim.push(put(s, slab(-u + f + 0.07, -u + f + 0.1, 0.95, 1.13, 0.095, 0.14)), put(s, slab(-u + f + 0.07, -u + f + 0.22, 1.05, 1.075, 0.12, 0.145)))
      dark.push(put(s, slab(-0.24, 0.24, DOOR_H + 0.3, DOOR_H + 0.44, T, T + 0.16)))
    }
  }
  const [o, top] = [0.03, B.h]
  const cap = (x0: number, x1: number, z0: number, z1: number) => slab(x0, x1, top, top + CAP, z0, z1)
  const [X0, X1, Z0, Z1] = [-T - o, B.w + T + o, -B.d - T - o, T + o]
  const coping = [cap(X0, X1, -0.06, Z1), cap(X0, X1, Z0, -B.d + 0.06), cap(X0, 0.06, -B.d + 0.06, -0.06), cap(B.w - 0.06, X1, -B.d + 0.06, -0.06)]
  const one = (l: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(l)!
    l.forEach((x) => x.dispose())
    return g
  }
  return {
    trim: one([...trim, ...coping]),
    slats: one(slats),
    dark: one(dark),
    door: one(door),
    roof: slab(-0.01, B.w + 0.01, top - 0.24, top - 0.16, -B.d - 0.01, 0.01),
    // (behind the panels, clear of the door's leaf)
    lining: slab(0.01, B.w - 0.01, KERB, top - 0.03, -B.d + 0.01, -0.012),
  }
}
