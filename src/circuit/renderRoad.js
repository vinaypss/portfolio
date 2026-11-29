import * as T from 'three'
import { buildWorld } from './world'
import {touringCar} from './touringCar'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export function renderRoad(host) {
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
  if(!context)return null
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.25:1.5))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,100)
  const model=buildWorld()
  const studio=new RoomEnvironment(), generator=new T.PMREMGenerator(renderer)
  const environment=generator.fromScene(studio,.04)
  studio.dispose();generator.dispose()
  const vehicle=touringCar(environment.texture)
  scene.add(model.world,vehicle.car)
  scene.add(new T.HemisphereLight('#ffefd5','#a68d75',1.7))
  const sun=new T.DirectionalLight('#ffe2bd',2.5)
  sun.position.set(-9,17,9);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-17,right:17,top:15,bottom:-15})
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.035;scene.add(sun)
  host.append(canvas)
  let width=0,height=0
  function draw(pose){
    if(context.isContextLost())return
    const w=host.clientWidth,h=host.clientHeight
    if(w<1||h<1)return
    if(w!==width||h!==height){
      width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
    }
    const {x,z,angle,yaw,roll}=pose
    vehicle.car.position.set(x,0,z);vehicle.car.rotation.y=yaw
    for(const wheel of vehicle.wheels)wheel.rotation.x=roll
    // Track from the outside shoulder so the station is always behind the car.
    const radialX=Math.cos(angle),radialZ=Math.sin(angle)
    const distance=Math.max(1,1/camera.aspect)*10.9
    camera.position.set(x+distance*(radialX*.84+radialZ*.64),4.25+distance*.12,z+distance*(radialZ*.84-radialX*.64))
    camera.lookAt(x*.85,.83,z*.85)
    renderer.render(scene,camera)
  }
  return {canvas,draw,dispose(){vehicle.dispose();environment.dispose();model.dispose();sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove()}}
}
