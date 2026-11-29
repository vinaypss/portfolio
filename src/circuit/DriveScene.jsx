import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as T from 'three'
import { buildWorld } from './world'
import { buildings, heading, nearbyStation, startPose, stations, trackPoint, wrapAngle } from './track'

function Model({ controls, parked, reduced, onPark, onReady, onLost, speedLabel }) {
  const model = useMemo(buildWorld, [])
  const { camera, size, invalidate, gl } = useThree()
  const drive = useRef(null)
  const trail = useMemo(() => ({ puffs: [], matrix: new T.Object3D(), interval: 0, phase: 0 }), [])
  if (!drive.current) {
    const pose = parked.current ?? startPose()
    drive.current = { ...pose, speed: 0, steer: 0, route: null, selected: -2, focus: 0,
      intro: parked.current || reduced ? 1 : 0, moving: false, wheel: 0, cx: 0, cz: 0 }
  }
  useLayoutEffect(() => {
    const input = controls.current
    if (reduced) {
      const s = drive.current
      if (s.route) {
        const end = s.route.start + s.route.distance
        Object.assign(s, trackPoint(end), { yaw: heading(end), route: null, speed: 0 })
      }
      Object.assign(s, { intro: 1, focus: 0, cx: 0, cz: 0 })
    }
    input.wake = invalidate
    input.visit = index => {
      const state = drive.current, end = stations[index].angle
      const start = Math.atan2(state.z / 5.55, state.x / 9.45)
      const distance = wrapAngle(end - start)
      input.keys.clear()
      if (reduced) {
        Object.assign(state, trackPoint(end), { yaw: heading(end), speed: 0, route: null })
      } else {
        state.route = { start, distance, x: state.x, z: state.z, t: 0,
          duration: Math.max(1.05, Math.abs(distance) * .89 + .65) }
        state.moving = true
      }
      invalidate()
    }
    input.reset = () => {
      input.keys.clear()
      Object.assign(drive.current, startPose(), { route: null, speed: 0, steer: 0, moving: false })
      for(const cone of model.cones){
        cone.object.position.set(cone.x,0,cone.z); cone.object.rotation.set(0,0,0)
        cone.vx=cone.vz=cone.lean=cone.spin=0
      }
      trail.puffs.length=0
      invalidate()
    }
    invalidate()
    return () => { input.wake = input.visit = input.reset = null }
  }, [controls, reduced, invalidate, model, trail])
  useEffect(() => {
    const canvas = gl.domElement
    const lost = event => { event.preventDefault(); onLost() }
    canvas.addEventListener('webglcontextlost', lost)
    onReady()
    return () => { canvas.removeEventListener('webglcontextlost', lost); model.dispose() }
  }, [model, gl, onReady, onLost])
  const focus = useMemo(() => new T.Vector3(), [])
  useFrame((_, delta) => {
    const dt = Math.min(delta, .055), s = drive.current, input = controls.current
    const { keys } = input
    const throttle = Number(keys.has('forward')) - Number(keys.has('reverse'))
    const steering = Number(keys.has('left')) - Number(keys.has('right'))
    const previousSpeed = s.speed
    if (keys.size) { s.route = null; s.moving = true }
    if (s.route) {
      const r = s.route
      r.t = Math.min(1, r.t + dt / r.duration)
      const p = r.t * r.t * (3 - 2 * r.t), a = r.start + r.distance * p
      const lane = trackPoint(a), first = trackPoint(r.start)
      const join = Math.max(0, 1 - r.t * 3) ** 2
      const x = lane.x + (r.x - first.x) * join, z = lane.z + (r.z - first.z) * join
      const dx = x - s.x, dz = z - s.z
      s.speed = Math.hypot(dx, dz) / Math.max(dt,.001)
      if (s.speed > .03) s.yaw += wrapAngle(Math.atan2(dx,dz) - s.yaw) * (1 - Math.exp(-dt*12))
      s.x = x; s.z = z; s.steer = -.22 * Math.sign(r.distance)
      if (r.t === 1) { s.route = null; s.speed = 0 }
    } else {
      const target = throttle > 0 ? 8.6 : throttle < 0 ? -4.9 : 0
      s.speed = T.MathUtils.damp(s.speed, target, throttle ? 2.3 : 3.8, dt)
      if (Math.abs(s.speed) < .025) s.speed = 0
      s.steer = T.MathUtils.damp(s.steer, steering * .5, 8, dt)
      s.yaw += s.steer * s.speed * dt * .65
      const x = s.x + Math.sin(s.yaw) * s.speed * dt, z = s.z + Math.cos(s.yaw) * s.speed * dt
      const blocked = Math.abs(x)>11.8 || Math.abs(z)>7.65 || buildings.some(b => Math.hypot(x-b.x,z-b.z) < b.radius+.68)
      if (blocked) s.speed = 0
      else { s.x = x; s.z = z }
    }
    parked.current = { x: s.x, z: s.z, yaw: s.yaw }
    const near = s.route || Math.abs(s.speed)>2.4 ? -1 : nearbyStation(s.x,s.z)
    if(near !== s.selected){ s.selected=near; onPark(near) }
    model.rover.position.set(s.x,0,s.z); model.rover.rotation.y=s.yaw
    s.wheel += s.speed*dt / .48
    for(const { pivot, wheel, front } of model.wheels) {
      pivot.rotation.y = front ? s.steer : 0; wheel.rotation.x = s.wheel
    }
    model.body.rotation.z = reduced ? 0 : -.022*s.steer*s.speed
    model.body.rotation.x = reduced ? 0 : T.MathUtils.damp(model.body.rotation.x,(previousSpeed-s.speed)*.06,5,dt)
    let settling=false
    for(const c of model.cones){
      const pos=c.object.position, dx=pos.x-s.x, dz=pos.z-s.z, distance=Math.hypot(dx,dz)
      if(distance<1.08 && Math.abs(s.speed)>.4){
        const impulse=Math.min(6,Math.abs(s.speed)*.78)
        c.vx=dx/Math.max(distance,.01)*impulse; c.vz=dz/Math.max(distance,.01)*impulse
        c.spin=impulse*.82; c.lean=Math.min(.85,.18+impulse*.12)
      }
      pos.x+=c.vx*dt;pos.z+=c.vz*dt
      const friction=Math.exp(-4.4*dt)
      c.vx*=friction;c.vz*=friction;c.spin*=friction;c.lean*=friction
      c.object.rotation.set(c.lean*Math.cos(c.object.rotation.y),c.object.rotation.y+c.spin*dt,c.lean*.4)
      settling ||= Math.abs(c.vx)+Math.abs(c.vz)+c.lean>.01
    }
    trail.interval+=dt
    if(!reduced && Math.abs(s.speed)>2 && trail.interval>.074){
      trail.interval=0; trail.phase+=2.4
      const rear=Math.sign(s.speed)*1.03, side=Math.sin(trail.phase)*.68
      trail.puffs.push({x:s.x-Math.sin(s.yaw)*rear+Math.cos(s.yaw)*side,
        z:s.z-Math.cos(s.yaw)*rear-Math.sin(s.yaw)*side,age:0,turn:trail.phase})
    }
    for(let i=trail.puffs.length-1;i>=0;i--) {
      const p=trail.puffs[i];p.age+=dt
      if(p.age>.58 || reduced)trail.puffs.splice(i,1)
    }
    model.dust.count=trail.puffs.length
    trail.puffs.forEach((p,i)=>{
      const matrix=trail.matrix
      matrix.position.set(p.x+Math.cos(p.turn)*p.age*.22,.16+p.age*.75,p.z)
      matrix.rotation.y=p.turn+p.age
      const radius=.17*Math.sin(Math.PI*p.age/.58)
      matrix.scale.set(radius,radius*.62,radius);matrix.updateMatrix()
      model.dust.setMatrixAt(i,matrix.matrix)
    })
    if(trail.puffs.length)model.dust.instanceMatrix.needsUpdate=true
    const speed = String(Math.round(Math.abs(s.speed)*3.6)).padStart(2,'0')
    if(speedLabel.current && speedLabel.current.textContent !== speed) speedLabel.current.textContent = speed

    s.intro = Math.min(1, s.intro+dt/.95)
    const entry = 1 - (1-s.intro)**4
    const targetFocus = s.moving && !reduced ? 1 : 0
    s.focus = T.MathUtils.damp(s.focus, targetFocus, 3.4, dt)
    const fx = s.x * s.focus * .72, fz = s.z * s.focus * .72
    s.cx = T.MathUtils.damp(s.cx, fx, 4.2, dt); s.cz = T.MathUtils.damp(s.cz, fz, 4.2, dt)
    const azimuth = .44 + .19*(1-entry)
    focus.set(s.cx,.24,s.cz)
    camera.position.set(s.cx + 30*Math.sin(azimuth), 22.5 + 5*(1-entry), s.cz + 30*Math.cos(azimuth))
    camera.lookAt(focus)
    const zoom = Math.min(size.width/34,size.height/22) * (.92+.08*entry) * (1+s.focus*(size.width < 640 ? .74 : .43))
    if(Math.abs(camera.zoom-zoom)>.001){ camera.zoom = zoom; camera.updateProjectionMatrix() }
    if(keys.size || s.route || s.speed || settling || trail.puffs.length || s.intro<1 || Math.abs(targetFocus-s.focus)>.001 ||
      Math.abs(fx-s.cx)+Math.abs(fz-s.cz)>.008 || Math.abs(model.body.rotation.x)>.001 || Math.abs(s.steer)>.002) invalidate()
  })
  return <>
    <hemisphereLight args={['#fff1d7','#a68c71',1.6]} />
    <directionalLight position={[-10,19,9]} intensity={2.55} color="#ffe4c5" castShadow
      shadow-mapSize-width={size.width < 700 ? 512 : 1024} shadow-mapSize-height={size.width < 700 ? 512 : 1024}
      shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-normalBias={.025} />
    <primitive object={model.world} dispose={null} />
    <primitive object={model.rover} dispose={null} />
    <primitive object={model.props} dispose={null} />
    <mesh rotation-x={-Math.PI/2} position-y={-1.23} receiveShadow>
      <planeGeometry args={[200,200]} /><shadowMaterial transparent opacity={.38} />
    </mesh>
  </>
}

export default function DriveScene(props) {
  return <Canvas orthographic frameloop="demand" dpr={[1, 1.5]} shadows="percentage"
    camera={{ near:.1, far:110, position:[14,23,27] }}
    gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}>
    <Model {...props} />
  </Canvas>
}

