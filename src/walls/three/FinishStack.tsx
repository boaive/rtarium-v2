import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Anchor } from '../../facade/three/Stage3D'
import type { LabelBus } from '../../facade/three/kit'
import { prefersReducedMotion } from '../../lib/motion'
import { flutedFace, FLUTE } from './brochure'
import { slab, useWallTextures } from './kit'
import { RtariumSheet } from './Panel'

/**
 * The insulated panel pulled apart, lying as Home's three elements do (its outer face up): the outer skin, the RTARIUM
 * mesh in it, the core, the inner skin's mesh, the inner skin. The outer skin takes the finish chosen: its ribs rise out
 * of the flat face, or go back into it, as the skin lifts off the others and settles again. As the section arrives the
 * layers come apart from one closed panel.
 *
 * `decorative`: the finish chosen; `open`: whether the section is by.
 */

/** the piece: along x (its ribs' way), across z; its layers' thicknesses, drawn thicker than they are, so they read */
const L = 1.62
const W = 1.2
const SKIN = 0.045
const CORE = 0.15
/** the gaps between the layers, apart */
const GAP = 0.2
/** where each layer lies, apart, and closed up (its middle) */
const APART = [CORE / 2 + GAP * 1.75 + SKIN / 2, CORE / 2 + GAP * 0.86, 0, -(CORE / 2 + GAP * 0.86), -(CORE / 2 + GAP * 1.75 + SKIN / 2)]
const SHUT = [CORE / 2 + SKIN / 2, CORE / 2 + SKIN / 2, 0, -(CORE / 2 + SKIN / 2), -(CORE / 2 + SKIN / 2)]
export const STACK_SIZE: [number, number] = [2.45, 1.92]
export const STACK_TARGET: [number, number, number] = [0, -0.03, 0]
/** the mesh, a 12 mm cell drawn at twice its size (it is seen from further off than it would be) */
const CELL = 2

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
/** a step towards `to`, at the same rate whatever the frame */
const towards = (v: number, to: number, rate: number, dt: number) => (Math.abs(to - v) < 1e-4 ? to : v + (to - v) * (1 - Math.exp(-rate * dt)))

export function FinishStack({ decorative, open, bus }: { decorative: boolean; open: boolean; bus: LabelBus }) {
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const tex = useWallTextures()
  const m = useMemo(() => {
    const std = (color: string, p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...p })
    return {
      face: std('#fbf8f0', { map: tex.face, normalMap: tex.faceN }),
      core: std('#e6dcc4', { map: tex.edge, normalMap: tex.edgeN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 1 }),
      zinc: std('#c9cdd0', { metalness: 0.8, roughness: 0.3 }),
      bore: new THREE.MeshBasicMaterial({ color: '#121212' }),
    }
  }, [tex])
  const g = useMemo(
    () => ({
      // (lying: built standing, its outer face to the front, then laid on its back)
      skin: slab(-L / 2, L / 2, -W / 2, W / 2, -SKIN / 2, SKIN / 2).rotateX(-Math.PI / 2),
      core: slab(-L / 2 + 0.004, L / 2 - 0.004, -W / 2 + 0.004, W / 2 - 0.004, -CORE / 2, CORE / 2).rotateX(-Math.PI / 2),
      ribs: flutedFace(W, L, { pitch: FLUTE.pitch, depth: 0.02, land: FLUTE.land })
        .translate(-W / 2, -L / 2, 0)
        .rotateZ(-Math.PI / 2)
        .rotateX(-Math.PI / 2),
      rim: new THREE.CylinderGeometry(0.017, 0.017, 0.006, 24),
      bore: new THREE.CylinderGeometry(0.0095, 0.0095, 0.0065, 20),
    }),
    [],
  )
  useEffect(() => () => [...Object.values(g), ...Object.values(m)].forEach((x) => x.dispose()), [g, m])

  const layers = useRef<(THREE.Group | null)[]>([])
  const ribs = useRef<THREE.Mesh>(null)
  /** how far apart the layers are, how far up the ribs are, and how high the outer skin is lifted for its change */
  const now = useRef({ apart: reduced ? 1 : 0, ribs: decorative ? 1 : 0, change: 1 })
  const was = useRef(decorative)
  useEffect(() => {
    if (was.current !== decorative) {
      was.current = decorative
      now.current.change = reduced ? 1 : 0
    }
    invalidate()
  }, [decorative, open, reduced, invalidate])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20)
    const n = now.current
    const goal = open || reduced ? 1 : 0
    const to = decorative ? 1 : 0
    n.apart = reduced ? 1 : towards(n.apart, goal, 3.1, dt)
    n.change = Math.min(1, n.change + dt / 1.15)
    // (the ribs change while the skin is up, clear of the rest)
    n.ribs = reduced ? to : n.change < 0.22 ? n.ribs : towards(n.ribs, to, 6.5, dt)
    const lift = Math.sin(Math.PI * ease(n.change)) * 0.13
    layers.current.forEach((el, i) => {
      if (!el) return
      el.position.y = SHUT[i] + (APART[i] - SHUT[i]) * n.apart + (i === 0 ? lift : 0)
      if (i === 0) el.rotation.z = lift * 0.22
      // (the meshes are in the concrete until it comes apart)
      if (i === 1 || i === 3) el.visible = n.apart > 0.12
    })
    if (ribs.current) {
      ribs.current.visible = n.ribs > 0.004
      ribs.current.scale.y = Math.max(0.002, n.ribs)
    }
    if (n.apart !== goal || n.ribs !== to || n.change < 1) invalidate()
  }, -2)

  const nx = Math.round(L / (0.012 * CELL))
  const nz = Math.round(W / (0.012 * CELL))
  const ferrules = [-0.52, 0.52].flatMap((x) => [-0.38, 0.38].map((z) => [x, z] as const))
  return (
    <group>
      <group ref={(el) => void (layers.current[0] = el)}>
        <mesh geometry={g.skin} material={m.face} castShadow receiveShadow />
        <mesh ref={ribs} geometry={g.ribs} material={m.face} position={[0, SKIN / 2 + 0.0006, 0]} castShadow receiveShadow />
        <Anchor bus={bus} id="f-top" position={[-L * 0.3, SKIN / 2 + 0.012, W * 0.3]} />
      </group>
      {[1, 3].map((i) => (
        <group key={i} ref={(el) => void (layers.current[i] = el)}>
          {/* (the sheet faces the front as it comes: laid flat, as the layers lie) */}
          <group scale={[CELL, CELL, CELL]} rotation={[-Math.PI / 2, 0, 0]}>
            <RtariumSheet t={6} nx={nx} ny={nz} light />
          </group>
          {i === 1 && <Anchor bus={bus} id="f-mesh" position={[L * 0.36, 0, W * 0.42]} />}
        </group>
      ))}
      <group ref={(el) => void (layers.current[2] = el)}>
        <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
        <Anchor bus={bus} id="f-core" position={[-L * 0.42, 0, W / 2]} />
      </group>
      <group ref={(el) => void (layers.current[4] = el)}>
        <mesh geometry={g.skin} material={m.face} castShadow receiveShadow />
        {ferrules.map(([x, z]) => (
          <group key={`${x}${z}`} position={[x, SKIN / 2 + 0.002, z]}>
            <mesh geometry={g.rim} material={m.zinc} />
            <mesh geometry={g.bore} material={m.bore} position={[0, 0.0006, 0]} />
          </group>
        ))}
        <Anchor bus={bus} id="f-inner" position={[L * 0.24, 0, W / 2]} />
      </group>
    </group>
  )
}
