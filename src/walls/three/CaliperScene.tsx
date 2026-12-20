import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { prefersReducedMotion } from '../../lib/motion'
import { smooth } from '../../facade/progress'
import { disposeWallKit, slab, slabs, useWallTextures, wallKit } from './kit'

/**
 * Factory precision, in a small scene: a digital caliper closes on an insulated curtain wall's edge and reads 100.0 mm, at
 * one place along it and then at another, the same. It plays once each time it comes into view, and stands there. Centred
 * on the origin; `CALIPER_SIZE` is what the camera fits.
 */

export const CALIPER_SIZE: [number, number] = [0.74, 0.44]
/** the moment of its sequence that it stands at (s) */
export const CALIPER_STILL = 6.4
/** the panel's thickness, its leaves', and how high it lies */
const T = 0.1
const LEAF = 0.015
const Y = 0.06

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

/** the site's own typeface, for the numbers drawn on a display */
const FACE = typeof document === 'undefined' ? 'sans-serif' : getComputedStyle(document.body).fontFamily || 'sans-serif'

/** a face for a digital display: numbers in the brand's yellow on black, drawn again only when they change */
function useDisplay(w = 256, h = 112) {
  const d = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    let last = ''
    const write = (big: string, unit: string) => {
      const k = `${big}|${unit}`
      if (k === last) return
      last = k
      const c = canvas.getContext('2d')!
      c.fillStyle = '#0b0c0d'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#fdd001'
      c.textBaseline = 'alphabetic'
      c.font = `800 ${Math.round(h * 0.62)}px ${FACE}`
      const bw = c.measureText(big).width
      c.font = `700 ${Math.round(h * 0.26)}px ${FACE}`
      const uw = c.measureText(unit).width
      const x = w - 14 - uw - 8 - bw
      c.font = `800 ${Math.round(h * 0.62)}px ${FACE}`
      c.fillText(big, x, h * 0.76)
      c.font = `700 ${Math.round(h * 0.26)}px ${FACE}`
      c.fillText(unit, w - 14 - uw, h * 0.76)
      tex.needsUpdate = true
    }
    write('0.0', 'kg')
    return { tex, write, material: new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) }
  }, [w, h])
  useEffect(
    () => () => {
      d.tex.dispose()
      d.material.dispose()
    },
    [d],
  )
  return d
}

export function CaliperScene({ live }: { live: { current: boolean } }) {
  const tex = useWallTextures()
  const m = useMemo(() => wallKit(tex, 'natural'), [tex])
  useEffect(() => () => disposeWallKit(m), [m])
  const invalidate = useThree((st) => st.invalidate)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const screen = useDisplay()
  const g = useMemo(() => {
    // a piece of the panel lying flat, its inner face up, its near long edge overhanging the blocks, so the jaws reach round it
    const leaves = slabs([slab(-0.32, 0.32, -0.2, 0.2, -LEAF, 0), slab(-0.32, 0.32, -0.2, 0.2, -T, -T + LEAF)]).rotateX(-Math.PI / 2)
    const core = slab(-0.32, 0.32, -0.2, 0.2, -T + LEAF, -LEAF).rotateX(-Math.PI / 2)
    return {
      leaves,
      core,
      block: new THREE.BoxGeometry(0.08, 0.06, 0.3).translate(0, 0.03, 0),
      // the caliper, standing: its beam upright, the fixed jaw at its foot, the slider with its display above
      beam: new THREE.BoxGeometry(0.028, 0.3, 0.005).translate(0, 0.15, 0),
      jaw: new THREE.BoxGeometry(0.02, 0.012, 0.085).translate(0, 0, -0.0425),
      slider: new THREE.BoxGeometry(0.1, 0.07, 0.018),
      face: new THREE.PlaneGeometry(0.084, 0.0368),
    }
  }, [])
  const mats = useMemo(
    () => ({
      steel: new THREE.MeshStandardMaterial({ color: '#dfe3e7', metalness: 0.55, roughness: 0.28 }),
      body: new THREE.MeshStandardMaterial({ color: '#25282b', metalness: 0.2, roughness: 0.55 }),
      block: new THREE.MeshStandardMaterial({ color: '#7a7f84', metalness: 0.3, roughness: 0.6 }),
      ground: new THREE.ShadowMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthWrite: false }),
    }),
    [],
  )
  useEffect(
    () => () => {
      Object.values(g).forEach((x) => x.dispose())
      Object.values(mats).forEach((x) => x.dispose())
    },
    [g, mats],
  )
  const caliper = useRef<THREE.Group>(null)
  const slider = useRef<THREE.Group>(null)
  const t = useRef(reduced ? CALIPER_STILL : 0)
  const was = useRef(false)
  // (asked for a first frame, so a box that is already open starts playing)
  useEffect(() => invalidate(), [invalidate])
  useFrame((_, delta) => {
    if (!reduced) {
      const on = live.current
      if (on && !was.current) t.current = 0
      was.current = on
      if (on && t.current < CALIPER_STILL) {
        t.current = Math.min(CALIPER_STILL, t.current + Math.min(delta, 1 / 20))
        invalidate()
      }
    }
    const s = t.current
    // in to the edge, closed, read, opened, out; along the edge, and again, where it stays
    const at = (a: number, stays = false) => ({
      inn: ease(smooth(a, a + 0.6, s)) * (stays ? 1 : 1 - ease(smooth(a + 2.4, a + 2.9, s))),
      shut: ease(smooth(a + 0.7, a + 1.3, s)) * (stays ? 1 : 1 - ease(smooth(a + 2.1, a + 2.4, s))),
    })
    const one = at(0.3)
    const two = at(4.0, true)
    const along = ease(smooth(3.2, 3.95, s))
    const inn = Math.max(one.inn, two.inn)
    const gap = T + 0.034 * (1 - Math.max(one.shut, two.shut))
    caliper.current?.position.set(-0.13 + 0.26 * along, Y - 0.012, 0.215 + 0.12 * (1 - inn))
    if (slider.current) slider.current.position.y = 0.012 + gap + 0.006
    screen.write((gap * 1000).toFixed(1), 'mm')
  }, -2)
  return (
    <group position={[0, -0.14, 0]}>
      <mesh geometry={g.leaves} material={[m.concrete, m.edge, m.outer]} position={[0, Y + T, -0.05]} castShadow receiveShadow />
      <mesh geometry={g.core} material={m.core} position={[0, Y + T, -0.05]} castShadow receiveShadow />
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} geometry={g.block} material={mats.block} position={[x, 0, -0.08]} castShadow receiveShadow />
      ))}
      <group ref={caliper}>
        <mesh geometry={g.beam} material={mats.steel} castShadow />
        <mesh geometry={g.jaw} material={mats.steel} position={[0, 0.006, 0]} castShadow />
        <group ref={slider}>
          <mesh geometry={g.jaw} material={mats.steel} castShadow />
          <group position={[0, 0.047, 0.007]}>
            <mesh geometry={g.slider} material={mats.body} castShadow />
            <mesh geometry={g.face} material={screen.material} position={[0, 0, 0.0091]} />
          </group>
        </group>
      </group>
      <mesh position={[0, -0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.ground} receiveShadow>
        <planeGeometry args={[4, 4]} />
      </mesh>
    </group>
  )
}
