import type * as THREE from 'three'

/**
 * Compiles everything in the scene without stopping the page, as `gl.compileAsync` does, and is safe to leave. Three's
 * own asks each material whether its program is ready until all of them are, and one thrown away meanwhile (the page
 * left, a model swapped) has no program to ask: it failed in a timer, where nothing could catch it, and never said it
 * was done. Here a material thrown away counts as done.
 * A part alone can be given with the scene it stands in (`within`), whose lights and air it is compiled for.
 */
export function compileScene(gl: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera, within?: THREE.Scene): Promise<void> {
  const waiting = gl.compile(scene, camera, within) as unknown as Set<THREE.Material>
  return new Promise((resolve) => {
    const check = () => {
      for (const m of waiting) {
        const { currentProgram } = gl.properties.get(m) as { currentProgram?: { isReady(): boolean } }
        if (!currentProgram || currentProgram.isReady()) waiting.delete(m)
      }
      if (waiting.size === 0) resolve()
      else window.setTimeout(check, 10)
    }
    window.setTimeout(check, 10)
  })
}
