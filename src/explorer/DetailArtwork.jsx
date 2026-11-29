import React,{useEffect,useRef} from 'react'
import gsap from 'gsap'
import {artworkEdges} from './artworkShader'

export default function DetailArtwork({art,index,reduced}){
  const frame=useRef(null),canvas=useRef(null),active=useRef(index),switchTo=useRef(null)
  useEffect(()=>{
    active.current=index
    switchTo.current?.(index)
  },[index])
  useEffect(()=>{
    if(reduced)return
    const host=frame.current
    let alive=true,renderer,geometry,material,observer,animation
    const textures=[]
    async function mount(){
      const T=await import('three')
      if(!alive)return
      renderer=new T.WebGLRenderer({canvas:canvas.current,alpha:true,antialias:false})
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
      const loader=new T.TextureLoader()
      await Promise.all(art.map(item=>new Promise((resolve,reject)=>{
        const texture=loader.load(item.src,resolve,undefined,reject)
        texture.colorSpace=T.SRGBColorSpace;textures.push(texture)
      })))
      if(!alive)return
      const scene=new T.Scene(),camera=new T.Camera()
      const u={first:{value:textures[0]},second:{value:textures[1]},mixValue:{value:active.current},appear:{value:0}}
      geometry=new T.PlaneGeometry(2,2)
      material=new T.ShaderMaterial({uniforms:u,transparent:true,
        vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`varying vec2 v;uniform sampler2D first,second;uniform float mixValue,appear;
          ${artworkEdges}
          void main(){
            float n=fract(sin(dot(floor(v*vec2(170.,96.)),vec2(12.9898,78.233)))*43758.5453);
            if(n>=appear)discard;
            gl_FragColor=mixValue>n?texture2D(second,v):texture2D(first,v);
            gl_FragColor.rgb*=mix(1.,artworkShade(v),.52);
            gl_FragColor.a*=artworkMask(v,.085);
            #include <colorspace_fragment>
          }`})
      scene.add(new T.Mesh(geometry,material))
      const draw=()=>renderer.render(scene,camera)
      function resize(){renderer.setSize(host.clientWidth,host.clientHeight,false);draw()}
      resize();observer=new ResizeObserver(resize);observer.observe(host)
      host.dataset.shader='ready'
      const intro=gsap.to(u.appear,{value:1,delay:.68,duration:.85,onUpdate:draw})
      animation=intro
      switchTo.current=next=>{
        animation.kill();u.appear.value=1
        animation=gsap.to(u.mixValue,{value:next,duration:.72,ease:'power2.inOut',onUpdate:draw})
      }
    }
    mount().catch(()=>{if(alive)delete host.dataset.shader})
    return ()=>{
      alive=false;switchTo.current=null;animation?.kill();observer?.disconnect();delete host.dataset.shader
      textures.forEach(t=>t.dispose());geometry?.dispose();material?.dispose()
      renderer?.dispose();renderer?.forceContextLoss()
    }
  },[art,reduced])
  return <div className="detail-frame" ref={frame}>
    <img src={art[index].src} alt={art[index].alt}/>
    {!reduced&&<canvas ref={canvas} aria-hidden="true"/>}
  </div>
}
