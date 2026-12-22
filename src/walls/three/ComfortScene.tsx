import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Anchor } from '../../facade/three/Stage3D'
import type { LabelBus } from '../../facade/three/kit'
import { prefersReducedMotion } from '../../lib/motion'
import type { Comfort } from '../content'
import { flutedFace } from './brochure'
import { slab, useWallTextures } from './kit'

/**
 * What the wall does for the room behind it, one scene each (the comforts' boxes), all on the same cut piece of the
 * insulated panel, seen on its cut edge: its fluted outer face to the left, outside; its plain inner face to the right.
 *
 *   thermal   hot air blows at the outer face, heats it, and is turned back along it; the heat dies away through the
 *             core, seen on the cut edge; on the other side the air drifts, cool
 *   sound     a loudspeaker's noise runs at the wall in waves and is turned back along it; the air past it is all but still
 *   fire      flames climb the outer face, glowing through it a little way; the other side stands as it was
 *   load      the weight of what stands on its shelves runs down into the wall, through the ferrules cast in it, to the
 *             ground
 *
 * All four are told the same way (owner, 22 Dec 2026: as the first's hot and cool air): streams of light running along
 * fine lines, quietly, on black.
 *
 * Drawn twice as thick as it is, so its layers read. Each plays on its own clock while it is on screen; under reduced
 * motion it stands at a moment that tells it. What is drawn is how the wall works, not a measurement: the figures beside
 * it are the data sheet's.
 */

/** the piece: its thickness (drawn), its skins', its height and its width */
const T = 0.2
const F = 0.032
const H = 1.5
const W = 1.0
export const COMFORT_TARGET: [number, number, number] = [0, H / 2 + 0.02, 0]
export const COMFORT_SIZE: [number, number] = [3.3, 1.9]
const OUT = -T / 2
const IN = T / 2

/** the same numbers every time */
function seeded(seed: number) {
  let r = seed
  return () => (r = (r * 16807) % 2147483647) / 2147483647
}

/* ---- the wall, warmed from outside ---- */

interface Heat {
  uHeat: { value: number }
  uTime: { value: number }
  /** how far in the warmth reaches before it is a third of what it was (m) */
  uReach: { value: number }
  uScorch: { value: number }
}
/** a material of the wall's that glows where it is hot: hottest at the outer face, dying away through its thickness */
function warmed(m: THREE.MeshStandardMaterial, heat: Heat) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, heat)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHot;').replace('#include <project_vertex>', '#include <project_vertex>\nvHot = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHot;\nuniform float uHeat; uniform float uTime; uniform float uReach; uniform float uScorch;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        float into = max(0.0, vHot.x - (${OUT.toFixed(3)}));
        float up = smoothstep(-0.1, 0.5, vHot.y) * (1.0 - smoothstep(0.95, 1.55, vHot.y));
        float lick = 0.86 + 0.14 * sin(vHot.y * 9.0 - uTime * 2.6 + sin(vHot.z * 7.0 + uTime));
        float k = uHeat * exp(-into / uReach) * mix(0.35, 1.0, up) * lick;
        diffuseColor.rgb *= 1.0 - uScorch * 0.8 * exp(-into / 0.02) * mix(0.3, 1.0, up);
        totalEmissiveRadiance += mix(vec3(0.75, 0.05, 0.0), vec3(1.0, 0.46, 0.05), clamp(k * 1.25, 0.0, 1.0)) * k * 0.95;
      }`,
    )
  }
  m.customProgramCacheKey = () => 'comfort-warmed'
  return m
}

function Wall({ heat }: { heat: Heat }) {
  const tex = useWallTextures()
  const m = useMemo(() => {
    const std = (p: THREE.MeshStandardMaterialParameters) => warmed(new THREE.MeshStandardMaterial({ roughness: 0.92, ...p }), heat)
    return {
      face: std({ color: '#fbf8f0', map: tex.face, normalMap: tex.faceN }),
      core: std({ color: '#e6dcc4', map: tex.edge, normalMap: tex.edgeN, normalScale: new THREE.Vector2(1.6, 1.6) }),
      zinc: new THREE.MeshStandardMaterial({ color: '#c3c7ca', metalness: 0.8, roughness: 0.3 }),
    }
  }, [tex, heat])
  const g = useMemo(() => {
    const skin = (x: number) => slab(x, x + F, 0, H, -W / 2, W / 2)
    return {
      skins: [skin(OUT), skin(IN - F)],
      core: slab(OUT + F, IN - F, 0.003, H - 0.003, -W / 2 + 0.003, W / 2 - 0.003),
      ribs: flutedFace(W, H, { pitch: 0.0625, depth: 0.012, land: 0.015 })
        .translate(-W / 2, 0, 0.0008)
        .rotateY(-Math.PI / 2)
        .translate(OUT, 0, 0),
    }
  }, [])
  useEffect(
    () => () => {
      ;[...g.skins, g.core, g.ribs].forEach((x) => x.dispose())
      Object.values(m).forEach((x) => x.dispose())
    },
    [g, m],
  )
  return (
    <group>
      {g.skins.map((x, i) => (
        <mesh key={i} geometry={x} material={m.face} castShadow receiveShadow />
      ))}
      <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
      <mesh geometry={g.ribs} material={m.face} castShadow receiveShadow />
    </group>
  )
}

/* ---- moving air: streams drawn as light running along a bundle of paths ---- */

const STREAM_VERTEX = `attribute vec3 aRun; uniform float uT; uniform vec3 uSway; uniform vec4 uWave; varying float vS; varying vec3 vRun;
void main() {
  vS = uv.x; vRun = aRun;
  // (a wave running along the line, dying away at both its ends: how far, how many to its length, how fast, how much out of step)
  float held = smoothstep(0.0, 0.16, vS) * (1.0 - smoothstep(0.62, 0.8, vS));
  vec3 p = position + uSway * uWave.x * held * sin(vS * uWave.y - uT * uWave.z + aRun.x * uWave.w);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`
const STREAM_FRAGMENT = `uniform float uT; uniform vec3 uA; uniform vec3 uB; uniform float uAlpha; uniform float uLoose; varying float vS; varying vec3 vRun;
void main() {
  float d = fract(vS * vRun.z - uT * vRun.y + vRun.x);
  float run = smoothstep(0.0, 0.7, d) * smoothstep(1.0, 0.9, d);
  float ends = smoothstep(0.0, 0.12, vS) * smoothstep(1.0, uLoose, vS);
  float a = uAlpha * ends * (0.10 + 0.90 * run);
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uA, uB, smoothstep(0.15, 0.85, vS)), a);
  #include <colorspace_fragment>
}`
/** many paths as one bundle of tubes: each its own phase, speed and spacing (aRun) */
function streams(paths: THREE.Vector3[][], r: number, seed: number, speed: [number, number]) {
  const rnd = seeded(seed)
  const parts = paths.map((p) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 54, r * (0.7 + 0.7 * rnd()), 6)
    const n = g.getAttribute('position').count
    const run = [rnd(), speed[0] + (speed[1] - speed[0]) * rnd(), 0.9 + 0.7 * rnd()]
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) a.set(run, i * 3)
    g.setAttribute('aRun', new THREE.BufferAttribute(a, 3))
    return g
  })
  const out = mergeGeometries(parts)!
  parts.forEach((g) => g.dispose())
  return out
}
/** `wave`: a wave running along each line (how far it sways, how many to its length, how fast, how much out of step) and which way it sways */
function streamMaterial(a: string, b: string, alpha: number, loose = 0.7, wave: [number, number, number, number] = [0, 0, 0, 0], sway: [number, number, number] = [0, 1, 0]) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 },
      uA: { value: new THREE.Color(a) },
      uB: { value: new THREE.Color(b) },
      uAlpha: { value: alpha },
      uLoose: { value: loose },
      uWave: { value: new THREE.Vector4(...wave) },
      uSway: { value: new THREE.Vector3(...sway) },
    },
    vertexShader: STREAM_VERTEX,
    fragmentShader: STREAM_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
}
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** the room's own air, past the wall: a few long lines, drifting (`w`: how much they waver) */
function stillAir(seed: number, n: number, w: number) {
  const rnd = seeded(seed)
  return Array.from({ length: n }, (_, i) => {
    const y = 0.14 + 1.2 * ((i * 0.618) % 1)
    const z = -0.44 + 0.9 * rnd()
    const k = w * (0.7 + 0.6 * rnd())
    const x1 = 1.15 + 0.35 * rnd()
    return [v3(IN + 0.1, y, z), v3(IN + 0.42, y + k, z), v3(IN + 0.8, y - k * 0.6, z), v3(x1, y + k * 0.6, z)]
  })
}

type Tick = (t: number, dt: number) => void

function Thermal({ tick, heat, bus }: { tick: (f: Tick) => void; heat: Heat; bus: LabelBus }) {
  const s = useMemo(() => {
    const rnd = seeded(11)
    const v = v3
    // the hot wind: in from the left, wavering, at the face, then up or down along it and away
    const hot = Array.from({ length: 46 }, (_, i) => {
      const y = 0.12 + 1.26 * ((i * 0.618) % 1)
      const z = -0.46 + 0.98 * rnd()
      const w = 0.035 + 0.05 * rnd()
      const up = y > 0.55 + 0.3 * (rnd() - 0.5) ? 1 : -1
      const x0 = -1.72 + 0.28 * rnd()
      const off = 0.045 + 0.09 * rnd()
      const gone = up * (0.26 + 0.34 * rnd())
      return [v(x0, y + w, z), v(x0 + 0.42, y - w, z), v(x0 + 0.84, y + w * 0.7, z), v(OUT - 0.3, y, z), v(OUT - off, y + gone * 0.22, z), v(OUT - off * 1.2, y + gone * 0.7, z), v(OUT - off * 2.6 - 0.05, y + gone, z)]
    })
    return {
      hot: streams(hot, 0.0085, 5, [0.5, 0.78]),
      cool: streams(stillAir(9, 15, 0.075), 0.0065, 9, [0.1, 0.17]),
      hotM: streamMaterial('#ff9d1e', '#ff3b12', 0.95),
      coolM: streamMaterial('#a9dcf2', '#6fb9dd', 0.62),
    }
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  tick((t) => {
    s.hotM.uniforms.uT.value = t
    s.coolM.uniforms.uT.value = t
    heat.uHeat.value = 0.82 + 0.1 * Math.sin(t * 1.3)
    heat.uReach.value = 0.045
  })
  return (
    <>
      <mesh geometry={s.hot} material={s.hotM} frustumCulled={false} />
      <mesh geometry={s.cool} material={s.coolM} frustumCulled={false} />
      <Anchor bus={bus} id="c-a" position={[-1.05, 1.26, 0.2]} />
      <Anchor bus={bus} id="c-b" position={[0, 0.42, W / 2]} />
      <Anchor bus={bus} id="c-c" position={[0.72, 0.98, 0.1]} />
    </>
  )
}

function Sound({ tick, bus }: { tick: (f: Tick) => void; bus: LabelBus }) {
  const s = useMemo(() => {
    const rnd = seeded(31)
    // the noise: fanned out from the loudspeaker's two cones, at the face, then turned back along it
    const loud = Array.from({ length: 34 }, (_, i) => {
      const y = 0.14 + 1.24 * ((i * 0.618) % 1)
      const from = y > 0.86 ? 0.98 : 0.64
      const z = -0.44 + 0.92 * rnd()
      const up = y > 0.72 ? 1 : -1
      const off = 0.05 + 0.08 * rnd()
      const gone = up * (0.2 + 0.26 * rnd())
      const y0 = from + (y - from) * 0.14
      return [v3(-1.4, y0, z * 0.16), v3(-1.05, y0 + (y - y0) * 0.5, z * 0.5), v3(-0.62, y0 + (y - y0) * 0.88, z * 0.86), v3(OUT - 0.26, y, z), v3(OUT - off, y + gone * 0.25, z), v3(OUT - off * 1.3, y + gone * 0.7, z), v3(OUT - off * 2.6, y + gone, z)]
    })
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...p })
    return {
      loud: streams(loud, 0.0078, 7, [0.42, 0.62]),
      still: streams(stillAir(17, 13, 0.012), 0.006, 13, [0.08, 0.13]),
      loudM: streamMaterial('#fdd001', '#ff8a1c', 0.9, 0.7, [0.034, 40, 5.6, 0.8]),
      stillM: streamMaterial('#e9e4d6', '#b9b3a2', 0.42),
      box: new THREE.BoxGeometry(0.34, 0.86, 0.42),
      cone: new THREE.CylinderGeometry(0.155, 0.07, 0.07, 40, 1, true).rotateZ(-Math.PI / 2),
      cap: new THREE.SphereGeometry(0.055, 24, 16),
      rim: new THREE.TorusGeometry(0.158, 0.012, 12, 48).rotateY(Math.PI / 2),
      small: new THREE.CylinderGeometry(0.075, 0.03, 0.04, 32, 1, true).rotateZ(-Math.PI / 2),
      case: std('#3a3f44', { metalness: 0.25, roughness: 0.6 }),
      paper: std('#1b1e21', { roughness: 0.85, side: THREE.DoubleSide }),
      yellow: std('#f3b900'),
    }
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  const beat = useRef<THREE.Group>(null)
  tick((t) => {
    s.loudM.uniforms.uT.value = t
    s.stillM.uniforms.uT.value = t
    beat.current?.position.set(0.004 * Math.sin(t * 5.6), 0, 0)
  })
  return (
    <>
      <mesh geometry={s.loud} material={s.loudM} frustumCulled={false} />
      <mesh geometry={s.still} material={s.stillM} frustumCulled={false} />
      <group position={[-1.62, 0, 0]}>
        <mesh geometry={s.box} material={s.case} position={[0, 0.76, 0]} castShadow receiveShadow />
        <mesh geometry={s.box} material={s.case} position={[0, 0.165, 0]} scale={[0.5, 0.38, 0.5]} castShadow />
        <group ref={beat}>
          <mesh geometry={s.cone} material={s.paper} position={[0.15, 0.64, 0]} />
          <mesh geometry={s.cap} material={s.yellow} position={[0.13, 0.64, 0]} />
        </group>
        <mesh geometry={s.rim} material={s.yellow} position={[0.176, 0.64, 0]} />
        <mesh geometry={s.small} material={s.paper} position={[0.16, 0.98, 0]} />
        <mesh geometry={s.rim} material={s.yellow} position={[0.176, 0.98, 0]} scale={[1, 0.48, 0.48]} />
      </group>
      <Anchor bus={bus} id="c-a" position={[-0.8, 1.12, 0.1]} />
      <Anchor bus={bus} id="c-b" position={[0, 0.42, W / 2]} />
      <Anchor bus={bus} id="c-c" position={[0.72, 0.98, 0.1]} />
    </>
  )
}

function Fire({ tick, heat, bus }: { tick: (f: Tick) => void; heat: Heat; bus: LabelBus }) {
  const s = useMemo(() => {
    const rnd = seeded(41)
    // the flames: up from the ground, drawn in to the face, up it, and off it at their tips
    const flames = Array.from({ length: 74 }, () => {
      const far = Math.pow(rnd(), 1.5)
      const x0 = OUT - 0.05 - 0.78 * far
      const z = -0.46 + 0.98 * rnd()
      const top = (1.72 - 1.0 * far) * (0.62 + 0.45 * rnd())
      const near = OUT - 0.025 - 0.2 * far - 0.05 * rnd()
      const lean = 0.05 * (rnd() - 0.5)
      return [v3(x0, 0.01, z), v3(x0 + (near - x0) * 0.3, top * 0.2, z + lean), v3(x0 + (near - x0) * 0.75, top * 0.45, z - lean), v3(near, top * 0.7, z), v3(near - 0.03 - 0.05 * rnd(), top * 0.88, z + lean), v3(near + 0.01, top, z)]
    })
    return {
      flames: streams(flames, 0.0098, 19, [0.55, 0.9]),
      still: streams(stillAir(27, 12, 0.05), 0.006, 21, [0.07, 0.12]),
      flamesM: streamMaterial('#ffc21a', '#ff3208', 0.95, 0.55, [0.022, 11, 4.6, 6.3], [1, 0, 0.5]),
      stillM: streamMaterial('#a9dcf2', '#6fb9dd', 0.4),
    }
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  const glow = useRef<THREE.PointLight>(null)
  tick((t) => {
    s.flamesM.uniforms.uT.value = t
    s.stillM.uniforms.uT.value = t
    heat.uHeat.value = 0.9 + 0.1 * Math.sin(t * 3.1) * Math.sin(t * 1.7)
    heat.uReach.value = 0.036
    heat.uScorch.value = 0.7
    if (glow.current) glow.current.intensity = 1.7 + 0.35 * Math.sin(t * 4.3) * Math.sin(t * 2.9)
  })
  return (
    <>
      <mesh geometry={s.flames} material={s.flamesM} frustumCulled={false} />
      <mesh geometry={s.still} material={s.stillM} frustumCulled={false} />
      <pointLight ref={glow} position={[-0.5, 0.4, 0.4]} color="#ff7a1a" distance={3} decay={1.6} intensity={1.7} />
      <Anchor bus={bus} id="c-a" position={[-0.46, 0.72, 0.3]} />
      <Anchor bus={bus} id="c-b" position={[0, 0.42, W / 2]} />
      <Anchor bus={bus} id="c-c" position={[0.72, 0.98, 0.1]} />
    </>
  )
}

/** what stands on the shelves: where, how big, which shelf */
const LOADS: { z: number; w: number; h: number; on: 0 | 1; mat: 'carton' | 'yellow' }[] = [
  { z: -0.26, w: 0.3, h: 0.2, on: 0, mat: 'carton' },
  { z: 0.1, w: 0.26, h: 0.26, on: 0, mat: 'yellow' },
  { z: 0.31, w: 0.12, h: 0.16, on: 0, mat: 'carton' },
  { z: 0.2, w: 0.32, h: 0.2, on: 1, mat: 'yellow' },
  { z: -0.22, w: 0.28, h: 0.24, on: 1, mat: 'carton' },
]
const SHELVES = [0.46, 0.98]
const DEEP = 0.34
function Load({ tick, bus }: { tick: (f: Tick) => void; bus: LabelBus }) {
  const s = useMemo(() => {
    const rnd = seeded(53)
    const edge = W / 2 + 0.008
    // the weight, coming down onto the boxes and the boards
    const down = Array.from({ length: 24 }, (_, i) => {
      const x = IN + 0.05 + (DEEP - 0.08) * rnd()
      const z = -0.42 + 0.86 * ((i * 0.618) % 1)
      const under = LOADS.filter((b) => b.on === 1 && Math.abs(z - b.z) < b.w / 2)[0]
      const y = SHELVES[1] + (under ? under.h : 0.01)
      const from = y + 0.42 + 0.2 * rnd()
      return [v3(x, from, z), v3(x + 0.006, y + (from - y) * 0.6, z), v3(x - 0.006, y + (from - y) * 0.3, z), v3(x, y, z)]
    })
    // and from each shelf's fixings into the wall, down through it to the ground: over its cut edge, and down its face
    const into = SHELVES.flatMap((y) =>
      Array.from({ length: 11 }, (_, i) => {
        const x = IN - F * 0.5 - (T - F) * (i / 10.5)
        const y0 = y - 0.05 - 0.12 * rnd()
        const fall = 0.05 + 0.24 * (i / 10)
        return [v3(IN + 0.1, y0 + 0.03, edge), v3(IN, y0, edge), v3(IN + (x - IN) * 0.6, y0 - fall * 0.45, edge), v3(x, y0 - fall, edge), v3(x, Math.max(0.03, (y0 - fall) * 0.5), edge), v3(x, 0.01, edge)]
      }),
    )
    const face = Array.from({ length: 16 }, (_, i) => {
      const z = -0.44 + 0.88 * ((i * 0.618) % 1)
      const y = SHELVES[i % 2] - 0.2
      return [v3(IN + 0.008, y, z), v3(IN + 0.008, y * 0.66, z + 0.008), v3(IN + 0.008, y * 0.33, z - 0.008), v3(IN + 0.008, 0.01, z)]
    })
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...p })
    return {
      down: streams(down, 0.0068, 3, [0.32, 0.46]),
      into: streams([...into, ...face], 0.0058, 5, [0.24, 0.36]),
      downM: streamMaterial('#ffe169', '#fdd001', 0.9, 0.94),
      intoM: streamMaterial('#fdd001', '#ff8a1c', 0.78, 0.8),
      box: new THREE.BoxGeometry(1, 1, 1),
      screw: new THREE.CylinderGeometry(0.013, 0.013, 0.02, 20).rotateZ(Math.PI / 2),
      ferrule: new THREE.CylinderGeometry(0.014, 0.014, F * 1.5, 20).rotateZ(Math.PI / 2),
      dark: std('#565c62', { metalness: 0.45, roughness: 0.42 }),
      carton: std('#c49f6c', { roughness: 0.95 }),
      yellow: std('#f3b900'),
      tape: std('#e9dcc0', { roughness: 0.7 }),
      band: std('#17191b'),
      zinc: std('#c9cdd0', { metalness: 0.8, roughness: 0.3 }),
    }
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  tick((t) => {
    s.downM.uniforms.uT.value = t
    s.intoM.uniforms.uT.value = t
  })
  return (
    <>
      <mesh geometry={s.down} material={s.downM} frustumCulled={false} />
      <mesh geometry={s.into} material={s.intoM} frustumCulled={false} />
      {SHELVES.map((y) => (
        <group key={y} position={[IN, y, 0]}>
          <mesh geometry={s.box} material={s.dark} position={[DEEP / 2, -0.012, 0]} scale={[DEEP, 0.024, W * 0.92]} castShadow receiveShadow />
          {[-0.32, 0, 0.32].map((z) => (
            <group key={z} position={[0, 0, z]}>
              <mesh geometry={s.box} material={s.dark} position={[0.006, -0.11, 0]} scale={[0.012, 0.2, 0.04]} castShadow />
              <mesh geometry={s.box} material={s.dark} position={[DEEP * 0.44, -0.031, 0]} scale={[DEEP * 0.86, 0.014, 0.03]} castShadow />
              <mesh geometry={s.box} material={s.dark} position={[DEEP * 0.21, -0.105, 0]} rotation={[0, 0, 0.62]} scale={[0.2, 0.012, 0.02]} castShadow />
              {[-0.06, -0.16].map((h) => (
                <mesh key={h} geometry={s.screw} material={s.zinc} position={[0.02, h, 0]} />
              ))}
            </group>
          ))}
        </group>
      ))}
      {LOADS.map((b, i) => (
        <group key={i} position={[IN + DEEP * 0.52, SHELVES[b.on], b.z]}>
          <mesh geometry={s.box} material={s[b.mat]} position={[0, b.h / 2, 0]} scale={[DEEP * 0.78, b.h, b.w]} castShadow receiveShadow />
          <mesh geometry={s.box} material={b.mat === 'carton' ? s.tape : s.band} position={[0, b.h / 2, 0]} scale={[DEEP * 0.785, b.h * 1.004, b.w * 0.16]} />
        </group>
      ))}
      {/* the ferrules the shelves' screws go into, on the cut edge */}
      {SHELVES.flatMap((y) => [y - 0.06, y - 0.16]).map((y) => (
        <mesh key={y} geometry={s.ferrule} material={s.zinc} position={[IN - F * 0.75, y, W / 2]} />
      ))}
      <Anchor bus={bus} id="c-a" position={[IN + DEEP * 0.6, SHELVES[1] + 0.2, 0.3]} />
      <Anchor bus={bus} id="c-b" position={[IN - F * 0.75, SHELVES[0] - 0.06, W / 2 + 0.014]} />
      <Anchor bus={bus} id="c-c" position={[IN, 0.1, 0.34]} />
    </>
  )
}

/** where each stands still, under reduced motion (s) */
const STILL: Record<Comfort, number> = { thermal: 2, sound: 1, fire: 3, load: 2 }

export function ComfortScene({ kind, live, bus }: { kind: Comfort; live: { current: boolean }; bus: LabelBus }) {
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const heat = useMemo<Heat>(() => ({ uHeat: { value: 0 }, uTime: { value: 0 }, uReach: { value: 0.05 }, uScorch: { value: 0 } }), [])
  const clock = useRef(reduced ? STILL[kind] : 0)
  const step = useRef<Tick>(() => {})
  const tick = (f: Tick) => void (step.current = f)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20)
    if (!reduced && live.current) clock.current += dt
    heat.uTime.value = clock.current
    step.current(clock.current, dt)
    if (!reduced && live.current) invalidate()
  }, -2)
  const catcher = useMemo(() => new THREE.ShadowMaterial({ color: '#1a1712', transparent: true, opacity: 0.2, depthWrite: false }), [])
  useEffect(() => () => catcher.dispose(), [catcher])
  return (
    <group>
      <Wall heat={heat} />
      {kind === 'thermal' && <Thermal tick={tick} heat={heat} bus={bus} />}
      {kind === 'sound' && <Sound tick={tick} bus={bus} />}
      {kind === 'fire' && <Fire tick={tick} heat={heat} bus={bus} />}
      {kind === 'load' && <Load tick={tick} bus={bus} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} material={catcher} receiveShadow>
        <planeGeometry args={[7, 7]} />
      </mesh>
    </group>
  )
}
