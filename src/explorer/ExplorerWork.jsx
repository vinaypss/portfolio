import React, {useLayoutEffect, useRef} from 'react'
import Explorer from './Explorer'
import './explorer.css'

export default function ExplorerWork({onStudy}) {
  const root=useRef(null)
  useLayoutEffect(()=>{
    const header=document.querySelector('.masthead')
    if(!header)return
    const section=root.current
    const measure=()=>section.style.setProperty('--projects-header-height',header.offsetHeight+'px')
    const observer=new ResizeObserver(measure)
    observer.observe(header)
    measure()
    return ()=>observer.disconnect()
  },[])
  return <section ref={root} id="projects" className="explorer-work" aria-labelledby="explorer-heading">
    <h2 id="explorer-heading"><em>Projects.</em></h2>
    <Explorer onStudy={onStudy}/>
  </section>
}
