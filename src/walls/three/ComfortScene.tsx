import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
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
 *   thermal   hot air blows at the outer face and stops there, the face warmed by it; cool air stays on the other side
 *   sound     wavefronts, plain blue arcs, run at the wall one after another; past it, hardly any of them is left
 *   fire      hot air climbs the outer face, glowing through it a little way; the other side stays cool
 *   load      one weight hung from one bolt, the bolt in a ferrule cast in the panel
 *
 * The air is the Stud Frame components' (ComponentScenes: Flow): fine straight streaks, only their colours changed (owner,
 * 22 Dec 2026). Nothing else moves.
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

/* ---- moving air: the Stud Frame components' streaks ---- */

type Clock = { current: number }
/** a fixed scatter for the streaks: four numbers in 0..1 for each */
const seeds = (n: number, from: number) =>
  Array.from({ length: n }, (_, i) =>
    [0, 1, 2, 3].map((k) => {
      const s = Math.sin((i + from) * (12.9898 + k * 78.233)) * 43758.5453
      return s - Math.floor(s)
    }),
  )

interface AirProps {
  clock: Clock
  color: string
  n: number
  /** the way it blows: `along` x from one place to another, or `up` the outer face */
  way: 'along' | 'up'
  /** along: from x to x; up: how far off the face it reaches, and how high */
  span: [number, number]
  /** how long a streak takes to cross, at its quickest (s) */
  pace: number
  seed: number
}
/** fine straight streaks, each fading in, crossing and fading out on its own time */
function Air({ clock, color, n, way, span, pace, seed }: AirProps) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const rnd = useMemo(() => seeds(n, seed), [n, seed])
  const geo = useMemo(() => (way === 'up' ? new THREE.BoxGeometry(0.0105, 0.17, 0.0105) : new THREE.BoxGeometry(0.24, 0.0085, 0.0085)), [way])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false, opacity: 0.85 }), [color])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat],
  )
  useFrame(() => {
    const m = mesh.current
    if (!m) return
    rnd.forEach(([r0, r1, r2, r3], i) => {
      const ph = (clock.current / (pace * (1 + 0.75 * r1)) + r0) % 1
      const z = -0.46 + 0.92 * r3
      if (way === 'up') {
        // rising against the face, wavering as hot air does, thinning out away from it
        const off = 0.03 + (span[0] - 0.03) * Math.pow(r2, 1.4)
        dummy.position.set(OUT - off + 0.012 * Math.sin(ph * 14 + r0 * 6), 0.06 + ph * span[1] * (1 - 0.45 * r2), z)
        dummy.rotation.set(0, 0, 0.13 * Math.sin(ph * 9 + r1 * 5))
      } else {
        dummy.position.set(span[0] + (span[1] - span[0]) * ph, 0.08 + 1.34 * r2 + 0.008 * Math.sin(ph * 10 + r0 * 6), z)
      }
      dummy.scale.setScalar(Math.sin(Math.PI * ph))
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }, -1)
  return <instancedMesh ref={mesh} args={[geo, mat, n]} frustumCulled={false} renderOrder={2} />
}

const HOT = '#ff8a2a'
const COOL = '#9fd4ff'

function Marks({ bus, a, b = [0, 0.42, W / 2], c = [0.72, 0.98, 0.1] }: { bus: LabelBus; a: V3; b?: V3; c?: V3 }) {
  return (
    <>
      <Anchor bus={bus} id="c-a" position={a} />
      <Anchor bus={bus} id="c-b" position={b} />
      <Anchor bus={bus} id="c-c" position={c} />
    </>
  )
}
type V3 = [number, number, number]

function Thermal({ clock, bus }: { clock: Clock; bus: LabelBus }) {
  return (
    <>
      <Air clock={clock} color={HOT} n={150} way="along" span={[-1.6, OUT - 0.1]} pace={1.9} seed={1} />
      <Air clock={clock} color={COOL} n={80} way="along" span={[1.5, IN + 0.1]} pace={3.4} seed={301} />
      <Marks bus={bus} a={[-1.05, 1.26, 0.2]} />
    </>
  )
}

function Fire({ clock, bus }: { clock: Clock; bus: LabelBus }) {
  return (
    <>
      <Air clock={clock} color="#ff4a1c" n={210} way="up" span={[0.62, 1.75]} pace={1.5} seed={1} />
      <Air clock={clock} color="#ffb02a" n={130} way="up" span={[0.5, 1.05]} pace={1.2} seed={501} />
      <Air clock={clock} color={COOL} n={44} way="along" span={[1.5, IN + 0.1]} pace={4.2} seed={301} />
      <Marks bus={bus} a={[-0.34, 0.8, 0.3]} />
    </>
  )
}

/* ---- sound: wavefronts, blue arcs bowed the way they go, over the cut edge's plane ---- */

const WAVES = `uniform float uT; varying vec2 vP;
void main() {
  // from a source far off to the left, so the arcs are gentle; one every 0.2 m
  vec2 d = vP - vec2(-2.75, ${(H / 2).toFixed(2)});
  float r = length(d);
  float f = (r - uT * 0.34) / 0.2;
  float w = fwidth(f);
  float line = 1.0 - smoothstep(w * 0.9, w * 2.1, abs(fract(f) - 0.5));
  float tall = 1.0 - smoothstep(0.52, 0.8, abs(d.y));
  float come = smoothstep(-1.62, -1.1, vP.x);
  // whole up to the wall; dying away in it; next to nothing past it
  float wall = mix(1.0, 0.1, smoothstep(${OUT.toFixed(3)}, ${IN.toFixed(3)}, vP.x)) * (1.0 - smoothstep(0.5, 1.4, vP.x));
  float a = line * tall * come * wall;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uC, a);
  #include <colorspace_fragment>
}`
function Sound({ clock, bus }: { clock: Clock; bus: LabelBus }) {
  const s = useMemo(
    () => ({
      g: new THREE.PlaneGeometry(3.3, 1.7).translate(0, H / 2, W / 2 + 0.004),
      m: new THREE.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color('#4da3ff') } },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 uC;\n${WAVES}`,
        transparent: true,
        depthWrite: false,
      }),
    }),
    [],
  )
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  useFrame(() => void (s.m.uniforms.uT.value = clock.current), -1)
  return (
    <>
      <mesh geometry={s.g} material={s.m} frustumCulled={false} />
      <Marks bus={bus} a={[-0.9, 1.2, W / 2]} />
    </>
  )
}

/* ---- load: one weight, one bolt ---- */

/** the bolt, over the cut edge's end so its ferrule is seen in the skin; and the weight under it */
const BOLT = { y: 1.12, z: W / 2 - 0.004, out: 0.3 }
const HANG = { x: IN + 0.21, r: 0.15, h: 0.34, drop: 0.3 }
function Load({ clock, bus }: { clock: Clock; bus: LabelBus }) {
  const s = useMemo(() => {
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...p })
    const { r, h } = HANG
    const c = 0.014
    const at = (x: number, y: number) => new THREE.Vector2(x, y)
    return {
      bolt: new THREE.CylinderGeometry(0.014, 0.014, BOLT.out + F, 28).rotateZ(Math.PI / 2).translate((BOLT.out - F) / 2, 0, 0),
      head: new THREE.CylinderGeometry(0.03, 0.03, 0.022, 6).rotateZ(Math.PI / 2).translate(BOLT.out, 0, 0),
      ferrule: new THREE.CylinderGeometry(0.026, 0.026, F, 28).rotateZ(Math.PI / 2).translate(-F / 2, 0, 0),
      cable: new THREE.CylinderGeometry(0.0055, 0.0055, HANG.drop, 12).translate(0, -HANG.drop / 2, 0),
      loop: new THREE.TorusGeometry(0.02, 0.0055, 12, 32).rotateY(Math.PI / 2),
      weight: new THREE.LatheGeometry([at(0, -h), at(r - c, -h), at(r, -h + c), at(r, -c), at(r - c, 0), at(0, 0)], 64).translate(0, -HANG.drop, 0),
      steel: std('#c9cdd0', { metalness: 0.8, roughness: 0.3 }),
      yellow: std('#fdd001', { roughness: 0.6 }),
    }
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  const hung = useRef<THREE.Group>(null)
  // it hangs; the least swing along the wall, and nothing gives
  useFrame(() => void hung.current?.rotation.set(0.022 * Math.sin(clock.current * 1.5), 0, 0), -1)
  return (
    <>
      <group position={[IN, BOLT.y, BOLT.z]}>
        <mesh geometry={s.ferrule} material={s.yellow} />
        <mesh geometry={s.bolt} material={s.steel} />
        <mesh geometry={s.head} material={s.steel} castShadow />
      </group>
      <group ref={hung} position={[HANG.x, BOLT.y, BOLT.z]}>
        <mesh geometry={s.loop} material={s.steel} />
        <mesh geometry={s.cable} material={s.steel} position={[0, -0.02, 0]} />
        <mesh geometry={s.weight} material={s.yellow} castShadow receiveShadow />
      </group>
      <Marks bus={bus} a={[IN + BOLT.out + 0.012, BOLT.y, BOLT.z]} b={[IN - F / 2, BOLT.y, W / 2 + 0.024]} />
    </>
  )
}

/** where each stands still, under reduced motion (s) */
const STILL: Record<Comfort, number> = { thermal: 2, sound: 1, fire: 3, load: 0 }
/** how warm the outer face is, how far in it reaches (m), how scorched it is */
const WARMTH: Record<Comfort, [number, number, number]> = { thermal: [0.55, 0.04, 0], sound: [0, 0.05, 0], fire: [0.8, 0.036, 0.6], load: [0, 0.05, 0] }

export function ComfortScene({ kind, live, bus }: { kind: Comfort; live: { current: boolean }; bus: LabelBus }) {
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const heat = useMemo<Heat>(() => {
    const [warm, reach, scorch] = WARMTH[kind]
    return { uHeat: { value: warm }, uTime: { value: 0 }, uReach: { value: reach }, uScorch: { value: scorch } }
  }, [kind])
  const clock = useRef(reduced ? STILL[kind] : 0)
  useFrame((_, delta) => {
    if (reduced || !live.current) return
    clock.current += Math.min(delta, 1 / 20)
    heat.uTime.value = clock.current
    invalidate()
  }, -2)
  return (
    <group>
      <Wall heat={heat} />
      {kind === 'thermal' && <Thermal clock={clock} bus={bus} />}
      {kind === 'sound' && <Sound clock={clock} bus={bus} />}
      {kind === 'fire' && <Fire clock={clock} bus={bus} />}
      {kind === 'load' && <Load clock={clock} bus={bus} />}
    </group>
  )
}
