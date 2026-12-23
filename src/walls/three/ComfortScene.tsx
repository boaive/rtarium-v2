import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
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
 *   thermal   thin warm lines drift up to the outer face, turn up it and fade; on the other side cool ones go round the
 *             room and stay in it. Nothing crosses the wall
 *   sound     a speaker at the left; fine waves leave it, reach the wall and are sent back, faint; past it, a trace
 *   fire      an electric wire with a break in it: it shorts, sparks, and the fire starts there and climbs the outer face,
 *             which glows; the insulation behind it stays cream, the room's face as it was
 *   load      a steel bracket is bolted into the ferrules cast in the inner skin, and a weight is hung on it
 *
 * The wall is drawn much thicker than it is, so its layers read. The lines move in time too, slowly, while the scene is on
 * screen; under reduced motion they stand at a moment that tells it. What is drawn is how the wall works, not a
 * measurement: the figures beside it are the data sheet's.
 */

/** the piece: its thickness (drawn), its skins', its height and its depth away from the cut */
const T = 0.36
const F = 0.062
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
}
/** a material of the wall's that glows where it is hot: hottest at the outer face, dying away through its thickness */
function warmed<M extends THREE.MeshStandardMaterial>(m: M, heat: Heat): M {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, heat)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHot;').replace('#include <project_vertex>', '#include <project_vertex>\nvHot = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHot;\nuniform float uHeat; uniform float uTime; uniform float uReach;').replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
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

/** outside: each line comes in level, a little wave in it, and turns up the outer face */
const HEAT: Stroke[] = (() => {
  const n = 7
  const out: Stroke[] = []
  for (let i = 0; i < n; i++) {
    const y = 0.14 + (i * 1.08) / (n - 1)
    const x = OUT - 0.055 - 0.02 * i
    const line = curve([
      [-1.95, y - 0.02],
      [-1.5, y + 0.025],
      [-1.05, y - 0.025],
      [-0.66, y + 0.01],
      [x - 0.1, y + 0.025],
      [x - 0.012, y + 0.1],
      [x, y + 0.24],
      [x, y + 0.36],
    ])
    const seed = (i * 0.618) % 1
    out.push({ at: line, seed })
    if (i % 2) out.push({ at: head(line, 0.56, 0.05), seed, mark: true })
  }
  return out
})()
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

function Thermal({ drive, bus }: { drive: Drive; bus: LabelBus }) {
  return (
    <>
      <Strokes drive={drive} lines={HEAT} z={CUT * 0.5} color={WARM} sway={0.022} pace={0.15} from={-0.2} to={0.3} />
      <Strokes drive={drive} lines={COLD} z={CUT * 0.5} color={COOL} sway={0.012} pace={0.1} from={0.25} to={0.85} />
      <Marks bus={bus} a={[-1.05, 1.22, CUT * 0.5]} b={[0, 0.3, CUT]} c={[0.95, MID + 0.56, CUT * 0.5]} />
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
function Sound({ drive, bus }: { drive: Drive; bus: LabelBus }) {
  const g = useMemo(() => {
    // the speaker as its symbol is drawn everywhere: a box and a horn
    const s = new THREE.Shape()
    const [a, b, c, d] = [0.1, 0.27, 0.13, 0.2]
    s.moveTo(-c - 0.07, -a)
    s.lineTo(-0.01, -a)
    s.lineTo(d - 0.01, -b)
    s.lineTo(d - 0.01, b)
    s.lineTo(-0.01, a)
    s.lineTo(-c - 0.07, a)
    s.closePath()
    const body = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.018, bevelOffset: -0.004, bevelSegments: 5, curveSegments: 4 })
    return body.translate(MOUTH - d - 0.05, MID, CUT * 0.5 - 0.05)
  }, [])
  const m = useMemo(() => new THREE.MeshStandardMaterial({ color: '#e9e7e1', roughness: 0.6 }), [])
  useEffect(() => () => void (g.dispose(), m.dispose()), [g, m])
  const colors = { uWave: COOL }
  return (
    <>
      <mesh geometry={g} material={m} castShadow receiveShadow />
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
      <Marks bus={bus} a={[MOUTH - 0.12, MID + 0.27, CUT * 0.5]} b={[0, 0.3, CUT]} c={[0.6, MID, CUT * 0.5]} />
    </>
  )
}

/* ---- fire ---- */

/** the break in the wire: its middle, and how far apart its two ends are */
const BREAK: V2 = [-0.62, 0.17]
const APART = 0.13
/** three tongues, each a drop drawn up to a point and swaying, the tallest against the wall: [off the wall, half its width, height] */
const TONGUES = [
  [0.17, 0.2, 1.24],
  [0.4, 0.17, 0.84],
  [0.6, 0.11, 0.46],
]
const FLAME_HEAD = `
float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
/** how far inside a tongue a point is; k: how much of its size (the tones, one in another); g: how far it has grown */
float tongue(float d, float y, float t, float at, float wide, float tall, float k, float own, float g) {
  float u = y / (tall * g * (0.94 + 0.06 * sin(t * 2.1 + own * 1.9)) * mix(0.42, 1.0, k));
  if (u < 0.0 || u > 1.0) return -0.25;
  float grown = mix(0.3, 1.0, g);
  float mid = mix(${f(OUT - BREAK[0])}, at, smoothstep(0.1, 0.9, g));
  float bend = grown * (0.075 * u * sin(u * 4.4 - t * 2.4 + own * 2.3) - 0.10 * at * u);
  float drop = 1.62 * pow(u, 0.42) * pow(1.0 - u, 0.86);
  return grown * wide * mix(0.36, 1.0, k) * drop - abs(d - mid * mix(0.94, 1.0, k) - bend);
}
float flame(float d, float y, float t, float k, float g) {
  float f = -0.25;
  ${TONGUES.map(([at, wide, tall], i) => `f = max(f, tongue(d, y, t, ${f(at)}, ${f(wide)}, ${f(tall)}, k, ${f(i)}, g));`).join('\n  ')}
  return f;
}
float rim(float v, float px) { return 1.0 - smoothstep(px * 0.8, px * 2.2, abs(v)); }`
const FLAME = `
  float d = ${f(OUT - 0.012)} - vP.x;
  float y = vP.y - ${f(BREAK[1] - 0.05)};
  float g = smoothstep(0.24, 0.86, uK);
  if (g > 0.01) {
    float f0 = flame(d, y, uT, 1.0, g);
    float f1 = flame(d, y - 0.012, uT, 0.6, g);
    float f2 = flame(d, y - 0.024, uT, 0.24, g);
    float s0 = smoothstep(0.0, 0.09, f0);
    float s1 = smoothstep(0.0, 0.07, f1);
    float s2 = smoothstep(-px, 0.03, f2);
    // soft within, a fine line round each tone
    col = mix(mix(uRed, uOrange, max(s1, rim(f1, px))), uYellow, max(s2, rim(f2, px)));
    a = max(max(0.5 * s0, 0.74 * s1), 0.95 * s2);
    a = max(a, max(0.85 * rim(f0, px), max(0.8 * rim(f1, px), rim(f2, px))));
    vec2 q = (vec2(d, y) - vec2(0.26, 0.42 * g)) / vec2(0.5, 0.55 * g + 0.05);
    float glow = 0.2 * g * exp(-dot(q, q));
    col = mix(uRed, col, clamp(a * 4.0, 0.0, 1.0));
    a = max(a * smoothstep(0.0, 0.05, y), glow);
  }`
/** the short: a thin bright line jumping between the wire's ends, a new one many times a second, and gone between */
const SHORT = `
  vec2 p = (vP - vec2(${f(BREAK[0])}, ${f(BREAK[1])})) / vec2(${f(APART / 2)}, 1.0);
  float step_ = floor(uT * 13.0);
  float lit = step(0.34, hash(step_)) * mix(1.0, 0.75, smoothstep(0.5, 1.0, uK));
  float env = 1.0 - p.x * p.x;
  float seg = (p.x * 0.5 + 0.5) * 5.0;
  float bolt = 0.0;
  for (int i = 0; i < 2; i++) {
    float o = float(i) * 17.0 + step_;
    float j = mix(hash(floor(seg) + o * 3.7), hash(floor(seg) + 1.0 + o * 3.7), fract(seg)) - 0.5;
    float d = abs(p.y - j * 0.11 * env);
    bolt = max(bolt, (1.0 - smoothstep(px * 0.8, px * 2.0, d)) + 0.4 * exp(-d / 0.012));
  }
  float inside = step(abs(p.x), 1.0);
  float r = length((vP - vec2(${f(BREAK[0])}, ${f(BREAK[1])})) / vec2(1.0, 0.9));
  a = lit * max(bolt * inside, 0.42 * exp(-r * r / 0.012));
  col = mix(uSpark, vec3(1.0), clamp(bolt * inside, 0.0, 1.0) * 0.7);`

/** sparks thrown from the break, each a small arc down to the floor */
function Sparks({ drive }: { drive: Drive }) {
  const s = useMemo(() => {
    const n = 34
    const seed = new Float32Array(n * 3).map((_, i) => {
      const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453
      return v - Math.floor(v)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
    const m = new THREE.ShaderMaterial({
      uniforms: { ...drive, uColor: { value: new THREE.Color('#ffd56a') } },
      vertexShader: `attribute vec3 aSeed; uniform float uT; uniform float uPx; varying float vA;
void main() {
  float round_ = uT * mix(0.55, 0.95, aSeed.x) + aSeed.y;
  float n = floor(round_);
  float p = fract(round_);
  float a = fract(sin((aSeed.z + n) * 78.233) * 43758.5453);
  float dir = mix(0.35, 2.8, a);
  float speed = mix(0.35, 0.95, fract(a * 7.3));
  vec2 at = vec2(${f(BREAK[0])}, ${f(BREAK[1])}) + p * speed * vec2(cos(dir), 1.25 * sin(dir)) - vec2(0.0, 1.35 * p * p);
  at.y = max(at.y, 0.008);
  vA = (1.0 - smoothstep(0.35, 0.85, p)) * step(0.4, fract(a * 13.7));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at, ${f(CUT * 0.75)} + 0.3 * (aSeed.x - 0.5), 1.0);
  gl_PointSize = mix(3.4, 1.6, p) * ${f(Math.min(2, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1))};
}`,
      fragmentShader: `uniform vec3 uColor; varying float vA;
void main() {
  float a = vA * (1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5)));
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

/** the wire, from the left along the floor to a box on the wall's outer face, broken on its way; the current runs to the break */
function Wire({ drive }: { drive: Drive }) {
  const s = useMemo(() => {
    const z = CUT * 0.75
    const [bx, by] = BREAK
    const v = (x: number, y: number, dz = 0) => new THREE.Vector3(x, y, z + dz)
    const live = new THREE.CatmullRomCurve3([v(-2.5, 0.62, 0.1), v(-1.95, 0.3, 0.05), v(-1.5, 0.07), v(-1.12, 0.03), v(-0.86, 0.07), v(bx - APART / 2 - 0.035, by - 0.012)])
    const dead = new THREE.CatmullRomCurve3([v(bx + APART / 2 + 0.035, by - 0.016), v(-0.42, 0.13), v(-0.33, 0.2), v(OUT - 0.07, 0.3)])
    const r = 0.016
    const sheath = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.5 })
    sheath.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, drive)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAlong;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = uv.x;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlong; uniform float uT;').replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float dRun = fract(uT * 0.55) * 1.35 - vAlong;
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.16) * 0.95 * smoothstep(-0.02, 0.0, dRun) * (1.0 - smoothstep(0.0, 0.3, dRun));`,
      )
    }
    sheath.customProgramCacheKey = () => 'comfort-wire'
    // the bare copper at each end: a few strands, splayed
    const strands = [-1, 1].flatMap((side) =>
      [-0.5, 0, 0.5].map((a) => {
        const x = bx + side * (APART / 2 + 0.036)
        return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v(x, by - 0.014), v(x - side * 0.02, by - 0.012), v(x - side * 0.042, by + a * 0.05, a * 0.03)), 8, 0.0032, 6)
      }),
    )
    return {
      live: new THREE.TubeGeometry(live, 120, r, 14),
      dead: new THREE.TubeGeometry(dead, 40, r, 14),
      box: slab(OUT - 0.075, OUT, 0.24, 0.42, z - 0.07, z + 0.07),
      strands,
      sheath,
      plain: new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.5 }),
      grey: new THREE.MeshStandardMaterial({ color: '#8b8f94', roughness: 0.6 }),
      copper: new THREE.MeshStandardMaterial({ color: '#e08a4a', roughness: 0.35, metalness: 0.5, emissive: '#ff8a2a', emissiveIntensity: 0.5 }),
    }
  }, [drive])
  useEffect(() => () => Object.values(s).flat().forEach((x) => x.dispose()), [s])
  return (
    <>
      <mesh geometry={s.live} material={s.sheath} castShadow />
      <mesh geometry={s.dead} material={s.plain} castShadow />
      <mesh geometry={s.box} material={s.grey} castShadow receiveShadow />
      {s.strands.map((g, i) => (
        <mesh key={i} geometry={g} material={s.copper} />
      ))}
    </>
  )
}

function Fire({ drive, bus }: { drive: Drive; bus: LabelBus }) {
  return (
    <>
      <Wire drive={drive} />
      <Sheet drive={drive} z={CUT * 0.72} box={[-1.5, OUT - 0.012, 0, H + 0.2]} head={FLAME_HEAD} draw={FLAME} colors={{ uRed: '#f0532d', uOrange: '#ff9a3c', uYellow: '#ffe08a' }} />
      <Sheet drive={drive} z={CUT * 0.76} box={[BREAK[0] - 0.4, BREAK[0] + 0.4, -0.05, BREAK[1] + 0.4]} head={FLAME_HEAD} draw={SHORT} colors={{ uSpark: '#ffe7a0' }} />
      <Sparks drive={drive} />
      <Marks bus={bus} a={[BREAK[0] - APART / 2 - 0.05, BREAK[1] - 0.012, CUT * 0.75]} b={[OUT + F / 2, 1.02, CUT]} c={[IN, 0.66, 0]} />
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
const WARMTH: Record<Comfort, [number, number]> = { thermal: [0.16, 0.04], sound: [0, 0.05], fire: [0.95, 0.05], load: [0, 0.05] }
/** when the words on the drawing come in (of the scene's scroll) */
const NAMED = 0.62

export function ComfortScene({ kind, t, live, bus, compact, children }: { kind: Comfort; t: Progress; live: { current: boolean }; bus: LabelBus; compact: boolean; children?: ReactNode }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const drive = useMemo<Drive>(() => ({ uT: { value: reduced ? STILL[kind] : 0 }, uK: { value: 0 }, uPx: { value: 0.003 } }), [kind, reduced])
  const heat = useMemo<Heat>(() => ({ uHeat: { value: 0 }, uTime: drive.uT, uReach: { value: WARMTH[kind][1] } }), [kind, drive])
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
      {kind === 'fire' && <Fire drive={drive} bus={bus} />}
      {kind === 'load' && <Load drive={drive} bus={bus} />}
      {children}
      {!compact && <gridHelper args={[14, 56, '#2e2e2e', '#232323']} position={[0, -0.002, 0]} />}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={catcher} receiveShadow>
        <planeGeometry args={[14, 14]} />
      </mesh>
    </>
  )
}
