import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { prefersReducedMotion } from '../../lib/motion'
import { flutedFace, FLUTE } from './brochure'
import { slab, useWallTextures } from './kit'

/**
 * The insulated panel itself, whole and upright, its layers read on its edge: two concrete skins round the core. Its
 * outer face takes the finish chosen: the ribs rise out of the flat face, or go back into it.
 */

/** the piece: its width, its height; its skins and its core, drawn thicker than they are, so they read */
const W = 1.2
const H = 1.9
const SKIN = 0.032
const CORE = 0.12
const T = 2 * SKIN + CORE
export const FINISH_SIZE: [number, number] = [1.5, 2.1]
export const FINISH_TARGET: [number, number, number] = [0, H / 2, 0]

export function FinishPanel({ decorative }: { decorative: boolean }) {
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const tex = useWallTextures()
  const m = useMemo(
    () => ({
      face: new THREE.MeshStandardMaterial({ color: '#fbf8f0', roughness: 0.92, map: tex.face, normalMap: tex.faceN }),
      core: new THREE.MeshStandardMaterial({ color: '#e6dcc4', roughness: 1, map: tex.edge, normalMap: tex.edgeN, normalScale: new THREE.Vector2(1.6, 1.6) }),
    }),
    [tex],
  )
  const g = useMemo(
    () => ({
      outer: slab(-W / 2, W / 2, 0, H, T / 2 - SKIN, T / 2),
      inner: slab(-W / 2, W / 2, 0, H, -T / 2, -T / 2 + SKIN),
      core: slab(-W / 2 + 0.003, W / 2 - 0.003, 0.003, H - 0.003, -CORE / 2, CORE / 2),
      ribs: flutedFace(W, H, { pitch: FLUTE.pitch, depth: 0.018, land: FLUTE.land }).translate(-W / 2, 0, 0),
    }),
    [],
  )
  useEffect(() => () => [...Object.values(g), ...Object.values(m)].forEach((x) => x.dispose()), [g, m])

  const ribs = useRef<THREE.Mesh>(null)
  /** how far out the ribs stand (0..1) */
  const out = useRef(decorative ? 1 : 0)
  useEffect(() => invalidate(), [decorative, invalidate])
  useFrame((_, delta) => {
    const to = decorative ? 1 : 0
    const v = out.current
    out.current = reduced || Math.abs(to - v) < 1e-3 ? to : v + (to - v) * (1 - Math.exp(-5 * Math.min(delta, 1 / 20)))
    if (ribs.current) {
      ribs.current.visible = out.current > 0.004
      ribs.current.scale.z = Math.max(0.002, out.current)
    }
    if (out.current !== to) invalidate()
  }, -2)

  return (
    <group>
      <mesh geometry={g.outer} material={m.face} castShadow receiveShadow />
      <mesh ref={ribs} geometry={g.ribs} material={m.face} position={[0, 0, T / 2 + 0.0006]} castShadow receiveShadow />
      <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
      <mesh geometry={g.inner} material={m.face} castShadow receiveShadow />
    </group>
  )
}
