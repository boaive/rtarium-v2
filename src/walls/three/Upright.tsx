import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { farRibs, panelParts } from './brochure'
import { castKit, useWallTextures } from './kit'

/** the panel drawn standing: the brochure's 1.2 m, a storey tall; its insulation drawn a little thicker than it is, so it reads */
export const UPRIGHT = { w: 1.18, h: 3.38, t: 0.15, skin: 0.022 } as const

/**
 * One insulated panel, standing on its foot, the brochure's (owner, 23 Dec 2026): two smooth concrete skins, a cream
 * insulation between them, its outer face (+z) ribbed. `apart` (m, read every frame): how far each skin stands off the
 * insulation.
 */
export function Upright({ w = UPRIGHT.w, h = UPRIGHT.h, t = UPRIGHT.t, skin = UPRIGHT.skin, apart }: { w?: number; h?: number; t?: number; skin?: number; apart?: { current: number } }) {
  const tex = useWallTextures()
  const m = useMemo(() => {
    const k = castKit(tex)
    farRibs(k.ribs, { w })
    return k
  }, [tex, w])
  const g = useMemo(() => panelParts(w, h, t, skin), [w, h, t, skin])
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g])
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m])
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  useFrame(() => {
    const d = apart?.current ?? 0
    outer.current?.position.set(0, 0, d)
    inner.current?.position.set(0, 0, -d)
  }, -2)
  const skins = [m.face, m.edge, m.face]
  return (
    <group>
      <group ref={outer}>
        <mesh geometry={g.outer} material={skins} castShadow receiveShadow />
        <mesh geometry={g.ribs} material={m.ribs} castShadow receiveShadow />
        <mesh geometry={g.margins} material={skins} castShadow receiveShadow />
      </group>
      <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
      <group ref={inner}>
        <mesh geometry={g.inner} material={skins} castShadow receiveShadow />
      </group>
    </group>
  )
}
