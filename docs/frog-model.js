import * as THREE from 'three'
import { GLTFLoader } from './vendor/three/loaders/GLTFLoader.js'
import { MeshoptDecoder } from './vendor/three/libs/meshopt_decoder.module.js'

const modelUrl = new URL('./model/frog.glb', import.meta.url)
const facing = 1.79

export async function createFrogRenderer(canvas, { capture = false } = {}) {
  const settings = { alpha: true, antialias: true, preserveDrawingBuffer: capture }
  const context = canvas.getContext('webgl2', settings)
  if (!context) return null

  const renderer = new THREE.WebGLRenderer({ canvas, context, ...settings })
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xfff7e8, 0x697879, 1.85))
  const light = new THREE.DirectionalLight(0xfff4dd, 2.2)
  light.position.set(3, 5, 7)
  scene.add(light)
  const fill = new THREE.DirectionalLight(0xe3edff, 1.35)
  fill.position.set(-3, 3, -5)
  scene.add(fill)

  const camera = new THREE.PerspectiveCamera(30, 1, .05, 40)
  camera.position.set(0, -.035, 4.85)
  const pivot = new THREE.Group()
  scene.add(pivot)
  try {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const { scene: frog } = await loader.loadAsync(modelUrl.href)
    const sphere = new THREE.Box3().setFromObject(frog).getBoundingSphere(new THREE.Sphere())
    const centered = new THREE.Group()
    centered.position.copy(sphere.center).negate()
    centered.add(frog)
    pivot.add(centered)
    pivot.scale.setScalar(1 / sphere.radius)
  } catch (error) {
    renderer.dispose()
    throw error
  }

  const rotation = new THREE.Euler(0, 0, 0, 'XYZ')
  let lastWidth = 0
  let lastHeight = 0
  let lastDensity = 0
  function draw({ width, height, density = 1, yaw, pitch }) {
    if (!width || !height) return
    if (width !== lastWidth || height !== lastHeight || density !== lastDensity) {
      lastWidth = width
      lastHeight = height
      lastDensity = density
      renderer.setPixelRatio(density)
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI / 12) / Math.min(1, camera.aspect)))
      camera.updateProjectionMatrix()
    }

    pivot.quaternion.setFromEuler(rotation.set(-pitch, yaw + facing, 0))
    renderer.render(scene, camera)
  }

  return { draw }
}
