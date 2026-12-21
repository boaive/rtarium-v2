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
 *   sound     a loudspeaker's waves run at the wall and come back off it; hardly a ripple goes on past it
 *   fire      flames climb the outer face, glowing through it a little way; the other side stands as it was
 *   load      boxes are set down one after another on shelves fixed straight to the inner face, their screws in the
 *             ferrules cast in it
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

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)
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

const STREAM_VERTEX = `attribute vec3 aRun; varying float vS; varying vec3 vRun;
void main() { vS = uv.x; vRun = aRun; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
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
function streamMaterial(a: string, b: string, alpha: number, loose = 0.7) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uAlpha: { value: alpha }, uLoose: { value: loose } },
    vertexShader: STREAM_VERTEX,
    fragmentShader: STREAM_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
}

type Tick = (t: number, dt: number) => void

function Thermal({ tick, heat, bus }: { tick: (f: Tick) => void; heat: Heat; bus: LabelBus }) {
  const s = useMemo(() => {
    const rnd = seeded(11)
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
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
    const cool = Array.from({ length: 15 }, (_, i) => {
      const y = 0.14 + 1.2 * ((i * 0.618) % 1)
      const z = -0.44 + 0.9 * rnd()
      const w = 0.05 + 0.05 * rnd()
      const x1 = 1.15 + 0.35 * rnd()
      return [v(IN + 0.1, y, z), v(IN + 0.42, y + w, z), v(IN + 0.8, y - w * 0.6, z), v(x1, y + w * 0.6, z)]
    })
    return {
      hot: streams(hot, 0.0085, 5, [0.5, 0.78]),
      cool: streams(cool, 0.0065, 9, [0.1, 0.17]),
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

/** the waves, on a sheet through the middle of the piece: out from the loudspeaker, back off the wall, all but nothing past it */
const WAVES = `uniform float uT; uniform vec3 uInk; uniform vec3 uHue; varying vec2 vP;
float ring(float r, float t) { return pow(0.5 + 0.5 * cos(r * 34.0 - t), 14.0); }
void main() {
  vec2 s = vec2(-1.36, 0.76);
  vec2 d = vP - s;
  float r = length(d);
  float cone = smoothstep(0.42, 0.86, d.x / max(r, 1e-3));
  float t = uT * 9.0;
  float a = 0.0; vec3 c = uHue;
  if (vP.x < ${(OUT - 0.012).toFixed(3)}) {
    float go = ring(r, t) * cone * smoothstep(0.12, 0.3, r) * (1.0 - 0.25 * r);
    vec2 m = vP - vec2(${(2 * OUT).toFixed(3)} + 1.36, 0.76);
    float rm = length(m);
    float back = ring(rm, t) * smoothstep(0.42, 0.86, -m.x / rm) * 0.42 * smoothstep(2.3, 1.25, rm);
    a = max(go, back);
    c = go >= back ? uHue : uInk;
  } else if (vP.x > ${(IN + 0.01).toFixed(3)}) {
    a = ring(r, t) * cone * 0.13 * smoothstep(2.5, 1.5, r);
    c = uInk;
  }
  if (a < 0.02) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`
function Sound({ tick, bus }: { tick: (f: Tick) => void; bus: LabelBus }) {
  const s = useMemo(() => {
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...p })
    return {
      waves: new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uInk: { value: new THREE.Color('#080808') }, uHue: { value: new THREE.Color('#f0b400') } },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: WAVES,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      sheet: new THREE.PlaneGeometry(3.4, 1.62).translate(0, 0.78, 0),
      box: new THREE.BoxGeometry(0.34, 0.86, 0.42),
      cone: new THREE.CylinderGeometry(0.155, 0.07, 0.07, 40, 1, true).rotateZ(-Math.PI / 2),
      cap: new THREE.SphereGeometry(0.055, 24, 16),
      rim: new THREE.TorusGeometry(0.158, 0.014, 12, 48).rotateY(Math.PI / 2),
      small: new THREE.CylinderGeometry(0.075, 0.03, 0.04, 32, 1, true).rotateZ(-Math.PI / 2),
      black: std('#17191b', { metalness: 0.2 }),
      paper: std('#33373b', { roughness: 0.85, side: THREE.DoubleSide }),
      yellow: std('#f3b900'),
    }
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  const beat = useRef<THREE.Group>(null)
  tick((t) => {
    s.waves.uniforms.uT.value = t
    beat.current?.position.set(0.006 * Math.sin(t * 9), 0, 0)
  })
  return (
    <>
      <mesh geometry={s.sheet} material={s.waves} frustumCulled={false} renderOrder={2} />
      <group position={[-1.62, 0, 0]}>
        <mesh geometry={s.box} material={s.black} position={[0, 0.76, 0]} castShadow receiveShadow />
        <mesh geometry={s.box} material={s.black} position={[0, 0.165, 0]} scale={[0.5, 0.38, 0.5]} castShadow />
        <group ref={beat}>
          <mesh geometry={s.cone} material={s.paper} position={[0.15, 0.64, 0]} />
          <mesh geometry={s.cap} material={s.yellow} position={[0.13, 0.64, 0]} />
        </group>
        <mesh geometry={s.rim} material={s.yellow} position={[0.176, 0.64, 0]} />
        <mesh geometry={s.small} material={s.paper} position={[0.16, 0.98, 0]} />
        <mesh geometry={s.rim} material={s.yellow} position={[0.176, 0.98, 0]} scale={[1, 0.48, 0.48]} />
      </group>
      <Anchor bus={bus} id="c-a" position={[-0.78, 1.18, 0]} />
      <Anchor bus={bus} id="c-b" position={[0, 0.42, W / 2]} />
      <Anchor bus={bus} id="c-c" position={[0.74, 0.92, 0]} />
    </>
  )
}

const FLAME = `uniform float uT; uniform float uSeed; varying vec2 vUv;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main() {
  float x = vUv.x * 2.0 - 1.0; float y = vUv.y;
  float t = uT * 1.25;
  float n = fbm(vec2(x * 2.1 + uSeed, y * 2.4 - t * 1.7));
  float m = fbm(vec2(x * 4.6 - uSeed, y * 4.4 - t * 2.7));
  float sway = (n - 0.5) * 0.9 * y;
  float body = 1.0 - smoothstep(0.0, mix(0.96, 0.28, y), abs(x + sway));
  float f = body * (1.18 - y) + (m - 0.5) * 0.75 * smoothstep(0.02, 0.4, y) - 0.16 * y;
  f *= smoothstep(0.0, 0.05, y);
  float a = smoothstep(0.16, 0.46, f);
  if (a < 0.01) discard;
  vec3 c = mix(vec3(0.78, 0.05, 0.0), vec3(1.0, 0.33, 0.01), smoothstep(0.16, 0.44, f));
  c = mix(c, vec3(1.0, 0.70, 0.08), smoothstep(0.42, 0.72, f));
  c = mix(c, vec3(1.0, 0.95, 0.66), smoothstep(0.74, 1.02, f));
  gl_FragColor = vec4(c, a * 0.94);
  #include <colorspace_fragment>
}`
function Fire({ tick, heat, bus }: { tick: (f: Tick) => void; heat: Heat; bus: LabelBus }) {
  const sheets = useMemo(
    () =>
      // (each a sheet of flame facing the camera, one before another along the face)
      [
        [-0.17, 0.0, -0.34, 0.62, 1.22, 1.7],
        [-0.34, 0.0, -0.1, 0.72, 0.98, 4.2],
        [-0.15, 0.0, 0.12, 0.6, 1.36, 8.9],
        [-0.44, 0.0, 0.26, 0.6, 0.78, 12.3],
        [-0.2, 0.0, 0.44, 0.54, 1.12, 15.8],
      ].map(([x, y, z, w, h, seed]) => ({
        at: [x, y + h / 2 - 0.01, z] as [number, number, number],
        geo: new THREE.PlaneGeometry(w, h),
        mat: new THREE.ShaderMaterial({ uniforms: { uT: { value: seed * 3 }, uSeed: { value: seed } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FLAME, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
        seed,
      })),
    [],
  )
  const ember = useMemo(() => {
    const rnd = seeded(23)
    return { geo: new THREE.SphereGeometry(0.007, 8, 6), mat: new THREE.MeshBasicMaterial({ color: '#ff8a1c', toneMapped: false }), list: Array.from({ length: 26 }, () => ({ x: -0.12 - 0.42 * rnd(), z: -0.44 + 0.92 * rnd(), p: rnd(), v: 0.28 + 0.3 * rnd(), w: rnd() * 6 })) }
  }, [])
  const embers = useRef<THREE.InstancedMesh>(null)
  const glow = useRef<THREE.PointLight>(null)
  const mx = useMemo(() => new THREE.Matrix4(), [])
  useEffect(
    () => () => {
      sheets.forEach((s) => {
        s.geo.dispose()
        s.mat.dispose()
      })
      ember.geo.dispose()
      ember.mat.dispose()
    },
    [sheets, ember],
  )
  tick((t) => {
    sheets.forEach((s) => (s.mat.uniforms.uT.value = t + s.seed * 3))
    heat.uHeat.value = 0.92 + 0.12 * Math.sin(t * 7.1) * Math.sin(t * 3.3)
    heat.uReach.value = 0.03
    heat.uScorch.value = 1
    if (glow.current) glow.current.intensity = 2.6 + 0.7 * Math.sin(t * 9) * Math.sin(t * 5.3)
    const el = embers.current
    if (el) {
      ember.list.forEach((e, i) => {
        const u = (e.p + t * e.v) % 1
        const k = Math.sin(Math.PI * u)
        mx.makeScale(k, k, k).setPosition(e.x + 0.05 * Math.sin(t * 2 + e.w), 0.1 + 1.65 * u, e.z)
        el.setMatrixAt(i, mx)
      })
      el.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <>
      {sheets.map((s) => (
        <mesh key={s.seed} geometry={s.geo} material={s.mat} position={s.at} rotation={[0, 0.42, 0]} renderOrder={s.at[2] * 10 + 5} />
      ))}
      <instancedMesh ref={embers} args={[ember.geo, ember.mat, ember.list.length]} frustumCulled={false} />
      <pointLight ref={glow} position={[-0.5, 0.55, 0.35]} color="#ff7a1a" distance={3} decay={1.6} intensity={2.6} />
      <Anchor bus={bus} id="c-a" position={[-0.42, 0.92, 0.3]} />
      <Anchor bus={bus} id="c-b" position={[0, 0.42, W / 2]} />
      <Anchor bus={bus} id="c-c" position={[IN, 1.0, 0.1]} />
    </>
  )
}

/** the boxes set down on the shelves: where, how big, which shelf, when each lands (s) */
const LOADS: { z: number; w: number; h: number; on: 0 | 1; at: number; mat: 'carton' | 'yellow' }[] = [
  { z: -0.26, w: 0.3, h: 0.2, on: 0, at: 1.0, mat: 'carton' },
  { z: 0.1, w: 0.26, h: 0.26, on: 0, at: 1.9, mat: 'yellow' },
  { z: 0.3, w: 0.12, h: 0.16, on: 0, at: 2.6, mat: 'carton' },
  { z: 0.2, w: 0.32, h: 0.2, on: 1, at: 3.5, mat: 'yellow' },
  { z: -0.22, w: 0.28, h: 0.24, on: 1, at: 4.4, mat: 'carton' },
]
const SHELVES = [0.46, 0.98]
const DEEP = 0.34
const LOAD_LOOP = 11
function Load({ tick, bus }: { tick: (f: Tick) => void; bus: LabelBus }) {
  const s = useMemo(() => {
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...p })
    return {
      box: new THREE.BoxGeometry(1, 1, 1),
      screw: new THREE.CylinderGeometry(0.013, 0.013, 0.02, 20).rotateZ(Math.PI / 2),
      ferrule: new THREE.CylinderGeometry(0.014, 0.014, F * 1.5, 20).rotateZ(Math.PI / 2),
      black: std('#1c1f22', { metalness: 0.35, roughness: 0.45 }),
      carton: std('#c49f6c', { roughness: 0.95 }),
      yellow: std('#f3b900'),
      tape: std('#e9dcc0', { roughness: 0.7 }),
      zinc: std('#c9cdd0', { metalness: 0.8, roughness: 0.3 }),
    }
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  const boxes = useRef<(THREE.Group | null)[]>([])
  const boards = useRef<(THREE.Group | null)[]>([])
  tick((time) => {
    const t = time % LOAD_LOOP
    const dip = [0, 0]
    LOADS.forEach((b, i) => {
      const el = boxes.current[i]
      if (!el) return
      // (let down the last of its way, a small bounce as it lands; taken up again at the loop's end)
      const u = t - b.at
      const off = easeOut(clamp01((t - (LOAD_LOOP - 1.5) - i * 0.09) / 0.9))
      let y = 0
      if (u < 0) y = 0.9 * Math.pow(clamp01(-u / 0.62), 2)
      else y = 0.02 * Math.exp(-u * 9) * Math.abs(Math.sin(u * 17))
      el.visible = u > -0.62 && off < 0.98
      el.position.y = SHELVES[b.on] + y + off * 1.1
      if (u > 0) dip[b.on] += -0.007 * Math.exp(-u * 5) * Math.cos(u * 26)
      const k = u < 0 ? clamp01((u + 0.62) / 0.25) : 1 - off
      el.scale.setScalar(Math.max(0.001, k))
    })
    // (the boards give a hair as each lands; the wall does not)
    boards.current.forEach((el, k) => el && (el.rotation.z = dip[k]))
  })
  return (
    <>
      {SHELVES.map((y, k) => (
        <group key={y} ref={(el) => void (boards.current[k] = el)} position={[IN, y, 0]}>
          <mesh geometry={s.box} material={s.black} position={[DEEP / 2, -0.012, 0]} scale={[DEEP, 0.024, W * 0.92]} castShadow receiveShadow />
          {[-0.32, 0, 0.32].map((z) => (
            <group key={z} position={[0, 0, z]}>
              <mesh geometry={s.box} material={s.black} position={[0.006, -0.11, 0]} scale={[0.012, 0.2, 0.04]} castShadow />
              <mesh geometry={s.box} material={s.black} position={[DEEP * 0.44, -0.031, 0]} scale={[DEEP * 0.86, 0.014, 0.03]} castShadow />
              <mesh geometry={s.box} material={s.black} position={[DEEP * 0.21, -0.105, 0]} rotation={[0, 0, 0.62]} scale={[0.2, 0.012, 0.02]} castShadow />
              {[-0.06, -0.16].map((h) => (
                <mesh key={h} geometry={s.screw} material={s.zinc} position={[0.02, h, 0]} />
              ))}
            </group>
          ))}
        </group>
      ))}
      {LOADS.map((b, i) => (
        <group key={i} ref={(el) => void (boxes.current[i] = el)} position={[IN + DEEP * 0.52, SHELVES[b.on], b.z]}>
          <mesh geometry={s.box} material={s[b.mat]} position={[0, b.h / 2, 0]} scale={[DEEP * 0.78, b.h, b.w]} castShadow receiveShadow />
          <mesh geometry={s.box} material={b.mat === 'carton' ? s.tape : s.black} position={[0, b.h / 2, 0]} scale={[DEEP * 0.785, b.h * 1.004, b.w * 0.16]} />
        </group>
      ))}
      {/* the ferrules the shelves' screws go into, on the cut edge */}
      {SHELVES.flatMap((y) => [y - 0.06, y - 0.16]).map((y) => (
        <mesh key={y} geometry={s.ferrule} material={s.zinc} position={[IN - F * 0.75, y, W / 2]} />
      ))}
      <Anchor bus={bus} id="c-a" position={[IN + DEEP * 0.5, SHELVES[1] + 0.2, 0.36]} />
      <Anchor bus={bus} id="c-b" position={[IN - F * 0.75, SHELVES[0] - 0.06, W / 2 + 0.014]} />
      <Anchor bus={bus} id="c-c" position={[IN, 0.12, 0.3]} />
    </>
  )
}

/** where each stands still, under reduced motion (s) */
const STILL: Record<Comfort, number> = { thermal: 2, sound: 1, fire: 3, load: 6 }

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
