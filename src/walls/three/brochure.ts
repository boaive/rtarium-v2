import * as THREE from 'three'
import { slab, slabs } from './kit'

/**
 * The insulated panel as the RTARIUM brochures draw it (detailed and lean, FINAL, Dec 2026: "Wall panels", "Slim insulated
 * walls"): two concrete skins round a cream insulation core, its outer face plain or fluted. Sizes in metres. A panel
 * stands up y (its length), its width along x, its thickness along z; its outer face looks out along +z.
 *
 *   plain finish        the outer skin smooth, as cast
 *   decorative finish   the outer skin fluted: half-round ribs running the panel's length, one every 50 mm, 8 mm proud,
 *                       a 12 mm flat between two (counted off the brochure's decorative panel: about 24 to the 1.2 m)
 *
 * Thicknesses, the brochure's three: 50, 75 or 100 mm, the same 15 mm skins each side, the core 20, 45 or 70 mm.
 */

export const MM = 0.001
/** the panel's width (the brochure's 1.2 m) */
export const PANEL_WIDTH = 1.2
/** a skin, either side */
export const SKIN = 15 * MM
/** the flutes: rib to rib, how far a rib stands proud, the flat between two */
export const FLUTE = { pitch: 50 * MM, depth: 8 * MM, land: 12 * MM }
/** the brochure's insulation: a warm cream (its renders' core) */
export const CREAM = '#efe2bd'

/** the core's thickness for a panel `thick` mm in all */
export const coreOf = (thick: number) => (thick - 30) * MM

/**
 * A fluted face, its ribs standing out along +z from z = 0: across `w` (along x from 0), along `h` (along y from 0), ribs
 * running along y. Smooth (each rib's normals worked out from its curve), capped at both ends so a rib reads end on.
 * `seg`: points to a rib's half.
 */
export function flutedFace(w: number, h: number, { pitch, depth, land } = FLUTE, seg = 7) {
  const r = (pitch - land) / 2
  /** the profile across x: [x, z, nx, nz] */
  const prof: [number, number, number, number][] = []
  const n = Math.max(1, Math.round(w / pitch))
  const p = w / n
  for (let i = 0; i < n; i++) {
    const x0 = i * p
    const c = x0 + p / 2
    // the flat before the rib, then the rib, half round
    prof.push([x0, 0, 0, 1])
    for (let k = -seg; k <= seg; k++) {
      const u = (k / seg) * 0.999
      const x = c + u * r
      const s = Math.sqrt(1 - u * u)
      const z = depth * s
      // (the curve's normal: z = d·√(1−u²), x = c + u·r)
      const nx = (depth * u) / (r * s)
      const l = Math.hypot(nx, 1)
      prof.push([x, z, nx / l, 1 / l])
    }
  }
  prof.push([w, 0, 0, 1])

  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const quad = (a: number[], b: number[], c: number[], d: number[], na: number[], nb: number[]) => {
    // a, b at y0; c, d at y1 (a→b across)
    pos.push(...a, ...b, ...d, ...a, ...d, ...c)
    nor.push(...na, ...nb, ...nb, ...na, ...nb, ...na)
    uv.push(a[0], a[1], b[0], b[1], d[0], d[1], a[0], a[1], d[0], d[1], c[0], c[1])
  }
  for (let i = 0; i < prof.length - 1; i++) {
    const [xa, za, nxa, nza] = prof[i]
    const [xb, zb, nxb, nzb] = prof[i + 1]
    if (Math.abs(xb - xa) < 1e-7 && Math.abs(zb - za) < 1e-7) continue
    quad([xa, 0, za], [xb, 0, zb], [xa, h, za], [xb, h, zb], [nxa, 0, nza], [nxb, 0, nzb])
  }
  // the ribs' ends, at both ends of the panel: under each piece of a rib's curve, down to its foot
  const tri = (a: number[], b: number[], c: number[], ny: number) => {
    pos.push(...a, ...b, ...c)
    nor.push(0, ny, 0, 0, ny, 0, 0, ny, 0)
    uv.push(a[0], a[2], b[0], b[2], c[0], c[2])
  }
  for (const [y, ny] of [
    [0, -1],
    [h, 1],
  ] as const) {
    for (let i = 0; i < prof.length - 1; i++) {
      const [xa, za] = prof[i]
      const [xb, zb] = prof[i + 1]
      if (za < 1e-7 && zb < 1e-7) continue
      const [pa, pb, pb0, pa0] = [
        [xa, y, za],
        [xb, y, zb],
        [xb, y, 0],
        [xa, y, 0],
      ]
      if (ny > 0) {
        tri(pa, pb, pb0, ny)
        tri(pa, pb0, pa0, ny)
      } else {
        tri(pa, pb0, pb, ny)
        tri(pa, pa0, pb0, ny)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/**
 * A brochure panel, standing: `w` wide, `h` long, `thick` mm, from x = 0, y = 0, its inner face at z = 0 and its outer
 * face (before any flutes) at z = thick. Its skins sorted into faces and edges (`[inner, edge, outer]`), its core alone,
 * and, fluted, the ribs on its outer face.
 */
export function brochurePanel(w: number, h: number, thick: number, fluted: boolean) {
  const T = thick * MM
  const skins = slabs([slab(0, w, 0, h, 0, SKIN), slab(0, w, 0, h, T - SKIN, T)])
  // (the core a hair inside the skins' edges, so the two never fight where they meet)
  const core = slab(0.0004, w - 0.0004, 0.0004, h - 0.0004, SKIN - 0.0002, T - SKIN + 0.0002)
  const ribs = fluted ? flutedFace(w, h).translate(0, 0, T) : null
  return { skins, core, ribs, T }
}
