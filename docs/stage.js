(() => {
  const stage = document.querySelector('#stage')
  const canvas = document.querySelector('#sculpture')
  const context = canvas.getContext('2d')
  const lock = document.querySelector('#lock')
  const lockText = document.querySelector('#lock-text')
  const reset = document.querySelector('#reset')
  const status = document.querySelector('#stage-status')
  const hint = document.querySelector('#stage-hint')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  const initial = { yaw: -.46, pitch: -.27 }
  const view = {
    ...initial, locked: false, pointer: null, width: 0, height: 0, density: 1, frame: 0, visible: false,
  }
  let modelView
  let modelLoading = false

  function paint() {
    if (!view.width) return
    const { width, height } = view
    context.clearRect(0, 0, width, height)
    context.save()
    context.strokeStyle = '#f4f0db35'
    context.setLineDash([2, 5])
    context.beginPath()
    context.arc(width * .5, height * .485, Math.min(width, height) * .207 * 2.02, 0, 2 * Math.PI)
    context.stroke()
    context.restore()
    modelView?.draw(view)
  }

  async function prepareModel() {
    if (modelLoading || modelView) return
    modelLoading = true
    const layer = document.createElement('canvas')
    layer.className = 'frog-render-layer'
    layer.setAttribute('aria-hidden', 'true')

    try {
      const { createFrogRenderer } = await import('./frog-model.js')
      modelView = await createFrogRenderer(layer)
    } catch (error) {
      console.warn('3D rendering could not start:', error)
    }

    if (modelView) {
      canvas.after(layer)
      stage.dataset.model = 'webgl'
    } else {
      try {
        const { createFrogFallback } = await import('./frog-fallback.js')
        modelView = await createFrogFallback(context, paint, view.pitch)
        stage.dataset.model = 'fallback'
      } catch (error) {
        console.error('The model could not be displayed:', error)
        stage.dataset.model = 'unavailable'
        updateControls()
      }
    }
    refreshAnimation()
  }

  function refreshAnimation() {
    if (view.frame) cancelAnimationFrame(view.frame)
    view.frame = 0
    paint()
    if (!modelView || !view.visible || view.locked || view.pointer || reduced.matches || document.hidden) return
    let previousTime
    function animate(time) {
      const interval = previousTime === undefined ? 0 : Math.min(36, time - previousTime)
      view.yaw += interval * .00024
      previousTime = time
      paint()
      view.frame = requestAnimationFrame(animate)
    }
    view.frame = requestAnimationFrame(animate)
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect()
    const density = Math.min(1.75, window.devicePixelRatio || 1)
    view.density = density
    view.width = bounds.width
    view.height = bounds.height
    canvas.width = Math.round(bounds.width * density)
    canvas.height = Math.round(bounds.height * density)
    context.setTransform(density, 0, 0, density, 0, 0)
    paint()
  }

  function endDrag(event) {
    if (view.pointer?.id !== event.pointerId) return
    view.pointer = null
    delete canvas.dataset.dragging
    refreshAnimation()
  }

  function updateControls() {
    lock.setAttribute('aria-pressed', String(view.locked))
    lockText.textContent = view.locked ? '解锁' : '锁定'
    stage.toggleAttribute('data-locked', view.locked)
    if (stage.dataset.model === 'unavailable') {
      status.textContent = '模型加载失败'
      return
    }
    status.textContent = view.locked ? '已锁定' : reduced.matches ? '手动' : '动态'
    hint.textContent = view.locked ? '解锁后旋转' : '拖动旋转'
    canvas.setAttribute('aria-label', view.locked
      ? '奶蛙模型的视角已锁定。'
      : '用拖动或方向键旋转奶蛙模型。')
  }

  if (context) {
    new ResizeObserver(resize).observe(canvas)
    new IntersectionObserver(([entry]) => {
      view.visible = entry.isIntersecting
      if (view.visible) prepareModel()
      refreshAnimation()
    }).observe(canvas)
    document.addEventListener('visibilitychange', refreshAnimation)
    reduced.addEventListener('change', () => {
      updateControls()
      refreshAnimation()
    })
    updateControls()

    lock.addEventListener('click', () => {
      view.locked = !view.locked
      if (view.pointer) {
        const pointerId = view.pointer.id
        view.pointer = null
        delete canvas.dataset.dragging
        if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId)
      }
      updateControls()
      refreshAnimation()
    })

    reset.addEventListener('click', () => {
      Object.assign(view, initial)
      refreshAnimation()
    })

    canvas.addEventListener('pointerdown', event => {
      if (view.locked || view.pointer || event.button !== 0) return
      view.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }
      canvas.setPointerCapture(event.pointerId)
      canvas.dataset.dragging = ''
      refreshAnimation()
    })

    canvas.addEventListener('pointermove', event => {
      const pointer = view.pointer
      if (pointer?.id !== event.pointerId) return
      view.yaw += (event.clientX - pointer.x) * .012
      view.pitch += (event.clientY - pointer.y) * .012
      pointer.x = event.clientX
      pointer.y = event.clientY
      paint()
    })

    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, endDrag)

    const rotations = {
      ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, -.16], ArrowDown: [0, .16],
    }
    canvas.addEventListener('keydown', event => {
      const rotation = rotations[event.key]
      if (!rotation || view.locked) return
      event.preventDefault()
      view.yaw += rotation[0]
      view.pitch += rotation[1]
      paint()
    })
  } else {
    status.textContent = '不可用'
    hint.textContent = '当前浏览器无法绘制交互动效。'
    lock.disabled = true
    reset.disabled = true
  }
})()
