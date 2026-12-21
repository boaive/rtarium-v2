import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { disposeWallKit, wallKit } from './kit'
import { brochurePanel, CREAM, PANEL_WIDTH } from './brochure'

/**
 * Plain or decorative: the brochure's two insulated panels ("Wall panels", plain finish and decorative finish), standing
 * side by side on their shadows, their outer faces to the front, each turned a little so its right edge is in view,
 * where the two skins and the cream core between them show. Their concrete is the brochure's: a light, even grey with a
 * fine grain (no photograph's cloud: the brochure's panels are smooth). 100 mm, 1.2 m wide, 3.4 m long (a sheet's length). Centred on the origin across,
 * standing on y = 0; `FINISHES_SIZE` is what the camera fits.
 */

const H = 3.4
const GAP = 0.7
const THICK = 100
/** where each stands: its middle across */
const AT = [-(PANEL_WIDTH + GAP) / 2, (PANEL_WIDTH + GAP) / 2]
/** each turned this much about its own middle, its right edge towards the camera (rad) */
const TURN = -0.4

export const FINISHES_SIZE: [number, number] = [2 * PANEL_WIDTH + GAP + 0.5, H + 0.35]
export const FINISHES_TARGET: [number, number, number] = [0, H / 2, 0]

export function FinishesScene() {
  const m = useMemo(() => {
    const k = wallKit(undefined, 'natural')
    k.outer.color.set('#cfcecb')
    k.concrete.color.set('#d9d8d4')
    k.edge.color.set('#c4c3bf')
    const core = k.core.clone()
    core.color.set(CREAM)
    // (the ribs take the outer face's concrete: the light alone sets their crowns off their grooves)
    return { ...k, cream: core }
  }, [])
  const g = useMemo(() => [brochurePanel(PANEL_WIDTH, H, THICK, false), brochurePanel(PANEL_WIDTH, H, THICK, true)], [])
  useEffect(
    () => () => {
      g.forEach((p) => [p.skins, p.core, p.ribs].forEach((x) => x?.dispose()))
      disposeWallKit(m)
    },
    [g, m],
  )
  const catcher = useMemo(() => new THREE.ShadowMaterial({ color: '#000000', transparent: true, opacity: 0.45, depthWrite: false }), [])
  useEffect(() => () => catcher.dispose(), [catcher])
  // (the skins' faces looking out along +z are the outer face; along −z, the inner one)
  const skin = [m.outer, m.edge, m.concrete]

  return (
    <group>
      {g.map((p, i) => (
        // (each about its own middle, so both stand on the same line, turned alike)
        <group key={i} position={[AT[i], 0, 0]} rotation={[0, TURN, 0]}>
          <group position={[-PANEL_WIDTH / 2, 0, -p.T / 2]}>
            <mesh geometry={p.skins} material={skin} castShadow receiveShadow />
            <mesh geometry={p.core} material={m.cream} castShadow receiveShadow />
            {p.ribs && <mesh geometry={p.ribs} material={m.outer} castShadow receiveShadow />}
          </group>
        </group>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} material={catcher} receiveShadow>
        <planeGeometry args={[12, 12]} />
      </mesh>
    </group>
  )
}
