import { useLayoutEffect, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Optimasi performa (penting untuk iPhone): setelah mount, semua mesh statis di dalamnya
 * digabung menjadi SATU mesh per material → ratusan draw call menjadi belasan.
 * Mesh asli disembunyikan & dikeluarkan dari raycast; event klik/hover tetap jalan
 * karena mesh gabungan berada di dalam grup induk yang sama.
 * Subtree dengan `userData.dynamic = true` (mis. kipas berputar) tidak digabung.
 */
export function MergeStatic({ children }: { children: ReactNode }) {
  const src = useRef<THREE.Group>(null)
  const out = useRef<THREE.Group>(null)

  useLayoutEffect(() => {
    const root = src.current
    const target = out.current
    if (!root || !target) return
    root.updateWorldMatrix(true, true)
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
    const buckets = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; cast: boolean; receive: boolean }>()
    const hidden: THREE.Mesh[] = []
    const m = new THREE.Matrix4()

    const visit = (o: THREE.Object3D) => {
      if (o.userData.dynamic) return
      const mesh = o as THREE.Mesh
      if (mesh.isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(mesh.material) && mesh.visible) {
        let g = mesh.geometry.clone()
        if (g.index) g = g.toNonIndexed()
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name)
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
        g.clearGroups()
        g.applyMatrix4(m.multiplyMatrices(inv, mesh.matrixWorld))
        const mat = mesh.material as THREE.Material
        const b = buckets.get(mat) ?? { geos: [], cast: false, receive: false }
        b.geos.push(g)
        b.cast ||= mesh.castShadow
        b.receive ||= mesh.receiveShadow
        buckets.set(mat, b)
        hidden.push(mesh)
      }
      o.children.forEach(visit)
    }
    visit(root)

    const created: THREE.Mesh[] = []
    buckets.forEach((b, mat) => {
      const merged = mergeGeometries(b.geos, false)
      b.geos.forEach((g) => g.dispose())
      if (!merged) return
      merged.computeBoundingSphere()
      const mesh = new THREE.Mesh(merged, mat)
      mesh.castShadow = b.cast
      mesh.receiveShadow = b.receive
      target.add(mesh)
      created.push(mesh)
    })
    if (!created.length) return
    hidden.forEach((h) => {
      h.visible = false
      h.layers.disableAll()
    })
    return () => {
      created.forEach((c) => {
        target.remove(c)
        c.geometry.dispose()
      })
      hidden.forEach((h) => {
        h.visible = true
        h.layers.set(0)
      })
    }
  }, [])

  return (
    <>
      <group ref={src}>{children}</group>
      <group ref={out} />
    </>
  )
}
