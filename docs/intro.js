(() => {
  const opening = document.querySelector('#opening')
  const canvas = opening.querySelector('.opening-figure')
  const ink = canvas.getContext('2d')
  const displayName = opening.querySelector('.opening-display-name')
  const start = opening.querySelector('.opening-start')
  const trigger = opening.querySelector('.figure-trigger')
  const replay = opening.querySelector('.opening-replay')
  const depthControls = opening.querySelector('.opening-depth-controls')
  const cards = opening.querySelector('.opening-cards')
  const links = opening.querySelector('.opening-links')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const duration = 2800
  const frameInterval = 1000 / 240
  const revealTime = 1740
  const portraitFocus = { x: 0, y: -.13 }

  // Time, height, scale and roll. The character stays on the horizontal centerline.
  const poses = [
    [0,    .54, 2.42, -.08],
    [280,  .66, 2.43, -.47],
    [620,  .91, 2.28, -.93],
    [1000, .79, 1.96, -.23],
    [1230, .70, 1.75,  .09],
    [1610, .52, 1.46,  .41],
    [revealTime, .50, 1.34, .72],
    [1920, .50, 1.17, 1.28],
    [2290, .50, .79, 2.57],
    [2800, .50, .57, 3.67],
  ]
  const tangents = poses.map((pose, key) => pose.map((value, channel) => {
    if (channel === 0 || key === 0 || key === poses.length - 1) return 0
    const before = poses[key - 1]
    const after = poses[key + 1]
    const incomingTime = pose[0] - before[0]
    const outgoingTime = after[0] - pose[0]
    const incoming = (value - before[channel]) / incomingTime
    const outgoing = (after[channel] - value) / outgoingTime
    // Preserve momentum through a pose, while easing through a reversal.
    if (incoming * outgoing <= 0) return 0
    const weightBefore = 2 * outgoingTime + incomingTime
    const weightAfter = outgoingTime + 2 * incomingTime
    return (weightBefore + weightAfter) / (weightBefore / incoming + weightAfter / outgoing)
  }))
  const track = Array.from(
    { length: Math.round(duration / frameInterval) + 1 },
    (_, index) => interpolatePose(index * frameInterval),
  )

  let width = 0
  let height = 0
  let frame = 0
  let began
  let state = 'idle'
  let current = poses[0]
  let character
  let portrait
  const again = opening.querySelector('.landing-replay')
  let arrival = 0, arriving = false, shownFrame = -1, turning = false, turnAmount = 0
  let playAfterTurn = false, prepared = false
  let timeOrigin
  function cancelArrival() {
    cancelAnimationFrame(arrival)
    arrival = 0
    arriving = turning = false
    shownFrame = -1
    delete opening.dataset.arrival
  }

  function paintArrival() {
    if (!portrait || !character || shownFrame < 0) return
    ink.clearRect(0,0,width,height)
    character.land(ink,shownFrame,width,height,turnAmount,portrait)
  }

  function tickArrival(now) {
    if (timeOrigin === undefined) timeOrigin = now
    const t = now-timeOrigin
    const n = Math.min(113,Math.round(t*60/1000))
    if (n !== shownFrame) {
      shownFrame = n
      paintArrival()
    }
    if (t < 1900) arrival = requestAnimationFrame(tickArrival)
    else {
      arrival=0
      arriving=false
      opening.dataset.arrival='landed'
    }
  }

  function beginArrival() {
    if (!prepared || state!=='idle' || !ink) return
    cancelArrival()
    playAfterTurn=false
    resetGaze()
    if (reduced.matches) { figure(current); return }
    turnAmount=0
    arriving=true
    shownFrame=0
    timeOrigin=undefined
    ink.clearRect(0,0,width,height)
    // Restart the lettering on the same clock as the character.
    opening.dataset.arrival='waiting'
    opening.getBoundingClientRect()
    opening.dataset.arrival='playing'
    arrival=requestAnimationFrame(tickArrival)
  }

  function faceViewer(play) {
    playAfterTurn ||= play
    if (turning) return
    turning=true
    let origin
    function step(now) {
      origin ??= now
      const t=Math.min(1,(now-origin)/(playAfterTurn?330:540))
      turnAmount=t*t*(3-2*t)
      paintArrival()
      if (t<1) {arrival=requestAnimationFrame(step);return}
      cancelArrival()
      figure(current)
      if (playAfterTurn) {playAfterTurn=false;enter()}
      else moveGaze(gazeTarget.x,gazeTarget.y)
    }
    arrival=requestAnimationFrame(step)
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && arriving) beginArrival()
  })
  again.addEventListener('click',beginArrival)
  const gaze = { x: 0, y: 0 }
  const gazeTarget = { x: 0, y: 0 }
  let gazeFrame = 0
  let lastGazeTime = 0

  function interpolatePose(time) {
    const stop = poses.findIndex(row => row[0] >= time)
    if (stop < 0) return poses.at(-1)
    if (stop === 0) return poses[0]
    const previous = poses[stop - 1]
    const next = poses[stop]
    const span = next[0] - previous[0]
    const t = (time - previous[0]) / span
    const from = (1 + 2 * t) * (1 - t) ** 2
    const to = t ** 2 * (3 - 2 * t)
    const leave = t * (1 - t) ** 2 * span
    const arrive = t ** 2 * (t - 1) * span
    return previous.map((value, channel) => channel === 0 ? time :
      from * value + to * next[channel] +
      leave * tangents[stop - 1][channel] + arrive * tangents[stop][channel])
  }

  function getPose(time) {
    // Interpolate between samples when presentation times fall between 240 Hz samples.
    const position = time / frameInterval
    const index = Math.min(Math.floor(position), track.length - 2)
    const mix = position - index
    return track[index].map((value, channel) => value + (track[index + 1][channel] - value) * mix)
  }

  function figure(pose) {
    if (!ink || !width) return
    if (shownFrame>=0) { paintArrival();return }
    if (state==='idle' && !prepared && !reduced.matches) return
    ink.clearRect(0, 0, width, height)
    if (!character || !portrait) return
    const [time, y, zoom, roll] = pose
    const flightScale = Math.min(height / 365, width / 485)
    const portraitScale = Math.min(height / 340, width / 330)
    const portraitWeight = Math.max(0, 1 - time / 1000) ** 2
    const flightSize = 334 * (flightScale + (portraitScale - flightScale) * portraitWeight) * zoom
    const focusX = portraitFocus.x * Math.cos(roll) - portraitFocus.y * Math.sin(roll)
    const focusY = portraitFocus.x * Math.sin(roll) + portraitFocus.y * Math.cos(roll)
    const flightY = height * (y + (.5 - y) * portraitWeight) - focusY * flightSize * portraitWeight
    const peek = character.peekAmount(time)
    const size = flightSize + (portrait.size - flightSize) * peek
    ink.save()
    ink.translate(width / 2 - focusX * flightSize * portraitWeight * (1 - peek),
      flightY + (portrait.y - flightY) * peek)
    ink.rotate(roll * (1 - peek))
    character.draw(ink, time, size, peek ? gaze : null, peek)
    ink.restore()
  }

  function animateGaze(now) {
    gazeFrame = 0
    const elapsed = Math.max(0, Math.min(50, now - lastGazeTime))
    const easing = 1 - Math.exp(-elapsed / 72)
    lastGazeTime = now
    gaze.x += (gazeTarget.x - gaze.x) * easing
    gaze.y += (gazeTarget.y - gaze.y) * easing
    if (Math.hypot(gazeTarget.x - gaze.x, gazeTarget.y - gaze.y) > .002) {
      gazeFrame = requestAnimationFrame(animateGaze)
    } else {
      Object.assign(gaze, gazeTarget)
    }
    figure(current)
  }

  function moveGaze(x, y) {
    if (state !== 'idle' || reduced.matches) return
    gazeTarget.x = Math.max(-1, Math.min(1, x))
    gazeTarget.y = Math.max(-1, Math.min(1, y))
    if (arriving || !prepared) return
    if (shownFrame>=0) {
      if (!turning && (x || y)) faceViewer(false)
      return
    }
    if (gazeFrame) return
    lastGazeTime = performance.now()
    gazeFrame = requestAnimationFrame(animateGaze)
  }

  function resetGaze() {
    cancelAnimationFrame(gazeFrame)
    gazeFrame = 0
    gaze.x = gaze.y = gazeTarget.x = gazeTarget.y = 0
  }

  function fitDisplayName() {
    if (width && displayName.offsetWidth) {
      displayName.style.setProperty('--display-name-scale', Math.min(1.6, width * .94 / displayName.offsetWidth))
    }
  }

  function resize() {
    const bounds = opening.getBoundingClientRect()
    width = bounds.width
    height = bounds.height
    const size = Math.min(height * 1.66, width * 2.35)
    const portraitOffset = height * .06
    const y = height * .44 + size * .165 + portraitOffset
    portrait = { size, y }
    const top = y - size * .318
    const bottom = Math.min(height, y + size * .318)
    opening.style.setProperty('--display-name-anchor', top - portraitOffset + 'px')
    opening.style.setProperty('--peek-top', top + 'px')
    opening.style.setProperty('--portrait-chest', y + size * .018 + 'px')
    trigger.style.setProperty('--peek-width', Math.min(width, size * .36) + 'px')
    trigger.style.setProperty('--peek-height', bottom - top + 'px')
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    if (ink) ink.setTransform(ratio, 0, 0, ratio, 0, 0)
    fitDisplayName()
    figure(current)
  }

  function showCards(visible) {
    cards.hidden = !visible
    cards.inert = !visible
    depthControls.hidden = !visible
  }

  function finish(focusReplay) {
    cancelAnimationFrame(frame)
    state = opening.dataset.state = 'gallery'
    current = poses.at(-1)
    figure(current)
    showCards(true)
    replay.hidden = false
    start.hidden = true
    if (focusReplay) replay.focus({ preventScroll: true })
  }

  function animate(now) {
    if (began === undefined) began = now
    const time = now - began
    if (time >= duration) {
      finish(opening.contains(document.activeElement) && !links.contains(document.activeElement))
      return
    }
    current = getPose(time)
    figure(current)
    if (time >= revealTime && cards.hidden) showCards(true)
    frame = requestAnimationFrame(animate)
  }

  function enter() {
    if (state !== 'idle') return
    if (!arriving && shownFrame>=0 && !reduced.matches) {
      faceViewer(true)
      return
    }
    cancelArrival()
    cancelAnimationFrame(gazeFrame)
    gazeFrame = 0
    if (reduced.matches || !ink) {
      finish(true)
      return
    }
    state = opening.dataset.state = 'flight'
    began = undefined
    frame = requestAnimationFrame(animate)
  }

  function restart() {
    cancelAnimationFrame(frame)
    resetGaze()
    state = 'idle'
    delete opening.dataset.state
    showCards(false)
    replay.hidden = true
    start.hidden = false
    current = poses[0]
    figure(current)
    start.focus({ preventScroll: true })
    opening.getBoundingClientRect()
    enter()
  }

  start.addEventListener('click', enter)
  trigger.addEventListener('click', enter)
  replay.addEventListener('click', restart)
  opening.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || state !== 'idle' || !width || !height) return
    const bounds = opening.getBoundingClientRect()
    const x = (event.clientX - bounds.left - width / 2) / (width * .43)
    const y = (event.clientY - bounds.top - height / 2) / (height * .43)
    moveGaze(x, y)
  }, { passive: true })
  opening.addEventListener('pointerleave', () => moveGaze(0, 0))
  window.addEventListener('blur', () => moveGaze(0, 0))
  links.addEventListener('click', event => {
    if (!event.target.closest('a')) return
    if (state === 'flight') finish(false)
  })
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return
    cancelArrival()
    resetGaze()
    if (state === 'flight') finish(false)
    if (state === 'idle') figure(current)
  })
  new ResizeObserver(resize).observe(opening)
  document.fonts.ready.then(fitDisplayName)
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting || !ink) return
    visibility.disconnect()
    import('./intro-figure.js').then(({ createOpeningFigure }) => {
      character = createOpeningFigure(() => figure(current))
      character.ready.then(() => {
        prepared=true
        if (state==='idle') beginArrival()
        else figure(current)
      })
    }).catch(error => {
      prepared = true
      cancelArrival()
      console.warn('The opening figure could not be loaded:', error)
    })
  })
  visibility.observe(opening)
})()
