import React, { useRef, useState } from 'react'
import ProjectPlate from './ProjectPlate'
import ExplorerWork from '../explorer/ExplorerWork'
import './switchback.css'
import './mountain-work.css'
import { workProjects } from './workProjects'
import './work.css'
import './showcase.css'


const number = value => String(value).padStart(2, '0')

function ProjectFrame({ project, index, hidden, interactive, preload, onStudy }) {
  const [artIndex, setArtIndex] = useState(0)
  const frame = useRef(null)
  const alternate = project.art[1-artIndex]
  const open = () => onStudy(project, frame.current.getBoundingClientRect(), artIndex)

  return <article className="work-shot project-shot" data-art-index={artIndex} aria-hidden={hidden || undefined} inert={hidden ? '' : undefined}>
    <button className="shot-image" ref={frame} onClick={open}
      aria-label={'Read '+project.name+' case study'} tabIndex={hidden ? -1 : 0}>
      <div className="shot-travel"><ProjectPlate key={artIndex} art={project.art[artIndex]} interactive={interactive} preload={preload}/></div>
    </button>
    <div className="shot-shade" aria-hidden="true"/>
    <div className="shot-caption">
      <p className="shot-kicker"><span>{number(index+1)} · {["1,200 M","2,400 M","3,600 M"][index]}</span> {project.field}</p>
      <h3>{project.name}</h3>
      <p className="shot-summary">{project.intro}</p>
      <p className="shot-tags">{project.medium}</p>
      <button className="shot-read" onClick={open} data-magnetic
        onPointerMove={e=>{if(e.pointerType!=='mouse'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
          const r=e.currentTarget.getBoundingClientRect()
          e.currentTarget.style.translate=((e.clientX-r.left-r.width/2)*.09)+'px '+((e.clientY-r.top-r.height/2)*.12)+'px'}}
        onPointerLeave={e=>{e.currentTarget.style.translate=''}}>Read case study <span aria-hidden="true">↗</span></button>
    </div>
    <button className="shot-alternate" onClick={() => setArtIndex(1-artIndex)}
      aria-label={'Show alternate artwork for '+project.name+': '+alternate.title}>
      <img src={alternate.src.replace('.webp','-900.webp')} alt="" loading="lazy" decoding="async"/>
      <span><i>{number(2-artIndex)} / 02</i> {alternate.title} <b aria-hidden="true">⇄</b></span>
    </button>
  </article>
}

const USE_EXPLORER = true

export default function Work(props) {
  return USE_EXPLORER ? <ExplorerWork {...props} /> : <OriginalWork {...props} />
}

function OriginalWork({ onStudy, covered }) {
  return <section id="projects" className="work-reel" aria-labelledby="projects-heading">
    <h2 id="projects-heading" className="work-heading"><em>Projects.</em></h2>
    <div className="reel-track">{workProjects.map((project,i)=>
      <ProjectFrame key={project.slug} project={project} index={i} hidden={false} interactive={!covered} onStudy={onStudy}/>
    )}</div>
  </section>
}
