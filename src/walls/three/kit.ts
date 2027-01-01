import * as THREE from 'three'
import { useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { grainTexture } from '../../facade/three/kit'
import { block, planarUV } from '../../facade/three/unit/parts'

/**
 * The wall panels as the client draws them, in metres. A panel lies along x (its length), its 600 mm
 * width up y, its thickness along z; its inner face (the one with the ferrules) looks out along +z.
 *
 *   30 mm solid:       7.5 cover | 15 RTARIUM zone | 7.5 cover. The zone stands 15 mm proud along the top and the
 *                      far end (a tongue tapered from 15 mm at its root to 6 at its tip) and 15 mm short along the
 *                      foot and the near end: the male / female joint on all four sides (the client's 30 mm drawings).
 *   100 mm SIP:        two 15 mm leaves (7 cover + 6 RTARIUM + 2 cover) on a 70 mm EPS/SPS core; the core,
 *                      stay-in-place, stands 20 mm proud along the top and the far end and 20 mm short
 *                      along the foot and the near end (the client's 20 mm recess). GI tie-clips (2 mm
 *                      plate, 86 mm over its lugs) go through the core 100 mm in from the long edges in a
 *                      100 / 800 rhythm; 3 mm GRP rods run along the meshes through the lugs.
 *
 * Ferrule inserts and tie holes stand as the 30 mm plan has them (see piece.ts: FERRULE_LINES, TIE_HOLES).
 */

export const MM = 0.001
export const W = 0.6
export const FULL = 5.8
/** the piece the panels are opened on: its first metre */
export const PIECE = 1.0

/** the client's 30 mm drawing: 7.5 cover | 15 RTARIUM | 7.5 cover; a 15 mm tongue (tapered, 15 at its root to 6 at its
 *  tip) and a 15 mm recess on the four sides */
export const S30 = { cover: 7.5 * MM, zone: 15 * MM, key: 15 * MM, tongue: 15 * MM, tip: 6 * MM }
export const S100 = { outer: 7 * MM, mesh: 6 * MM, inner: 2 * MM, leaf: 15 * MM, core: 70 * MM, recess: 20 * MM }
export const TIE = { t: 2 * MM, w: 20 * MM, body: 76 * MM, over: 86 * MM, lug: 9 * MM }
/** the GRP rods' line: through the lugs' holes, in the meshes */
export const ROD_Z = 38.75 * MM
export const ROD_R = 1.5 * MM

/** the tie-clips' grid: two rows 100 mm in from the long edges, 100 / 800 along the length */
export function gridX(len: number) {
  const out: number[] = []
  for (let k = 0; k < len; k++) for (const x of [k + 0.1, k + 0.9]) if (x < len - 0.05) out.push(x)
  return out
}
export const GRID_Y = [0.1, 0.5]

/** a box between two corners, its texture projected at one size whatever the box's shape (a tile to the metre) */
export function slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k = 1) {
  return planarUV(block([x0, y0, z0], [x1, y1, z1]).toNonIndexed(), k)
}

/**
 * A geometry's triangles sorted into three groups, so it can take three materials (`[inner, edge, outer]`): the
 * faces looking out along +`axis` (the inner face, smooth from the mould) first, the edges and cuts next, and the
 * faces looking out along −`axis` (the outer face, rough) last.
 */
export function faceEdge(g: THREE.BufferGeometry, axis: 'x' | 'y' | 'z' = 'z') {
  const src = g.index ? g.toNonIndexed() : g
  const n = src.getAttribute('normal')
  const k = axis === 'x' ? 0 : axis === 'y' ? 1 : 2
  const faces: number[] = []
  const edges: number[] = []
  const backs: number[] = []
  for (let t = 0; t < n.count / 3; t++) {
    const c = n.getComponent(t * 3, k)
    ;(c > 0.5 ? faces : c < -0.5 ? backs : edges).push(t)
  }
  const order = [...faces, ...edges, ...backs]
  const out = new THREE.BufferGeometry()
  for (const name of Object.keys(src.attributes)) {
    const a = src.getAttribute(name) as THREE.BufferAttribute
    const arr = new (a.array.constructor as Float32ArrayConstructor)(a.array.length)
    order.forEach((t, i) => {
      for (let v = 0; v < 3; v++) for (let c = 0; c < a.itemSize; c++) arr[(i * 3 + v) * a.itemSize + c] = a.array[(t * 3 + v) * a.itemSize + c]
    })
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize))
  }
  out.addGroup(0, faces.length * 3, 0)
  out.addGroup(faces.length * 3, edges.length * 3, 1)
  out.addGroup((faces.length + edges.length) * 3, backs.length * 3, 2)
  out.computeBoundingBox()
  out.computeBoundingSphere()
  if (src !== g) src.dispose()
  return out
}

/** several boxes as one, sorted into faces and edges */
export function slabs(parts: THREE.BufferGeometry[], axis: 'x' | 'y' | 'z' = 'z') {
  const m = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!
  parts.forEach((p) => p.dispose())
  const g = faceEdge(m, axis)
  m.dispose()
  return g
}

/* ---- the panels' own surface: the brochure's cast concrete ---------------------------------------- */

/**
 * The panel as the RTARIUM brochure renders it ("Slim insulated walls"; owner, 23 Dec 2026: "use this type of panel ...
 * wherever a panel is present"): a smooth cast concrete, a warm grey with a soft cloud in it, no pores and no specks; its
 * cut edges a shade deeper; the insulation between its skins a clean cream. One small seamless map serves every face (a
 * light grey, so the colour is the material's own).
 */
export const TEXTURES = ['/img/walls/tex/cast.webp']
/** its colours, under the site's studio light: the faces; the cut edges; the insulation */
export const CONCRETE = { face: '#cbc6c1', edge: '#aca7a1', core: '#f6e7c6' } as const

export interface WallTextures {
  /** the faces' cloud, 1.7 m to the tile */
  face: THREE.Texture
  /** the same on the cut edges and the insulation, finer */
  edge: THREE.Texture
}

export function useWallTextures(): WallTextures {
  const [cast] = useTexture(TEXTURES)
  return useMemo(() => {
    const at = (t: THREE.Texture, metres: number) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 4
      t.colorSpace = THREE.SRGBColorSpace
      t.repeat.setScalar(1 / metres)
      t.needsUpdate = true
      return t
    }
    return { face: at(cast, 1.7), edge: at(cast.clone(), 0.6) }
  }, [cast])
}

/** the three materials a panel is made of: `ribs` is the decorative face's (its grooves shaded: brochure.ts, flutedFace) */
export function castKit(tex: WallTextures, p: THREE.MeshStandardMaterialParameters = {}) {
  const std = (q: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.7, ...q, ...p })
  return {
    face: std({ color: CONCRETE.face, map: tex.face }),
    ribs: std({ color: CONCRETE.face, map: tex.face, vertexColors: true }),
    edge: std({ color: CONCRETE.edge, map: tex.edge, roughness: 0.95 }),
    // (a little of its cream given off, so it stays cream on the side away from the light, as the brochure's does)
    core: std({ color: CONCRETE.core, map: tex.edge, roughness: 1, emissive: CONCRETE.core, emissiveIntensity: 0.16 }),
  }
}

/** the GI tie-clip: a 2 mm plate, 76 × 20 mm, a lug at each end with its hole; long axis along z, flat in y-z */
export function tieGeometry() {
  const s = new THREE.Shape()
  const hb = TIE.body / 2
  const hw = TIE.w / 2
  const r = 2 * MM
  // each lug 9 mm high, its round end 5 mm out (86 over the lugs); each oval hole 7.5 mm along the plate, 5.4 across
  const lug = TIE.lug / 2
  const lc = hb + 0.5 * MM
  s.moveTo(-hb + r, -hw)
  s.lineTo(hb - r, -hw)
  s.quadraticCurveTo(hb, -hw, hb, -hw + r)
  s.lineTo(hb, -lug)
  s.lineTo(lc, -lug)
  s.absarc(lc, 0, lug, -Math.PI / 2, Math.PI / 2, false)
  s.lineTo(hb, lug)
  s.lineTo(hb, hw - r)
  s.quadraticCurveTo(hb, hw, hb - r, hw)
  s.lineTo(-hb + r, hw)
  s.quadraticCurveTo(-hb, hw, -hb, hw - r)
  s.lineTo(-hb, lug)
  s.lineTo(-lc, lug)
  s.absarc(-lc, 0, lug, Math.PI / 2, (3 * Math.PI) / 2, false)
  s.lineTo(-hb, -lug)
  s.lineTo(-hb, -hw + r)
  s.quadraticCurveTo(-hb, -hw, -hb + r, -hw)
  for (const cx of [-ROD_Z, ROD_Z]) {
    const h = new THREE.Path()
    h.absellipse(cx, 0, 3.75 * MM, 2.7 * MM, 0, Math.PI * 2, true, 0)
    s.holes.push(h)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: TIE.t, bevelEnabled: false, curveSegments: 14 })
  // the shape was drawn in its own x (the plate's length) and y (its width): length to z, width to y, plate thickness to x
  g.translate(0, 0, -TIE.t / 2)
  g.rotateY(Math.PI / 2)
  return g
}

/** an M8 ferrule as seen in the face: a zinc rim, flush, round its dark threaded bore */
export function ferruleRim() {
  const g = new THREE.CylinderGeometry(6 * MM, 6 * MM, 0.6 * MM, 28)
  g.rotateX(Math.PI / 2)
  return g
}
export function ferruleBore() {
  const g = new THREE.CircleGeometry(4 * MM, 24)
  return g
}
/** the insert itself, cast into the panel: a 10 mm sleeve, `len` long, behind its rim */
export function ferruleBody(len: number) {
  const g = new THREE.CylinderGeometry(5 * MM, 5 * MM, len, 22, 1)
  g.rotateX(Math.PI / 2)
  g.translate(0, 0, -len / 2)
  return g
}

export interface WallKit {
  /** the cast concrete: a warm grey, smooth from the mould */
  concrete: THREE.MeshStandardMaterial
  /** the cast edges and cuts: a shade darker */
  edge: THREE.MeshStandardMaterial
  /** the outer face: the same concrete */
  outer: THREE.MeshStandardMaterial
  /** the concrete round the meshes, which turns to a ghost when a panel is opened */
  zone: THREE.MeshStandardMaterial
  /** the rest of the panel beyond the piece, which fades when the piece is opened */
  rest: THREE.MeshStandardMaterial
  restCore: THREE.MeshStandardMaterial
  /** the insulation core: the brochure's cream */
  core: THREE.MeshStandardMaterial
  /** galvanised steel (the tie-clips), zinc-plated steel (the ferrules) */
  galv: THREE.MeshStandardMaterial
  zinc: THREE.MeshStandardMaterial
  bore: THREE.MeshBasicMaterial
  /** the GRP rods */
  grp: THREE.MeshStandardMaterial
  catcher: THREE.ShadowMaterial
}

/**
 * The panels' materials. Given the concrete map (`useWallTextures`), the brochure's cast concrete; without it (a scene that
 * never comes close) a fine grain of the same colour.
 */
export function wallKit(tex?: WallTextures): WallKit {
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.9, envMapIntensity: 0.7, ...p })
  const grain = (c: string) => grainTexture(c, 2600, [178, 208], 1)
  const face = (p: THREE.MeshStandardMaterialParameters = {}) => std(tex ? { color: CONCRETE.face, map: tex.face, ...p } : { color: '#ffffff', map: grain('#c4bfba'), ...p })
  const edge = () => std({ color: CONCRETE.edge, map: tex?.edge ?? null, roughness: 0.95 })
  const core = () => std({ color: CONCRETE.core, map: tex?.edge ?? null, roughness: 1, emissive: CONCRETE.core, emissiveIntensity: 0.12 })
  return {
    concrete: face(),
    edge: edge(),
    outer: face(),
    zone: face(),
    rest: face(),
    restCore: core(),
    core: core(),
    galv: std({ color: '#b4b9bd', metalness: 0.7, roughness: 0.34, envMapIntensity: 1 }),
    zinc: std({ color: '#c3c6c4', metalness: 0.75, roughness: 0.3, envMapIntensity: 1 }),
    bore: new THREE.MeshBasicMaterial({ color: '#121212', transparent: true, toneMapped: false }),
    // 3 mm GRP rod: pale, as in the owner's photograph of the mesh
    grp: std({ color: '#e6d6a4', roughness: 0.45, emissive: '#2a2416' }),
    catcher: new THREE.ShadowMaterial({ color: '#4a3000', transparent: true, opacity: 0.22, depthWrite: false }),
  }
}

/**
 * Disposes the kit's materials and the grain textures it made (the concrete's own map is shared, and kept). A
 * scene may hand over its own kit with more in it (sets of materials for one mesh): those are walked too, and
 * anything that is not a material is left alone, so a cleanup never throws (a throw there takes the whole stage down).
 */
export function disposeWallKit(m: WallKit | Record<string, unknown>) {
  const seen = new Set<THREE.Texture>()
  const done = new Set<THREE.Material>()
  const shared = new Set(TEXTURES)
  const walk = (x: unknown) => {
    if (Array.isArray(x)) return x.forEach(walk)
    if (!(x instanceof THREE.Material) || done.has(x)) return
    done.add(x)
    const map = (x as THREE.MeshStandardMaterial).map
    const url = (map?.image as HTMLImageElement | undefined)?.src ?? ''
    if (map && !seen.has(map) && ![...shared].some((u) => url.endsWith(u))) {
      seen.add(map)
      map.dispose()
    }
    x.dispose()
  }
  Object.values(m).forEach(walk)
}

/** a material's opacity; fully hidden it stops drawing, see-through it stops writing depth */
export function fade(m: THREE.Material, o: number) {
  m.opacity = o
  m.visible = o > 0.004
  m.depthWrite = o > 0.97
}
