import React, {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {createPortal} from 'react-dom'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {SplitText} from 'gsap/SplitText'
import ProjectPlate from './ProjectPlate'
import {workProjects} from './workProjects'
import './case-study.css'

function Gallery({project}) {
  const rail=useRef(null), drag=useRef(null)
  const [current,setCurrent]=useState(0)
  const images=project.art
  const step=i=>rail.current.scrollTo({left:rail.current.children[i].offsetLeft,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
  return <section className="study-gallery">
    <div className="gallery-head"><h3>Project artwork</h3><div>
      <button aria-label="Previous image" disabled={current===0} onClick={()=>step(current-1)}>←</button>
      <span>{current+1} / {images.length}</span>
      <button aria-label="Next image" disabled={current===images.length-1} onClick={()=>step(current+1)}>→</button>
    </div></div>
    <div className="gallery-rail" ref={rail} tabIndex={0} aria-label="Project artwork" role="region"
      onScroll={e=>setCurrent(Math.round(e.currentTarget.scrollLeft/e.currentTarget.clientWidth))}
      onPointerDown={e=>{if(e.pointerType==='mouse'&&e.button===0){drag.current=[e.clientX,e.currentTarget.scrollLeft];e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.style.scrollSnapType='none'}}}
      onPointerMove={e=>{if(drag.current)e.currentTarget.scrollLeft=drag.current[1]+drag.current[0]-e.clientX}}
      onLostPointerCapture={e=>{drag.current=null;e.currentTarget.style.scrollSnapType=''}}>
      {images.map(art=><figure key={art.src} className="gallery-item"><div><img src={art.src} alt={art.alt} loading="lazy" draggable="false"/></div><figcaption>{art.title}</figcaption></figure>)}
    </div>
  </section>
}

function Metrics({project}) {
  const row=useRef(null)
  useEffect(()=>{
    const media=gsap.matchMedia()
    media.add('(prefers-reduced-motion:no-preference)',()=>{
      const observer=new IntersectionObserver(([entry])=>{
        if(!entry.isIntersecting)return
        observer.disconnect()
        row.current.querySelectorAll('strong').forEach((node,i)=>{
          const value=project.metrics[i][0], n={value:0}
          gsap.to(n,{value,duration:1.15,ease:'expo.out',onUpdate:()=>{node.textContent=n.value.toFixed(Number.isInteger(value)?0:1)}})
        })
      },{root:row.current.closest('dialog'),threshold:.45})
      observer.observe(row.current);return ()=>observer.disconnect()
    })
    return ()=>media.revert()
  },[project])
  return <div className="study-metrics" ref={row}>{project.metrics.map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}<small>{project.note}</small></div>
}

export default function CaseStudy({project,origin,artIndex=0,onClose,onNext}) {
  const dialog=useRef(null), closeButton=useRef(null), busy=useRef(false)
  const next=workProjects[(workProjects.indexOf(project)+1)%workProjects.length]
  function exit(toNext) {
    if(busy.current)return
    busy.current=true
    const finish=()=>toNext?onNext(next):onClose()
    if(matchMedia('(prefers-reduced-motion:reduce)').matches){finish();return}
    gsap.fromTo(dialog.current.querySelector('.case-curtain'),{scaleY:0,transformOrigin:'bottom'},{scaleY:1,duration:.8,ease:'power4.inOut',onComplete:finish})
  }
  useLayoutEffect(()=>{
    const d=dialog.current, before=document.activeElement, overflow=document.body.style.overflow
    const lenis=window.portfolioLenis
    lenis?.stop();document.body.style.overflow='hidden';d.showModal();closeButton.current.focus({preventScroll:true})
    const media=gsap.matchMedia()
    media.add('(prefers-reduced-motion:no-preference)',()=>{
      const title=SplitText.create(d.querySelector('h2'),{type:'lines',mask:'lines',aria:'auto'})
      const photo=d.querySelector('.case-front .project-art'), r=photo.getBoundingClientRect()
      const seq=gsap.timeline({defaults:{duration:1.1,ease:'power4.inOut'}})
      if(origin) {
        const inset=[origin.top,innerWidth-origin.right,innerHeight-origin.bottom,origin.left].map(v=>Math.max(0,v)+'px').join(' ')
        seq.fromTo(d,{clipPath:'inset('+inset+')'},{clipPath:'inset(0px)'},0)
          .from(photo,{x:origin.left-r.left,y:origin.top-r.top,scaleX:origin.width/r.width,scaleY:origin.height/r.height,transformOrigin:'0 0'},0)
      } else seq.fromTo('.case-curtain',{scaleY:1,transformOrigin:'top'},{scaleY:0},0)
      seq.from(title.lines,{yPercent:110,ease:'expo.out',duration:1,stagger:.04},.24)
      d.querySelectorAll('.case-insert').forEach(frame=>{
        const opts={scroller:d,trigger:frame,start:'top bottom',end:'bottom top',scrub:true}
        gsap.fromTo(frame.firstChild,{yPercent:-5,scale:1.13},{yPercent:5,ease:'none',scrollTrigger:opts})
        gsap.from(frame,{clipPath:'inset(9% 3% 20%)',scrollTrigger:{...opts,end:'top 45%'}})
      })
      return ()=>title.revert()
    })
    return ()=>{media.revert();d.close();document.body.style.overflow=overflow;lenis?.start();before?.focus?.({preventScroll:true})}
  },[])
  return createPortal(<dialog className="work-case study-dialog" ref={dialog} data-lenis-prevent aria-labelledby="study-title"
    onScroll={e=>{const d=e.currentTarget;d.style.setProperty('--case-read',d.scrollTop/Math.max(1,d.scrollHeight-d.clientHeight))}}
    onCancel={e=>{e.preventDefault();exit(false)}}>
    <div className="case-progress"/><div className="case-curtain"/><div className="work-case-bar">
      <span>Projects / {project.field}</span><button ref={closeButton} onClick={()=>exit(false)} aria-label="Close case study">Close ×</button>
    </div>
    <div className="case-front"><ProjectPlate art={project.art[artIndex]}/><h2 id="study-title" className="work-case-title">{project.name}</h2></div>
    <div className="work-case-content">
      <p className="work-eyebrow">Overview</p><p className="work-case-lead">{project.overview}</p>
      <section className="case-text"><h3>The brief</h3><p>{project.brief}</p></section>
      <figure className="case-insert"><img src={project.art[1-artIndex].src} alt={project.art[1-artIndex].alt} loading="lazy"/></figure>
      <section className="case-text"><h3>Inside the project</h3><p>{project.inside}</p></section>
      <Metrics project={project}/>
      <section className="case-text"><h3>Design decision</h3><p>{project.decision}</p></section>
      <Gallery project={project}/>
      <section className="case-text"><h3>Tech stack</h3><p>{project.medium}</p></section>
      <section className="case-text"><h3>Links</h3><div className="work-case-links">{(project.links.length?project.links:[['Ask about the project','https://mail.google.com/mail/?view=cm&fs=1&to=vinaypalagummi@gmail.com&su='+encodeURIComponent(project.name)]]).map(([label,url])=><a href={url} key={label} target="_blank" rel="noreferrer">{label} ↗</a>)}</div></section>
      <button className="case-next" onClick={()=>exit(true)}>Next project · {next.name} →</button>
    </div>
  </dialog>,document.body)
}
