import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Anchor } from '../../facade/three/Stage3D'
import type { LabelBus, Shot } from '../../facade/three/kit'
import { mixShot } from '../../facade/three/ScrubRig'
import { StudioFog } from '../../facade/three/unit/BurstUnit'
import { Sun } from '../../facade/three/stud/Sun'
import { smooth, type Progress } from '../../facade/progress'
import { prefersReducedMotion } from '../../lib/motion'
import type { Comfort } from '../content'
import { FLUTE, flutedFace } from './brochure'
import { castKit, slab, slabs, useWallTextures } from './kit'

/**
 * What the wall does for the room behind it, one scene each (Comforts, in the Stud Frame components' layout), all on the
 * same cut piece of the brochure's panel standing on the studio's grid floor, seen on its cut edge as a section: its ribbed
 * outer face to the left, outside; the cream insulation between the two skins, each with its basalt mesh; its plain inner
 * face to the right. As the page scrolls (`t`, 0..1) the view comes round to the cut and in, and each makes its one point,
 * drawn in thin quiet lines (owner, 23 Dec 2026: "simple and subtle line like animations, very softly"):
 *
 *   thermal   thin warm lines come to the outer face, turn and go back out; on the other side cool ones do the same in the
 *             room, and stay in it. Nothing crosses the wall
 *   sound     a loudspeaker on its stand at the left; fine waves leave it, reach the wall and are sent back, faint; past it, a trace
 *   fire      an electric wire with a break in it: it shorts, softly, and the fire takes there and stands against the outer
 *             face, soft and slow (owner, 23 Dec 2026); the skin is warm at its face and cold by its
 *             mesh, the insulation behind it stays cream, the room's face as it was
 *   load      a steel bracket is bolted into the ferrules cast in the inner skin, and a weight is hung on it
 *
 * The wall is drawn much thicker than it is, so its layers read. The lines move in time too, slowly, while the scene is on
 * screen; under reduced motion they stand at a moment that tells it. What is drawn is how the wall works, not a
 * measurement: the figures beside it are the data sheet's.
 */

/** the piece: its thickness (drawn), its skins', its height and its depth away from the cut */
const T = 0.28
const F = 0.052
const H = 1.5
const W = 0.8
const MID = H / 2
const OUT = -T / 2
const IN = T / 2
/** the cut, and the drawings laid just in front of it */
const CUT = W / 2
const f = (v: number) => v.toFixed(4)

/* ---- the wall, warmed from outside ---- */

interface Heat {
  uHeat: { value: number }
  uTime: { value: number }
  /** how far in the warmth reaches before it is a third of what it was (m) */
  uReach: { value: number }
  /** 1 by a fire at its foot, and how brightly the fire lights what is round it */
  uFire: { value: number }
  uGlow: { value: number }
}
/**
 * The fire's light on what stands round it, worked out by the wall and the wire themselves. A light of its own in the scene
 * would have every material there made again to take it (over a second more behind the loading screen).
 */
const FIRELIGHT = `
vec3 fireLight(vec3 at, vec3 n, float glow) {
  vec3 to = vec3(${f(OUT - 0.26)}, 0.42, ${f(CUT + 0.2)}) - at;
  float d = length(to);
  float fade = pow(clamp(1.0 - pow(d / 2.4, 4.0), 0.0, 1.0), 2.0) / max(d * d, 0.01);
  return vec3(1.0, 0.323, 0.076) * RECIPROCAL_PI * glow * fade * max(0.0, dot(n, normalize(mat3(viewMatrix) * to)));
}`
/**
 * A material of the wall's that glows where it is hot: hottest at the outer face, dying away through its thickness. By a
 * fire (`uFire`), the concrete is browned by it first, so it warms as concrete does and never turns pink. The four comforts
 * use the one program, the fire told by a number, so it is made once.
 */
function warmed<M extends THREE.MeshStandardMaterial>(m: M, heat: Heat): M {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, heat)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHot;').replace('#include <project_vertex>', '#include <project_vertex>\nvHot = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHot;\nuniform float uHeat; uniform float uTime; uniform float uReach; uniform float uFire; uniform float uGlow;' + FIRELIGHT).replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      if (uFire > 0.5) {
        float into = max(0.0, vHot.x - (${f(OUT)}));
        float up = smoothstep(-0.1, 0.22, vHot.y) * (1.0 - smoothstep(0.45, 1.3, vHot.y));
        float k = uHeat * exp(-into / uReach) * mix(0.12, 1.0, up) * (0.96 + 0.04 * sin(uTime * 1.7));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.24, 0.12), min(1.0, k * 1.3));
        totalEmissiveRadiance += mix(vec3(0.5, 0.1, 0.0), vec3(1.0, 0.36, 0.04), k) * k * k * 0.7;
        totalEmissiveRadiance += diffuseColor.rgb * fireLight(vHot, normal, uGlow);
      } else {
        float into = max(0.0, vHot.x - (${f(OUT)}));
        float up = smoothstep(-0.25, 0.3, vHot.y) * (1.0 - smoothstep(0.9, 1.6, vHot.y));
        float k = uHeat * exp(-into / uReach) * mix(0.3, 1.0, up) * (0.92 + 0.08 * sin(uTime * 2.2 + vHot.y * 5.0));
        // (the concrete's own pale colour gives way to it, or it would only wash out)
        diffuseColor.rgb *= 1.0 - 0.88 * min(1.0, k * 1.5);
        totalEmissiveRadiance += mix(vec3(0.7, 0.03, 0.005), vec3(1.0, 0.3, 0.03), clamp(k, 0.0, 1.0)) * k * 1.25;
      }`,
    )
  }
  m.customProgramCacheKey = () => 'comfort-warmed'
  return m
}

/** the basalt mesh in a skin, as the cut shows it: one strand running down it, the others end on */
const STRANDS = Array.from({ length: 12 }, (_, i) => 0.07 + (i * (H - 0.14)) / 11)
function meshInSkin(x: number) {
  const run = slab(x - 0.004, x + 0.004, 0.012, H - 0.012, CUT - 0.004, CUT + 0.0012)
  const ends = STRANDS.map((y) => new THREE.CylinderGeometry(0.0125, 0.0125, 0.004, 20).rotateX(Math.PI / 2).translate(x, y, CUT))
  return [run, ...ends]
}

function Wall({ heat }: { heat: Heat }) {
  const tex = useWallTextures()
  const m = useMemo(() => {
    const k = castKit(tex)
    for (const x of Object.values(k)) warmed(x, heat)
    return { ...k, basalt: new THREE.MeshStandardMaterial({ color: '#23221f', roughness: 0.55 }) }
  }, [tex, heat])
  const g = useMemo(() => {
    const skin = (x: number) => slabs([slab(x, x + F, 0, H, -CUT, CUT)], 'x')
    return {
      skins: [skin(OUT), skin(IN - F)],
      core: slab(OUT + F, IN - F, 0.003, H - 0.003, -CUT + 0.003, CUT - 0.003),
      ribs: flutedFace(W, H, { ...FLUTE, pitch: W / 16 }).translate(-CUT, 0, 0.0008).rotateY(-Math.PI / 2).translate(OUT, 0, 0),
      basalt: [...meshInSkin(OUT + F / 2), ...meshInSkin(IN - F / 2)],
    }
  }, [])
  useEffect(() => () => [...g.skins, ...g.basalt, g.core, g.ribs].forEach((x) => x.dispose()), [g])
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m])
  return (
    <group>
      {g.skins.map((x, i) => (
        <mesh key={i} geometry={x} material={[m.face, m.edge, m.face]} castShadow receiveShadow />
      ))}
      <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
      <mesh geometry={g.ribs} material={m.ribs} castShadow receiveShadow />
      {g.basalt.map((x, i) => (
        <mesh key={i} geometry={x} material={m.basalt} />
      ))}
    </group>
  )
}

/* ---- what the drawings share ---- */

type V2 = [number, number]
type V3 = [number, number, number]

/** read by every drawing each frame: the time (s), how far the scene has been scrolled (0..1), a pixel's size (m) */
interface Drive {
  uT: { value: number }
  uK: { value: number }
  uPx: { value: number }
}
const WARM = '#ff9468'
const COOL = '#9fd0ff'

interface Stroke {
  at: V2[]
  /** where in its round the light on it starts (0..1), and which way it sways */
  seed: number
  /** a mark on another stroke (its arrowhead): still, no light running along it */
  mark?: boolean
}

/** a line through points, smoothed, in even steps */
const curve = (pts: V2[], n = 64): V2[] => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  return c.getSpacedPoints(n).map((p) => [p.x, p.y])
}
/** a small open arrowhead on a line, `k` of the way along it, pointing the way it runs */
function head(line: V2[], k: number, size: number): V2[] {
  const i = Math.min(line.length - 2, Math.max(1, Math.round(k * (line.length - 1))))
  const [ax, ay] = line[i - 1]
  const [bx, by] = line[i + 1]
  const a = Math.atan2(by - ay, bx - ax)
  const [x, y] = line[i]
  const back = (d: number): V2 => [x - size * Math.cos(a + d), y - size * Math.sin(a + d)]
  return [back(0.62), [x, y], back(-0.62)]
}

/**
 * Thin lines at depth `z`, the same few pixels wide however far off they are: each faint along its length, a soft light
 * running down it the way it flows, fading in at its start and away at its end. `sway`: how far they drift (m), in time.
 * They are drawn on over `from`..`to` of the scene's scroll.
 */
function Strokes({ drive, lines, z, color, sway = 0, pace = 0.16, wide = 1.15, base = 0.34, from = 0, to = 0.001 }: { drive: Drive; lines: Stroke[]; z: number; color: string; sway?: number; pace?: number; wide?: number; base?: number; from?: number; to?: number }) {
  const s = useMemo(() => {
    const pos: number[] = []
    const side: number[] = []
    const info: number[] = []
    const index: number[] = []
    for (const { at, seed, mark } of lines) {
      const first = pos.length / 3
      at.forEach(([x, y], i) => {
        const [ax, ay] = at[Math.max(0, i - 1)]
        const [bx, by] = at[Math.min(at.length - 1, i + 1)]
        const l = Math.hypot(bx - ax, by - ay) || 1
        const u = i / (at.length - 1)
        for (const v of [-1, 1]) {
          pos.push(x, y, z)
          side.push((-(by - ay) / l) * v, ((bx - ax) / l) * v)
          info.push(mark ? -1 : u, v, seed)
        }
        if (i) {
          const k = first + i * 2
          index.push(k - 2, k - 1, k, k - 1, k + 1, k)
        }
      })
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2))
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3))
    g.setIndex(index)
    const m = new THREE.ShaderMaterial({
      uniforms: { ...drive, uColor: { value: new THREE.Color(color) } },
      vertexShader: `attribute vec2 aSide; attribute vec3 aInfo; uniform float uT; uniform float uPx; varying vec3 vI;
void main() {
  vI = aInfo;
  vec3 p = position;
  p.y += ${f(sway)} * sin(p.x * 3.4 - uT * 0.9 + aInfo.z * 6.28318) * smoothstep(0.0, 0.5, abs(p.x) - ${f(T / 2)});
  p.xy += aSide * uPx * ${f(wide + 0.6)};
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: `uniform float uT; uniform float uK; uniform vec3 uColor; varying vec3 vI;
void main() {
  float edge = 1.0 - smoothstep(${f((wide - 0.4) / (wide + 0.6))}, 1.0, abs(vI.y));
  float on = smoothstep(${f(from)}, ${f(to)}, uK);
  float a;
  if (vI.x < 0.0) a = 0.8 * smoothstep(0.75, 1.0, on);
  else {
    // the light: a soft head, a long tail behind it
    float h = fract(uT * ${f(pace)} + vI.z) * 1.5;
    float d = h - vI.x;
    float run = smoothstep(-0.05, 0.0, d) * (1.0 - smoothstep(0.0, 0.5, d));
    float ends = smoothstep(0.0, 0.22, vI.x) * (1.0 - smoothstep(0.8, 1.0, vI.x));
    a = (${f(base)} + ${f(1 - base)} * run) * ends * (1.0 - smoothstep(on * 1.12 - 0.12, on * 1.12, vI.x));
  }
  if (a * edge < 0.004) discard;
  gl_FragColor = vec4(uColor, a * edge);
  #include <colorspace_fragment>
}`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    return { g, m }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  return <mesh geometry={s.g} material={s.m} frustumCulled={false} renderOrder={3} />
}

/** a flat drawing on an upright sheet at depth `z`: `draw` is the fragment's body, writing `col` and `a` at `vP` (x, y in m) */
function Sheet({ drive, box: [x0, x1, y0, y1], z, draw, head = '', colors }: { drive: Drive; box: [number, number, number, number]; z: number; draw: string; head?: string; colors: Record<string, string> }) {
  const s = useMemo(() => {
    const uniforms: Record<string, THREE.IUniform> = { ...drive }
    for (const k of Object.keys(colors)) uniforms[k] = { value: new THREE.Color(colors[k]) }
    return {
      g: new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z),
      m: new THREE.ShaderMaterial({
        uniforms,
        vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uT; uniform float uK; uniform float uPx; ${Object.keys(colors)
          .map((k) => `uniform vec3 ${k};`)
          .join(' ')}
varying vec2 vP;
${head}
void main() {
  float px = uPx;
  vec3 col = vec3(0.0);
  float a = 0.0;
  ${draw}
  // nothing cut off at the sheet's own edge
  vec2 rim = min(vP - vec2(${f(x0)}, ${f(y0)}), vec2(${f(x1)}, ${f(y1)}) - vP);
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * smoothstep(0.0, 0.03, rim.y));
  #include <colorspace_fragment>
}`,
        transparent: true,
        depthWrite: false,
      }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  return <mesh geometry={s.g} material={s.m} frustumCulled={false} renderOrder={2} />
}

/* ---- thermal ---- */

/** inside: the room's cool air comes to the wall, turns down it and goes back into the room, one round in another */
const COLD: Stroke[] = [0, 1, 2].flatMap((i) => {
  const half = 0.56 - i * 0.2
  const x = IN + 0.2 + i * 0.1
  // (its turn: a quarter round at each corner, the two meeting in one half round on the innermost)
  const r = Math.min(half, 0.24)
  const line: V2[] = []
  const wave = (px: number) => 0.016 * Math.sin((px - x) * 5.2) * smooth(x + r, x + r + 0.5, px)
  for (let k = 0; k <= 40; k++) {
    const px = 1.95 + (x + r - 1.95) * (k / 40)
    line.push([px, MID + half + wave(px)])
  }
  for (let k = 1; k <= 14; k++) line.push([x + r - r * Math.sin((k / 14) * (Math.PI / 2)), MID + half - r + r * Math.cos((k / 14) * (Math.PI / 2))])
  if (half > r) for (let k = 1; k < 12; k++) line.push([x, MID + (half - r) * (1 - (2 * k) / 12)])
  for (let k = half > r ? 0 : 1; k <= 14; k++) line.push([x + r - r * Math.cos((k / 14) * (Math.PI / 2)), MID - half + r - r * Math.sin((k / 14) * (Math.PI / 2))])
  for (let k = 1; k <= 40; k++) {
    const px = x + r + (1.95 - x - r) * (k / 40)
    line.push([px, MID - half - wave(px)])
  }
  const even = curve(line, 110)
  const seed = (i * 0.381 + 0.2) % 1
  return [
    { at: even, seed },
    { at: head(even, 0.22, 0.05), seed, mark: true },
    { at: head(even, 0.82, 0.05), seed, mark: true },
  ]
})
/** outside: the hot air the same, the other way round (owner, 24 Dec 2026): it comes to the outer face, turns and is sent back */
const HEAT: Stroke[] = COLD.map((l) => ({ ...l, at: l.at.map(([x, y]): V2 => [-x, y]), seed: (l.seed + 0.5) % 1 }))

function Thermal({ drive, bus }: { drive: Drive; bus: LabelBus }) {
  return (
    <>
      <Strokes drive={drive} lines={HEAT} z={CUT * 0.5} color={WARM} base={0.45} sway={0.012} pace={0.1} from={-0.25} to={0.35} />
      <Strokes drive={drive} lines={COLD} z={CUT * 0.5} color={COOL} sway={0.012} pace={0.1} from={0.25} to={0.85} />
      <Marks bus={bus} a={[-0.95, MID + 0.56, CUT * 0.5]} b={[0, 0.3, CUT]} c={[0.95, MID + 0.56, CUT * 0.5]} />
    </>
  )
}

/* ---- sound ---- */

/** the speaker's mouth: where the waves leave from */
const MOUTH = -1.22
/** the waves: from crest to crest (m), and how many go by in a second */
const CREST = 0.17
/**
 * Fine waves round a point: the speaker's own, and those the wall sends back, which run as if from a second speaker as far
 * behind it. A crest is thickest in its middle and gone at its tips.
 */
const WAVES = `
float crests(vec2 p, vec2 from, float dir, float px) {
  vec2 q = (p - from) * vec2(dir, 1.0);
  float r = length(q);
  float turn = abs(atan(q.y, q.x)) / 0.72;
  float body = 1.0 - smoothstep(0.35, 1.0, turn);
  float u = r / ${f(CREST)} - uT * 0.62;
  float d = abs(fract(u) - 0.5) * ${f(CREST)};
  float w = px * mix(0.5, 1.5, body);
  return (1.0 - smoothstep(w, w + 1.3 * px, d)) * body;
}`
const HITS = OUT - MOUTH
/** the loudspeaker: its width, height and depth, how far off the waves' own point its front stands */
const BOX = { w: 0.3, h: 0.47, d: 0.25, off: 0.06 }
/** its two drivers: how far over or under its middle, and each one's radius */
const WOOFER = { y: -0.072, r: 0.112 }
const TWEETER = { y: 0.142, r: 0.052 }
/**
 * The loudspeaker the wall is tried with (owner, 24 Dec 2026: the sign of one looked odd): a plain two-way cabinet on a stand,
 * as a façade's sound is measured, facing the wall. Its cone stirs a few millimetres as each wave leaves it.
 */
function Speaker({ drive }: { drive: Drive }) {
  const cone = useRef<THREE.Group>(null)
  const s = useMemo(() => {
    const { w, h, d, off } = BOX
    /** everything is drawn facing +z, its front at 0, then turned to face the wall and set in its place */
    const set = <G extends THREE.BufferGeometry>(g: G) => g.rotateY(Math.PI / 2).translate(MOUTH - off, MID, CUT * 0.5)
    const plate = (k: number, r: number) => {
      const [x, y] = [w / 2 - k, h / 2 - k]
      const o = new THREE.Shape()
      o.moveTo(-x + r, -y)
      o.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
      o.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
      o.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
      o.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
      return o
    }
    const E = 0.007
    const solid = (o: THREE.Shape, from: number, to: number) => new THREE.ExtrudeGeometry(o, { depth: to - from - 2 * E, bevelEnabled: true, bevelThickness: E, bevelSize: E, bevelSegments: 4, curveSegments: 40 }).translate(0, 0, from + E)
    // its front, open where the drivers sit, and the box behind it, a fine line between the two
    const front = plate(E, 0.02)
    for (const { y, r } of [WOOFER, TWEETER]) front.holes.push(new THREE.Path().absarc(0, y, r + E, 0, Math.PI * 2, true))
    /** a round part of a driver, from its rim to its middle: [radius, how far out], turned to face forward */
    const round = (y: number, pts: V2[]) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 72).rotateX(Math.PI / 2).translate(0, y, 0)
    const arc = (n: number, at: (t: number) => V2) => Array.from({ length: n + 1 }, (_, i) => at(i / n))
    const { r: R } = WOOFER
    const roll = 0.02
    const cap = 0.036
    const deep = -0.036
    return {
      shell: [set(solid(front, -0.045, 0)), set(solid(plate(E, 0.02), -d, -0.05))],
      gap: set(new THREE.BoxGeometry(w - 0.02, h - 0.02, 0.02).translate(0, 0, -0.0475)),
      rim: [
        set(round(WOOFER.y, [[R + 0.007, -0.002], [R + 0.006, 0.003], [R - 0.001, 0.003], [R - 0.004, -0.003]])),
        set(round(TWEETER.y, [[TWEETER.r + 0.006, -0.002], [TWEETER.r + 0.005, 0.0025], [TWEETER.r - 0.001, 0.0025], [TWEETER.r - 0.003, -0.002]])),
      ],
      // the roll it moves on, the cone, its cap
      roll: set(round(WOOFER.y, arc(14, (t) => [R - 0.003 - roll * t, -0.003 + 0.009 * Math.sin(Math.PI * t)]))),
      cone: set(round(WOOFER.y, arc(16, (t) => [R - 0.003 - roll - (R - 0.003 - roll - cap) * t, -0.003 + (deep + 0.003) * Math.pow(t, 0.8)]))),
      cap: set(round(WOOFER.y, arc(12, (t) => [cap * Math.cos((t * Math.PI) / 2), deep + 0.017 * Math.sin((t * Math.PI) / 2)]))),
      // the tweeter: a shallow dish, a small dome in it
      dish: set(round(TWEETER.y, arc(14, (t) => [TWEETER.r - 0.003 - (TWEETER.r - 0.017) * t, -0.002 - 0.02 * Math.pow(t, 1.6)]))),
      dome: set(round(TWEETER.y, arc(10, (t) => [0.0145 * Math.cos((t * Math.PI) / 2), -0.022 + 0.011 * Math.sin((t * Math.PI) / 2)]))),
      stand: [
        new THREE.CylinderGeometry(0.011, 0.011, MID - h / 2 - 0.016, 24).translate(MOUTH - off - d / 2, (MID - h / 2 + 0.008) / 2, CUT * 0.5),
        set(new RoundedBoxGeometry(0.2, 0.012, 0.17, 4, 0.005).translate(0, -h / 2 - 0.006, -d / 2)),
        new THREE.CylinderGeometry(0.128, 0.132, 0.014, 64).translate(MOUTH - off - d / 2, 0.007, CUT * 0.5),
      ],
      pale: new THREE.MeshStandardMaterial({ color: '#c4c3be', roughness: 0.55 }),
      dark: new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6 }),
      paper: new THREE.MeshStandardMaterial({ color: '#343537', roughness: 0.62 }),
      steel: new THREE.MeshStandardMaterial({ color: '#4c4f53', roughness: 0.5, metalness: 0.4 }),
    }
  }, [])
  useEffect(() => () => Object.values(s).flat().forEach((x) => x.dispose()), [s])
  useFrame(() => {
    // (a wave a turn: WAVES' own beat)
    if (cone.current) cone.current.position.x = 0.004 * Math.sin(drive.uT.value * 0.62 * Math.PI * 2)
  }, -1)
  return (
    <>
      {s.shell.map((g, i) => (
        <mesh key={i} geometry={g} material={s.pale} castShadow receiveShadow />
      ))}
      <mesh geometry={s.gap} material={s.dark} />
      {s.rim.map((g, i) => (
        <mesh key={i} geometry={g} material={s.steel} />
      ))}
      <mesh geometry={s.dish} material={s.dark} />
      <mesh geometry={s.dome} material={s.paper} />
      <group ref={cone}>
        <mesh geometry={s.roll} material={s.dark} />
        <mesh geometry={s.cone} material={s.paper} />
        <mesh geometry={s.cap} material={s.dark} />
      </group>
      {s.stand.map((g, i) => (
        <mesh key={i} geometry={g} material={s.steel} castShadow receiveShadow />
      ))}
    </>
  )
}

function Sound({ drive, bus }: { drive: Drive; bus: LabelBus }) {
  const colors = { uWave: COOL }
  return (
    <>
      <Speaker drive={drive} />
      <Sheet
        drive={drive}
        z={CUT * 0.5}
        box={[MOUTH, OUT - FLUTE.depth, -0.05, H + 0.05]}
        head={WAVES}
        draw={`
  float r = length(vP - vec2(${f(MOUTH)}, ${f(MID)}));
  // they reach the wall as the page scrolls, then what it sends back
  float reach = mix(0.34, ${f(HITS + 0.5)}, smoothstep(0.02, 0.5, uK));
  float go = crests(vP, vec2(${f(MOUTH)}, ${f(MID)}), 1.0, px) * smoothstep(0.03, 0.16, r) * (1.0 - smoothstep(reach - 0.22, reach, r)) * mix(1.0, 0.62, smoothstep(0.1, ${f(HITS)}, r));
  float off = ${f(OUT)} - vP.x;
  float back = crests(vP, vec2(${f(OUT + HITS)}, ${f(MID)}), -1.0, px) * exp(-off / 0.2) * 0.4 * smoothstep(0.5, 0.75, uK);
  col = uWave;
  a = max(go * 0.95, back);`}
        colors={colors}
      />
      {/* what is left of it, past the wall */}
      <Sheet
        drive={drive}
        z={CUT * 0.5}
        box={[IN, 1.2, 0.2, H - 0.2]}
        head={WAVES}
        draw={`
  col = uWave;
  a = crests(vP, vec2(${f(MOUTH)}, ${f(MID)}), 1.0, px) * 0.2 * exp(-(vP.x - ${f(IN)}) / 0.24) * smoothstep(0.6, 0.85, uK) * (1.0 - smoothstep(0.2, 0.42, abs(vP.y - ${f(MID)})));`}
        colors={colors}
      />
      <Marks bus={bus} a={[MOUTH - BOX.off - 0.1, MID + BOX.h / 2, CUT * 0.5]} b={[0, 0.3, CUT]} c={[0.6, MID, CUT * 0.5]} />
    </>
  )
}

/* ---- fire ---- */

/** the break in the wire: its middle, and how far apart its two ends are */
const BREAK: V2 = [-0.62, 0.1]
const APART = 0.12
/** the front of the drawing: the wire's own plane, a little behind the cut */
const FRONT = CUT * 0.75
/** the flames, one sheet behind another through the wall's width, the furthest first: a fire with a depth of its own */
const SHEETS = [-0.3, -0.14, 0.02, 0.18, 0.35]
/** the fire: how far off the wall it reaches, and how high it is drawn (m) */
const FIRE = { out: 1.15, high: 1.5 }

/**
 * The fire: flames as they are, soft, no line round them; they lick up slowly out of a low bed that begins at the wire's
 * break and comes to the wall, where they stand tallest, drawn in to it as they rise. Each sheet is its own flame, and what
 * stands behind the cut is hidden by the wall, as it would be.
 */
function Flames({ drive }: { drive: Drive }) {
  const s = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos: number[] = []
    const at: number[] = []
    /** each sheet's own: its seed, its size, whether it is the nearest */
    const own: number[] = []
    const index: number[] = []
    SHEETS.forEach((z, i) => {
      const k = i * 4
      for (const [d, y] of [
        [FIRE.out, 0],
        [0, 0],
        [FIRE.out, FIRE.high],
        [0, FIRE.high],
      ]) {
        pos.push(OUT - FLUTE.depth - d, y, z)
        at.push(d, y)
        own.push(i * 2.37 + 0.31, 0.78 + 0.22 * (((i * 0.618 + 0.4) % 1)), i === SHEETS.length - 1 ? 1 : 0)
      }
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    })
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2))
    g.setAttribute('aOwn', new THREE.Float32BufferAttribute(own, 3))
    g.setIndex(index)
    const m = new THREE.ShaderMaterial({
      uniforms: { ...drive },
      vertexShader: 'attribute vec2 aAt; attribute vec3 aOwn; varying vec2 vAt; flat varying vec3 vOwn; void main() { vAt = aAt; vOwn = aOwn; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT; uniform float uK; varying vec2 vAt; flat varying vec3 vOwn;
// (in whole numbers: worked out in fractions, a cell and its neighbour did not agree on the corner they share, and the flames tore along it)
float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 32768) * uvec2(1597334677u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334677u;
  return float((n ^ (n >> 15)) & 0xffffffu) / 16777215.0;
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 q = fract(p);
  q = q * q * q * (q * (q * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), q.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), q.x), q.y);
}
float cloud(vec2 p) { return 0.56 * noise(p) + 0.29 * noise(p * 2.03 + 7.1) + 0.15 * noise(p * 4.07 + 3.7); }
float bump(float x, float at, float wide) { float q = (x - at) / wide; return exp(-q * q); }
void main() {
  float d = vAt.x;
  float y = vAt.y;
  float s = vOwn.x;
  // it takes at the break, then along to the wall, then up it
  float g = smoothstep(0.24, 0.88, uK);
  // the air in it: it sways as it rises, and is drawn in to the wall
  float sway = cloud(vec2(d * 1.5 + s, y * 1.25 - uT * 0.42)) - 0.5;
  float x = d + 0.1 * y + sway * 0.46 * smoothstep(0.0, 0.8, y);
  float h = 0.3 * bump(x, ${f(OUT - FLUTE.depth - BREAK[0] - 0.02)}, 0.07) * smoothstep(0.0, 0.3, g)
    + 0.72 * bump(x, 0.27, 0.1) * smoothstep(0.15, 0.7, g)
    + 1.5 * bump(x, 0.11, 0.115) * smoothstep(0.35, 1.0, g);
  // (its tongues: each part of the bed stands higher and lower in its own slow time)
  h *= vOwn.y * mix(0.5, 1.2, noise(vec2(x * 6.5 + s * 1.7, uT * 0.38 + s)));
  float u = y / max(h, 0.001);
  // the licks: the same air, finer, running up through it and eating it away towards its tips
  float lick = cloud(vec2(x * 8.0 + s * 3.0, y * 2.5 - uT * 0.95));
  float v = 1.0 - u + (lick - 0.55) * 1.9 * smoothstep(0.0, 0.6, u);
  float heat = smoothstep(0.0, 0.9, v) * smoothstep(0.0, 0.07, y + 0.02) * smoothstep(0.0, 0.03, d);
  // (darker veins in it, where the air comes through)
  heat *= mix(0.62, 1.0, smoothstep(0.3, 0.62, cloud(vec2(x * 13.0 + s, y * 3.4 - uT * 1.15))));
  // as the screen shows it: a deep red at its edges and tips, through orange, to a warm yellow deep in it
  vec3 col = mix(vec3(0.5, 0.06, 0.015), vec3(0.9, 0.27, 0.045), smoothstep(0.03, 0.4, heat));
  col = mix(col, vec3(1.0, 0.56, 0.14), smoothstep(0.36, 0.74, heat));
  col = mix(col, vec3(1.0, 0.82, 0.46), smoothstep(0.74, 1.0, heat) * 0.85);
  // (its foot thin, as a flame's is: the light is in its body)
  float a = smoothstep(0.0, 0.7, heat) * mix(0.2, 0.62, smoothstep(0.02, 0.28, y));
  vec3 light = col * a;
  // the air lit round it, once, on the nearest sheet; a grain under what the screen can show, so it never bands
  if (vOwn.z > 0.5) {
    vec2 q = (vec2(d, y) - vec2(0.16, 0.36 * g + 0.05)) / vec2(0.36, 0.4 * g + 0.08);
    float rim = smoothstep(0.0, 0.3, ${f(FIRE.out)} - d) * smoothstep(0.0, 0.3, ${f(FIRE.high)} - y);
    light += vec3(0.9, 0.26, 0.07) * 0.15 * g * exp(-dot(q, q)) * rim * (1.0 + 0.07 * sin(uT * 1.7));
    light += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  }
  light = max(light, 0.0);
  if (light.r < 0.002) discard;
  // (light laid over what is behind it, the thick of the flame hiding a little of it)
  gl_FragColor = vec4(light, a * 0.94);
}`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    })
    return { g, m }
  }, [drive])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  return <mesh geometry={s.g} material={s.m} frustumCulled={false} renderOrder={2} />
}

/** the short: how long from one to the next (s). Under once a second: a soft crackle, never a flicker */
const SHORT_EVERY = 1.9
const SHORT = `
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }`
/** a fine bright thread between the wire's ends, a new one each time, that comes up and dies away with a small glow */
const SHORT_DRAW = `
  vec2 p = (vP - vec2(${f(BREAK[0])}, ${f(BREAK[1])})) / vec2(${f(APART / 2)}, 1.0);
  float n = floor(uT / ${f(SHORT_EVERY)});
  float at = fract(uT / ${f(SHORT_EVERY)});
  float lit = smoothstep(0.0, 0.07, at) * (1.0 - smoothstep(0.1, 0.5, at)) * mix(0.6, 1.0, hash(n)) * smoothstep(0.02, 0.12, uK);
  float env = 1.0 - p.x * p.x;
  float seg = (p.x * 0.5 + 0.5) * 6.0;
  float j = mix(hash(floor(seg) + n * 3.7), hash(floor(seg) + 1.0 + n * 3.7), smoothstep(0.0, 1.0, fract(seg))) - 0.5;
  float d = abs(p.y - j * 0.055 * env);
  float bolt = (1.0 - smoothstep(px * 0.5, px * 1.5, d)) * step(abs(p.x), 1.0);
  float r = length(vP - vec2(${f(BREAK[0])}, ${f(BREAK[1])}));
  a = lit * max(bolt, 0.3 * exp(-r * r / 0.006));
  col = mix(uSpark, vec3(1.0), bolt * 0.6);`

/** a few embers, carried up slowly off the fire and gone before its top */
function Embers({ drive }: { drive: Drive }) {
  const s = useMemo(() => {
    const n = 14
    const seed = new Float32Array(n * 3).map((_, i) => {
      const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453
      return v - Math.floor(v)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
    const m = new THREE.ShaderMaterial({
      uniforms: { ...drive, uColor: { value: new THREE.Color('#ff9d4a') } },
      vertexShader: `attribute vec3 aSeed; uniform float uT; uniform float uK; varying float vA;
void main() {
  float round_ = uT * mix(0.16, 0.26, aSeed.x) + aSeed.y;
  float n = floor(round_);
  float p = fract(round_);
  float a = fract(sin((aSeed.z + n) * 78.233) * 43758.5453);
  float rise = 1.0 - (1.0 - p) * (1.0 - p);
  float off = mix(0.5, 0.1, a) * (1.0 - 0.55 * rise) + 0.035 * sin(uT * 1.1 + aSeed.x * 6.28 + p * 5.0);
  vec3 at = vec3(${f(OUT - FLUTE.depth)} - max(0.02, off), 0.12 + rise * mix(0.55, 1.15, aSeed.z), mix(-0.2, ${f(FRONT)}, aSeed.x));
  vA = smoothstep(0.0, 0.12, p) * (1.0 - smoothstep(0.45, 1.0, p)) * smoothstep(0.7, 0.95, uK) * 0.85;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
  gl_PointSize = mix(2.6, 1.3, p) * ${f(Math.min(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1))};
}`,
      fragmentShader: `uniform vec3 uColor; varying float vA;
void main() {
  float a = vA * (1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5)));
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`,
      transparent: true,
      depthWrite: false,
    })
    return { g, m }
  }, [drive])
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  return <points geometry={s.g} material={s.m} frustumCulled={false} renderOrder={5} />
}

/** how brightly the fire lights what is round it: as it grows, and a slow small stir in it */
const glowing = (drive: Drive) => {
  const t = drive.uT.value
  return 0.42 * smooth(0.24, 0.88, drive.uK.value) * (1 + 0.07 * Math.sin(t * 1.7) + 0.04 * Math.sin(t * 2.9 + 1))
}

/** the fire's light on the floor under it (on the wall and the wire: `FIRELIGHT`) */
function FloorGlow({ drive }: { drive: Drive }) {
  const s = useMemo(
    () => ({
      g: new THREE.PlaneGeometry(2.6, 1.8).rotateX(-Math.PI / 2).translate(OUT - 0.32, 0.002, 0.12),
      m: new THREE.ShaderMaterial({
        uniforms: { ...drive },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uT; uniform float uK; varying vec2 vP;
void main() {
  vec2 q = (vP - vec2(${f(OUT - 0.3)}, 0.12)) / vec2(0.52, 0.4);
  float a = 0.24 * smoothstep(0.24, 0.88, uK) * exp(-dot(q, q)) * (1.0 + 0.07 * sin(uT * 1.7));
  if (a < 0.003) discard;
  gl_FragColor = vec4(vec3(0.95, 0.24, 0.05), a);
  #include <colorspace_fragment>
}`,
        transparent: true,
        depthWrite: false,
      }),
    }),
    [drive],
  )
  useEffect(() => () => Object.values(s).forEach((x) => x.dispose()), [s])
  return <mesh geometry={s.g} material={s.m} renderOrder={1} />
}

/** the wire, from the left along the floor to a socket on the wall's outer face, broken on its way: its sheath singed at the break, its cores bare */
function Wire({ drive, heat }: { drive: Drive; heat: Heat }) {
  const s = useMemo(() => {
    const z = FRONT
    const [bx, by] = BREAK
    const v = (x: number, y: number, dz = 0) => new THREE.Vector3(x, y, z + dz)
    const live = new THREE.CatmullRomCurve3([v(-2.6, 0.03, 0.34), v(-2.1, 0.018, 0.12), v(-1.65, 0.018, -0.02), v(-1.25, 0.018, 0.02), v(-0.92, 0.024, 0.01), v(bx - APART / 2 - 0.05, by - 0.018)])
    const dead = new THREE.CatmullRomCurve3([v(bx + APART / 2 + 0.05, by - 0.02), v(-0.45, 0.032), v(-0.36, 0.045), v(-0.3, 0.17), v(OUT - 0.078, 0.29)])
    const r = 0.0145
    /**
     * Every part of it is one kind of material, told apart by numbers alone, so the graphics chip makes one program for
     * them all (a program each held the loading screen most of a second longer). `singe`: how far along it is singed, and
     * from which end (`end`: 1 its far one); `runs`: the current shown running along it.
     */
    const part = (q: THREE.MeshStandardMaterialParameters, { singe = 0, end = 0, runs = 0 } = {}) => {
      const m = new THREE.MeshStandardMaterial({ roughness: 0.6, ...q })
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, drive, { uGlow: heat.uGlow, uWire: { value: new THREE.Vector3(singe, end, runs) } })
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlong; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = uv.x; vAt = position;')
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vAlong; varying vec3 vAt; uniform float uT; uniform float uGlow; uniform vec3 uWire;' + FIRELIGHT)
          .replace('#include <color_fragment>', '#include <color_fragment>\nif (uWire.x > 0.0) diffuseColor.rgb *= mix(0.1, 1.0, smoothstep(0.0, uWire.x, mix(vAlong, 1.0 - vAlong, uWire.y)));')
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
        float dRun = fract(uT / ${f(SHORT_EVERY * 2)}) * 1.5 - vAlong;
        totalEmissiveRadiance += uWire.z * vec3(1.0, 0.68, 0.14) * 0.3 * smoothstep(-0.05, 0.0, dRun) * (1.0 - smoothstep(0.0, 0.34, dRun));
        totalEmissiveRadiance += diffuseColor.rgb * fireLight(vAt, normal, uGlow);`,
          )
      }
      m.customProgramCacheKey = () => 'comfort-wire'
      return m
    }
    // out of the sheath at each end: its two cores, coloured, then their bare copper, splayed
    const cores: [THREE.BufferGeometry, number][] = []
    const copper: THREE.BufferGeometry[] = []
    for (const side of [-1, 1])
      [-1, 1].forEach((k, i) => {
        const x = bx + side * (APART / 2 + 0.052)
        const mid = v(x - side * 0.03, by - 0.012 + k * 0.011, k * 0.004)
        cores.push([new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v(x, by - 0.019, k * 0.004), v(x - side * 0.014, by - 0.018 + k * 0.006, k * 0.004), mid), 8, 0.0058, 10), i])
        for (const a of [-0.6, 0, 0.6]) copper.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(mid, v(x - side * 0.04, by - 0.006 + k * 0.013), v(x - side * 0.052, by + k * 0.016 + a * 0.012, a * 0.012)), 6, 0.0016, 5))
      })
    // the socket: a rounded box, its lid a hair proud, and the gland the wire goes in by
    const [cy, bw] = [0.36, 0.15]
    return {
      live: new THREE.TubeGeometry(live, 140, r, 16),
      dead: new THREE.TubeGeometry(dead, 60, r, 16),
      socket: [new RoundedBoxGeometry(0.052, bw, bw, 5, 0.014).translate(OUT - FLUTE.depth - 0.026, cy, z - 0.03), new RoundedBoxGeometry(0.02, bw - 0.012, bw - 0.012, 5, 0.008).translate(OUT - FLUTE.depth - 0.058, cy, z - 0.03)],
      gland: new THREE.CylinderGeometry(0.021, 0.021, 0.034, 20).rotateZ(0.5).translate(OUT - 0.082, 0.288, z),
      cores,
      copper,
      sheathIn: part({ color: '#74787c' }, { singe: 0.07, end: 1, runs: 1 }),
      sheathOut: part({ color: '#74787c' }, { singe: 0.2 }),
      white: part({ color: '#63676b', roughness: 0.5 }),
      dark: part({ color: '#4a4d50' }),
      insulation: [part({ color: '#7b4526' }), part({ color: '#2f5f95' })],
      metal: part({ color: '#d98a50', roughness: 0.32, metalness: 0.6 }),
    }
  }, [drive, heat])
  useEffect(
    () => () => {
      const { cores, copper, socket, insulation, ...one } = s
      ;[...cores.map(([g]) => g), ...copper, ...socket, ...insulation, ...Object.values(one)].forEach((x) => x.dispose())
    },
    [s],
  )
  return (
    <>
      <mesh geometry={s.live} material={s.sheathIn} castShadow />
      <mesh geometry={s.dead} material={s.sheathOut} castShadow />
      {s.socket.map((g, i) => (
        <mesh key={i} geometry={g} material={s.white} castShadow receiveShadow />
      ))}
      <mesh geometry={s.gland} material={s.dark} castShadow />
      {s.cores.map(([g, i], k) => (
        <mesh key={k} geometry={g} material={s.insulation[i]} />
      ))}
      {s.copper.map((g, i) => (
        <mesh key={i} geometry={g} material={s.metal} />
      ))}
    </>
  )
}

function Fire({ drive, heat, bus }: { drive: Drive; heat: Heat; bus: LabelBus }) {
  return (
    <>
      <FloorGlow drive={drive} />
      <Wire drive={drive} heat={heat} />
      <Flames drive={drive} />
      <Sheet drive={drive} z={FRONT + 0.004} box={[BREAK[0] - 0.3, BREAK[0] + 0.3, -0.05, BREAK[1] + 0.3]} head={SHORT} draw={SHORT_DRAW} colors={{ uSpark: '#ffdf9a' }} />
      <Embers drive={drive} />
      <Marks bus={bus} a={[BREAK[0] - APART / 2 - 0.05, BREAK[1] - 0.012, FRONT]} b={[OUT + F / 2, 1.02, CUT]} c={[IN, 0.66, 0]} />
    </>
  )
}

/* ---- load ---- */

/** the bracket: its plate on the inner face, its arm out into the room, both cut where the wall is; its two bolts */
const PLATE = { t: 0.026, y0: 0.7, y1: 1.27, z: 0.17 }
const ARM = { y: 1.165, t: 0.03, out: 0.62 }
const BOLTS = [1.215, 0.79]
const HANG = { x: IN + 0.44, r: 0.135, h: 0.34, drop: 0.13 }
const FOOT = ARM.y - ARM.t - HANG.drop - HANG.h
const PULL: Stroke[] = (() => {
  const line: V2[] = Array.from({ length: 24 }, (_, i) => [HANG.x, FOOT - 0.05 - (i / 23) * (FOOT - 0.12)])
  return [
    { at: line, seed: 0 },
    { at: head(line, 0.94, 0.06), seed: 0, mark: true },
  ]
})()
function Load({ drive, bus }: { drive: Drive; bus: LabelBus }) {
  const s = useMemo(() => {
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...p })
    const { r, h } = HANG
    const c = 0.012
    const at = (x: number, y: number) => new THREE.Vector2(x, y)
    const z0 = CUT - PLATE.z
    // the brace under the arm: a flat bar from the plate's foot to the arm's end
    const [bx, by] = [ARM.out - 0.12, ARM.y - PLATE.y0 - 0.06]
    const brace = new THREE.BoxGeometry(Math.hypot(bx, by), 0.03, 0.036).rotateZ(Math.atan2(by, bx)).translate(IN + PLATE.t + bx / 2, PLATE.y0 + 0.06 + by / 2, z0 + PLATE.z / 2)
    /** a ferrule in the skin, cut through: the sleeve's two walls and its end; and its bolt, the head outside */
    const deep = F - 0.006
    const sleeve = BOLTS.flatMap((y) => [
      slab(IN - deep, IN, y + 0.017, y + 0.03, CUT - 0.03, CUT + 0.003),
      slab(IN - deep, IN, y - 0.03, y - 0.017, CUT - 0.03, CUT + 0.003),
      slab(IN - deep, IN - deep + 0.01, y - 0.03, y + 0.03, CUT - 0.03, CUT + 0.003),
    ])
    const bolt = BOLTS.flatMap((y) => [
      slab(IN - deep + 0.01, IN + PLATE.t, y - 0.016, y + 0.016, CUT - 0.016, CUT + 0.0035),
      new THREE.CylinderGeometry(0.038, 0.038, 0.026, 6).rotateZ(Math.PI / 2).translate(IN + PLATE.t + 0.013, y, CUT - 0.02),
    ])
    return {
      steelwork: [slab(IN, IN + PLATE.t, PLATE.y0, PLATE.y1, z0, CUT), slab(IN + PLATE.t, IN + ARM.out, ARM.y - ARM.t, ARM.y, z0, CUT), brace],
      sleeve,
      bolt,
      cable: new THREE.CylinderGeometry(0.0075, 0.0075, HANG.drop + ARM.t, 14).translate(0, -(HANG.drop + ARM.t) / 2 + ARM.t, 0),
      weight: new THREE.LatheGeometry([at(0, -h), at(r - c, -h), at(r, -h + c), at(r, -c), at(r - c, 0), at(0, 0)], 72).translate(0, -HANG.drop, 0),
      steel: std('#aab0b5', { metalness: 0.45, roughness: 0.38 }),
      bright: std('#e6e9eb', { metalness: 0.35, roughness: 0.32 }),
      yellow: std('#fdd001', { roughness: 0.55 }),
    }
  }, [])
  useEffect(() => () => Object.values(s).flat().forEach((x) => x.dispose()), [s])
  const steel = useRef<THREE.Group>(null)
  const bolts = useRef<THREE.Group>(null)
  const hung = useRef<THREE.Group>(null)
  useFrame(() => {
    const k = drive.uK.value
    // the bracket comes to the wall, its bolts home after it, into the ferrules cast there; then the weight is lifted from the floor onto it
    steel.current?.position.setX(0.34 * (1 - smooth(0.04, 0.3, k)))
    bolts.current?.position.setX(0.5 * (1 - smooth(0.1, 0.42, k)))
    const on = smooth(0.4, 0.72, k)
    const settle = smooth(0.72, 0.8, k)
    hung.current?.position.set(HANG.x, HANG.drop + HANG.h + (ARM.y - ARM.t - HANG.drop - HANG.h) * on + 0.02 * smooth(0, 0.3, on) * (1 - settle), CUT - PLATE.z / 2)
    // (it hangs; the least swing, and nothing gives)
    hung.current?.rotation.set(0.012 * Math.sin(drive.uT.value * 1.3) * settle, 0, 0)
  }, -1)
  return (
    <>
      <group ref={steel}>
        {s.steelwork.map((x, i) => (
          <mesh key={i} geometry={x} material={s.steel} castShadow receiveShadow />
        ))}
      </group>
      {s.sleeve.map((x, i) => (
        <mesh key={i} geometry={x} material={s.yellow} />
      ))}
      <group ref={bolts}>
        {s.bolt.map((x, i) => (
          <mesh key={i} geometry={x} material={s.bright} castShadow />
        ))}
      </group>
      <group ref={hung}>
        <mesh geometry={s.cable} material={s.bright} />
        <mesh geometry={s.weight} material={s.yellow} castShadow receiveShadow />
      </group>
      {/* the pull of it: one fine arrow, down */}
      <Strokes drive={drive} lines={PULL} z={CUT - PLATE.z / 2} color="#ffffff" pace={0.3} base={0.5} from={0.74} to={0.96} />
      {/* and the concrete taking it: fine rings going out from each ferrule through the skin */}
      <Sheet
        drive={drive}
        z={CUT + 0.0026}
        box={[OUT, IN, 0, H]}
        draw={
          BOLTS.map(
            (y) => `
  {
    float r = length(vP - vec2(${f(IN - F / 2)}, ${f(y)}));
    float w = abs(fract((r - uT * 0.04) / 0.062) - 0.5) * 0.062;
    float ring = 1.0 - smoothstep(px * 0.6, px * 1.8, w);
    a = max(a, ring * smoothstep(0.045, 0.06, r) * (1.0 - smoothstep(0.08, 0.21, r)));
  }`,
          ).join('') + '\n  col = uRing;\n  a *= 0.8 * smoothstep(0.74, 0.95, uK);'
        }
        colors={{ uRing: '#d98a00' }}
      />
      <Marks bus={bus} a={[IN + ARM.out - 0.05, ARM.y, CUT]} b={[IN - F / 2, BOLTS[1], CUT]} />
    </>
  )
}

function Marks({ bus, a, b = [0, 0.3, CUT], c = [0.72, 0.98, 0.1] }: { bus: LabelBus; a: V3; b?: V3; c?: V3 }) {
  return (
    <>
      <Anchor bus={bus} id="c-a" position={a} />
      <Anchor bus={bus} id="c-b" position={b} />
      <Anchor bus={bus} id="c-c" position={c} />
    </>
  )
}

/* ---- the studio ---- */

const DEG = Math.PI / 180
/** the shape of a black box on a wide screen; a narrower box stands the camera further off */
const ASPECT = 1.25
/** the view each opens on, the wall a solid thing standing in the room; and the one it comes round to: its cut edge */
const OPEN: Shot = { target: [-0.05, 0.74, 0], dist: 7, azim: 47, elev: 13 }
const SECTION: Shot = { target: [0, 0.72, 0.1], dist: 5.9, azim: 17, elev: 7 }
const VIEWS: Record<Comfort, [Shot, Shot]> = {
  thermal: [OPEN, SECTION],
  sound: [{ ...OPEN, target: [-0.4, 0.74, 0] }, { ...SECTION, target: [-0.3, 0.72, 0.1] }],
  fire: [
    { ...OPEN, target: [-0.45, 0.66, 0], azim: 10, elev: 11, dist: 6.6 },
    { ...SECTION, target: [-0.3, 0.72, 0.1], azim: 21, dist: 5.7 },
  ],
  load: [{ ...OPEN, target: [0.25, 0.74, 0], azim: 38 }, { ...SECTION, target: [0.22, 0.74, 0.1], azim: 24, dist: 5.4 }],
}
/** where each stands still, under reduced motion (s) */
const STILL: Record<Comfort, number> = { thermal: 1.2, sound: 1, fire: 3.05, load: 1 }
/** how warm the outer face comes to be, and how far in it reaches (m) */
const WARMTH: Record<Comfort, [number, number]> = { thermal: [0.16, 0.04], sound: [0, 0.05], fire: [1, 0.034], load: [0, 0.05] }
/** when the words on the drawing come in (of the scene's scroll) */
const NAMED = 0.62

export function ComfortScene({ kind, t, live, bus, compact, children }: { kind: Comfort; t: Progress; live: { current: boolean }; bus: LabelBus; compact: boolean; children?: ReactNode }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const drive = useMemo<Drive>(() => ({ uT: { value: reduced ? STILL[kind] : 0 }, uK: { value: 0 }, uPx: { value: 0.003 } }), [kind, reduced])
  const heat = useMemo<Heat>(() => ({ uHeat: { value: 0 }, uTime: drive.uT, uReach: { value: WARMTH[kind][1] }, uFire: { value: kind === 'fire' ? 1 : 0 }, uGlow: { value: 0 } }), [kind, drive])
  const focus = useRef(new THREE.Vector3())
  const reach = useRef(2)
  const catcher = useMemo(() => new THREE.ShadowMaterial({ color: '#000000', transparent: true, opacity: 0.42, depthWrite: false }), [])
  useEffect(() => () => catcher.dispose(), [catcher])
  useEffect(() => {
    const f = () => invalidate()
    t.listeners.add(f)
    return () => void t.listeners.delete(f)
  }, [t, invalidate])

  useFrame((_, delta) => {
    const k = t.value
    const run = !reduced && live.current
    if (run) drive.uT.value += Math.min(delta, 1 / 20)
    drive.uK.value = k
    heat.uHeat.value = WARMTH[kind][0] * (kind === 'fire' ? smooth(0.35, 0.95, k) : smooth(0.05, 0.5, k))
    if (kind === 'fire') heat.uGlow.value = glowing(drive)
    const [open, close] = VIEWS[kind]
    const s = mixShot(open, close, smooth(0.04, 0.74, k))
    const pull = Math.max(1, ASPECT / (size.width / Math.max(1, size.height)))
    const az = (s.azim + (run ? 0.8 * Math.sin((performance.now() / 1000) * ((Math.PI * 2) / 13)) : 0)) * DEG
    const el = s.elev * DEG
    const d = s.dist * pull
    const [tx, ty, tz] = s.target
    camera.position.set(tx + d * Math.cos(el) * Math.sin(az), ty + d * Math.sin(el), tz + d * Math.cos(el) * Math.cos(az))
    camera.lookAt(tx, ty, tz)
    camera.fov = 26
    camera.zoom = 1
    camera.clearViewOffset()
    camera.updateProjectionMatrix()
    drive.uPx.value = (2 * d * Math.tan(13 * DEG)) / Math.max(1, size.height)
    focus.current.set(tx, ty, tz)
    // the words come in once the point is made
    for (const id of ['a', 'b', 'c']) {
      if (k > NAMED) bus.shown.add(id)
      else bus.shown.delete(id)
    }
    if (run) invalidate()
  }, -2)

  return (
    <>
      <StudioFog color="#080808" near={7} far={18} follow />
      <Sun focus={focus} reach={reach} offset={[4, 9, 7]} intensity={2.7} />
      <Wall heat={heat} />
      {kind === 'thermal' && <Thermal drive={drive} bus={bus} />}
      {kind === 'sound' && <Sound drive={drive} bus={bus} />}
      {kind === 'fire' && <Fire drive={drive} heat={heat} bus={bus} />}
      {kind === 'load' && <Load drive={drive} bus={bus} />}
      {children}
      {!compact && <gridHelper args={[14, 56, '#2e2e2e', '#232323']} position={[0, -0.002, 0]} />}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={catcher} receiveShadow>
        <planeGeometry args={[14, 14]} />
      </mesh>
    </>
  )
}
