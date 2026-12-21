import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { disposeWallKit, wallKit } from './kit'
import { brochurePanel, CREAM } from './brochure'

/**
 * Slim insulated walls, 50, 75 or 100 mm: the brochure's three cut pieces of the insulated panel side by side, thinnest
 * on the left, each turned so its cut edge faces the camera, where the two concrete skins and the cream core show. The
 * skins are the same each time; the core grows. Centred on the origin across, standing on y = 0; `SIZES_SIZE` is what the
 * camera fits. Each piece's middle across: `SIZES_AT`.
 */

export const SIZES_THICKS = [50, 75, 100] as const
/** a piece, as the brochure cuts it: short along the wall (its face, mostly turned away) and a little taller than wide */
const PW = 0.14
const PH = 0.26
export const SIZES_AT = [-0.36, 0, 0.36]
/** each turned this much, its cut edge (+x) all but square to the camera (rad) */
const TURN = -1.2

export const SIZES_SIZE: [number, number] = [1.1, 0.36]
export const SIZES_TARGET: [number, number, number] = [0, PH / 2, 0]

export function SizesScene() {
  const m = useMemo(() => {
    const k = wallKit(undefined, 'natural')
    k.outer.color.set('#cfcecb')
    k.concrete.color.set('#d4d3cf')
    // (the cut: the aggregate shows, a shade deeper)
    k.edge.color.set('#bdbcb7')
    const core = k.core.clone()
    core.color.set(CREAM)
    return { ...k, cream: core }
  }, [])
  const g = useMemo(() => SIZES_THICKS.map((t) => brochurePanel(PW, PH, t, false)), [])
  useEffect(
    () => () => {
      g.forEach((p) => [p.skins, p.core].forEach((x) => x.dispose()))
      disposeWallKit(m)
    },
    [g, m],
  )
  const catcher = useMemo(() => new THREE.ShadowMaterial({ color: '#000000', transparent: true, opacity: 0.5, depthWrite: false }), [])
  useEffect(() => () => catcher.dispose(), [catcher])
  const skin = [m.outer, m.edge, m.concrete]

  return (
    <group>
      {g.map((p, i) => (
        // (each about its own middle)
        <group key={i} position={[SIZES_AT[i], 0, 0]} rotation={[0, TURN, 0]}>
          <group position={[-PW / 2, 0, -p.T / 2]}>
            <mesh geometry={p.skins} material={skin} castShadow receiveShadow />
            <mesh geometry={p.core} material={m.cream} castShadow receiveShadow />
          </group>
        </group>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} material={catcher} receiveShadow>
        <planeGeometry args={[8, 8]} />
      </mesh>
    </group>
  )
}
