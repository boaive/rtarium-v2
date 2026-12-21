import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { smooth } from '../../facade/progress'
import { prefersReducedMotion } from '../../lib/motion'
import { flutedFace, PANEL_WIDTH } from './brochure'
import { wallSkin } from './finish'
import { slab, useWallTextures } from './kit'

/**
 * The insulated panel upright, for a phone's opening: its fluted outer skin, its core, of a lighter, open-pored concrete
 * (owner, 21 Dec 2026), and its inner skin, standing off one another and closing again on a clock of their own. The same
 * panel, in the same concrete, as the one a wide screen's building grows out of (CurtainScene). Its foot on y = 0.
 */

const H = 3.02
const W = PANEL_WIDTH - 0.008
const T = 0.1
const SKIN = 0.015
const APART = 0.2
export const STAND_TARGET: [number, number, number] = [0, H / 2, 0]
/** when the skins stand off, when they close, and the loop (s) */
const OUT: [number, number] = [0.6, 2.2]
const BACK: [number, number] = [7.4, 8.8]
const LOOP = 11.5
/** where it stands still, under reduced motion */
const STILL = 4

export function StandingPanel({ live }: { live: { current: boolean } }) {
  const tex = useWallTextures()
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const m = useMemo(() => {
    const one = (ribs: boolean, plain = false, p: THREE.MeshStandardMaterialParameters = {}) =>
      wallSkin(new THREE.MeshStandardMaterial({ color: '#efece4', roughness: 0.92, ...p }), { face: tex.face, centre: [0, -9], at: [0, 1.2, 0], half: [W / 2, H / 2, T / 2], mid: [0, H / 2, -T / 2], ribs, plain })
    return {
      body: one(false),
      ribs: one(true),
      inner: one(false, true),
      core: one(false, true, { color: '#d6cfc1', map: tex.edge, normalMap: tex.edgeN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 1 }),
      ground: new THREE.ShadowMaterial({ color: '#4a3000', transparent: true, opacity: 0.22, depthWrite: false }),
    }
  }, [tex])
  const g = useMemo(
    () => ({
      skin: slab(-W / 2, W / 2, 0, H, -SKIN, 0),
      ribs: flutedFace(W, H).translate(-W / 2, 0, 0.0008),
      core: slab(-W / 2 + 0.004, W / 2 - 0.004, 0.004, H - 0.004, -T + SKIN, -SKIN),
      floor: new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2),
    }),
    [],
  )
  useEffect(() => () => [...Object.values(g), ...Object.values(m)].forEach((x) => x.dispose()), [g, m])
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const clock = useRef(0)
  useFrame((_, delta) => {
    if (!reduced && live.current) clock.current = (clock.current + Math.min(delta, 1 / 20)) % LOOP
    const t = reduced ? STILL : clock.current
    const d = APART * smooth(...OUT, t) * (1 - smooth(...BACK, t))
    outer.current?.position.set(0, 0, d)
    inner.current?.position.set(0, 0, -d)
    if (!reduced && live.current) invalidate()
  }, -3)
  return (
    <group position={[0, 0, T / 2]}>
      <group ref={outer}>
        <mesh geometry={g.skin} material={m.body} castShadow receiveShadow />
        <mesh geometry={g.ribs} material={m.ribs} castShadow receiveShadow />
      </group>
      <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
      <group ref={inner}>
        <mesh geometry={g.skin} material={m.inner} position={[0, 0, -T + SKIN]} castShadow receiveShadow />
      </group>
      <mesh geometry={g.floor} material={m.ground} position={[0, -0.002, 0]} receiveShadow />
    </group>
  )
}
