import {sprites, headX} from './landing/sprites.js'
import {frames} from './landing/frames.js'
import { turn, settleCamera } from './landing/turn.js'
const sheets = new Map()
let prepared, followThrough
export const last = sprites.length - 1
export const sample = ms => Math.max(0,Math.min(last, Math.round(ms*.06)))

function decode(rects) {
  const loaded=[]
  for (const rect of rects) {
    if(!rect || sheets.has(rect[0])) continue
    const file=new Image()
    file.decoding='async'
    file.src=frames[rect[0]]
    sheets.set(rect[0],file)
    loaded.push(file.decode())
  }
  return Promise.all(loaded)
}

// The comparison view never needs the return-to-camera frames. Prioritize the
// visible jump on the homepage, then prepare the pointer-triggered turn.
export function prepareFrames() {
  return prepared ??= decode(sprites)
}

export function prepareTurn() {
  return followThrough ??= decode(turn)
}

// On tall screens the head would leave the frame during the dip. Pan only
// enough to keep the face visible without resizing Milky's individual limbs.
export function frameOffset(n,w,h) {
  const margin=Math.max(0,Math.min(1,(1.25-w/h)/.85))
  return margin * (417.5-headX[n]) * .83
}

export function paintFrame(ctx,n,w,h) {
  const rect=sprites[n]
  if (!rect) return true
  const [key,x,y,sw,sh]=rect
  const image=sheets.get(key)
  if (!image?.naturalWidth) return false
  const k=h/450
  ctx.drawImage(image, w*.5+(x-417.5+frameOffset(n,w,h))*k,y*k,sw*k,sh*k)
  return true
}

// The follow-through is sampled from the same corrected joint surfaces as
// the last landing pose. Reproject them into the responsive portrait camera.
export function paintTurn(ctx,n,w,h,blend) {
  const t = Math.max(0,Math.min(1,blend))
  const [key,x,y,sw,sh]=turn[Math.round(t*(turn.length-1))]
  const image=sheets.get(key)
  if (!image?.naturalWidth) return false
  const [cx,cy,sc]=settleCamera
  const half=(3.34615925-.00177688)/(2*.636)
  const size=Math.min(1.66,2.35*w/h)
  const zoom=h/(2*((1-t)*225/sc+t*half/size))
  const x0=(cx-frameOffset(n,w,h)/sc)*(1-t)
  const y0=cy*(1-t)+(1.673968+.33*half)*t
  ctx.drawImage(image,w*.5+(x-x0)*zoom,h*.5+(y0-y)*zoom,sw*zoom,sh*zoom)
  return true
}
