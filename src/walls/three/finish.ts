import * as THREE from 'three'
import { FLUTE } from './brochure'

/**
 * A curtain wall's two faces on one material, for a building seen whole: outside, the decorative finish, a fluted
 * concrete at the brochure's rib (`FLUTE`, brochure.ts: 50 mm), its ribs upright and in line from panel to panel whatever
 * their size; (a panel seen close is modelled instead: brochure.ts, flutedFace)
 * inside, plain and smooth. Worked out in the shader from where a point is on the building, so the panels stay plain
 * boxes, instanced or merged. The ribs fade out with distance before they can shimmer.
 *
 * `centre`: the building's middle across the ground ([x, z], in the geometry's own space); a face looking away from it is
 * an outside one. `face`: a seamless concrete to lay over both (a tile every 0.75 m), for a close look. `pitch`: from rib
 * to rib (m). `lying`: a panel lying on its long edge, its faces along z: its ribs run along x.
 */
export function curtainFinish(m: THREE.MeshStandardMaterial, centre: [number, number], { face, pitch = FLUTE.pitch, lying = false }: { face?: THREE.Texture; pitch?: number; lying?: boolean } = {}) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCentre = { value: new THREE.Vector2(...centre) }
    if (face) sh.uniforms.uFace = { value: face }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFin;\nvarying vec3 vFinN;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 finP = vec4(position, 1.0);
        vec3 finN = normal;
        #ifdef USE_INSTANCING
          finP = instanceMatrix * finP;
          finN = mat3(instanceMatrix) * finN;
        #endif
        vFin = finP.xyz;
        vFinN = finN;`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFin;\nvarying vec3 vFinN;\nuniform vec2 uCentre;\nuniform mat3 normalMatrix;\n${face ? 'uniform sampler2D uFace;' : ''}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 fn = normalize(vFinN);
          bool alongX = abs(fn.z) > 0.5;
          float u = ${lying ? 'vFin.y' : 'alongX ? vFin.x : vFin.z'};
          ${face ? 'diffuseColor.rgb *= 0.35 + 0.95 * texture2D(uFace, (abs(fn.y) > 0.5 ? vFin.xz : vec2(u, vFin.y)) * 1.3333).rgb;' : ''}
          float away = alongX ? fn.z * (vFin.z - uCentre.y) : fn.x * (vFin.x - uCentre.x);
          if (abs(fn.y) < 0.5 && away > 0.0) {
            float w = u / ${pitch.toFixed(3)};
            // (each rib's sides never drawn finer than the screen can show, and the ribs let go before they would shimmer)
            float aa = fwidth(w);
            float near = 1.0 - smoothstep(0.14, 0.42, aa);
            float e = clamp(aa, 0.07, 0.2);
            float ph = fract(w);
            float up = smoothstep(0.0, e, ph) * (1.0 - smoothstep(e, 2.0 * e, ph));
            float down = smoothstep(0.5, 0.5 + e, ph) * (1.0 - smoothstep(0.5 + e, 0.5 + 2.0 * e, ph));
            float ridge = smoothstep(0.0, 2.0 * e, ph) * (1.0 - smoothstep(0.5, 0.5 + 2.0 * e, ph));
            vec3 t = normalize(normalMatrix * ${lying ? 'vec3(0.0, 1.0, 0.0)' : '(alongX ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0))'});
            normal = normalize(normal + t * (down - up) * 1.15 * near);
            diffuseColor.rgb *= mix(0.87, mix(0.74, 1.0, ridge), near);
          }
        }`,
      )
  }
  m.customProgramCacheKey = () => `curtain-finish-${face ? 'face' : 'plain'}-${pitch}-${lying}`
  return m
}

/**
 * The approach's walls, close to a real precast façade: a cast concrete whose cloud and pores run on from panel to panel,
 * each panel its own shade of it, a dark joint round every panel (never thinner than the screen can show, so the building
 * reads as panels however far it is), a weathered foot, faint runs under the coping, and the decorative ribs outside.
 *
 * Worked out from where a point of the panel STANDS once built, never from where it is this moment, so a panel swung or
 * grown into its place carries its concrete with it. Instanced unit boxes bring that as two attributes (`aHome`: a box's
 * middle, `aSize`: its size); a panel modelled in metres as `at` (where its origin stands), `half` and `mid` (its own
 * half size and middle).
 *
 * `plain`: no painted ribs on it (an inner skin seen from its outside). `ribs`: the material of a modelled fluted face (brochure.ts: flutedFace, its ribs along y, its flat at z = 0): its
 * relief is the geometry's, let go with distance into the same mean shade as the flat boxes' painted ribs.
 */
export function wallSkin(
  m: THREE.MeshStandardMaterial,
  { face, centre, at, half, mid, tone = 0.5, ribs = false, plain = false }: { face: THREE.Texture; centre: [number, number]; at?: [number, number, number]; half?: [number, number, number]; mid?: [number, number, number]; tone?: number; ribs?: boolean; plain?: boolean },
) {
  const own = {
    uAt: { value: new THREE.Vector3(...(at ?? [0, 0, 0])) },
    uHalf: { value: new THREE.Vector3(...(half ?? [1, 1, 1])) },
    uMid: { value: new THREE.Vector3(...(mid ?? [0, 0, 0])) },
    uTone: { value: tone },
    /** a panel growing: how tall it is of its height */
    uGrow: { value: 1 },
  }
  m.userData.grow = own.uGrow
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, own, { uCentre: { value: new THREE.Vector2(...centre) }, uSkin: { value: face } })
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFin; varying vec3 vFinN; varying vec3 vOff; varying vec3 vHalf; varying float vTone;
        #ifdef USE_INSTANCING
          attribute vec3 aHome; attribute vec3 aSize;
        #else
          uniform vec3 uAt; uniform vec3 uHalf; uniform vec3 uMid; uniform float uTone; uniform float uGrow;
        #endif`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vFinN = normal;
        #ifdef USE_INSTANCING
          vFin = position * aSize + aHome;
          vOff = position * aSize;
          vHalf = 0.5 * aSize;
          vTone = fract(sin(dot(aHome.xz, vec2(12.9898, 78.233)) + aHome.y * 3.7) * 43758.5453);
        #else
          vec3 finQ = position * vec3(1.0, uGrow, 1.0);
          vFin = finQ + uAt;
          vOff = finQ - uMid * vec3(1.0, uGrow, 1.0);
          vHalf = uHalf * vec3(1.0, uGrow, 1.0);
          vTone = uTone;
        #endif`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFin; varying vec3 vFinN; varying vec3 vOff; varying vec3 vHalf; varying float vTone;
        uniform vec2 uCentre; uniform mat3 normalMatrix; uniform sampler2D uSkin; uniform vec3 uAt;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 fn = normalize(vFinN);
          bool alongX = ${ribs ? 'true' : 'abs(fn.z) > 0.5'};
          // how far in from its panel's edges (worked out here: across a face every corner is on an edge)
          vec3 edge = vHalf - abs(vOff);
          float u = alongX ? vFin.x : vFin.z;
          vec2 q = abs(fn.y) > 0.5 ? vFin.xz : vec2(u, vFin.y);
          float px = max(length(dFdx(vFin)), length(dFdy(vFin)));
          // the concrete: its own skin, and the same again much larger, so the wall is never one flat colour
          float fine = texture2D(uSkin, q * 1.3333).g;
          float cloud = texture2D(uSkin, q * 0.171 + vTone * 3.0).g;
          float broad = texture2D(uSkin, q * 0.047 + 0.31).g;
          diffuseColor.rgb *= 0.50 + 0.98 * fine;
          diffuseColor.rgb *= 0.76 + 0.50 * cloud;
          diffuseColor.rgb *= 0.89 + 0.22 * broad;
          // each panel its own cast
          diffuseColor.rgb *= 0.92 + 0.15 * vTone;
          float away = alongX ? fn.z * (vFin.z - uCentre.y) : fn.x * (vFin.x - uCentre.x);
          bool outside = ${ribs ? 'true' : plain ? 'false' : 'abs(fn.y) < 0.5 && away > 0.0'};
          ${
            ribs
              ? `
          float far = smoothstep(0.12, 0.42, px / ${FLUTE.pitch.toFixed(3)});
          float crown = clamp((vFin.z - uAt.z) / ${FLUTE.depth.toFixed(4)}, 0.0, 1.0);
          normal = normalize(mix(normal, normalize(normalMatrix * vec3(0.0, 0.0, 1.0)), far));
          diffuseColor.rgb *= mix(mix(0.70, 1.03, smoothstep(0.0, 0.75, crown)), 0.93, far);`
              : `
          if (outside) {
            float w = u / ${FLUTE.pitch.toFixed(3)};
            float aa = fwidth(w);
            float near = 1.0 - smoothstep(0.14, 0.42, aa);
            float e = clamp(aa, 0.07, 0.2);
            float ph = fract(w);
            float up = smoothstep(0.0, e, ph) * (1.0 - smoothstep(e, 2.0 * e, ph));
            float down = smoothstep(0.5, 0.5 + e, ph) * (1.0 - smoothstep(0.5 + e, 0.5 + 2.0 * e, ph));
            float ridge = smoothstep(0.0, 2.0 * e, ph) * (1.0 - smoothstep(0.5, 0.5 + 2.0 * e, ph));
            vec3 t = normalize(normalMatrix * (alongX ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0)));
            normal = normalize(normal + t * (down - up) * 1.15 * near);
            diffuseColor.rgb *= mix(0.93, mix(0.74, 1.0, ridge), near);
          }`
          }
          if (abs(fn.y) < 0.5) {
            // the joint round the panel, and the shade it leaves on its edge
            float ed = min(alongX ? edge.x : edge.z, edge.y);
            float jw = max(0.009, px * 0.9);
            float joint = 1.0 - smoothstep(jw * 0.5, jw * 1.5, ed);
            diffuseColor.rgb *= 1.0 - joint * mix(0.72, 0.42, clamp(px / 0.06, 0.0, 1.0));
          }
          if (outside) {
            // splash and dust at its foot, a run here and there from its top
            float low = 1.0 - smoothstep(0.0, 1.1, vFin.y);
            float run = texture2D(uSkin, vec2(u * 0.63, vFin.y * 0.035)).g;
            diffuseColor.rgb *= 1.0 - 0.30 * low * low * (0.6 + 0.8 * cloud);
            diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.62, 0.30, run) * smoothstep(2.0, 5.8, vFin.y);
          }
        }`,
      )
  }
  m.customProgramCacheKey = () => `wall-skin-${ribs}-${plain}`
  return m
}
