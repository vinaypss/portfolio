import React, {useEffect, useLayoutEffect, useRef, useState} from 'react'
import gsap from 'gsap'
import {transitions, drivingDistance} from './transitions'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {workProjects} from '../sections/workProjects'
import ProjectDetail from './ProjectDetail'

gsap.registerPlugin(ScrollTrigger)
const modes=['road','overview','list']
const thumb=p=>p.art[0].src.replace('.webp','-900.webp')

export default function Explorer({onStudy}){
  const root=useRef(null),veil=useRef(null),opening=useRef(null)
  const view=useRef({orbit:0,list:0,highlight:-1,station:0,mode:'road',world:null})
  const cursor=useRef(null),preview=useRef(null),list=useRef(null)
  const [mode,setMode]=useState('road'),[selected,select]=useState(0)
  const [detail,setDetail]=useState(null)
  const opener=useRef(null)
  function openDetail(index,trigger){
    if(detail!==null||mode==='list')return
    opener.current=trigger||root.current.firstElementChild
    view.current.detail=index
    cursor.current.hidden=true
    setDetail(index)
  }
  function closeDetail(){
    setDetail(null)
    requestAnimationFrame(()=>opener.current?.focus({preventScroll:true}))
  }
  const [staticMode,setStatic]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)')
    const update=()=>setStatic(query.matches)
    query.addEventListener('change',update)
    return ()=>query.removeEventListener('change',update)
  },[])
  function highlight(index){
    view.current.highlight=index
    if(index>=0)select(index)
  }
  function changeMode(next){
    if(next===view.current.mode)return
    const current=view.current
    if(current.mode==='road') select(Math.round(current.station))
    current.mode=next;current.highlight=-1
    cursor.current.hidden=true
    setMode(next)
  }
  function jump(index){
    const section=root.current
    const top=section.getBoundingClientRect().top+scrollY+
      drivingDistance(section)*index/(workProjects.length-1)
    changeMode('road')
    section.firstElementChild.focus({preventScroll:true})
    select(index)
    if(window.portfolioLenis)window.portfolioLenis.scrollTo(top,{immediate:staticMode,duration:.85,force:true})
    else window.scrollTo({top,behavior:staticMode?'instant':'smooth'})
  }
  useLayoutEffect(()=>{
    const duration=staticMode?0:.85
    const options={duration,ease:'power3.inOut',overwrite:true}
    const animations=[
      gsap.to(view.current,{orbit:mode==='overview'?1:0,list:mode==='list'?1:0,...options}),
      gsap.to(list.current,{autoAlpha:mode==='list'?1:0,y:mode==='list'?0:12,...options}),
      ...Array.from(root.current.querySelectorAll('.explorer-modes button'),button=>
        gsap.to(button,{opacity:button.dataset.mode===mode?1:.7,...options})),
    ]
    const canvas=root.current.querySelector('canvas')
    if(canvas)animations.push(gsap.to(canvas,{filter:mode==='list'?'blur(8px) brightness(.33)':'blur(0px) brightness(1)',...options}))
    return ()=>animations.forEach(t=>t.kill())
  },[mode,staticMode])
  useEffect(()=>{
    function key(e){
      if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable=true],[role=dialog]'))return
      const r=root.current.getBoundingClientRect()
      if(r.top>innerHeight*.35||r.bottom<innerHeight*.65||document.querySelector('[aria-modal=true]'))return
      const shortcut={'1':'road','2':'overview','3':'list',Escape:'road'}[e.key]
      if(shortcut){
        e.preventDefault();changeMode(shortcut)
        if(list.current.contains(document.activeElement))root.current.firstElementChild.focus({preventScroll:true})
        return
      }
      const dir={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.key]
      if(dir){
        e.preventDefault()
        const next=(selected+dir+workProjects.length)%workProjects.length
        if(mode==='road')jump(next)
        else {highlight(next);if(mode==='list')list.current.querySelectorAll('button')[next].focus({preventScroll:true})
          else root.current.firstElementChild.focus({preventScroll:true})}
      }else if(e.key==='Enter'&&mode!=='list'&&!e.target.closest('button,a')){
        e.preventDefault();openDetail(selected)
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[mode,selected,staticMode])
  useEffect(()=>{
    const track=ScrollTrigger.create({trigger:root.current,start:'top top',end:()=>'+='+drivingDistance(root.current),
      onUpdate:self=>{
        view.current.station=self.progress*(workProjects.length-1)
        if(view.current.mode==='road')select(Math.round(view.current.station))
      }})
    return ()=>track.kill()
  },[staticMode])
  useEffect(()=>{
    if(staticMode){ScrollTrigger.refresh();return}
    const section=root.current, stage=section.querySelector('.explorer-stage')
    const canvas=stage.querySelector('canvas'), labels=stage.querySelectorAll('.explorer-label')
    let alive=true,visible=false,rendering=true,ready=false,frame=0,last=0,time=0,renderer,world,ctx,clearTransitions,resize
    const mouse={x:0,y:0},pointer={x:0,y:0},travel={station:0},intro={path:1,screen:1,landing:0,labels:0,exit:0,arrival:0}
    function animate(now){
      frame=0
      if(!ready||!rendering||!visible||document.hidden)return
      const dt=Math.min(.05,(now-last)/1000);last=now;time+=dt
      const blend=1-Math.exp(-dt*6)
      mouse.x+=(pointer.x-mouse.x)*blend;mouse.y+=(pointer.y-mouse.y)*blend
      world.draw(travel.station,time,mouse,intro,view.current,dt)
      frame=requestAnimationFrame(animate)
    }
    function wake(){
      if(visible&&ready&&rendering&&!document.hidden){
        if(!frame){last=performance.now();frame=requestAnimationFrame(animate)}
      }else{cancelAnimationFrame(frame);frame=0}
    }
    const failed=()=>{if(alive)setStatic(true)}
    async function setup(){
      try{
        const [T,{createScene}]=await Promise.all([import('three'),import('./scene')])
        if(!alive)return
        canvas.style.visibility='hidden'
        renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'})
        renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
        world=createScene(renderer,workProjects,labels,failed)
        view.current.world=world
        resize=new ResizeObserver(()=>world.resize(stage.clientWidth,stage.clientHeight))
        world.resize(stage.clientWidth,stage.clientHeight);resize.observe(stage)
        await world.ready
        if(!alive)return
        world.draw(0,time,mouse,intro,view.current)
        canvas.style.visibility='visible'
        ready=true
        section.dataset.ready='true'
        ctx=gsap.context(()=>{
          gsap.to(travel,{station:2,ease:'none',scrollTrigger:{
            trigger:section,start:'top top',end:()=>'+='+drivingDistance(root.current),scrub:.65,invalidateOnRefresh:true
          }})
        },section)
        clearTransitions=transitions(section,intro,opening.current,veil.current,enabled=>{
          rendering=enabled
          stage.toggleAttribute('data-exited',!enabled)
          stage.inert=!enabled
          canvas.style.visibility=enabled?'visible':'hidden'
          if(enabled)world.draw(travel.station,time,mouse,intro,view.current)
          wake()
        })
        ScrollTrigger.refresh()
        Promise.all([
          document.fonts.ready,
          ...Array.from(stage.querySelectorAll('img'),image=>image.complete
            ? Promise.resolve()
            : new Promise(resolve=>{
              image.addEventListener('load',resolve,{once:true})
              image.addEventListener('error',resolve,{once:true})
            }))
        ]).then(()=>{if(alive)ScrollTrigger.refresh()})
        wake()
      }catch{failed()}
    }
    const preload=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){preload.disconnect();setup()}
    },{rootMargin:'180% 0px'})
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      stage.style.visibility=visible?'visible':'hidden'
      wake()
    })
    preload.observe(section);observer.observe(stage)
    const move=e=>{
      if(e.pointerType!=='mouse')return
      const r=stage.getBoundingClientRect()
      pointer.x=(e.clientX-r.left)/r.width*2-1;pointer.y=1-(e.clientY-r.top)/r.height*2
    }
    const leave=()=>{pointer.x=0;pointer.y=0}
    stage.addEventListener('pointermove',move);stage.addEventListener('pointerleave',leave)
    canvas.addEventListener('webglcontextlost',failed);document.addEventListener('visibilitychange',wake)
    return ()=>{
      alive=false;cancelAnimationFrame(frame);observer.disconnect();preload.disconnect();resize?.disconnect()
      clearTransitions?.();ctx?.revert();world?.dispose();renderer?.dispose()
      stage.removeAttribute('data-exited')
      stage.style.visibility=''
      stage.inert=false
      delete section.dataset.ready
      view.current.world=null
      stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerleave',leave)
      canvas.removeEventListener('webglcontextlost',failed);document.removeEventListener('visibilitychange',wake)
    }
  },[staticMode])
  function screenAt(e){
    const rect=e.currentTarget.getBoundingClientRect()
    return view.current.world?.hit(e.clientX-rect.left,e.clientY-rect.top)??-1
  }
  function screenHover(e){
    if(e.pointerType!=='mouse')return
    if(mode==='list'){cursor.current.hidden=true;e.currentTarget.style.cursor='';return}
    const index=screenAt(e)
    if(mode==='overview')highlight(index)
    const rect=root.current.firstElementChild.getBoundingClientRect()
    cursor.current.style.transform='translate('+ (e.clientX-rect.left)+'px,'+(e.clientY-rect.top)+'px)'
    cursor.current.hidden=index<0
    e.currentTarget.style.cursor=index>=0?'none':''
  }
  function movePreview(e){
    if(e.pointerType!=='mouse')return
    const box=e.currentTarget.getBoundingClientRect()
    preview.current.style.setProperty('--preview-x',((e.clientX-box.left)/box.width-.5)*18+'px')
    preview.current.style.setProperty('--preview-y',((e.clientY-box.top)/box.height-.5)*12+'px')
  }
  return <div id="project-explorer" ref={root} className="explorer-route" data-cinema={!staticMode} data-mode={mode}>
    <div className="explorer-stage" tabIndex={-1}>
      {!staticMode&&<>
        <div className="pass-poster" aria-hidden="true"><img src={thumb(workProjects[0])} alt=""/></div>
        <i className="pass-entry-blend" aria-hidden="true"/>
        <div className="pass-opening" ref={opening} aria-hidden="true">
          <i className="pass-curtain left"/><i className="pass-curtain right"/>
          <div className="pass-slate"><div className="pass-lockup"><div className="pass-word"><em>Projects.</em></div><span className="pass-count">00 / 03</span></div></div>
          <i className="pass-fade"/>
        </div>
        <div className="pass-veil" ref={veil} aria-hidden="true"><i/></div>
      </>}
      <div className="explorer-modes" role="group" aria-label="Project view">
        {modes.map(name=><button key={name} type="button" data-mode={name} aria-pressed={name===mode} onClick={()=>changeMode(name)}>{name.toUpperCase()}</button>)}
      </div>
      {!staticMode&&<><canvas style={{visibility:'hidden'}} role="button" aria-label={'Open project details: '+workProjects[selected].name} tabIndex={mode==='list'?-1:0} onPointerMove={screenHover}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openDetail(selected,e.currentTarget)}}}
        onPointerLeave={()=>{cursor.current.hidden=true;view.current.highlight=-1}}
        onClick={e=>{const index=screenAt(e);if(index>=0)openDetail(index,e.currentTarget)}}/><svg className="explorer-ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" pathLength="1" strokeDasharray="1" strokeDashoffset="1"/>
      </svg></>}
      {!staticMode&&workProjects.map((project,i)=><article key={project.slug} className="explorer-label">
        <div className="explorer-label-overview">{String(i+1).padStart(2,'0')} · {project.name}</div>
        <div>
          <small><span>{String(i+1).padStart(2,'0')}</span><span>{project.field}</span></small>
          <h3>{project.name}</h3>
          <p>{project.intro}</p>
          <ul aria-label="Technologies">
            {project.medium.split('/').map(technology=><li key={technology.trim()}>{technology.trim()}</li>)}
          </ul>
        </div>
      </article>)}
      {staticMode&&mode!=='list'&&<div className={'explorer-stills '+mode}>
        {workProjects.map((p,i)=>(mode==='overview'||selected===i)&&<button key={p.slug} onClick={e=>openDetail(i,e.currentTarget)}>
          <img src={thumb(p)} alt={p.art[0].alt}/><small>{p.field}</small><strong>{p.name}</strong>
        </button>)}
      </div>}
      <div ref={list} className="explorer-index" inert={mode==='list'?undefined:''} aria-hidden={mode!=='list'}
        onPointerMove={movePreview} onPointerLeave={()=>{preview.current.style.removeProperty('--preview-x');preview.current.style.removeProperty('--preview-y')}}>
        <div className="explorer-index-rows">
          {workProjects.map((p,i)=><button type="button" key={p.slug} onFocus={()=>highlight(i)} onClick={()=>jump(i)}
            onPointerEnter={e=>{if(e.pointerType==='mouse')highlight(i)}}>
            <small>0{i+1}</small><strong>{p.name}</strong><small>{p.field}</small>
          </button>)}
        </div>
        <div className="explorer-preview" ref={preview} aria-hidden="true">
          {mode==='list'&&workProjects.map((p,i)=><div className="explorer-preview-art" key={p.slug}
            data-project={p.slug} data-current={selected===i}><img src={thumb(p)} alt=""/></div>)}
        </div>
      </div>
      <span ref={cursor} className="explorer-view-cursor" hidden aria-hidden="true"><i/>VIEW</span>
      {detail!==null&&<ProjectDetail project={workProjects[detail]} view={view.current} reduced={staticMode} onClose={closeDetail} onStudy={onStudy}/>}
    </div>
  </div>
}
