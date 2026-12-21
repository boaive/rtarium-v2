import * as THREE from 'three'
import { HUB, PANEL_W, T } from './buildings'
import type { Move, Solid, V3 } from './Grown'

/**
 * What makes the approach's logistics hub a building on its ground: the metal along its parapet and its foot, canopies,
 * lamps, downpipes and dock numbers on its front, rooflights, plant and a walkway on its roof, a lorry on its second dock
 * and the yard it all stands on. Only this scene has them (the case study draws the same building as a drawing).
 */

const { w: W, d: D, top: TOP, eaves: EAVES, ridge: RIDGE, clear: P, bay: B } = HUB
const ZF = D + P + T

export type SiteMat = 'coping' | 'dark' | 'white' | 'lamp' | 'glassy' | 'plant' | 'rubber' | 'cab'
export const DOCKS = [1.5 * B, 2.5 * B, 3.5 * B]
/** the lorry backed onto the second dock */
const LORRY = DOCKS[1]

const roofAt = (z: number) => EAVES + ((RIDGE - EAVES) * (D / 2 - Math.abs(z - D / 2))) / (D / 2)

export function site() {
  const out: Record<SiteMat, { list: Solid[]; moves: Move[] }> = {
    coping: { list: [], moves: [] },
    dark: { list: [], moves: [] },
    white: { list: [], moves: [] },
    lamp: { list: [], moves: [] },
    glassy: { list: [], moves: [] },
    plant: { list: [], moves: [] },
    rubber: { list: [], moves: [] },
    cab: { list: [], moves: [] },
  }
  const add = (mat: SiteMat, a: V3, b: V3, move: Move) => {
    out[mat].list.push({ a, b })
    out[mat].moves.push(move)
  }
  const rise = (t0: number, d = 0.08): Move => ({ way: 'rise', t0, t1: t0 + d })

  // the parapet's coping, folded over the panels' heads, run out from the first panel's corner; the same metal at their foot
  const o = 0.045
  const x0 = -P - T
  const x1 = W + P + T
  const z0 = -P - T
  const run = (axis: 'x' | 'z', from: number, t0: number, d: number): Move => ({ way: 'run', axis, from, t0, t1: t0 + d })
  for (const [y0, y1, late] of [
    [TOP - 0.03, TOP + 0.07, 0],
    [0, 0.13, -0.04],
  ]) {
    const k = y0 > 1 ? 1 : 0.35
    // (over the corner's panel, the last to come, its length comes down with it: CurtainScene)
    const from = k === 1 ? x0 + PANEL_W : x0 - o * k
    add('coping', [from, y0, ZF - T - 0.02], [x1 + o * k, y1, ZF + o * k], run('x', x0, 0.6 + late, 0.2))
    add('coping', [x0 - o * k, y0, z0 - o * k], [x1 + o * k, y1, z0 + T + 0.02], run('x', x0, 0.78 + late, 0.16))
    add('coping', [x0 - o * k, y0, z0 + T], [x0 + T + 0.02, y1, ZF - T], run('z', ZF - T, 0.62 + late, 0.18))
    add('coping', [x1 - T - 0.02, y0, z0 + T], [x1 + o * k, y1, ZF - T], run('z', ZF - T, 0.76 + late, 0.16))
  }

  // the front: a steel canopy over the docks on its hangers, one over the door, lamps, downpipes
  const cx0 = DOCKS[0] - 2.4
  const cx1 = DOCKS[2] + 2.4
  add('dark', [cx0, 3.36, ZF + 0.02], [cx1, 3.5, ZF + 1.7], run('x', cx0, 0.82, 0.1))
  add('white', [cx0 + 0.06, 3.33, ZF + 0.08], [cx1 - 0.06, 3.36, ZF + 1.64], run('x', cx0, 0.84, 0.1))
  for (let x = cx0 + 0.4; x < cx1; x += (cx1 - cx0 - 0.8) / 5 - 1e-6) add('dark', [x - 0.02, 3.5, ZF + 0.02], [x + 0.02, 4.35, ZF + 0.06], rise(0.88))
  const door = 4.5 * B
  add('dark', [door - 1.0, 2.62, ZF + 0.02], [door + 1.0, 2.72, ZF + 1.1], rise(0.87))
  for (const x of [2.05, 6.0, 25.2, 30.2, 33.8]) {
    add('dark', [x - 0.13, 4.35, ZF + 0.02], [x + 0.13, 4.5, ZF + 0.3], rise(0.9, 0.05))
    add('lamp', [x - 0.1, 4.335, ZF + 0.08], [x + 0.1, 4.35, ZF + 0.28], rise(0.92, 0.05))
  }
  for (const x of [B + 0.95, 4 * B + 0.6, 5.55 * B]) {
    add('coping', [x - 0.05, 0.13, ZF + 0.03], [x + 0.05, TOP - 0.45, ZF + 0.13], rise(0.86, 0.1))
    add('coping', [x - 0.13, TOP - 0.45, ZF + 0.01], [x + 0.13, TOP - 0.2, ZF + 0.2], rise(0.93, 0.04))
  }

  // the roof: rooflights either side of the ridge, plant on its frames, a walkway
  for (let i = 0; i < 6; i++)
    for (const z of [D * 0.27, D * 0.73]) {
      const x = 2.2 + i * B
      const y = roofAt(z)
      add('dark', [x, y - 0.02, z - 2.1], [x + 1.5, y + 0.15, z + 2.1], rise(0.9 + i * 0.008, 0.05))
      add('glassy', [x + 0.08, y + 0.1, z - 2.02], [x + 1.42, y + 0.22, z + 2.02], rise(0.91 + i * 0.008, 0.05))
    }
  for (const [x, z, w, h, d] of [
    [B * 2.05, D * 0.47, 2.6, 1.25, 1.9],
    [B * 3.05, D * 0.5, 2.6, 1.25, 1.9],
    [B * 4.6, D * 0.44, 3.4, 1.0, 2.2],
  ]) {
    const y = roofAt(z) + 0.12
    add('dark', [x, y - 0.1, z], [x + w, y + 0.12, z + d], rise(0.92, 0.04))
    add('plant', [x + 0.05, y + 0.12, z + 0.05], [x + w - 0.05, y + h, z + d - 0.05], rise(0.93, 0.06))
    for (let i = 0; i < 2; i++) add('dark', [x + w * (0.12 + 0.42 * i), y + h, z + d * 0.2], [x + w * (0.46 + 0.42 * i), y + h + 0.1, z + d * 0.8], rise(0.96, 0.03))
    for (let i = 0; i < 6; i++) add('dark', [x + 0.2, y + 0.3 + i * 0.13, z + d - 0.055], [x + w - 0.2, y + 0.36 + i * 0.13, z + d - 0.035], rise(0.96, 0.03))
  }

  // the lorry on the second dock: its trailer to the shelter, its tractor out in the yard
  const L = 9.4
  const zt = ZF + 0.62
  const t = 0.94
  add('white', [LORRY - 1.24, 1.12, zt], [LORRY + 1.24, 3.2, zt + L], rise(t, 0.05))
  add('coping', [LORRY - 1.26, 1.0, zt], [LORRY + 1.26, 1.14, zt + L], rise(t, 0.04))
  add('dark', [LORRY - 0.5, 0.72, zt + 0.3], [LORRY + 0.5, 1.0, zt + L], rise(t, 0.04))
  for (const s of [-1, 1]) add('dark', [LORRY + s * 1.15 - 0.03, 0.42, zt + 3.9], [LORRY + s * 1.15 + 0.03, 0.98, zt + 7.2], rise(t, 0.04))
  add('cab', [LORRY - 1.2, 0.72, zt + L + 0.45], [LORRY + 1.2, 2.95, zt + L + 2.45], rise(t, 0.05))
  add('cab', [LORRY - 1.1, 2.95, zt + L + 0.45], [LORRY + 1.1, 3.3, zt + L + 1.7], rise(t + 0.01, 0.05))
  add('dark', [LORRY - 1.08, 1.85, zt + L + 2.44], [LORRY + 1.08, 2.75, zt + L + 2.47], rise(t + 0.01, 0.05))
  for (const s of [-1, 1]) add('dark', [LORRY + s * 1.2 - 0.012, 1.8, zt + L + 1.25], [LORRY + s * 1.2 + 0.012, 2.65, zt + L + 2.15], rise(t + 0.01, 0.05))
  const nose = zt + L + 2.46
  for (let i = 0; i < 4; i++) add('dark', [LORRY - 0.85, 0.98 + i * 0.17, nose - 0.02], [LORRY + 0.85, 1.08 + i * 0.17, nose + 0.02], rise(t + 0.015, 0.045))
  for (const s of [-1, 1]) {
    add('lamp', [LORRY + s * 0.98 - 0.17, 0.52, nose + 0.03], [LORRY + s * 0.98 + 0.17, 0.68, nose + 0.06], rise(t + 0.015, 0.045))
    add('dark', [LORRY + s * 1.36 - 0.09, 1.95, nose - 0.32], [LORRY + s * 1.36 + 0.09, 2.5, nose - 0.22], rise(t + 0.015, 0.045))
  }
  add('dark', [LORRY - 1.22, 0.42, zt + L + 0.4], [LORRY + 1.22, 0.74, zt + L + 2.5], rise(t, 0.04))
  return out
}

/** the lorry's wheels: where each stands (its middle), all of one size */
export const WHEELS: V3[] = [1.2, 2.5, 3.8].flatMap((z) => [-1, 1].map((s): V3 => [LORRY + s * 1.02, 0.5, ZF + 0.62 + z])).concat([9.4 + 0.75, 9.4 + 2.0].flatMap((z) => [-1, 1].map((s): V3 => [LORRY + s * 1.06, 0.5, ZF + 0.62 + z])))

/** the yard, a slab: how far it reaches past the building (left, right, back, front), its middle, its size, how deep it is */
const REACH = { l: 2.4, r: 2.4, b: 2.0, f: 15.2 }
export const YARD = { x: (W + REACH.r - REACH.l) / 2, z: (D + REACH.f - REACH.b) / 2, w: W + REACH.l + REACH.r, d: D + REACH.b + REACH.f, deep: 0.24 }

/** the yard's surface: brushed concrete in bays, the lorries' lanes marked, tyre-worn at the docks */
export function yardTexture() {
  const K = 34
  const c = document.createElement('canvas')
  c.width = Math.round(YARD.w * K)
  c.height = Math.round(YARD.d * K)
  const g = c.getContext('2d')!
  const X = (x: number) => (x + REACH.l) * K
  const Z = (z: number) => (z + REACH.b) * K
  let r = 7
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647
  g.fillStyle = '#a3a097'
  g.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < 900; i++) {
    const s = 20 + rnd() * 120
    const x = rnd() * c.width
    const y = rnd() * c.height
    const f = g.createRadialGradient(x, y, 0, x, y, s)
    const k = rnd() > 0.5 ? 255 : 40
    f.addColorStop(0, `rgba(${k},${k},${k - 8},0.045)`)
    f.addColorStop(1, `rgba(${k},${k},${k - 8},0)`)
    g.fillStyle = f
    g.fillRect(x - s, y - s, s * 2, s * 2)
  }
  for (let i = 0; i < 26000; i++) {
    const k = rnd() > 0.5 ? 235 : 60
    g.fillStyle = `rgba(${k},${k},${k},${0.05 + rnd() * 0.1})`
    g.fillRect(rnd() * c.width, rnd() * c.height, 1 + rnd() * 1.6, 1 + rnd() * 1.6)
  }
  // the slab's joints
  g.strokeStyle = 'rgba(60,57,50,0.5)'
  g.lineWidth = 1.6
  for (let x = 0; x < W + REACH.r; x += 5.8) {
    g.beginPath()
    g.moveTo(X(x), 0)
    g.lineTo(X(x), c.height)
    g.stroke()
  }
  for (let z = 0; z < D + REACH.f; z += 5.4) {
    g.beginPath()
    g.moveTo(0, Z(z))
    g.lineTo(c.width, Z(z))
    g.stroke()
  }
  // where the tyres run up to each dock, and its two lines
  for (const x of DOCKS) {
    for (const s of [-1, 1]) {
      const f = g.createLinearGradient(0, Z(ZF), 0, Z(ZF + 13))
      f.addColorStop(0, 'rgba(35,33,30,0.36)')
      f.addColorStop(1, 'rgba(35,33,30,0)')
      g.fillStyle = f
      g.fillRect(X(x + s * 1.02 - 0.3), Z(ZF), 0.6 * K, 13 * K)
      g.fillStyle = 'rgba(250,247,238,0.9)'
      g.fillRect(X(x + s * 1.95 - 0.06), Z(ZF + 0.7), 0.12 * K, 11.5 * K)
    }
  }
  // the walkway to the door, hatched in yellow
  const door = 4.5 * B
  g.save()
  g.beginPath()
  g.rect(X(door - 1.1), Z(ZF + 0.2), 2.2 * K, 6.4 * K)
  g.clip()
  g.strokeStyle = 'rgba(253,208,1,0.95)'
  g.lineWidth = 0.2 * K
  for (let z = -3; z < 9; z += 0.75) {
    g.beginPath()
    g.moveTo(X(door - 1.2), Z(ZF + z))
    g.lineTo(X(door + 1.2), Z(ZF + z + 2.4))
    g.stroke()
  }
  g.restore()
  g.strokeStyle = 'rgba(253,208,1,0.95)'
  g.lineWidth = 0.1 * K
  g.strokeRect(X(door - 1.1), Z(ZF + 0.2), 2.2 * K, 6.4 * K)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** the docks' numbers, a yellow plate each: one texture, a third of it to a dock */
export function numbersTexture() {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 256
  const g = c.getContext('2d')!
  const face = getComputedStyle(document.body).fontFamily || 'sans-serif'
  g.fillStyle = '#fdd001'
  g.fillRect(0, 0, 768, 256)
  g.fillStyle = '#0b0b0b'
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.font = `800 200px ${face}`
  for (let i = 0; i < 3; i++) g.fillText(String(i + 1), 128 + i * 256, 200)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** the roof's standing seams, across its fall */
export function seamsTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 8
  const g = c.getContext('2d')!
  g.fillStyle = '#d6d7d3'
  g.fillRect(0, 0, 64, 8)
  g.fillStyle = '#f4f4f0'
  g.fillRect(28, 0, 4, 8)
  g.fillStyle = '#8f918e'
  g.fillRect(32, 0, 5, 8)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}
