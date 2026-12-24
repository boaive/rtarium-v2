import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { farRibs, panelParts } from './brochure'
import { growing, type Grow } from './grow'
import { castKit, useWallTextures } from './kit'

/** what is left of a change once it is past the panel's head (grow.ts: PAST), and its ribs are all flat */
const FLAT = 0.08
/** the panel drawn standing: the brochure's 1.2 m, a storey tall; its insulation drawn a little thicker than it is, so it reads */
export const UPRIGHT = { w: 1.18, h: 3.38, t: 0.15, skin: 0.022 } as const

/**
 * One insulated panel, standing on its foot, the brochure's (owner, 23 Dec 2026): two smooth concrete skins, a cream
 * insulation between them, its outer face (+z) ribbed. `apart` (m, read every frame): how far each skin stands off the
 * insulation. `plain`: its outer face smooth. `turn`: its ribs come or go as that says (grow.ts), a wide screen's opening.
 */
export function Upright({ w = UPRIGHT.w, h = UPRIGHT.h, t = UPRIGHT.t, skin = UPRIGHT.skin, apart, plain = false, turn }: { w?: number; h?: number; t?: number; skin?: number; apart?: { current: number }; plain?: boolean; turn?: Grow }) {
  const tex = useWallTextures()
  const m = useMemo(() => {
    const k = castKit(tex)
    farRibs(k.ribs, { w })
    if (turn) growing(k.ribs, turn, { w, h, z: t, ribs: true })
    return k
  }, [tex, w, h, t, turn])
  const g = useMemo(() => panelParts(w, h, t, skin), [w, h, t, skin])
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g])
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m])
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const ribs = useRef<THREE.Mesh>(null)
  const margins = useRef<THREE.Mesh>(null)
  useFrame(() => {
    if (turn) {
      // (the flat margin beside the ribs goes down into the face with them; once the last of them is flat, neither is drawn)
      const { uFrom, uTo, uGrow } = turn
      const left = Math.max(0, (uFrom.value + (uTo.value - uFrom.value) * uGrow.value - FLAT) / (1 - FLAT))
      if (ribs.current) ribs.current.visible = left > 0
      if (margins.current) {
        margins.current.visible = left > 0
        margins.current.scale.z = Math.max(0.001, left)
        margins.current.position.z = t * (1 - left)
      }
    }
    const d = apart?.current ?? 0
    outer.current?.position.set(0, 0, d)
    inner.current?.position.set(0, 0, -d)
  }, -2)
  const skins = [m.face, m.edge, m.face]
  return (
    <group>
      <group ref={outer}>
        <mesh geometry={g.outer} material={skins} castShadow receiveShadow />
        {!plain && (
          <>
            {/* (ribs that go smooth throw no shadow of their own: it would stay on the face after them, and a shadow that
                sank with them held the first scroll up for a tenth of a second) */}
            <mesh ref={ribs} geometry={g.ribs} material={m.ribs} castShadow={!turn} receiveShadow />
            <mesh ref={margins} geometry={g.margins} material={skins} castShadow receiveShadow />
          </>
        )}
      </group>
      <mesh geometry={g.core} material={m.core} castShadow receiveShadow />
      <group ref={inner}>
        <mesh geometry={g.inner} material={skins} castShadow receiveShadow />
      </group>
    </group>
  )
}
