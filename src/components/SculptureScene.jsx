import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { MathUtils, BufferGeometry, Float32BufferAttribute } from 'three'
import { Sparkles } from '@react-three/drei/core/Sparkles'
import { EffectComposer, DepthOfField } from '@react-three/postprocessing'
import { createSculptureGeometry, createSculptureMaterial, restRotation } from './sculptureModel'

function Metal({ compact, pointer, progress, onReady, onSlow }) {
  const mesh = useRef(null)
  const geometry = useMemo(() => createSculptureGeometry(compact), [compact])
  const cloud = useRef(null)
  const assemble = useRef(!sessionStorage.getItem('vinay-intro'))
  const travel = useRef(assemble.current ? 0 : 1)
  const cloudGeometry = useMemo(() => {
    const surface = geometry.attributes.position
    const data = []
    for (let i = 0; i < surface.count; i += compact ? 12 : 7) data.push(surface.getX(i), surface.getY(i), surface.getZ(i))
    return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(data,3))
  }, [geometry,compact])
  const material = useMemo(createSculptureMaterial, [])
  const frames = useRef(0)
  const frameBudget = useRef(0)
  const elapsed = useRef(0)
  const { size, camera } = useThree()

  useLayoutEffect(() => {
    camera.zoom = Math.min(size.width, size.height) / 4.64
    camera.updateProjectionMatrix()
  }, [camera, size])

  useEffect(() => () => {
    cloudGeometry.dispose()
    geometry.dispose()
    material.dispose()
  }, [geometry, cloudGeometry, material])

  useFrame((_, delta) => {
    const dt = Math.min(delta, .06)
    elapsed.current += dt
    const phase = elapsed.current
    const turn = progress.current
    const [rx, ry, rz] = restRotation
    const rotation = mesh.current.rotation
    rotation.x = MathUtils.damp(rotation.x, rx + .12 * Math.sin(phase * .25) + .15 * pointer.current.y - turn * .5, 4, dt)
    rotation.y = MathUtils.damp(rotation.y, ry + .21 * Math.sin(phase * .18) + .22 * pointer.current.x + turn * 1.25, 4, dt)
    rotation.z = rz + .039 * Math.sin(phase * .30) - turn * .35
    material.uniforms.uTime.value = phase
    if (travel.current < 1 && (!document.querySelector('.opening-sheet') || document.querySelector('.intro-half')?.getBoundingClientRect().right < innerWidth*.48)) travel.current = Math.min(1,travel.current + dt*1.25)
    const arrival = 1 - (1-travel.current)**3
    mesh.current.scale.setScalar(.85 + .15*arrival)
    mesh.current.visible = travel.current > .24
    material.uniforms.uArrival.value = arrival
    cloud.current.rotation.copy(rotation)
    cloud.current.visible = arrival < .999
    cloud.current.scale.set(1+(1-arrival)*1.8,1+(1-arrival)*1.1,1+(1-arrival)*2.3)
    cloud.current.material.opacity = 1-arrival
    camera.position.x = MathUtils.damp(camera.position.x,pointer.current.x*.11,4,dt)
    camera.position.y = MathUtils.damp(camera.position.y,pointer.current.y*.08,4,dt)
    camera.zoom = Math.min(size.width,size.height)/4.64*(.87+.13*arrival)
    camera.updateProjectionMatrix()

    if (++frames.current === 3) onReady()
    if (frames.current > 25 && document.visibilityState === 'visible') {
      frameBudget.current = MathUtils.clamp(frameBudget.current + (delta > .048 ? 1 : -1), 0, 18)
      if (frameBudget.current === 18) onSlow()
    }
  })
  return <><mesh ref={mesh} geometry={geometry} material={material} rotation={restRotation} />
    <points ref={cloud} geometry={cloudGeometry}><pointsMaterial transparent depthWrite={false} size={.02} color="#c9c2b6" /></points></>
}

export default function SculptureScene({ compact, active, ...props }) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 8], near: .1, far: 30 }}
      dpr={compact ? 1 : [1, 1.5]}
      frameloop={active ? 'always' : 'never'}
      gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      onCreated={({ gl }) => {
        gl.setClearColor(0, 0)
        gl.domElement.addEventListener('webglcontextlost', props.onSlow, { once: true })
      }}
    >
      <Metal compact={compact} {...props} />
      <Sparkles count={compact ? 9 : 32} size={1.4} scale={[5,4,2]} speed={.12} color="#e4572e" opacity={.45}/>
      {!compact && <EffectComposer multisampling={0}><DepthOfField focusDistance={.258} focalLength={.14} bokehScale={.45} height={240}/></EffectComposer>}
    </Canvas>
  )
}
