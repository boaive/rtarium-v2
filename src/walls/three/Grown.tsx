import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

/**
 * The approach's building growing out of one panel. Every part of it is a box between two corners with a moment of its
 * own on the growth's clock (0..1) and a way of coming in; `Grown` draws a set of them in one call and moves them there.
 *
 *   fold    a wall's panel: it rises as it swings out about the edge it shares with the panel before it, and closes flat
 *           against it, as a page opened, so the wall unrolls from the first panel round the building
 *   rise    from its foot up (a column, a joint, a dock's shelter)
 *   run     along its length from one end (a purlin, a coping, a roof)
 *   seam    the line two panels are stitched along: it runs up the joint as they meet, then draws in to nothing
 */

export type V3 = [number, number, number]
export interface Solid {
  a: V3
  b: V3
}
export interface Move {
  t0: number
  t1: number
  way: 'fold' | 'rise' | 'run' | 'seam'
  /** fold: the shared edge (x, z), and which way it turns (±1); run: the end it starts from, and along which axis */
  pivot?: [number, number]
  turn?: number
  axis?: 'x' | 'z'
  from?: number
}
/** told where the growth's clock has got to (`at`: where it is); each set moves its own parts */
export interface Growers {
  at: number
  moves: Set<(g: number) => void>
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
/** how far a panel is swung open as it starts (rad) */
const OPEN = 1.75

/** a panel's fold at u (0..1): how much of its height is up, and how far it is still swung open */
export function foldAt(u: number) {
  return { up: easeInOut(clamp01(u / 0.62)), swing: OPEN * (1 - easeOut(clamp01((u - 0.12) / 0.88))) }
}

const mx = new THREE.Matrix4()
const rot = new THREE.Matrix4()
const back = new THREE.Matrix4()
const q0 = new THREE.Quaternion()
const pos = new THREE.Vector3()
const scl = new THREE.Vector3()

function matrixAt({ a, b }: Solid, m: Move, g: number, out: THREE.Matrix4) {
  const u = clamp01((g - m.t0) / Math.max(1e-6, m.t1 - m.t0))
  const s: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const c: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  if (u <= 0) return out.makeScale(0, 0, 0)
  if (m.way === 'fold') {
    const { up, swing } = foldAt(u)
    const h = Math.max(1e-3, s[1] * up)
    out.compose(pos.set(c[0], a[1] + h / 2, c[2]), q0, scl.set(s[0], h, s[2]))
    if (swing > 1e-4 && m.pivot) {
      rot.makeRotationY(swing * (m.turn ?? 1))
      out.premultiply(back.makeTranslation(-m.pivot[0], 0, -m.pivot[1])).premultiply(rot).premultiply(mx.makeTranslation(m.pivot[0], 0, m.pivot[1]))
    }
    return out
  }
  if (m.way === 'seam') {
    const up = easeOut(clamp01(u / 0.5))
    const w = 1 - easeInOut(clamp01((u - 0.5) / 0.5))
    if (w <= 0.001) return out.makeScale(0, 0, 0)
    return out.compose(pos.set(c[0], a[1] + (s[1] * up) / 2, c[2]), q0, scl.set(s[0] * w, Math.max(1e-3, s[1] * up), s[2] * w))
  }
  const e = easeInOut(u)
  if (m.way === 'run') {
    const k = m.axis === 'z' ? 2 : 0
    const from = m.from ?? a[k]
    const lo = from + (a[k] - from) * e
    const hi = from + (b[k] - from) * e
    const cc: V3 = [...c]
    const ss: V3 = [...s]
    cc[k] = (lo + hi) / 2
    ss[k] = Math.max(1e-4, hi - lo)
    return out.compose(pos.set(...cc), q0, scl.set(...ss))
  }
  const h = Math.max(1e-3, s[1] * e)
  return out.compose(pos.set(c[0], a[1] + h / 2, c[2]), q0, scl.set(s[0], h, s[2]))
}

/** a set of parts in one draw, moved by the growth's clock; `homed`: with what the concrete's finish reads (wallSkin) */
export function Grown({ list, moves, material, growers, cast = true, receive = true, homed = false }: { list: Solid[]; moves: Move[]; material: THREE.Material; growers: Growers; cast?: boolean; receive?: boolean; homed?: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1)
    if (homed) {
      const home = new Float32Array(list.length * 3)
      const size = new Float32Array(list.length * 3)
      list.forEach(({ a, b }, i) => {
        for (let k = 0; k < 3; k++) {
          home[i * 3 + k] = (a[k] + b[k]) / 2
          size[i * 3 + k] = b[k] - a[k]
        }
      })
      g.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 3))
      g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3))
    }
    return g
  }, [list, homed])
  useEffect(() => () => geo.dispose(), [geo])
  useEffect(() => {
    const m = new THREE.Matrix4()
    /** the last clock each part was placed at its end for: a part in its place is not placed again */
    let last = -1
    const place = (g: number) => {
      const el = mesh.current
      if (!el) return
      let any = false
      list.forEach((s, i) => {
        const { t0, t1 } = moves[i]
        if (last >= 0 && ((last >= t1 && g >= t1) || (last <= t0 && g <= t0))) return
        el.setMatrixAt(i, matrixAt(s, moves[i], g, m))
        any = true
      })
      last = g
      if (any) el.instanceMatrix.needsUpdate = true
    }
    growers.moves.add(place)
    place(growers.at)
    return () => void growers.moves.delete(place)
  }, [list, moves, growers])
  return <instancedMesh ref={mesh} args={[geo, material, list.length]} castShadow={cast} receiveShadow={receive} frustumCulled={false} />
}
