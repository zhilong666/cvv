(() => {
  const opening = document.querySelector('#opening')
  const cards = opening.querySelector('.opening-cards')
  const cardElements = Array.from(cards.children)
  const boostButton = opening.querySelector('.opening-boost')
  const riseButton = opening.querySelector('.opening-rise')
  const autoButton = opening.querySelector('.opening-auto')
  const projectPanel = document.querySelector('#panel')
  const canvas = opening.querySelector('.opening-warp')
  const context = canvas.getContext('2d')
  boostButton.disabled = riseButton.disabled = !context

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const nearPlane = .24
  const farPlane = 3.52
  const depthRange = farPlane - nearPlane
  const nearestDepth = -.62
  const automaticRate = .000052
  let seed = 314159
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }

  const trails = Array.from({ length: 96 }, (_, index) => {
    const angle = 2 * Math.PI * (index + random()) / 96
    const radius = .14 + random() * .87
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      phase: random(),
      size: .25 + random() ** 2 * 3.5,
      length: .25 + random() * 1.4,
      color: ['60,113,248', '67,175,255', '111,221,255', '169,199,255', '234,155,128'][index % 19 === 0 ? 4 : index % 4],
    }
  })

  let width = 0
  let height = 0
  let frame = 0
  let previousTime = 0
  let lastInput = -Infinity
  let strength = 0
  let speed = 0
  let trailTravel = 0
  let depth = 0
  let targetDepth = 0
  let cardOrigins = []
  let swipe = null
  let sceneVisible = false
  let autoEnabled = true
  let autoResumeAt = 0

  function wrap(value, range) {
    return value - Math.floor(value / range) * range
  }

  function resize() {
    width = opening.clientWidth
    height = opening.clientHeight
    const pixelScale = Math.min(devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(width * pixelScale)
    canvas.height = Math.round(height * pixelScale)
    context?.setTransform(pixelScale, 0, 0, pixelScale, 0, 0)
    layoutCards()
  }

  function layoutCards() {
    if (cards.hidden) return
    cardOrigins = cardElements.map(card => ({
      x: card.offsetLeft + card.offsetWidth / 2,
      y: card.offsetTop + card.offsetHeight / 2,
      width: card.offsetWidth,
      height: card.offsetHeight,
      depth: Number(card.dataset.depth),
    }))
    positionScene()
  }

  function positionScene() {
    const darkness = 1 - Math.exp(-Math.max(0, depth) * 1.5)
    const travel = depth * 1.55
    const centerX = width / 2
    const centerY = height / 2
    cardElements.forEach((card, index) => {
      const origin = cardOrigins[index]
      const z = nearPlane + wrap(origin.depth - nearPlane - travel, depthRange)
      // World X and Y stay fixed. Only Z changes, so every card follows a ray through the center.
      const zoom = 1 / z
      const x = centerX + (origin.x - centerX) * zoom
      const y = centerY + (origin.y - centerY) * zoom
      const opacity = Math.max(0, Math.min(1, (z - nearPlane) / .25, (3.18 - z) / 1.5))
      card.style.setProperty('--fall-card-x', x - origin.x + 'px')
      card.style.setProperty('--fall-card-y', y - origin.y + 'px')
      card.style.setProperty('--fall-card-scale', zoom)
      card.style.setProperty('--fall-card-opacity', opacity)
      card.style.setProperty('--fall-card-layer', Math.round((farPlane - z) * 100))
      const halfHeight = origin.height * zoom / 2
      const halfWidth = origin.width * zoom / 2
      const visibleHeight = Math.min(y + halfHeight, height) - Math.max(y - halfHeight, 0)
      const visibleWidth = Math.min(x + halfWidth, width) - Math.max(x - halfWidth, 0)
      const offscreen = opacity < .26 || Math.min(visibleHeight, visibleWidth) < 16
      if (card.inert !== offscreen) card.inert = offscreen
    })
    // A change in Z scales the character around the same point as the card projections.
    const characterZ = depth < 0 ? depth : 1.9 * (1 - Math.exp(-depth / 1.9))
    const turn = depth < 0 ? depth * 38 : (35 + 9 * Math.sin(depth * 2.8)) * darkness
    opening.style.setProperty('--fall-depth', darkness)
    opening.style.setProperty('--fall-scale', 1 / (1 + characterZ * .92))
    opening.style.setProperty('--fall-twist', turn + 'deg')
  }

  function canAnimate() {
    return sceneVisible && !document.hidden && !cards.hidden && !projectPanel.open && !reduced.matches
  }

  function canAdjustDepth() {
    if (!context || !height || !canAnimate()) return false
    const bounds = opening.getBoundingClientRect()
    return bounds.top >= -40 && bounds.bottom > innerHeight * .65
  }

  function paint() {
    const centerX = width / 2
    const centerY = height / 2
    const radius = Math.min(width, height)
    const intensity = Math.abs(speed)
    context.clearRect(0, 0, width, height)

    const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * .29)
    glow.addColorStop(0, 'rgba(158,216,255,' + intensity * .55 + ')')
    glow.addColorStop(.25, 'rgba(58,117,250,' + intensity * .32 + ')')
    glow.addColorStop(1, 'rgba(24,68,255,0)')
    context.fillStyle = glow
    context.fillRect(0, 0, width, height)

    context.save()
    context.globalCompositeOperation = 'lighter'
    context.lineCap = 'round'
    for (const trace of trails) {
      const phase = wrap(trace.phase - trailTravel, 1)
      const z = .11 + phase * 2.3
      const back = z + trace.length * (.16 + intensity * 1.38)
      const headX = centerX + trace.x * radius / z
      const headY = centerY + trace.y * radius / z
      const tailX = centerX + trace.x * radius / back
      const tailY = centerY + trace.y * radius / back
      if ((headX < 0 && tailX < 0) || (headX > width && tailX > width) ||
          (headY < 0 && tailY < 0) || (headY > height && tailY > height)) continue

      const alpha = intensity * Math.min(1, phase * 8, (1 - phase) * 7)
      const beam = context.createLinearGradient(tailX, tailY, headX, headY)
      beam.addColorStop(0, 'rgba(' + trace.color + ',0)')
      beam.addColorStop(.62, 'rgba(' + trace.color + ',' + alpha * .54 + ')')
      beam.addColorStop(1, 'rgba(' + trace.color + ',' + alpha + ')')
      context.strokeStyle = beam
      context.lineWidth = Math.min(19, (trace.size / z) * (.5 + intensity * 1.2))
      context.beginPath()
      context.moveTo(tailX, tailY)
      context.lineTo(headX, headY)
      context.stroke()

      if (trace.size > 1.65) {
        context.globalAlpha = .5
        context.lineWidth *= .34
        beam.addColorStop(.93, 'rgba(191,224,255,' + alpha + ')')
        context.stroke()
        context.globalAlpha = 1
      }
    }
    context.restore()
  }

  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
    speed = 0
    strength = 0
    lastInput = -Infinity
    context?.clearRect(0, 0, width, height)
  }

  function reset() {
    stop()
    depth = 0
    targetDepth = 0
    trailTravel = 0
    for (const property of ['--fall-depth', '--fall-scale', '--fall-twist']) {
      opening.style.removeProperty(property)
    }
    for (const card of cardElements) {
      for (const property of [
        '--fall-card-x', '--fall-card-y', '--fall-card-scale', '--fall-card-opacity', '--fall-card-layer',
      ]) {
        card.style.removeProperty(property)
      }
    }
    layoutCards()
  }

  function animate(now) {
    if (!canAnimate()) {
      targetDepth = depth
      stop()
      return
    }
    const elapsed = Math.min(45, Math.max(0, now - previousTime))
    previousTime = now
    const previousDepth = depth
    const automatic = opening.hasAttribute('data-autoplaying')
    const accelerating = now - lastInput < 140
    const target = accelerating ? strength : 0
    speed += (target - speed) * (1 - Math.exp(-elapsed / (accelerating ? 64 : 188)))
    depth += (targetDepth - depth) * (1 - Math.exp(-elapsed / 154))

    if (!accelerating && Math.abs(targetDepth - depth) < .0004) {
      depth = targetDepth
    }
    if (automatic && !swipe?.active && !accelerating && now > autoResumeAt) {
      const ramp = Math.min(1, (now - autoResumeAt) / 900)
      const advance = elapsed * automaticRate * ramp
      depth += advance
      targetDepth += advance
    }
    if (previousDepth !== depth) positionScene()

    if (Math.abs(speed) >= .012) {
      trailTravel += elapsed * Math.sign(speed) * (.00024 + Math.abs(speed) * .00175)
      paint()
    } else if (!accelerating && strength) {
      speed = 0
      strength = 0
      context?.clearRect(0, 0, width, height)
    }
    if (automatic || accelerating || speed !== 0 || targetDepth !== depth) {
      frame = requestAnimationFrame(animate)
    } else {
      stop()
    }
  }

  function wake() {
    if (frame) return
    layoutCards()
    previousTime = performance.now()
    frame = requestAnimationFrame(animate)
  }

  function syncAutomatic() {
    const gallery = opening.dataset.state === 'gallery'
    autoButton.hidden = !gallery || reduced.matches
    const focusedCard = cards.contains(document.activeElement) && document.activeElement.matches(':focus-visible')
    const shouldPlay = gallery && autoEnabled && !focusedCard && canAnimate()
    if (shouldPlay && !opening.hasAttribute('data-autoplaying')) autoResumeAt = performance.now() + 450
    opening.toggleAttribute('data-autoplaying', shouldPlay)
    if (shouldPlay) wake()
    if (!canAnimate()) {
      targetDepth = depth
      stop()
    }
  }

  function adjustDepth(amount) {
    const direction = Math.sign(amount)
    if ((targetDepth - depth) * direction < 0) targetDepth = depth
    const distance = Math.min(Math.abs(amount), height * .56) * 2 / height
    targetDepth = Math.max(nearestDepth, targetDepth + direction * distance)
    strength = direction * Math.min(1, Math.max(strength * direction, .26 + Math.abs(amount) / 95))
    lastInput = performance.now()
    autoResumeAt = lastInput + 950
    wake()
  }

  opening.addEventListener('wheel', event => {
    if (event.target.closest('.opening-controls') || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !canAdjustDepth()) return
    if (event.cancelable) event.preventDefault()
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1
    adjustDepth(event.deltaY * units)
  }, { passive: false })

  function touchPoint(event, id) {
    return Array.from(event.touches).find(touch => touch.identifier === id)
  }

  opening.addEventListener('touchstart', event => {
    if (event.target.closest('.opening-controls') || event.touches.length !== 1 || !canAdjustDepth()) {
      swipe = null
      return
    }
    const point = event.touches[0]
    swipe = { id: point.identifier, x: point.clientX, y: point.clientY, lastY: point.clientY, active: false }
  }, { passive: true })

  opening.addEventListener('touchmove', event => {
    const point = swipe && touchPoint(event, swipe.id)
    if (!point || event.touches.length !== 1 || !canAdjustDepth()) return
    const distance = Math.abs(point.clientY - swipe.y)
    if (!swipe.active && distance < Math.max(7, Math.abs(point.clientX - swipe.x))) return
    if (!event.cancelable) return
    event.preventDefault()
    swipe.active = true
    const delta = swipe.lastY - point.clientY
    swipe.lastY = point.clientY
    if (delta) adjustDepth(delta * 1.55)
  }, { passive: false })

  for (const event of ['touchend', 'touchcancel']) {
    opening.addEventListener(event, () => {
      if (swipe?.active) autoResumeAt = performance.now() + 950
      swipe = null
    }, { passive: true })
  }

  boostButton.addEventListener('click', () => {
    if (canAdjustDepth()) adjustDepth(height * .22)
  })
  riseButton.addEventListener('click', () => {
    if (canAdjustDepth()) adjustDepth(-height * .22)
  })
  autoButton.addEventListener('click', () => {
    autoEnabled = !autoEnabled
    if (!autoEnabled) {
      targetDepth = depth
      stop()
    }
    autoButton.textContent = autoEnabled ? '暂停自动下坠' : '继续自动下坠'
    syncAutomatic()
  })
  opening.querySelector('.opening-replay').addEventListener('click', reset)
  reduced.addEventListener('change', () => {
    if (reduced.matches) reset()
    syncAutomatic()
  })
  document.addEventListener('visibilitychange', syncAutomatic)
  cards.addEventListener('focusin', syncAutomatic)
  cards.addEventListener('focusout', () => queueMicrotask(syncAutomatic))
  new IntersectionObserver(([entry]) => {
    sceneVisible = entry.isIntersecting && entry.intersectionRatio >= .5
    syncAutomatic()
  }, { threshold: [.5] }).observe(opening)
  const stateObserver = new MutationObserver(syncAutomatic)
  stateObserver.observe(opening, { attributes: true, attributeFilter: ['data-state'] })
  stateObserver.observe(projectPanel, { attributes: true, attributeFilter: ['open'] })
  new ResizeObserver(resize).observe(opening)
  new MutationObserver(() => {
    layoutCards()
    syncAutomatic()
  }).observe(cards, { attributes: true, attributeFilter: ['hidden'] })
})()
