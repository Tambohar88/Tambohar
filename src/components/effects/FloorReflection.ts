import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

/** objek di bawah/pada bidang lantai yang disembunyikan saat merender pantulan */
const HIDE_NAMES = ['floor', 'city-ground', 'city-plaza']

/**
 * STEP 5: pantulan lantai planar yang halus (bekerja dengan kamera ortografis isometrik).
 * Setiap frame scene dirender sekali lagi dari kamera virtual yang dicerminkan terhadap y = 0
 * ke render target beresolusi rendah (HalfFloat → neon tetap HDR & ikut bloom), lalu
 * disampling oleh shader lantai dengan blur kecil + modulasi pola ubin.
 */
export interface ReflectionOpts {
  scale: number
  every: number
  strength: number
  enabled: boolean
}

export function useFloorReflection(material: THREE.MeshStandardMaterial, opts: ReflectionOpts) {
  const { gl, scene, size } = useThree()
  const dpr = useThree((s) => s.viewport.dpr)
  const rt = useMemo(
    () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, colorSpace: THREE.LinearSRGBColorSpace }),
    [],
  )
  const vcam = useMemo(() => new THREE.OrthographicCamera(), [])
  const uniforms = useMemo(
    () => ({
      tReflect: { value: rt.texture },
      uTexMat: { value: new THREE.Matrix4() },
      uStrength: { value: opts.enabled ? opts.strength : 0 },
      uTexel: { value: new THREE.Vector2(1 / 4, 1 / 4) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rt],
  )
  const hidden = useRef<THREE.Object3D[]>([])
  const frame = useRef(0)

  useEffect(() => {
    const w = Math.max(64, Math.round(size.width * dpr * opts.scale))
    const h = Math.max(64, Math.round(size.height * dpr * opts.scale))
    rt.setSize(w, h)
    uniforms.uTexel.value.set(1 / w, 1 / h)
  }, [size, dpr, opts.scale, rt, uniforms])

  useEffect(() => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uTexMat;\nvarying vec4 vReflCoord;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvReflCoord = uTexMat * (modelMatrix * vec4(transformed, 1.0));')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D tReflect;\nuniform float uStrength;\nuniform vec2 uTexel;\nvarying vec4 vReflCoord;',
        )
        .replace(
          '#include <opaque_fragment>',
          `{
            vec2 ruv = vReflCoord.xy / vReflCoord.w;
            vec2 o = uTexel * 2.5;
            vec3 refl = texture2D(tReflect, ruv).rgb * 0.36
              + texture2D(tReflect, ruv + vec2(o.x, 0.0)).rgb * 0.16 + texture2D(tReflect, ruv - vec2(o.x, 0.0)).rgb * 0.16
              + texture2D(tReflect, ruv + vec2(0.0, o.y)).rgb * 0.16 + texture2D(tReflect, ruv - vec2(0.0, o.y)).rgb * 0.16;
            // nat ubin (lebih gelap di tekstur) memantul lebih sedikit
            float tile = smoothstep(0.03, 0.12, dot(diffuseColor.rgb, vec3(0.333)));
            outgoingLight += refl * uStrength * (0.35 + 0.65 * tile);
          }
          #include <opaque_fragment>`,
        )
    }
    material.customProgramCacheKey = () => 'floor-reflection'
    material.needsUpdate = true
  }, [material, uniforms])

  useEffect(() => () => rt.dispose(), [rt])

  const pos = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(), [])
  const bias = useMemo(() => new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), [])

  useEffect(() => {
    uniforms.uStrength.value = opts.enabled ? opts.strength : 0
  }, [opts.enabled, opts.strength, uniforms])

  useFrame(({ camera }) => {
    if (!opts.enabled) return
    frame.current++
    if (frame.current % opts.every) return
    const cam = camera as THREE.OrthographicCamera
    if (!cam.isOrthographicCamera) return
    if (!hidden.current.length) hidden.current = HIDE_NAMES.map((n) => scene.getObjectByName(n)).filter(Boolean) as THREE.Object3D[]

    // kamera virtual = kamera utama dicerminkan terhadap bidang lantai (y = 0)
    cam.getWorldPosition(pos)
    cam.getWorldDirection(dir)
    up.set(0, 1, 0).applyQuaternion(cam.quaternion)
    vcam.position.set(pos.x, -pos.y, pos.z)
    vcam.up.set(up.x, -up.y, up.z)
    vcam.lookAt(pos.x + dir.x, -pos.y - dir.y, pos.z + dir.z)
    vcam.left = cam.left
    vcam.right = cam.right
    vcam.top = cam.top
    vcam.bottom = cam.bottom
    vcam.zoom = cam.zoom
    vcam.near = cam.near
    vcam.far = cam.far
    vcam.updateProjectionMatrix()
    vcam.updateMatrixWorld()
    uniforms.uTexMat.value.copy(bias).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse)

    const vis = hidden.current.map((o) => o.visible)
    hidden.current.forEach((o) => (o.visible = false))
    const prevRT = gl.getRenderTarget()
    const prevShadow = gl.shadowMap.autoUpdate
    gl.shadowMap.autoUpdate = false
    gl.setRenderTarget(rt)
    gl.clear()
    gl.render(scene, vcam)
    gl.setRenderTarget(prevRT)
    gl.shadowMap.autoUpdate = prevShadow
    hidden.current.forEach((o, i) => (o.visible = vis[i]))
  })
}
