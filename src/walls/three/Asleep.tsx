import { useCallback, useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useIsCompact } from '../../lib/motion'

/**
 * A scene drawn only while its section is near the screen. Every scene on the page is asked for a few frames each time the
 * page has moved, seen or not, and the browser keeps back what an unseen canvas draws until it is first shown: a scene low
 * on the page then drew all of it at once, up to a second's pause as its section arrived. Told here whether to draw this
 * frame: the first few as the scene is made (its picture, its shaders), then none until the section is a screen away; and
 * each one sent to the graphics card as it is drawn, never kept back. A phone keeps its own way (Stage3D: Carried), its scenes scrolling as pictures.
 */
export function useAwake() {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  const compact = useIsCompact()
  const near = useRef(false)
  const first = useRef(12)
  useEffect(() => {
    if (compact) return
    const canvas = gl.domElement
    const io = new IntersectionObserver(
      (es) => {
        near.current = es[es.length - 1].isIntersecting
        if (near.current) invalidate()
      },
      { rootMargin: '120% 0px' },
    )
    io.observe(canvas.closest('article, section') ?? canvas)
    return () => io.disconnect()
  }, [gl, invalidate, compact])
  return useCallback(() => {
    if (compact) return true
    if (!near.current && first.current-- <= 0) return false
    // (once this frame is drawn)
    queueMicrotask(() => gl.getContext().flush())
    return true
  }, [gl, compact])
}

/** the same for a scene that does not draw itself: put last in its Stage3D, it does the drawing */
export function Asleep() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const awake = useAwake()
  useFrame(() => {
    if (awake()) gl.render(scene, camera)
  }, 1)
  return null
}
