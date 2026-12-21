import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { disposeWallKit, slab, wallKit } from './kit'
import { brochurePanel } from './brochure'

/**
 * Fixed from behind, the brochure's three steps, each a small model standing in its own yellow disc (the discs are the
 * page's, behind the canvas), left to right, each fitted to about a unit:
 *
 *   cast in            a ferrule (a T-nut: its barrel, its flange and four prongs to bite in the mesh) and the M8 socket
 *                      cap screw that goes into it, drawn many times their size
 *   lift               a panel hung level from the crane's hook by two slings, from its ferrule inserts
 *   bolt from behind   a panel from behind: a galvanised Z purlin across it, two stainless L-brackets on the purlin's top
 *                      flange, each screwed into the panel's back; nothing through the face
 *
 * Centred on the origin across, each model's middle at `FIXING_AT`, about 0.65 across so it sits inside its disc (no floor:
 * each floats in its disc, as the brochure's); `FIXING_SIZE` is what the camera fits.
 */

export const FIXING_AT = [-1.25, 0, 1.25]
export const FIXING_SIZE: [number, number] = [3.6, 1.15]
export const FIXING_TARGET: [number, number, number] = [0, 0.5, 0]

const steel = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ metalness: 0.75, roughness: 0.32, ...p })

export function FixingTrio() {
  const m = useMemo(() => {
    const k = wallKit(undefined, 'natural')
    k.outer.color.set('#cfcecb')
    k.concrete.color.set('#d4d3cf')
    k.edge.color.set('#c2c1bc')
    return {
      ...k,
      zinc: steel({ color: '#c7cacb' }),
      stainless: steel({ color: '#cdd1d4', metalness: 0.85, roughness: 0.26 }),
      galv: steel({ color: '#adb3b8', metalness: 0.7, roughness: 0.4 }),
      screw: steel({ color: '#3a3d40', metalness: 0.6, roughness: 0.36 }),
      socket: new THREE.MeshStandardMaterial({ color: '#0d0e0f', roughness: 0.8 }),
      sling: new THREE.MeshStandardMaterial({ color: '#1d1f21', roughness: 0.6 }),
      hook: new THREE.MeshStandardMaterial({ color: '#f3c200', roughness: 0.5, metalness: 0.2 }),
    }
  }, [])
  const g = useMemo(() => {
    const cyl = (r: number, h: number, n = 28) => new THREE.CylinderGeometry(r, r, h, n)
    // the ferrule, along x: its barrel and its flange (in model units, a 10 mm insert as 0.16)
    const barrel = cyl(0.075, 0.42).rotateZ(Math.PI / 2).translate(-0.21, 0, 0)
    const bore = cyl(0.045, 0.43, 6).rotateZ(Math.PI / 2).translate(-0.21, 0, 0)
    const flange = cyl(0.19, 0.03).rotateZ(Math.PI / 2).translate(0.015, 0, 0)
    // a prong: bent back from the flange's rim along the barrel
    const prong = new THREE.BoxGeometry(0.16, 0.022, 0.06).translate(-0.08, 0, 0)
    // the screw, along x, its head to the right
    const shank = cyl(0.06, 0.62, 20).rotateZ(Math.PI / 2).translate(0.62, 0, 0)
    const head = cyl(0.11, 0.17).rotateZ(Math.PI / 2).translate(1.015, 0, 0)
    const socket = cyl(0.05, 0.02, 6).rotateZ(Math.PI / 2).translate(1.1, 0, 0)
    // a thread: rings along the shank
    const thread = new THREE.TorusGeometry(0.062, 0.009, 6, 24).rotateY(Math.PI / 2)
    // the panels: the lifted one, 0.9 × 0.6, 100 mm drawn at the scale; the bolted one standing, seen from behind
    const lifted = brochurePanel(0.95, 0.62, 100, false)
    const bolted = brochurePanel(0.7, 0.95, 100, false)
    // the hook: its eye, its bend; the slings
    const hookBend = new THREE.TorusGeometry(0.07, 0.022, 10, 24, Math.PI * 1.4).rotateZ(-Math.PI * 0.95)
    const hookShank = cyl(0.022, 0.16, 12).translate(0, 0.14, 0)
    const sling = cyl(0.008, 1, 8).translate(0, 0.5, 0)
    // the Z purlin, along x: web upright, top flange towards the panel (−z), bottom away
    const zp = [slab(-0.5, 0.5, -0.09, 0.09, -0.11, -0.1), slab(-0.5, 0.5, 0.08, 0.09, -0.11, -0.03), slab(-0.5, 0.5, 0.06, 0.09, -0.04, -0.03), slab(-0.5, 0.5, -0.09, -0.08, -0.18, -0.1), slab(-0.5, 0.5, -0.09, -0.07, -0.18, -0.17)]
    // the L-bracket on it: up the panel's back, along the flange
    const lb = [slab(-0.035, 0.035, 0.09, 0.2, -0.006, 0), slab(-0.035, 0.035, 0.09, 0.096, -0.1, 0)]
    // the cap screw's head on the bracket's leg, looking into the room (−z)
    const cap = cyl(0.016, 0.012, 20).rotateX(Math.PI / 2).translate(0, 0, -0.006)
    return { barrel, bore, flange, prong, shank, head, socket, thread, lifted, bolted, hookBend, hookShank, sling, zp, lb, cap }
  }, [])
  useEffect(
    () => () => {
      const { lifted, bolted, zp, lb, ...rest } = g
      for (const x of [...Object.values(rest), ...zp, ...lb, lifted.skins, lifted.core, bolted.skins, bolted.core]) x.dispose()
      disposeWallKit(m)
    },
    [g, m],
  )
  const skin = [m.concrete, m.edge, m.outer]
  const sling = (a: THREE.Vector3, b: THREE.Vector3, k: number) => {
    const d = b.clone().sub(a)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
    return <mesh key={k} geometry={g.sling} material={m.sling} position={a} quaternion={q} scale={[1, d.length(), 1]} />
  }
  const hookAt = new THREE.Vector3(0, 1.05, 0)

  return (
    <group>
      {/* 1 cast in: the ferrule and its screw, apart, as about to meet */}
      <group position={[FIXING_AT[0] - 0.14, 0.5, 0]} rotation={[0.25, -0.55, 0.12]} scale={0.48}>
        <mesh geometry={g.barrel} material={m.zinc} castShadow />
        <mesh geometry={g.bore} material={m.socket} />
        <mesh geometry={g.flange} material={m.zinc} castShadow />
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation={[(i * Math.PI) / 2 + Math.PI / 4, 0, 0]}>
            <mesh geometry={g.prong} material={m.zinc} position={[0, 0.17, 0]} rotation={[0, 0, -0.35]} castShadow />
          </group>
        ))}
        <mesh geometry={g.shank} material={m.screw} castShadow />
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} geometry={g.thread} material={m.screw} position={[0.36 + i * 0.05, 0, 0]} />
        ))}
        <mesh geometry={g.head} material={m.screw} castShadow />
        <mesh geometry={g.socket} material={m.socket} />
      </group>

      {/* 2 lift: the panel hung level from the hook by its inserts */}
      <group position={[FIXING_AT[1], 0.08, 0]} scale={0.68}>
        <group position={[-0.475, 0.2, -0.05]} rotation={[0, 0, 0]}>
          <mesh geometry={g.lifted.skins} material={skin} castShadow />
          <mesh geometry={g.lifted.core} material={m.edge} castShadow />
        </group>
        {[-0.3, 0.3].map((x, i) => sling(new THREE.Vector3(x, 0.82, 0), hookAt, i))}
        <group position={hookAt}>
          <mesh geometry={g.hookBend} material={m.hook} position={[0, -0.04, 0]} castShadow />
          <mesh geometry={g.hookShank} material={m.hook} castShadow />
        </group>
      </group>

      {/* 3 bolt from behind: the panel's back, the purlin across it, two brackets on the purlin into the panel */}
      <group position={[FIXING_AT[2], 0.16, 0]} rotation={[0, Math.PI + 0.42, 0]} scale={0.68}>
        <group position={[-0.35, 0.02, 0]}>
          <mesh geometry={g.bolted.skins} material={skin} castShadow receiveShadow />
          <mesh geometry={g.bolted.core} material={m.edge} castShadow />
        </group>
        <group position={[0, 0.55, 0]}>
          {g.zp.map((p, i) => (
            <mesh key={i} geometry={p} material={m.galv} castShadow />
          ))}
          {[-0.2, 0.2].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              {g.lb.map((p, i) => (
                <mesh key={i} geometry={p} material={m.stainless} castShadow />
              ))}
              <mesh geometry={g.cap} material={m.screw} position={[0, 0.15, -0.006]} castShadow />
            </group>
          ))}
        </group>
      </group>

    </group>
  )
}
