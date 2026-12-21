import { prepareFrames, prepareTurn, paintFrame, paintTurn, frameOffset } from './landing-player.js'
function peekAmount(time) {
  const remaining = Math.max(0, 1 - time / 420)
  return remaining * remaining * (3 - 2 * remaining)
}

// Match the two eye outlines in the 643 × 976 poster while the GLB loads
// or if the browser has no WebGL. Coordinates are in poster pixels.
function drawPosterEyes(context, gaze) {
  const { x, y } = gaze
  const distance = Math.max(1, Math.hypot(x, y))
  const cy = 111.1, radius = 16.5
  for (const cx of [280.2, 362.8]) {
    const green = context.createRadialGradient(cx + 4, cy - 8, 2, cx, cy, radius + 1)
    green.addColorStop(0, '#deefca')
    green.addColorStop(.55, '#a9cb8e')
    green.addColorStop(1, '#799d61')
    context.fillStyle = green
    context.beginPath()
    context.ellipse(cx, cy, radius, radius, 0, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#101015'
    context.beginPath()
    context.ellipse(cx + radius * .4 * x / distance, cy + radius * .36 * y / distance,
      radius * .53, radius * .53, 0, 0, Math.PI * 2)
    context.fill()
  }
}

export function createOpeningFigure(repaint) {
  const poster = new Image()
  poster.addEventListener('load', repaint, { once: true })
  poster.src = new URL('./model/milky-v5-front.webp', import.meta.url).href
  const surface = document.createElement('canvas')
  let render

  surface.addEventListener('webglcontextlost', () => {
    render = null
    repaint()
  })

  async function loadModel() {
    try {
      const { createOpeningRenderer } = await import('./opening-renderer.js')
      render = await createOpeningRenderer(surface, 1024)
      repaint()
    } catch (error) {
      render = null
      console.warn('Using the Milky portrait for the opening:', error)
      repaint()
    }
  }
  const glb = loadModel()
  // Pre-rendered 3D frames keep the landing on the recording clock even on
  // devices where live skinning 340k triangles cannot sustain 60 fps.
  const ready = prepareFrames().then(() => {
    prepareTurn().catch(() => { /* The live renderer handles unavailable samples. */ })
  }).catch(async () => { await glb })
  function land(context, n, width, height, blend, portrait) {
    const offset=frameOffset(n,width,height)
    if (!blend && paintFrame(context,n,width,height)) return
    if (blend && paintTurn(context,n,width,height,blend)) return
    if (render?.land) {
      const side=height*(1.86-.86*blend)
      render.land(n,blend,width/height,offset)
      context.drawImage(surface,(width-side)/2,0,side,height)
    } else {
      if (blend<1) {
        context.save()
        context.globalAlpha=1-blend
        paintFrame(context,n,width,height)
        context.restore()
      }
      if (!blend && n<76) return
      context.save()
      context.globalAlpha=blend||1
      context.translate(width/2,portrait.y)
      draw(context,0,portrait.size,null,0)
      context.restore()
    }
  }

  function draw(context, time, size, gaze, peek) {
    if (render) {
      render(time, gaze, peek)
      context.drawImage(surface, -size / 2, -size / 2, size, size)
    } else if (poster.naturalWidth) {
      // Keep the same framing while loading and on devices without WebGL.
      // The parent canvas still handles the entire fall, roll and replay.
      const h = size * .7
      const w = h * poster.naturalWidth / poster.naturalHeight
      const tilt = (gaze?.x || 0) * peek * .045
      context.rotate(tilt)
      context.translate(-w / 2, -h * .513)
      context.scale(w / poster.naturalWidth, h / poster.naturalHeight)
      context.drawImage(poster, 0, 0)
      if (peek && gaze) {
        context.globalAlpha = peek
        drawPosterEyes(context, gaze)
      }
    }
  }

  return { draw, peekAmount, ready, land }
}
