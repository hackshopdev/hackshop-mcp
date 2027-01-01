import * as THREE from 'three'

// Allocate a single-sample buffer only after repeated slow frames. Base its
// size on the visible canvas. A small phone can keep all its CSS pixels.
function preview(gl) {
  const scale = gl.getPixelRatio()
  const shadows = gl.shadowMap.enabled
  const size = new THREE.Vector2()
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  const image = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: target.texture, depthTest: false, depthWrite: false }),
  )
  const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  lens.position.z = 1

  return {
    draw(scene, camera) {
      gl.getSize(size)
      const ratio = Math.min(scale, Math.sqrt(225000 / Math.max(1, size.x * size.y)))
      if (gl.getPixelRatio() !== ratio) gl.setPixelRatio(ratio)
      gl.getDrawingBufferSize(size)
      target.setSize(Math.max(1, size.x), Math.max(1, size.y))
      gl.shadowMap.enabled = false
      gl.setRenderTarget(target)
      try {
        gl.render(scene, camera)
      } finally {
        gl.setRenderTarget(null)
      }
      gl.render(image, lens)
    },
    restore() {
      gl.shadowMap.enabled = shadows
      if (gl.getPixelRatio() !== scale) gl.setPixelRatio(scale)
    },
  }
}

// Only the picture changes. Reuse the existing poses, material assignments,
// camera and clock. A single expensive startup or a hidden tab is not a signal.
export function experimentFrames() {
  let slow = 0, reduced, visit = 0, previous = 0
  return (gl, scene, camera) => {
    const frame = ++visit
    if (!reduced) {
      const start = performance.now()
      gl.render(scene, camera)
      requestAnimationFrame(() => {
        const now = performance.now()
        if (start - previous > 250) slow = 0
        previous = now
        slow = !document.hidden && now - start > 85 ? slow + 1 : 0
        if (slow === 3 && gl.extensions.has('EXT_color_buffer_float')) reduced = preview(gl)
      })
      return
    }
    reduced.draw(scene, camera)
    // Settle on idle animation ticks instead of a timer. A slow machine can
    // take longer than a timer to paint, even while motion is continuous.
    requestAnimationFrame(() => {
      if (frame !== visit) return
      requestAnimationFrame(() => {
        if (frame !== visit) return
        reduced.restore()
        gl.render(scene, camera)
      })
    })
  }
}
