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
