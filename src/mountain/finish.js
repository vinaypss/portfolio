import * as T from 'three'
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js'
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js'
import {workProjects} from '../sections/workProjects'

export function finishCar(model){
  const lenses=[],wheels=[],materials=new Map()
  let body
  model.traverse(node=>{
    if(node.name==='Coachwork')body=node
    if(/^Wheel/.test(node.name)&&!node.isMesh)wheels.push(node)
    if(!node.isMesh)return
    node.castShadow=true;node.receiveShadow=true
    const base=node.material,key=base.name.slice(0,6)
    if(!materials.has(base)){
      let m=base
      if(['3d4042','494746','423f39','e4572e'].includes(key)){
        m=new T.MeshPhysicalMaterial({color:base.color,metalness:.6,roughness:.26,clearcoat:1,clearcoatRoughness:.15,side:base.side})
      }else if(key==='122026'){
        m=new T.MeshPhysicalMaterial({color:0x869798,roughness:.105,transmission:.77,attenuationColor:0x536565,attenuationDistance:.27,thickness:.12,ior:1.5,side:T.DoubleSide})
      }else if(['252521','242525'].includes(key)){m.roughness=.8;m.metalness=0}
      else if(['aaa698','ada597','a89d8a','a4a39a','aaa597','9e998c','b1afa1'].includes(key)){m.metalness=1;m.roughness=.19}
      else if(['a72d1e','b44c36','eedfc5'].includes(key)){
        const tail=key!=='eedfc5'
        m.emissive.set(tail?0xff2110:0xffdb9c);m.emissiveIntensity=tail?1.2:3
        if(tail)lenses.push(m)
      }
      materials.set(base,m)
    }
    node.material=materials.get(base)
    if(node.material.emissiveIntensity>1)node.layers.enable(1)
  })
  for(const [original,next] of materials)if(original!==next)original.dispose()
  return {wheels,body,lenses}
}

export function landscapeFinish(renderer,scene,ground,pavement){
  const loader=new KTX2Loader().setTranscoderPath('/basis/').detectSupport(renderer).setWorkerLimit(2)
  let disposed=false
  const owned=new Set(),clock={value:0},velocity={value:0}
  const receive=async(promise)=>{
    const texture=await promise
    if(disposed){texture.dispose();throw new Error('Scene unloaded')}
    owned.add(texture);return texture
  }
  const map=async(name,repeat,color)=>{
    const tex=await receive(loader.loadAsync('/surfaces/'+name+'.ktx2'))
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(...repeat);tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    tex.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace
    return tex
  }
  async function install(){
    const [env,r,n,q,grass,a,b,c]=await Promise.all([
      receive(new RGBELoader().loadAsync('/environment/dusk.hdr')),
      map('rock-albedo',[54,80],true),map('rock-normal',[54,80]),map('rock-rough',[54,80]),
      map('grass-albedo',[54,80],true),map('road-albedo',[1,1],true),map('road-normal',[1,1]),map('road-rough',[1,1])])
    env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.79
    Object.assign(ground.material,{map:r,normalMap:n,roughnessMap:q,roughness:1})
    ground.material.normalScale.set(.72,.72);ground.material.color.set(0xbdb6a9)
    ground.material.onBeforeCompile=s=>{
      s.uniforms.grass={value:grass}
      s.vertexShader='varying float incline;\n'+s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n incline=normal.y;')
      s.fragmentShader='uniform sampler2D grass; varying float incline;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec3 stone=texture2D(map,vMapUv).rgb;
        vec3 meadow=texture2D(grass,vMapUv*.73).rgb*vec3(.96,.86,.68);
        diffuseColor.rgb*=mix(stone,meadow,smoothstep(.76,.97,incline)*.87);`)
    }
    pavement.material.map.dispose();pavement.material.roughnessMap.dispose()
    Object.assign(pavement.material,{map:a,normalMap:b,roughnessMap:c,metalness:.10,roughness:.88})
    pavement.material.normalScale.set(.38,.38)
    pavement.material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{ascentTime:clock,roadSpeed:velocity})
      s.fragmentShader='uniform float ascentTime,roadSpeed;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec2 uv=vMapUv;
        float farRoad=smoothstep(9.,45.,length(vViewPosition));
        uv.x+=sin(uv.y*43.+ascentTime*2.)*.00048*farRoad;
        float smear=.023*roadSpeed;
        diffuseColor.rgb*=(texture2D(map,uv).rgb*.5+texture2D(map,uv+vec2(0.,smear)).rgb*.25+texture2D(map,uv-vec2(0.,smear)).rgb*.25);`)
    }
    ground.material.needsUpdate=pavement.material.needsUpdate=true
  }
  const ready=install().catch(err=>{if(!disposed)console.warn('Surface finish unavailable',err)})
  return {ready,update(time,night,speed){clock.value=time;velocity.value=speed;pavement.material.roughness=.91-.49*night},
    dispose(){disposed=true;scene.environment=null;owned.forEach(t=>t.dispose());loader.dispose()}}
}

export function projectBoards(signs,host){
  const loader=new T.TextureLoader(), cache=new Map(), sections=host.closest('#projects').querySelectorAll('.project-shot')
  const screens=signs.map((sign,i)=>{
    const uniform={value:0}
    const rig=new T.Group();rig.scale.setScalar(.84);rig.position.set(.38,.35,0);sign.add(rig)
    const frame=new T.Mesh(new T.BoxGeometry(5.1,2.94,.16),new T.MeshStandardMaterial({color:0x363831,metalness:.74,roughness:.32}))
    frame.position.y=4.17;rig.add(frame)
    const panel=new T.MeshStandardMaterial({color:0xf2eadd,roughness:.65,metalness:.03,emissive:0xffffff,emissiveIntensity:.22})
    panel.onBeforeCompile=s=>{
      s.uniforms.reveal=uniform
      s.fragmentShader='uniform float reveal;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`float edge=min(min(vMapUv.x,1.-vMapUv.x),min(vMapUv.y,1.-vMapUv.y));
      float mask=smoothstep(-.025,.025,reveal*1.1-vMapUv.x-.04*vMapUv.y);
      outgoingLight=mix(vec3(.012,.014,.013),outgoingLight,mask*smoothstep(0.,.024,edge));
      #include <opaque_fragment>`)
    }
    const face=new T.Mesh(new T.PlaneGeometry(4.93,4.93*507/900),panel);face.position.set(0,4.17,.087);rig.add(face)
    for(const x of [-1.72,1.72]){
      const post=new T.Mesh(new T.BoxGeometry(.09,5.2,.12),frame.material)
      post.position.set(x,2.4,-.11);rig.add(post)
    }
    const lamps=[]
    for(const side of [-1,1]){
      const lamp=new T.SpotLight(0xffdeac,0,6,.99,.7,1.5)
      lamp.position.set(side*1.65,5.74,1.35);const aim=new T.Object3D();aim.position.set(side,4.12,.1);lamp.target=aim;rig.add(lamp,aim);lamps.push(lamp)
      const arm=new T.Mesh(new T.BoxGeometry(.10,.10,1.35),frame.material);arm.position.set(side*1.65,5.72,.68);rig.add(arm)
      const housing=new T.Mesh(new T.BoxGeometry(.46,.12,.18),frame.material);housing.position.copy(lamp.position);rig.add(housing)
    }
    function sync(){
      const art=workProjects[i].art[Number(sections[i]?.dataset.artIndex)||0].src.replace('.webp','-900.webp')
      if(!cache.has(art)){const tex=loader.load(art);tex.colorSpace=T.SRGBColorSpace;cache.set(art,tex)}
      panel.map=panel.emissiveMap=cache.get(art);panel.needsUpdate=true
    }
    sync()
    const watch=new MutationObserver(sync);watch.observe(sections[i],{attributes:true,attributeFilter:['data-art-index']})
    return {uniform,lamps,watch}
  })
  return {update(t){screens.forEach(({uniform,lamps},i)=>{const reveal=1-T.MathUtils.smoothstep(Math.abs(t-i-1),.14,.66);uniform.value=reveal;lamps.forEach(l=>l.intensity=7*reveal)})},
    dispose(){screens.forEach(s=>s.watch.disconnect());cache.forEach(t=>t.dispose())}}
}
