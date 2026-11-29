import React, {useEffect,useRef} from 'react'
import './drive-film.css'

const shots=[[0,1.28],[1.12,2.28],[2.12,3.28],[3.12,4.16]]
const clamp=n=>Math.max(0,Math.min(1,n))
const ease=n=>{const x=clamp(n);return x*x*(3-2*x)}
const fps=30
export function slowConnection(){
  const net=navigator.connection
  return Boolean(net&&(net.saveData||['slow-2g','2g','3g'].includes(net.effectiveType)||(net.downlink>0&&net.downlink<1.5)))
}

export default function DriveFilm({journey,covered}){
  const root=useRef(null),paused=useRef(covered)
  useEffect(()=>{paused.current=covered;journey.current.refresh?.()},[covered,journey])
  useEffect(()=>{
    const el=root.current,layers=Array.from(el.querySelectorAll('.drive-take'))
    const videos=layers.map(layer=>layer.querySelector('video')),bar=el.querySelector('progress')
    const controller=new AbortController(),urls=[],callbacks=new Map()
    let alive=true,visible=false,raf=0,last=0,position=journey.current.progress
    function wake(){
      if(alive&&visible&&!paused.current&&!document.hidden&&!raf)raf=requestAnimationFrame(draw)
    }
    function seek(v,fraction){
      if(!Number.isFinite(v.duration)||v.seeking||v.readyState<1)return
      const end=Math.max(0,v.duration-1/fps)
      const target=Math.min(end,Math.round(fraction*end*fps)/fps)
      if(Math.abs(v.currentTime-target)<.5/fps)return
      if(v.requestVideoFrameCallback&&!callbacks.has(v)){
        callbacks.set(v,v.requestVideoFrameCallback(()=>{
          callbacks.delete(v);wake()
        }))
      }
      v.currentTime=target
    }
    function draw(now){
      raf=0
      if(!visible||paused.current||document.hidden)return
      const dt=Math.min(60,Math.max(8,now-last));last=now
      const goal=journey.current.progress,delta=goal-position
      position=Math.abs(delta)<.002?goal:position+delta*(1-Math.exp(-dt/65))
      const entry=position>.001?1:clamp(journey.current.entry??0)
      el.style.setProperty('--entry',entry)
      el.style.setProperty('--line-opacity',Math.sin(Math.PI*entry)**.75)
      let flash=Math.max(0,1-Math.abs(entry-.81)/.10)**2
      el.style.setProperty('--entry-flash',flash)
      shots.forEach(([start,end],i)=>{
        const enters=i?ease((position-start)/(shots[i-1][1]-start)):1
        const exits=i+1<shots.length?ease((position-shots[i+1][0])/(end-shots[i+1][0])):0
        const active=enters>0&&exits<1
        layers[i].style.visibility=active?'visible':'hidden'
        if(!active)return
        layers[i].style.opacity=String(enters*(1-exits))
        layers[i].style.clipPath=enters===1?'none':`inset(0 ${(1-enters)*80}% 0 0)`
        const fraction=clamp((position-start)/(end-start))
        seek(videos[i],i===0?(24*entry+72*fraction)/96:fraction)
        flash=Math.max(flash,Math.pow(4*enters*(1-enters),4))
      })
      const stop=Math.round(position)
      const arrival=stop>=1&&stop<=3?1-ease((Math.abs(stop-position)-.09)/.2):0
      el.style.setProperty('--stop',arrival)
      el.style.setProperty('--grain-flash',flash)
      el.style.setProperty('--mist-shift',(position*15-28)+'px')
      if(position!==goal)wake()
    }
    const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;last=0;wake()})
    observer.observe(el)
    journey.current.refresh=wake
    document.addEventListener('visibilitychange',wake)
    videos.forEach(v=>{
      v.addEventListener('seeked',wake);v.addEventListener('loadeddata',wake)
    })
    // Buffer complete local files so reverse seeks never wait for a range request.
    async function preload(){
      for(const [i,v] of videos.entries()){
        try{
          const response=await fetch('/films/ascent-'+(i+1)+'.mp4',{signal:controller.signal})
          if(!response.ok)throw Error('Video unavailable')
          const size=Number(response.headers.get('Content-Length'))
          const reader=response.body?.getReader()
          let blob
          if(reader){
            const chunks=[];let bytes=0
            while(true){
              const {done,value}=await reader.read()
              if(done)break
              chunks.push(value);bytes+=value.byteLength
              if(size)bar.value=i+clamp(bytes/size)
            }
            blob=new Blob(chunks,{type:'video/mp4'})
          }else blob=await response.blob()
          if(!alive)return
          const url=URL.createObjectURL(blob);urls.push(url);v.src=url;v.load()
        }catch{if(!alive)return}
        bar.value=i+1
      }
      if(alive)el.dataset.loaded='true'
    }
    preload()
    return ()=>{
      alive=false;controller.abort();observer.disconnect();cancelAnimationFrame(raf)
      journey.current.refresh=null;document.removeEventListener('visibilitychange',wake)
      videos.forEach(v=>{
        v.removeEventListener('seeked',wake);v.removeEventListener('loadeddata',wake)
        if(callbacks.has(v))v.cancelVideoFrameCallback(callbacks.get(v))
        v.removeAttribute('src');v.load()
      })
      urls.forEach(URL.revokeObjectURL)
    }
  },[journey])
  return <div className="drive-film" ref={root}>
    <div className="drive-footage" aria-hidden="true">{shots.map((_,i)=><div className="drive-take" key={i}
      style={{backgroundImage:`url(/films/ascent-${i+1}.jpg)`}}>
      <video muted playsInline preload="auto" poster={`/films/ascent-${i+1}.jpg`} onError={e=>{e.currentTarget.style.opacity=0}}/>
    </div>)}</div>
    <div className="drive-entry-grade" aria-hidden="true"/>
    <svg className="drive-entry-line" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path pathLength="1" d="M 210 752 C 381 538 648 456 622 399 S 480 359 458 331"/>
    </svg>
    <div className="drive-mist" aria-hidden="true"/><div className="drive-grit" aria-hidden="true"/>
    <label className="drive-load">Loading film <progress max={shots.length} defaultValue={0}/></label>
  </div>
}
