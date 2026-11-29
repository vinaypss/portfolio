import React,{useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import gsap from 'gsap'
import {SplitText} from 'gsap/SplitText'
import DetailArtwork from './DetailArtwork'
import './detail.css'

gsap.registerPlugin(SplitText)

export default function ProjectDetail({project,view,reduced,onClose,onStudy}){
  const dialog=useRef(null),sheet=useRef(null),sequence=useRef(null),back=useRef(null),figure=useRef(null)
  const finish=useRef(onClose)
  finish.current=onClose
  const [index,setIndex]=useState(0)
  const cycle=delta=>setIndex(i=>(i+delta+project.art.length)%project.art.length)
  useLayoutEffect(()=>{
    const el=dialog.current,overflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    el.showModal();back.current.focus({preventScroll:true})
    view.flight=0
    const ctx=gsap.context(()=>{
      if(reduced)return
      const split=SplitText.create(sheet.current.querySelectorAll('[data-line]'),{type:'lines',mask:'lines',aria:'auto'})
      sequence.current=gsap.timeline({defaults:{ease:'power3.inOut'},onReverseComplete:()=>finish.current()})
        .to(view,{flight:1,duration:.68})
        .fromTo(sheet.current,{clipPath:'polygon(0 0,0 0,-18% 100%,0 100%)'},
          {clipPath:'polygon(0 0,118% 0,100% 100%,0 100%)',duration:.78})
        .from(split.lines,{yPercent:110,stagger:.035,duration:.52,ease:'power3.out'},'<.20')
      return ()=>split.revert()
    },el)
    return ()=>{
      ctx.revert();sequence.current=null;view.flight=0
      el.close();document.body.style.overflow=overflow
    }
  },[view,reduced])
  function close(){
    const tl=sequence.current
    if(!tl||tl.time()===0)finish.current()
    else tl.timeScale(1.5).reverse()
  }
  function key(e){
    const delta={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.key]
    if(delta){e.preventDefault();e.stopPropagation();cycle(delta)}
    if(e.key==='Tab'){
      const buttons=dialog.current.querySelectorAll('button,a[href]')
      const first=buttons[0],last=buttons[buttons.length-1]
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  }
  const meta=[[project.client?'Client':'Context',project.client||project.overview],['Year',project.year],['Technologies',project.medium]]
  return createPortal(<dialog ref={dialog} className="explorer-detail" data-project={project.slug} aria-modal="true"
    aria-labelledby="explorer-detail-title" data-lenis-prevent onKeyDown={key}
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current)close()}}>
    <div ref={sheet} className="detail-sheet">
      <div className="detail-copy">
        <button className="detail-back" ref={back} onClick={close}>← Back to projects</button>
        <h2 data-line id="explorer-detail-title">{project.name}</h2>
        {project.intro&&<p data-line>{project.intro}</p>}
        <dl>{meta.filter(([,value])=>value).map(([key,value])=><div key={key}><dt>{key}</dt><dd data-line>{value}</dd></div>)}</dl>
        <div className="detail-links"><button onClick={()=>onStudy(project,figure.current.getBoundingClientRect(),index)}>Read case study ↗</button>
          {project.links?.map(([label,url])=><a href={url} key={url} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
      </div>
      <figure className="detail-gallery">
        <div className="detail-mount" ref={figure}><DetailArtwork art={project.art} index={index} reduced={reduced}/></div>
        <figcaption><span aria-live="polite">{String(index+1).padStart(2,'0')} / {project.art[index].title}</span>
          <div><button aria-label="Previous artwork" onClick={()=>cycle(-1)}>↑</button><button aria-label="Next artwork" onClick={()=>cycle(1)}>↓</button></div>
        </figcaption>
      </figure>
    </div>
  </dialog>,document.body)
}
