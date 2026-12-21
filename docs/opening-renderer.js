import {createLandingRig} from './landing-rig.js'
import {landing} from './landing-data.js'
import * as THREE from 'three'
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js'
import { MeshoptDecoder } from './vendor/three/libs/meshopt_decoder.module.js'

const model = new URL('./model/milky-v5.glb', import.meta.url)

// In the bind pose each eye has a circular rim. Keep a 3D offset from that
// rim's center so the projection can follow the head without distorting it.
function eyeTracker(mesh) {
  const color = mesh.geometry.getAttribute('color')
  const point = new THREE.Vector3()
  const samples = []
  const radius = .0625, centerX = .15625, centerY = 3.1446125, rimDepth = .455
  const { smoothstep, lerp } = THREE.MathUtils
  for (let i = 0; i < color.count; i++) {
    mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld)
    const { x, y, z } = point
    if (z < .33 || Math.abs(y - centerY) > radius * 1.35) continue
    const side = x < 0 ? -1 : 1
    point.set(x - side * centerX, y - centerY, z - rimDepth).divideScalar(radius)
    if (Math.hypot(point.x, point.y) > 1.35) continue
    const rest = [color.getX(i), color.getY(i), color.getZ(i)]
    // Recover the slight gold gradient under the rim in the source mesh.
    const shade = smoothstep(-point.y, -.787, 4.275)
    samples.push({ i, side, offset: point.clone(), rest, shade })
  }

  let lastX, lastY
  return (x, y, turn) => {
    if (x === lastX && y === lastY) return
    lastX = x
    lastY = y
    const distance = Math.max(1, Math.hypot(x, y))
    const dx = .4 * x / distance
    const dy = .36 * y / distance
    for (const { i, side, offset, rest, shade } of samples) {
      if (!x && !y) {
        color.setXYZ(i, ...rest)
        continue
      }
      point.copy(offset).applyQuaternion(turn)
      const u = point.x, v = -point.y
      const r = Math.hypot(u, v)
      const skin = smoothstep(r, .94, 1.06)
      const edge = smoothstep(r, .28, .92)
      const light = 1 - smoothstep(Math.hypot(side * u + .32, v + .48), .08, .8)
      const iris = smoothstep(Math.hypot(u - dx, v - dy), .476, .596)
      const red = lerp(lerp(.435, .32, edge), .60, light)
      const green = lerp(lerp(.632, .52, edge), .774, light)
      const blue = lerp(lerp(.34, .23, edge), .49, light)
      color.setXYZ(i,
        lerp(lerp(.002, red, iris), 1 - shade * .096, skin),
        lerp(lerp(.002, green, iris), .635 - shade * .104, skin),
        lerp(lerp(.003, blue, iris), .075 - shade * .02, skin))
    }
    color.needsUpdate = true
  }
}

export async function createOpeningRenderer(canvas, size) {
  const settings = { alpha: true, antialias: true, preserveDrawingBuffer: true }
  const context = canvas.getContext('webgl2', settings)
  if (!context) return null

  const renderer = new THREE.WebGLRenderer({ canvas, context, ...settings })
  renderer.setClearAlpha(0)
  renderer.setSize(size, size, false)
  renderer.toneMapping = THREE.NeutralToneMapping
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xfff9f0, 0xffe1c6, 1.58))
  const key = new THREE.DirectionalLight(0xfff7e8, 2.15)
  key.position.set(3, 4, 3)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xfff8de, 1.65)
  rim.position.set(-3, 2, -2)
  scene.add(rim)

  try {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const { scene: character } = await loader.loadAsync(model.href)
    character.updateMatrixWorld(true)
    const skin = character.getObjectByProperty('isSkinnedMesh', true)
    const trackEyes = eyeTracker(skin)
    const bounds = new THREE.Box3().setFromObject(character, true)
    const half = (bounds.max.y - bounds.min.y) / (2 * .636)
    const camera = new THREE.OrthographicCamera(-half, half, half, -half, .1, 16)
    camera.position.z = 6
    const pivot = new THREE.Group()
    bounds.getCenter(character.position).negate()
    pivot.add(character)
    scene.add(pivot)

    const joint = name => {
      const bone = skin.skeleton.getBoneByName(name)
      const rest = bone.quaternion.clone()
      const rotation = new THREE.Euler()
      return (x, y, z) => bone.quaternion.setFromEuler(rotation.set(x, y, z)).premultiply(rest)
    }
    // The head bone tilts forward at rest. Yaw about the character's
    // vertical axis to keep both eyes level during a horizontal glance.
    const head = skin.skeleton.getBoneByName('Head')
    const restHead = head.getWorldQuaternion(new THREE.Quaternion())
    const toParent = head.parent.getWorldQuaternion(new THREE.Quaternion()).invert()
    const turn = new THREE.Euler()
    const look = new THREE.Quaternion()
    const left = joint('ThighL')
    const right = joint('ThighR')
    const shinL = joint('ShinL')
    const shinR = joint('ShinR')

    const rig = createLandingRig(skin)
    const lateral = new THREE.OrthographicCamera(-half,half,half,-half,.1,16)
    const origin = skin.skeleton.bones.map(b=>b.position.clone())
    const neutral = skin.skeleton.bones.map(b=>b.quaternion.clone())
    const center = bounds.getCenter(new THREE.Vector3())
    const ordinary = (time, gaze, peek = 0) => {
      rig.reset()
      const t = Math.min(1, time / 2800)
      const flight = Math.sin(Math.PI * t)
      const kick = flight * Math.sin(4 * Math.PI * t)
      const x = (gaze?.x || 0) * peek
      const y = (gaze?.y || 0) * peek
      turn.set(y * .12 - kick * .08, x * .15, 0, 'YXZ')
      look.setFromEuler(turn)
      head.quaternion.copy(look).multiply(restHead).premultiply(toParent)
      left(.1 * kick, 0, 0)
      right(-.1 * kick, 0, 0)
      shinL(.16 * (flight + kick), 0, 0)
      shinR(.16 * (flight - kick), 0, 0)
      // The outer canvas supplies the original path and roll.
      pivot.rotation.set(-.66 * flight, -.98 * flight + .23 * t, 0, 'YXZ')
      trackEyes(x, y, look)
      renderer.render(scene, camera)
    }

    // Use the same skeleton and orthographic camera for the hand-off from a
    // landing to the original cursor-following pose. No screen-space rotation.
    ordinary.land = (frame, blend, aspect, correction) => {
      const row = landing[frame]
      const {lerp} = THREE.MathUtils
      const pp = Math.min(1.66,2.35*aspect)
      const portraitY = .5 + .165*pp
      const target = center.y+(portraitY-.5)*2*half/pp
      const viewHalf = lerp(225 / row[7],half/pp,blend)
      lateral.top = viewHalf
      lateral.bottom = -viewHalf
      lateral.left = -viewHalf * (1.86 - .86 * blend)
      lateral.right = viewHalf * (1.86 - .86 * blend)
      lateral.position.set(
        lerp(row[19]-correction/row[7],center.x,blend)-center.x,
        lerp(row[20],target,blend)-center.y,
        6)
      lateral.updateProjectionMatrix()
      pivot.rotation.set(0,0,0)
      trackEyes(0,0,look)
      rig.pose(row)
      if(blend>0) skin.skeleton.bones.forEach((b,i)=>{
        b.quaternion.slerp(neutral[i],blend)
        b.position.lerp(origin[i],blend)
      })
      renderer.render(scene,lateral)
    }
    return ordinary
  } catch (error) {
    renderer.dispose()
    throw error
  }
}
