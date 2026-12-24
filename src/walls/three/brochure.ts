import * as THREE from 'three'
import { slab, slabs } from './kit'

/**
 * The insulated panel as the RTARIUM brochures draw it (detailed and lean, FINAL, Dec 2026: "Wall panels", "Slim insulated
 * walls"): two concrete skins round a cream insulation core, its outer face plain or fluted. Sizes in metres. A panel
 * stands up y (its length), its width along x, its thickness along z; its outer face looks out along +z.
 *
 *   plain finish        the outer skin smooth, as cast
 *   decorative finish   the outer skin fluted: wide ribs running the panel's length, one every 50 mm, a narrow dark groove
 *                       between two (counted off the brochure's decorative panel: about 24 to the 1.2 m)
 */

export const MM = 0.001
/** the panel's width (the brochure's 1.2 m) */
export const PANEL_WIDTH = 1.2
/** the ribs: rib to rib, how deep the groove between two goes, how wide its foot is */
export const FLUTE = { pitch: 50 * MM, depth: 13 * MM, land: 9 * MM }
/** how a groove is shaded: the light left at its foot, and at a rib's crown (the brochure's grooves read as dark lines) */
const SHADE = { foot: 0.3, crown: 1.08 }

/**
 * A fluted face, its ribs standing out along +z from z = 0: across `w` (along x from 0), along `h` (along y from 0), ribs
 * running along y. Smooth (each rib's normals worked out from its curve), capped at both ends so a rib reads end on, and
 * shaded into its grooves (vertex colours, for a material that takes them: kit.ts, castKit). `seg`: points to a rib's half.
 * `rows`: how many lengths a rib is cut into, for one that rises a part at a time (grow.ts).
 */
export function flutedFace(w: number, h: number, { pitch, depth, land } = FLUTE, seg = 7, rows = 1) {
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
      // (by angle round the rib: closest together down its sides, where it curves most)
      const u = Math.sin((k / seg) * Math.PI * 0.495)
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
  const col: number[] = []
  const lit = (z: number) => {
    const k = Math.min(1, Math.max(0, z / (depth * 0.92)))
    return SHADE.foot + (SHADE.crown - SHADE.foot) * Math.pow(k, 0.85)
  }
  const shade = (...zs: number[]) => {
    for (const z of zs) {
      const v = lit(z)
      col.push(v, v, v)
    }
  }
  const quad = (a: number[], b: number[], c: number[], d: number[], na: number[], nb: number[]) => {
    // a, b at y0; c, d at y1 (a→b across)
    pos.push(...a, ...b, ...d, ...a, ...d, ...c)
    nor.push(...na, ...nb, ...nb, ...na, ...nb, ...na)
    uv.push(a[0], a[1], b[0], b[1], d[0], d[1], a[0], a[1], d[0], d[1], c[0], c[1])
    shade(a[2], b[2], d[2], a[2], d[2], c[2])
  }
  for (let i = 0; i < prof.length - 1; i++) {
    const [xa, za, nxa, nza] = prof[i]
    const [xb, zb, nxb, nzb] = prof[i + 1]
    if (Math.abs(xb - xa) < 1e-7 && Math.abs(zb - za) < 1e-7) continue
    for (let j = 0; j < rows; j++) {
      const y0 = (h * j) / rows
      const y1 = (h * (j + 1)) / rows
      quad([xa, y0, za], [xb, y0, zb], [xa, y1, za], [xb, y1, zb], [nxa, 0, nza], [nxb, 0, nzb])
    }
  }
  // the ribs' ends, at both ends of the panel: under each piece of a rib's curve, down to its foot
  const tri = (a: number[], b: number[], c: number[], ny: number) => {
    pos.push(...a, ...b, ...c)
    nor.push(0, ny, 0, 0, ny, 0, 0, ny, 0)
    uv.push(a[0], a[2], b[0], b[2], c[0], c[2])
    shade(depth * 0.7, depth * 0.7, depth * 0.7)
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
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeBoundingBox()
  g.computeBoundingSphere()
  return g
}

/** the ribs' face stops short of the panel's long edges by this much: a flat margin, as the brochure's has */
export const MARGIN = 22 * MM

/**
 * A panel stood up, in its parts, from the middle of its foot: `w` wide, `h` tall, `t` thick, its skins `skin` each; its
 * inner face at z = 0, its outer at z = t, the decorative finish's ribs standing out of that. The skins sorted into faces
 * and edges (`[face, edge, face]`), the insulation alone. `rows`: the decorative face cut into that many lengths (flutedFace).
 */
export function panelParts(w: number, h: number, t: number, skin: number, seg = 6, rows = 1) {
  const x = w / 2
  const d = FLUTE.depth
  const lengths = Array.from({ length: rows }, (_, j): [number, number] => [(h * j) / rows, (h * (j + 1)) / rows])
  return {
    outer: slabs([slab(-x, x, 0, h, t - skin, t)]),
    /** the decorative face: the ribs, and the flat margin down each long edge */
    ribs: flutedFace(w - 2 * MARGIN, h, FLUTE, seg, rows).translate(-x + MARGIN, 0, t + 0.0004),
    margins: slabs(lengths.flatMap(([y0, y1]) => [slab(-x, -x + MARGIN, y0, y1, t, t + d), slab(x - MARGIN, x, y0, y1, t, t + d)])),
    // (a hair inside the skins' edges, so the two never fight where they meet)
    core: slab(-x + 0.002, x - 0.002, 0.002, h - 0.002, skin - 0.0004, t - skin + 0.0004),
    inner: slabs([slab(-x, x, 0, h, 0, skin)]),
  }
}

/**
 * The decorative face's own cast (owner, 24 Dec 2026), for a panel looked at for itself (`fine`): a grain in the concrete,
 * drawn out a little along the ribs, small pores left by the mould, each rib a shade of its own that wanders along it, and
 * grooves whose edges are not quite straight. All of it is in metres, and what is finer than a pixel is let go, so it is
 * as still as the panel turns as the ribs are.
 */
const CAST = `
        float castHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float castNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(castHash(i), castHash(i + vec2(1.0, 0.0)), f.x), mix(castHash(i + vec2(0.0, 1.0)), castHash(i + vec2(1.0, 1.0)), f.x), f.y) - 0.5;
        }
        /** noise, a cell c (m), as long as a pixel (px, m) can show it */
        float castGrain(vec2 p, vec2 c, float px) {
          return castNoise(p / c) * (1.0 - smoothstep(0.5, 1.3, px / min(c.x, c.y)));
        }
        /** pores, one to some of the cells of c (m), a few millimetres across */
        float castPores(vec2 p, float c, float some, float px) {
          vec2 id = floor(p / c);
          float h = castHash(id + 3.7);
          vec2 at = 0.25 + 0.5 * vec2(castHash(id + 11.3), castHash(id + 27.1));
          float r = mix(0.0022, 0.0062, h * h);
          float w = max(r, px * 0.6);
          return step(castHash(id + 51.9), some) * (1.0 - smoothstep(w * 0.45, w * 1.3, length((p / c - id - at) * c))) * min(1.0, 2.2 * r * r / (w * w));
        }`
/** the shade a ribbed face comes to from too far off to tell its ribs */
const FAR_SHADE = 0.86
/**
 * The ribs with distance: as rib and groove come down to a few pixels their relief would shimmer, so it settles into the
 * flat face, and the grooves are drawn on it as soft lines instead, every second one let go each time they would come
 * closer than the screen can show. A ribbed panel reads as ribbed however far off it is, and never crawls.
 *
 * `w`: the width of the panel they are on. `painted`: a plain box stood in for the modelled ribs (a building seen whole),
 * its faces that look along `up` drawn alone. `up`: the way the ribbed face looks, in the geometry's space (its x across).
 * `fine`: a whole long panel seen at once, its ribs a few pixels each and it turning all the while: the lines come
 * in sooner, and each rib's round is drawn as one soft swell, so the light still has a side of it to catch, and nothing
 * crawls; and its concrete has a cast of its own (CAST).
 */
export function farRibs<M extends THREE.Material>(m: M, { w, up = [0, 0, 1], painted = false, fine = false }: { w: number; up?: [number, number, number]; painted?: boolean; fine?: boolean }): M {
  const flat = `vec3(${up.map((v) => v.toFixed(3)).join(', ')})`
  const across = w - 2 * MARGIN
  const pitch = across / Math.max(1, Math.round(across / FLUTE.pitch))
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRibAt;\nvarying vec3 vRibUp;\nvarying float vRibLit;\nvarying vec3 vRibX;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vRibAt = position;
        vRibX = normalMatrix * vec3(1.0, 0.0, 0.0);
        vRibLit = ${painted ? `step(0.5, dot(normal, ${flat}))` : 'color.r'};
        vec3 ribUp = ${flat};
        #ifdef USE_INSTANCING
          ribUp = mat3(instanceMatrix) * ribUp;
        #endif
        vRibUp = normalMatrix * ribUp;`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRibAt;
        varying vec3 vRibUp;
        varying float vRibLit;
        varying vec3 vRibX;
        float ribFar;
        float ribSwell = 0.0;
${fine ? CAST : ''}
        /** the grooves as soft lines, one every p (m), px to the pixel (m) */
        float ribLines(float u, float p, float px) {
          float d = abs(fract(u / p + 0.5) - 0.5) * p;
          float rim = 0.13 * p;
          float w = max(px * 0.75, 0.0001);
          float g = (1.0 - smoothstep(rim - w, rim + w, d)) * min(1.0, 2.0 * rim / (px * 0.75));
          return ${fine ? 'mix(1.04, mix(0.34, 0.6, smoothstep(0.18, 0.3, px / p)), g)' : 'mix(0.95, 0.6, g)'};
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float px = length(vec2(dFdx(vRibAt.x), dFdy(vRibAt.x)));
          float s = px / ${pitch.toFixed(5)};
          ribFar = ${painted ? '1.0' : fine ? 'smoothstep(0.05, 0.15, s)' : 'smoothstep(0.1, 0.3, s)'};
          float u = vRibAt.x + ${(across / 2).toFixed(5)};
${fine ? `          float relief = 1.0;
          float pm = max(px, length(vec2(dFdx(vRibAt.y), dFdy(vRibAt.y))));
          float rib = floor(u / ${pitch.toFixed(5)});
          // (each rib rounder towards its sides, as it is modelled)
          float side = 2.0 * fract(u / ${pitch.toFixed(5)}) - 1.0;
          ribSwell = relief * side * (0.5 + 0.8 * side * side) * (1.0 - smoothstep(0.28, 0.44, s));
          vec2 castAt = vec2(u + rib * 0.37, vRibAt.y);
          float tone = 0.2 * castGrain(castAt, vec2(0.011, 0.018), pm) + 0.2 * castGrain(castAt, vec2(0.024, 0.044), pm);
          tone += 0.07 * castNoise(vec2(rib * 7.3, 2.0)) + 0.13 * castNoise(vec2(rib * 5.1, vRibAt.y * 1.4));
          tone = (1.0 + relief * tone) * (1.0 - 0.5 * relief * castPores(castAt, 0.05, 0.42, pm));
          u += relief * 0.005 * castGrain(vec2(rib * 3.0, vRibAt.y), vec2(1.0, 0.03), 0.0);
` : ''}          float lv = max(0.0, log2(s * 4.2));
          float p0 = ${pitch.toFixed(5)} * exp2(floor(lv));
          float lines = mix(ribLines(u, p0, px), ribLines(u, p0 * 2.0, px), smoothstep(0.25, 0.95, fract(lv)));
          lines = mix(lines, ${FAR_SHADE.toFixed(2)}, smoothstep(0.2, 0.36, px / 0.3));
          ${painted ? 'diffuseColor.rgb *= mix(1.0, lines, step(0.5, vRibLit));' : 'diffuseColor.rgb *= mix(1.0, lines / max(vRibLit, 0.05), ribFar);'}
${fine ? '          diffuseColor.rgb *= tone;\n' : ''}        }`,
      )
    if (!painted) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vRibUp), ribFar) + normalize(vRibX) * ribSwell * ribFar);')
  }
  m.customProgramCacheKey = () => `far-ribs-${flat}-${w}-${painted}-${fine}`
  return m
}
