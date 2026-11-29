import * as T from 'three'
import {artworkEdges,filmGrain} from './artworkShader'

const vertex = `
 varying vec2 vUv;
 varying float distanceToCamera;
 void main(){
   vUv=uv;
   vec4 viewPosition=modelViewMatrix*vec4(position,1.);
   distanceToCamera=-viewPosition.z;
   gl_Position=projectionMatrix*viewPosition;
 }`
const skyFragment = `
 varying vec2 vUv;
 uniform vec3 tint;
 uniform float time;
 ${filmGrain}
 void main(){
   float wash=exp(-2.4*length((vUv-vec2(.22,.60))*vec2(.9,1.2)));
   float haze=.65+.35*sin(7.*vUv.y+2.*vUv.x+sin(4.*vUv.x));
   gl_FragColor=vec4(mix(vec3(.055,.051,.043),tint,wash*haze)+grain(time)*.019,1.);
 }`
const screenFragment = `
 varying vec2 vUv;
 varying float distanceToCamera;
 uniform sampler2D art;
 uniform vec3 projectTint;
 uniform float time;
 uniform float focus, reveal;
 ${artworkEdges}
 ${filmGrain}
 void main(){
   vec2 uv=(vUv-.5)*vec2(1.28,1.42)+.5;
   float threshold=fract(sin(dot(floor(uv*vec2(164.,92.)),vec2(27.1,61.7)))*43758.5453);
   float mask=artworkMask(uv,.10);
   if(reveal<.88 && reveal/.88<=threshold)mask=0.;
   vec2 d=vec2(.005,.009)*(1.-focus);
   vec3 color=(texture2D(art,uv).rgb*2.+texture2D(art,uv+d).rgb+texture2D(art,uv-d).rgb+
     texture2D(art,uv+vec2(d.x,-d.y)).rgb+texture2D(art,uv+vec2(-d.x,d.y)).rgb)/6.;
   color=mix(color,vec3(dot(color,vec3(.2126,.7152,.0722))),.08);
   vec3 light=projectTint*.62+.31;
   vec3 soft=mix(color-(1.-2.*light)*color*(1.-color),
      color+(2.*light-1.)*(sqrt(color)-color),step(.5,light));
   color=mix(color,soft,.15)+.004*(1.-color);
   color*=artworkShade(uv)*(.35+.65*focus);
   float artwork=mask*mix(.61,1.,smoothstep(0.,.23,uv.y));
   vec2 haloUv=(vUv-.5)*vec2(1.8,1.85);
   float halo=(1.-smoothstep(.22,.90,length(haloUv)))*.13;
   float shadow=(1.-smoothstep(0.,1.,length((uv-vec2(.5,-.055))*vec2(2.2,17.))))*.19;
   float surround=halo+shadow*(1.-halo);
   float alpha=artwork+(1.-artwork)*surround;
   vec3 surroundColor=mix(projectTint*.23,vec3(.014,.011,.008),shadow/max(surround,.001));
   color=mix(surroundColor,color,artwork/max(alpha,.001));
   float fog=exp(-pow(.038*distanceToCamera,2.));
   gl_FragColor=vec4(color,alpha*reveal*(.17+.83*focus)*fog);
   #include <colorspace_fragment>
   gl_FragColor.rgb+=grain(time)*.019;
 }`

export function createScene(renderer, projects, labels, onError) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(44,1,.1,90)
  scene.fog = new T.FogExp2(0x201d1b,.038)
  const palette = [new T.Vector3(.50,.225,.135),new T.Vector3(.105,.34,.32),new T.Vector3(.46,.33,.13)]
  const sky = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:skyFragment,depthWrite:false,depthTest:false,
    uniforms:{tint:{value:palette[0].clone()},time:{value:0}}
  }))
  sky.frustumCulled=false; sky.renderOrder=-10; scene.add(sky)
  const path = new T.CatmullRomCurve3([
    [-4,-1.1,8],[1,-1.7,1],[-2,-1.5,-6],[2.8,-1.4,-12],[1,-1.7,-17],
    [-3,-1.3,-24],[-1,-1.5,-30],[2.5,-1.4,-37],[-2,-1.6,-46]
  ].map(v=>new T.Vector3(...v)))
  const trail=path.getSpacedPoints(199).map((p,index)=>{
    p.x+=1.7*Math.sin(index*.095)
    p.y+=.55+.38*Math.cos(index*.08)
    return p
  })
  const dots = new T.Points(new T.BufferGeometry().setFromPoints(trail),
    new T.PointsMaterial({color:0xe2baa0,size:.055,transparent:true,opacity:.8}))
  scene.add(dots)
  const loader = new T.TextureLoader()
  const textures = [],fallbackTextures = []
  const stops = [.15,.43,.71]
  let firstScreenReady
  let firstScreenResolved=false
  const ready=new Promise(resolve=>{firstScreenReady=resolve})
  const resolveFirstScreen=()=>{
    if(!firstScreenResolved){firstScreenResolved=true;firstScreenReady()}
  }
  const fallbackColors=[0xe4572e,0x285f59,0xb17a37]
  const screens = projects.map((project,i)=>{
    const color=new T.Color(fallbackColors[i%fallbackColors.length])
    const fallback=new T.DataTexture(new Uint8Array([
      Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255),255
    ]),1,1,T.RGBAFormat)
    fallback.colorSpace=T.SRGBColorSpace;fallback.needsUpdate=true;fallbackTextures.push(fallback)
    const screen={mesh:null}
    let art=fallback
    try{
      art=loader.load(project.art[0].src.replace('.webp','-900.webp'),
        ()=>{if(i===0)resolveFirstScreen()},undefined,
        ()=>{
          if(screen.mesh)screen.mesh.material.uniforms.art.value=fallback
          if(i===0)resolveFirstScreen()
        })
      art.colorSpace=T.SRGBColorSpace;textures.push(art)
    }catch{
      if(i===0)resolveFirstScreen()
    }
    const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({vertexShader:vertex,fragmentShader:screenFragment,
      transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{art:{value:art},focus:{value:0},reveal:{value:0},projectTint:{value:palette[i]},time:sky.material.uniforms.time}}))
    screen.mesh=mesh
    mesh.position.copy(path.getPointAt(stops[i])); mesh.rotation.set(-.045,i===1?.19:-.19,i===1?.034:-.03)
    scene.add(mesh); return mesh
  })
  scene.add(new T.HemisphereLight(0xe7d6bf,0x221f1a,1.6))
  const light=new T.DirectionalLight(0xf5cbaa,2);light.position.set(-4,6,3);scene.add(light)
  const stones=Array.from({length:6},(_,i)=>{
    const geometry=new T.IcosahedronGeometry(1,2), verts=geometry.attributes.position
    for(let j=0;j<verts.count;j++){
      const x=verts.getX(j),y=verts.getY(j),z=verts.getZ(j)
      const n=1+.17*Math.sin(2*x+3*z)*Math.cos(3*y-x)+.08*Math.sin(4*z+y)
      verts.setXYZ(j,x*n,y*n,z*n)
    }
    geometry.computeVertexNormals()
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({roughness:.78}))
    mesh.position.copy(path.getPointAt(.12+i*.14));mesh.position.x+=(i%2?1:-1)*(3+i%3);mesh.position.y=i%2?1.85:-2.2
    mesh.scale.set(.48,.32,.36); scene.add(mesh);return mesh
  })
  const point=new T.Vector3(), anchor=new T.Vector3(), target=new T.Vector3()
  const labelAlpha=projects.map(()=>0)
  let width=1,height=1,cameraDistance=6.7
  function resize(w,h){
    width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h
    const aspect=w/h,wide=T.MathUtils.clamp((aspect-.38)/(1.72-.38),0,1)
    camera.fov=T.MathUtils.lerp(50,40,wide)
    const verticalSpan=2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*Math.max(1.05,aspect)
    cameraDistance=T.MathUtils.clamp(verticalSpan*1.45,7.2,15.5)
    camera.updateProjectionMatrix()
    labels.forEach(label=>{label.style.width=Math.min(w*.38,520)+'px';label.style.maxWidth='calc(100vw - 32px)'})
  }
  const orbit=new T.Vector3(), ray=new T.Raycaster(), ndc=new T.Vector2()
  const lifts=[0,0,0]
  function hit(x,y){
    ray.setFromCamera(ndc.set(x/width*2-1,1-y/height*2),camera)
    const hit=ray.intersectObjects(screens,false).find(h=>h.object.material.uniforms.reveal.value>.3&&
      Math.abs(h.uv.x-.5)<.5/1.28&&Math.abs(h.uv.y-.5)<.5/1.42)
    return hit?screens.indexOf(hit.object):-1
  }
  function draw(p,time,mouse,intro,view,delta=1/60){
    const blend=view.orbit*(1-intro.arrival)
    p*=1-intro.arrival
    const segment=Math.min(1,Math.floor(p))
    p=segment+T.MathUtils.smoothstep(p-segment,.12,.88)
    const i=Math.min(1,Math.floor(p)), f=p-i
    const tone=sky.material.uniforms.tint.value.copy(palette[i]).lerp(palette[i+1],f)
    const flight=view.flight||0
    if(flight)tone.lerp(palette[view.detail],flight)
    sky.material.uniforms.time.value=time
    tone.multiplyScalar(.48+.52*intro.landing)
    const count=Math.round(200*intro.path)
    dots.geometry.setDrawRange(200-count,count)
    path.getPointAt(T.MathUtils.lerp(stops[i],stops[i+1],f),point)
    const mobile=width/height<.95
    camera.position.set(point.x+mouse.x*.20,.44+mouse.y*.12,point.z+cameraDistance)
    camera.position.lerp(orbit.set(mouse.x*.14,3.4,5),blend)
    target.set(point.x+mouse.x*.08,.25,point.z).lerp(orbit.set(0,.5,-8),blend)
    const overhead=1-intro.landing
    camera.position.x-=overhead*6
    camera.position.y+=overhead*18+intro.exit*8
    camera.position.z+=overhead*3+intro.exit*10
    const gather=T.MathUtils.smoothstep(intro.exit,.12,.62)
    dots.scale.setScalar(1-gather)
    dots.position.copy(target).multiplyScalar(gather)
    if(flight){
      const screen=screens[view.detail]
      target.lerp(screen.position,flight)
      orbit.copy(screen.position);orbit.z+=Math.max(1.6,screen.scale.x/1.28*.72/camera.aspect)
      camera.position.lerp(orbit,flight)
    }
    camera.lookAt(target)
    camera.rotateZ(.022*Math.sin(Math.PI*p)*Math.sin(Math.PI*p/2)+mouse.x*.007)
    camera.updateMatrixWorld()
    const visibleWidth=2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*cameraDistance*camera.aspect
    const activeLabel=view.mode==='overview'
      ? view.highlight : T.MathUtils.clamp(Math.round(view.station??p),0,projects.length-1)
    const labelEase=1-Math.exp(-Math.max(delta,0)*8)
    screens.forEach((mesh,index)=>{
      const departing=p>index
      const focus=1-T.MathUtils.smoothstep(Math.abs(index-p),0,departing?.36:.85)
      const clearance=departing?1-T.MathUtils.smoothstep(p-index,.06,.34):1
      const w=visibleWidth*.42/1.28
      path.getPointAt(stops[index],mesh.position)
      mesh.position.x-=Math.min(visibleWidth*.17,2.4)
      mesh.position.y=.54+Math.sin(time*.72+index)*.065
      mesh.position.z+=focus*.28
      lifts[index]+=((index===view.highlight?1:0)-lifts[index])*.13
      const lift=lifts[index], spread=visibleWidth
      orbit.set((index-1)*spread*.27,.5+(index===1?.7:-.28),-8+(index===1?-.65:.45)+lift*.7)
      orbit.y+=Math.sin(time*.72+index)*.07
      mesh.position.lerp(orbit,blend)
      const size=T.MathUtils.lerp(w,spread*(view.highlight===index?.245:.205)*(1+.045*lift),blend)
      mesh.scale.set(size*1.28,size*507/900*1.42,1)
      mesh.material.uniforms.focus.value=T.MathUtils.lerp(focus,.88+.12*lift,blend)
      const fade=1-T.MathUtils.smoothstep(intro.exit,index*.12,index*.12+.72)
      mesh.material.uniforms.reveal.value=fade*intro.screen*T.MathUtils.lerp(clearance,1,blend)
      mesh.getWorldPosition(anchor);anchor.project(camera)
      const label=labels[index]
      const centerX=(anchor.x+1)*width/2,centerY=(1-anchor.y)*height/2
      const labelWidth=label.offsetWidth
      const requestedX=Math.max(width*.56,centerX+width*.21+Math.max(16,width*.018))
      const x=T.MathUtils.clamp(requestedX,16,Math.max(16,width-labelWidth-16))
      const y=T.MathUtils.clamp(centerY-label.offsetHeight/2,16,Math.max(16,height-label.offsetHeight-16))
      label.style.transform='translate3d('+x+'px,'+y+'px,0)'
      const overviewLabel=label.querySelector('.explorer-label-overview')
      if(overviewLabel){
        const captionX=T.MathUtils.clamp(centerX-overviewLabel.offsetWidth/2, width*.05, width*.95-overviewLabel.offsetWidth)
        const captionY=T.MathUtils.clamp(centerY+mesh.scale.y*height/(visibleWidth*1.1), height*.05, height*.95-overviewLabel.offsetHeight)
        overviewLabel.style.transform='translate3d('+captionX+'px,'+captionY+'px,0)'
        overviewLabel.style.opacity=(view.orbit*(index===view.highlight?0:1)).toFixed(3)
      }
      const targetAlpha=index===activeLabel&&!view.flight&&view.mode!=='list'?intro.labels*fade:0
      labelAlpha[index]=view.mode==='list'?0:labelAlpha[index]+(targetAlpha-labelAlpha[index])*labelEase
      label.style.opacity=labelAlpha[index].toFixed(3)
    })
    stones.forEach((mesh,index)=>{
      mesh.rotation.set(.12*time+index,.08*time,index)
      mesh.scale.set(.48,.32,.36).multiplyScalar(1-.78*blend)
      mesh.position.y=(index%2?1.85:-2.2)+.14*Math.sin(time*.48+index)
      mesh.material.color.setRGB(tone.x*.36,tone.y*.36,tone.z*.36)
    })
    renderer.render(scene,camera)
  }
  return {ready,resize,draw,hit,dispose(){
    scene.traverse(object=>{object.geometry?.dispose();object.material?.dispose()})
    textures.forEach(t=>t.dispose());fallbackTextures.forEach(t=>t.dispose())
  }}
}
