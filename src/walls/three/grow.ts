import * as THREE from 'three'

/**
 * One finish turning into the other, on one panel (owner, 23 Dec 2026): the decorative face's ribs rise out of the smooth
 * concrete, from the panel's foot to its head, or sink back into it the same way. Nothing is laid over or swapped: the
 * relief itself grows, its light, its grooves' shade and its shadow with it, and where there is none of it the plain face
 * is what is seen.
 */
export interface Grow {
  /** how far up the panel the new finish has come (0: not begun, 1: all of it) */
  uGrow: { value: number }
  /** the relief the panel had, and the one it is taking (0 plain, 1 ribbed) */
  uFrom: { value: number }
  uTo: { value: number }
  /** the light that goes up the panel with it (0: none) */
  uLight: { value: number }
}
export const makeGrow = (relief: number): Grow => ({ uGrow: { value: 1 }, uFrom: { value: relief }, uTo: { value: relief }, uLight: { value: 0 } })

/** the length of panel over which the relief rises, and how far its middle runs ahead of its edges (shares of the height) */
const BAND = 0.07
const ARC = 0.05
/** how far on past the panel's head the rise goes, so the light it brings goes off the top with it */
const PAST = 0.1
/** where the middle of the rise is, as a share of the panel's height, when the change is this far on */
export const frontAt = (grow: number) => -BAND + (1 + ARC + PAST + BAND) * grow + BAND / 2

/**
 * A material of the decorative face, made to rise by `g`: `w`, `h` the panel's, `z` the plain face it stands on. `ribs`:
 * the ribs themselves (farRibs' material, shaded into their grooves), not the flat margin beside them.
 */
export function growing<M extends THREE.Material>(m: M, g: Grow, { w, h, z, ribs = false }: { w: number; h: number; z: number; ribs?: boolean }): M {
  const before = m.onBeforeCompile
  const key = m.customProgramCacheKey()
  m.onBeforeCompile = (sh, gl) => {
    before.call(m, sh, gl)
    Object.assign(sh.uniforms, g)
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uGrow;
        uniform float uFrom;
        uniform float uTo;
        varying float vGrow;
        varying float vAhead;
        /** how far up the panel from the middle of the rise a point is, in shares of its height */
        float aheadAt(vec3 p) {
          float u = p.x / ${(w / 2).toFixed(4)};
          float front = mix(${(-BAND).toFixed(3)}, ${(1 + ARC + PAST).toFixed(3)}, uGrow) - ${ARC.toFixed(3)} * u * u;
          return p.y / ${h.toFixed(4)} - front - ${(BAND / 2).toFixed(4)};
        }`,
      )
      // (a rib flat in the face carries the face's own cloud, in line with it: it goes without a seam)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvAhead = aheadAt(position);\nvGrow = mix(uFrom, uTo, 1.0 - smoothstep(${(-BAND / 2).toFixed(4)}, ${(BAND / 2).toFixed(4)}, vAhead));${ribs ? '\n#ifdef USE_MAP\nvMapUv = (mapTransform * vec3(position.xy, 1.0)).xy;\n#endif' : ''}`)
      // (its foot goes a hair into the skin it stands on, so no line of light shows between the two seen close by)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.z = ${z.toFixed(5)} + mix(-0.001, 0.0004, step(0.00005, transformed.z - ${z.toFixed(5)})) + (transformed.z - ${z.toFixed(5)}) * vGrow;`)
    if (ribs)
      sh.vertexShader = sh.vertexShader
        .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb = mix(vec3(1.0), vColor.rgb, vGrow);\n#endif')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (abs(normal.y) < 0.5) objectNormal = normalize(vec3(objectNormal.x * vGrow, 0.0, objectNormal.z));')
        // (farRibs' far look, the grooves as lines, comes with the relief too)
        .replace('vRibLit = color.r;', 'vRibLit = mix(1.0, color.r, vGrow);')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vGrow;
        varying float vAhead;
        uniform float uLight;
        /** the light at the rise: a fine bright line, its glow before it and, longer, behind it */
        vec3 growLight() {
          float line = exp(-pow(vAhead / 0.0055, 2.0));
          float glow = vAhead > 0.0 ? exp(-vAhead / 0.028) : exp(vAhead / 0.085);
          return uLight * (line * vec3(2.2, 1.9, 1.05) + glow * vec3(0.95, 0.68, 0.05));
        }`,
      )
      // (where there is no relief the plain face is what is seen, but for the light on it)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vGrow < 0.002 && growLight().r < 0.004) discard;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += growLight();')
      .replace('float relief = 1.0;', 'float relief = vGrow;')
      .replace('diffuseColor.rgb *= mix(1.0, lines / max(vRibLit', 'lines = mix(1.0, lines, vGrow);\ndiffuseColor.rgb *= mix(1.0, lines / max(vRibLit')
  }
  m.customProgramCacheKey = () => `${key}-grow-${w}-${h}-${z}-${ribs}`
  return m
}
