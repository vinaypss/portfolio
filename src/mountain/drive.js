import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {landscapeFinish,finishCar,projectBoards} from './finish'
import {optics} from './optics'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {buildPass,route,markers,summitRatio,smooth,clamp} from './pass'

function softLight(contact=false){
  const c=document.createElement('canvas');c.width=c.height=96
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48)
  if(contact){g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.59,'rgba(255,255,255,.98)');g.addColorStop(1,'rgba(255,255,255,0)')}else{g.addColorStop(0,'rgba(255,246,222,1)');g.addColorStop(.14,'rgba(255,240,211,.48)');g.addColorStop(.45,'rgba(255,244,225,.12)');g.addColorStop(1,'rgba(255,255,255,0)')}
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);return new T.CanvasTexture(c)
}
function disposeGraph(root){
  const resources=new Set()
  root.traverse(obj=>{
    if(obj.geometry)resources.add(obj.geometry)
    for(const m of [obj.material].flat().filter(Boolean)){
      resources.add(m);for(const v of Object.values(m))if(v?.isTexture)resources.add(v)
    }
    if(obj.isInstancedMesh)obj.dispose()
  })
  resources.forEach(r=>r.dispose())
}

export function createDrive(host,onReady,onFailure){
  const mobile=matchMedia('(max-width:760px), (pointer:coarse)').matches
  const renderer=new T.WebGLRenderer({antialias:!mobile,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.75))
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.9;renderer.outputColorSpace=T.SRGBColorSpace
  host.appendChild(renderer.domElement)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.08,1100)
  scene.fog=new T.FogExp2(0x978270,.004)
  const {signs,random,ground,pavement,ridges}=buildPass(scene,mobile)
  const surface=landscapeFinish(renderer,scene,ground,pavement),boards=projectBoards(signs,host)
  const peaks=new T.TextureLoader().load('/art/opening-landscape.webp');peaks.colorSpace=T.SRGBColorSpace
  const sky=new T.Mesh(new T.SphereGeometry(850,40,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{night:{value:0},dawn:{value:0},peaks:{value:peaks}},
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;uniform float night,dawn;uniform sampler2D peaks;
    void main(){vec3 d=normalize(dir);float h=max(d.y,0.); vec3 sun=normalize(vec3(-.46,.12,-.85));float l=max(dot(d,sun),0.);
    vec3 warm=mix(vec3(.49,.245,.117),vec3(.042,.091,.103),smoothstep(0.,.53,h));
    vec3 dark=mix(vec3(.089,.119,.124),vec3(.008,.019,.026),smoothstep(0.,.36,h));
    vec3 c=mix(warm,dark,night)+vec3(.8,.37,.14)*pow(l,24.)*(1.-night*.91);
    c=mix(c,c+vec3(.83,.49,.25)*pow(l,5.)+vec3(.12,.065,.028),dawn);
    float u=abs(fract(atan(d.x,d.z)*.64)*2.-1.);
    vec3 mountains=texture2D(peaks,vec2(u,clamp(.77+d.y*.95,.6,.999))).rgb;
    float band=(1.-smoothstep(.13,.26,d.y))*smoothstep(-.17,-.04,d.y);
    c+=vec3(.21,.105,.051)*exp(-6.*abs(d.y-.085))*(1.-night)*(.6+.4*l);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`
  }));scene.add(sky)
  const starsGeo=new T.BufferGeometry(),starCoords=[]
  for(let i=0;i<(mobile?220:610);i++){
    const a=random()*Math.PI*2,y=.15+random()*.84,r=Math.sqrt(1-y*y)
    starCoords.push(720*r*Math.cos(a),720*y,720*r*Math.sin(a))
  }
  starsGeo.setAttribute('position',new T.Float32BufferAttribute(starCoords,3))
  const stars=new T.Points(starsGeo,new T.PointsMaterial({color:0xd9d3c1,size:1.05,transparent:true,opacity:0,fog:false,depthWrite:false}));scene.add(stars)
  const hemi=new T.HemisphereLight(0xb7d2e0,0x595044,1.5)
  const rim=new T.DirectionalLight(0xffbe82,3);rim.castShadow=true
  rim.shadow.mapSize.setScalar(mobile?512:1024);Object.assign(rim.shadow.camera,{left:-9,right:9,top:9,bottom:-9,far:55})
  rim.shadow.normalBias=.035;scene.add(hemi,rim,rim.target)
  const glow=softLight(),car=new T.Group();scene.add(car)
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:softLight(true),color:0x171813,transparent:true,opacity:.94,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(2.23,4.9,1);shadow.position.y=.045;car.add(shadow)
  const brakes=[],headlights=[],headBeams=[],frontGlows=[]
  for(const side of [-1,1]){
    const light=new T.SpotLight(0xffdeb0,85,35,.29,.62,1.4)
    light.position.set(side*.62,.63,1.9);light.target.position.set(side*1.1,-.12,23);car.add(light,light.target);headlights.push(light)
    const beamGeo=new T.ConeGeometry(1.75,11,22,1,true)
    beamGeo.translate(0,-5.5,0);beamGeo.rotateX(-Math.PI/2)
    const beam=new T.Mesh(beamGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      vertexShader:'varying vec2 v;varying float facing;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);facing=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
      fragmentShader:'varying vec2 v;varying float facing;void main(){gl_FragColor=vec4(.98,.76,.46,.032*pow(v.y,2.)*smoothstep(.0,.42,facing));}'}))
    beam.position.copy(light.position);car.add(beam);headBeams.push(beam)
    for(const front of [false,true]){
      const lamp=new T.Sprite(new T.SpriteMaterial({map:glow,color:front?0xffdb96:0xff3921,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
      lamp.position.set(side*.57,.64,front?1.99:-1.93);lamp.scale.setScalar(front?.58:.4);car.add(lamp);lamp.layers.enable(1)
      if(!front)brakes.push(lamp);else frontGlows.push(lamp)
    }
  }
  const mist=[]
  for(let i=0;i<(mobile?6:14);i++){
    const fog=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xb8b8a2,opacity:.12,transparent:true,depthWrite:false}))
    fog.position.set(random()*170-85,0,20-random()*350);fog.position.y=-fog.position.z*.135+4+random()*6
    fog.scale.set(50+random()*50,3+random()*5,1);scene.add(fog);mist.push(fog)
  }
  const dustGeo=new T.BufferGeometry(),dustCoords=new Float32Array((mobile?18:54)*3)
  dustGeo.setAttribute('position',new T.BufferAttribute(dustCoords,3))
  const dust=new T.Points(dustGeo,new T.PointsMaterial({map:glow,size:.53,color:0x9d9075,transparent:true,depthWrite:false}));dust.frustumCulled=false;car.add(dust)
  const composer=new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene,camera))
  const lens=optics(renderer,scene,camera,composer,mobile)
  const grade=new ShaderPass({
    uniforms:{tDiffuse:{value:null},time:{value:0},flare:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D tDiffuse;uniform float time,flare;varying vec2 v;
    void main(){vec3 c=texture2D(tDiffuse,v).rgb;float grain=fract(sin(dot(gl_FragCoord.xy+floor(time*19.),vec2(12.9898,78.233)))*43758.545);
    c*=1.-.25*smoothstep(.16,.72,distance(v,vec2(.5)));c+=.008*(grain-.5);c+=vec3(.94,.56,.26)*flare*(exp(-8.*distance(v,vec2(.72,.86)))+.18*exp(-15.*abs(v.y-.86)));gl_FragColor=vec4(max(c,0.),1.);}`
  });composer.addPass(grade);composer.addPass(new OutputPass());lens.finish()
  const decoder=new DRACOLoader().setDecoderPath('/draco/').setWorkerLimit(1)
  let dead=false,loaded=false,visible=false,frame=0,last=0,lastT=0,speed=0,initialized=false
  let wheels=[],body,lenses=[]
  const loader=new GLTFLoader().setDRACOLoader(decoder)
  loader.load('/models/car.glb',({scene:model})=>{
    if(dead){disposeGraph(model);return}
    ;({wheels,body,lenses}=finishCar(model));lens.track(model)
    car.add(model);surface.ready.then(()=>{if(!dead){loaded=true;onReady();wake()}})
  },undefined,()=>{if(!dead)onFailure()})
  const previousCar=new T.Vector3(),translation=new T.Vector3()
  const desired=new T.Vector3(),focus=new T.Vector3(),target=new T.Vector3(),right=new T.Vector3(),forward=new T.Vector3(),up=new T.Vector3(0,1,0)
  const dusk=new T.Color(0xa08a79),nightColor=new T.Color(0x314849),morning=new T.Color(0xd4ab86)
  function render(now){
    frame=0
    if(!visible||dead||document.hidden||host.covered||!loaded)return
    const dt=clamp((now-last)/1000,.001,.07);last=now
    const t=host.progress||0,leg=Math.min(3,Math.floor(t)),local=smooth((t-leg-.13)/.72)
    const stations=[.016,...markers,summitRatio],ratio=T.MathUtils.lerp(stations[leg],stations[leg+1],local)
    speed=T.MathUtils.lerp(speed,clamp(Math.abs(t-lastT)/dt*.85,0,1),1-Math.exp(-dt*6));lastT=t
    const stop=Math.round(t),park=stop>=1&&stop<=3 ? 1-smooth((Math.abs(t-stop)-.09)/.28) : 0
    const summit=smooth((t-3.32)/.54),night=smooth((t-.42)/2.4)*(1-summit)
    const p=route.getPointAt(ratio),d=route.getTangentAt(ratio)
    forward.set(d.x,0,d.z).normalize();right.crossVectors(forward,up).normalize()
    car.position.copy(p).addScaledVector(right,1.43);car.position.y+=.022
    if(initialized){
      translation.subVectors(car.position,previousCar)
      camera.position.add(translation);focus.add(translation)
    }
    previousCar.copy(car.position)
    car.rotation.order='YXZ';car.rotation.y=Math.atan2(d.x,d.z);car.rotation.x=-Math.asin(d.y)
    const bend=forward.clone().cross(route.getTangentAt(Math.min(1,ratio+.012))).y
    car.rotation.z=clamp(bend*.1,-.05,.05)*(1-park)
    wheels.forEach(w=>{w.rotation.x=ratio*route.getLength()/.39})
    if(body)body.position.y=.014*Math.sin(ratio*route.getLength()*2.7)*speed*(1-park)
    lenses.forEach(m=>{m.emissiveIntensity=1.3+3.1*park})
    brakes.forEach(s=>{s.material.opacity=.4+.6*park;s.scale.set(.45+.37*park,.3+.28*park,1)})
    for(let i=0;i<dustCoords.length/3;i++){
      const age=(now*.00037+i*.618+Math.sin(i*16.8)*.18+1)%1
      dustCoords[i*3]=(i%2?1:-1)*(.72+age*.56)+.12*Math.sin(i*6+age*4)
      dustCoords[i*3+1]=.2+age*.7;dustCoords[i*3+2]=-1-age*5
    }
    dustGeo.attributes.position.needsUpdate=true;dust.material.opacity=speed*.16*(1-park)
    const orbit=park*2.37+.11
    const framing=host.clientWidth<760 ? 9.1 : Math.max(7.6,14.8/camera.aspect)
    const back=T.MathUtils.lerp(5.5,framing,park)
    desired.copy(car.position).addScaledVector(forward,-back*Math.cos(orbit)).addScaledVector(right,back*Math.sin(orbit))
    desired.y+=1.36+park*.12
    target.copy(route.getPointAt(Math.min(1,ratio+12/route.getLength()))).addScaledVector(right,1.43)
    target.y+=.54
    const parkedFocus=car.position.clone();parkedFocus.y+=.74
    target.lerp(parkedFocus,Math.max(park,clamp(Math.abs(bend)*1.3,0,.64)))
    desired.lerp(car.position.clone().addScaledVector(forward,-37).addScaledVector(right,19).addScaledVector(up,17),summit)
    target.lerp(car.position.clone().addScaledVector(forward,22),summit)
    desired.y+=.027*speed*Math.sin(now*.026)
    const damping=initialized?1-Math.pow(.94,dt*60):1
    camera.position.lerp(desired,damping);focus.lerp(target,damping);initialized=true
    const clearance=new T.Vector2(camera.position.x-car.position.x,camera.position.z-car.position.z)
    if(clearance.length()<4.2){
      clearance.setLength(4.2);camera.position.x=car.position.x+clearance.x;camera.position.z=car.position.z+clearance.y
    }
    // Keep the focal point inside the frame even during a fast scroll reversal.
    const carFocus=car.position.clone().addScaledVector(up,.72)
    const viewDirection=focus.clone().sub(camera.position).normalize()
    const subjectDirection=carFocus.sub(camera.position).normalize()
    const separation=viewDirection.angleTo(subjectDirection)
    if(separation>.17&&!summit)focus.lerp(car.position.clone().addScaledVector(up,.72),1-.17/separation)
    camera.lookAt(focus);camera.rotateZ(clamp(bend*.14,-.06,.06)*(1-park))
    const narrow=host.clientWidth<760
    camera.fov=40+speed*8-summit*13;camera.updateProjectionMatrix()
    const w=host.clientWidth,h=host.clientHeight
    camera.setViewOffset(w,h,park*w*(narrow?0:.288),park*h*(narrow?.19:-.13),w,h)
    sky.position.copy(camera.position);stars.position.copy(camera.position)
    sky.material.uniforms.night.value=night;sky.material.uniforms.dawn.value=summit;stars.material.opacity=night*.96
    scene.fog.color.copy(dusk).lerp(nightColor,night).lerp(morning,summit);scene.fog.density=.0035+.001*night
    hemi.intensity=1.18-night*.70;rim.intensity=2.85-night*1.72+summit
    rim.position.copy(car.position).add(new T.Vector3(-18,6,-11));rim.target.position.copy(car.position)

    mist.forEach((m,i)=>{m.position.x+=Math.sin(i+1)*dt*.32})
    ridges.forEach(r=>{r.material.uniforms.night.value=night;r.material.uniforms.dawn.value=summit})
    const entry=host.entry??1,ignition=smooth((entry-.22)/.24)
    car.position.addScaledVector(forward,-6.3*(1-smooth(entry))).addScaledVector(right,2.1*(1-smooth(entry)))
    headlights.forEach(l=>{l.intensity=85*ignition});headBeams.forEach(b=>{b.visible=ignition>.12})
    frontGlows.forEach(g=>{g.material.opacity=ignition})
    renderer.toneMappingExposure=.9-.24*summit
    rim.color.set(0xffbe82).lerp(new T.Color(0xffa667),summit)
    rim.position.y-=2.1*summit;rim.shadow.radius=2.8
    mist.forEach(m=>{m.material.opacity=.105+.20*summit})
    grade.uniforms.time.value=now*.001;grade.uniforms.flare.value=smooth((t-3.45)/.4)*.42
    surface.update(now*.001,night,speed);boards.update(t);lens.update(camera.position.distanceTo(car.position),speed)
    composer.render();wake()
  }
  function wake(){if(visible&&loaded&&!dead&&!host.covered&&!document.hidden&&!frame)frame=requestAnimationFrame(render)}
  function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return
    renderer.setSize(w,h,false);composer.setSize(w,h);lens.resize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();wake()}
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()})
  observer.observe(host)
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);resize()
  function lost(e){e.preventDefault();if(!dead)onFailure()}
  renderer.domElement.addEventListener('webglcontextlost',lost)
  document.addEventListener('visibilitychange',wake);host.addEventListener('drive-resume',wake)
  return ()=>{dead=true;cancelAnimationFrame(frame);observer.disconnect();resizeObserver.disconnect()
    document.removeEventListener('visibilitychange',wake);host.removeEventListener('drive-resume',wake)
    renderer.domElement.removeEventListener('webglcontextlost',lost);decoder.dispose()
    surface.dispose();boards.dispose();lens.dispose();disposeGraph(scene);peaks.dispose();rim.shadow.dispose();composer.passes.forEach(pass=>pass.dispose?.());composer.dispose();renderer.dispose();renderer.domElement.remove()}
}
