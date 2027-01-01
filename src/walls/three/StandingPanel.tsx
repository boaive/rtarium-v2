import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { smooth } from '../../facade/progress'
import { prefersReducedMotion } from '../../lib/motion'
import { Upright, UPRIGHT } from './Upright'

/**
 * The insulated panel upright, for a phone's opening and for its card on a phone's Home (AppModel): the brochure's (Upright), its two skins standing off its insulation
 * and closing again on a clock of their own; the same panel as the one a wide screen's opening lifts onto the building
 * (SiteScene). Its foot on y = 0.
 */

const APART = 0.2
export const STAND_TARGET: [number, number, number] = [0, UPRIGHT.h / 2, 0]
/** when the skins stand off, when they close, and the loop (s) */
const OUT: [number, number] = [1.4, 3.2]
const BACK: [number, number] = [8.2, 9.8]
export const STAND_LOOP = 13
/** where it stands still, under reduced motion */
const STILL = 5

export function StandingPanel({ live }: { live: { current: boolean } }) {
  const invalidate = useThree((s) => s.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const floor = useMemo(() => ({ g: new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), m: new THREE.ShadowMaterial({ color: '#4a3000', transparent: true, opacity: 0.22, depthWrite: false }) }), [])
  useEffect(
    () => () => {
      floor.g.dispose()
      floor.m.dispose()
    },
    [floor],
  )
  const clock = useRef(0)
  const apart = useRef(0)
  useFrame((_, delta) => {
    if (!reduced && live.current) clock.current = (clock.current + Math.min(delta, 1 / 20)) % STAND_LOOP
    const t = reduced ? STILL : clock.current
    apart.current = APART * smooth(...OUT, t) * (1 - smooth(...BACK, t))
    if (!reduced && live.current) invalidate()
  }, -3)
  return (
    <group>
      <group position={[0, 0, -UPRIGHT.t / 2]}>
        <Upright apart={apart} />
      </group>
      <mesh geometry={floor.g} material={floor.m} position={[0, -0.002, 0]} receiveShadow />
    </group>
  )
}
