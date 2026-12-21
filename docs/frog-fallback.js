const pitchCount = 16
const yawCount = 36
const tile = 264
const columns = 6
const pitchOffset = -.27
const fullTurn = 2 * Math.PI

function framePair(angle, count) {
  const turn = ((angle % fullTurn) + fullTurn) % fullTurn
  const position = turn / fullTurn * count
  const index = Math.floor(position) % count
  return [index, (index + 1) % count, position % 1]
}

// Browsers without WebGL can rotate through rendered views of the same model.
export async function createFrogFallback(context, repaint, initialPitch) {
  const rows = new Map()
  const blendCanvas = document.createElement('canvas')
  blendCanvas.width = blendCanvas.height = tile
  const blend = blendCanvas.getContext('2d')
  blend.globalCompositeOperation = 'lighter'

  function loadRow(index) {
    const cached = rows.get(index)
    if (cached) {
      rows.delete(index)
      rows.set(index, cached)
      return cached
    }

    const image = new Image()
    const row = { image: null }
    row.ready = new Promise(resolve => {
      image.onload = () => {
        row.image = image
        resolve(image)
        if (rows.get(index) === row) repaint()
      }
      image.onerror = () => resolve(null)
    })
    image.src = new URL(`./model/angles/pitch-${index}.webp`, import.meta.url).href
    rows.set(index, row)
    if (rows.size > 5) rows.delete(rows.keys().next().value)
    return row
  }

  const [start, next, mix] = framePair(initialPitch - pitchOffset, pitchCount)
  let previous = await loadRow(mix < .5 ? start : next).ready
  if (!previous) throw new Error('The model preview could not be loaded')

  function addFrame(image, frame, opacity) {
    if (opacity <= 0) return
    blend.globalAlpha = opacity
    const x = (frame % columns) * tile
    const y = Math.floor(frame / columns) * tile
    blend.drawImage(image, x, y, tile, tile, 0, 0, tile, tile)
  }

  function draw({ width, height, yaw, pitch }) {
    const [first, second, pitchMix] = framePair(pitch - pitchOffset, pitchCount)
    const [left, right, yawMix] = framePair(yaw, yawCount)
    const lower = loadRow(first).image
    const upper = loadRow(second).image
    previous = (pitchMix < .5 ? lower || upper : upper || lower) || previous
    blend.clearRect(0, 0, tile, tile)
    if (lower && upper) {
      addFrame(lower, left, (1 - pitchMix) * (1 - yawMix))
      addFrame(lower, right, (1 - pitchMix) * yawMix)
      addFrame(upper, left, pitchMix * (1 - yawMix))
      addFrame(upper, right, pitchMix * yawMix)
    } else {
      addFrame(previous, left, 1 - yawMix)
      addFrame(previous, right, yawMix)
    }
    const size = Math.min(width, height)
    context.drawImage(blendCanvas, (width - size) / 2, (height - size) / 2, size, size)
  }

  return { draw }
}
