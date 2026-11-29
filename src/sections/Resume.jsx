import React, {useLayoutEffect, useRef} from 'react'
import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const pdf='/resume.pdf'
const education=[
  {school:'BVCITS',program:'B.Tech AIML',dates:'Aug 2025 — Present'},
  {school:'Aditya Junior College',program:'Intermediate',dates:'Mar 2023 — Mar 2025',score:89.4},
  {school:'Vidyanidhi IIT Talent School',program:'SSC',dates:'Mar 2022 — Jul 2023',score:84.5},
]
const resumeSkills=['C','Python','Problem Solving','Data Structures Basics','GitHub','HackerRank','Sololearn']

export default function Resume(){
  const section=useRef(null),card=useRef(null)

  useLayoutEffect(()=>{
    const root=section.current
    const stack=card.current
    if(!root||!stack)return
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let context,tiltX,tiltY,float,move,leave

    if(!reduced){
      context=gsap.context(()=>{
        const summary=root.querySelector('.resume-summary')
        const actions=root.querySelector('.resume-actions')
        const glanceTitle=root.querySelector('.resume-glance-title')
        const glanceRows=gsap.utils.toArray('.resume-glance-row, .resume-skill-chip',root)
        const glanceLabels=gsap.utils.toArray('.resume-education-label, .resume-skills-label',root)
        const cardReveal=root.querySelector('.resume-card-reveal')
        gsap.set([summary,actions,glanceTitle,...glanceLabels,...glanceRows],{autoAlpha:0,y:18})
        gsap.set(cardReveal,{autoAlpha:0,y:22,clipPath:'inset(0 0 100% 0 round 2px)'})

        const reveal=gsap.timeline({scrollTrigger:{trigger:root,start:'top 82%',once:true},defaults:{ease:'power4.out'}})
        reveal.to(summary,{autoAlpha:1,y:0,duration:.85},0)
          .to(actions,{autoAlpha:1,y:0,duration:.8},.14)
          .to(glanceTitle,{autoAlpha:.7,y:0,duration:.8},.30)
          .to(glanceLabels,{autoAlpha:.7,y:0,duration:.72,stagger:.075},.38)
          .to(glanceRows,{autoAlpha:1,y:0,duration:.72,stagger:.075},.38)
          .to(cardReveal,{autoAlpha:1,y:0,clipPath:'inset(0 0 0% 0 round 2px)',duration:1.1,ease:'power4.inOut'},.16)

        gsap.utils.toArray('[data-score]',root).forEach(node=>{
          const end=Number(node.dataset.score),count={value:0}
          gsap.fromTo(count,{value:0},{value:end,duration:1.15,ease:'expo.out',
            scrollTrigger:{trigger:node,start:'top 88%',once:true},
            onUpdate:()=>{node.textContent=count.value.toFixed(1)+'%'}
          })
        })
      },root)
    }

    const pointerFine=window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if(!reduced&&pointerFine){
      gsap.set(stack,{transformPerspective:1200,transformOrigin:'center center'})
      tiltX=gsap.quickTo(stack,'rotationX',{duration:.65,ease:'power3.out'})
      tiltY=gsap.quickTo(stack,'rotationY',{duration:.65,ease:'power3.out'})
      move=event=>{
        const bounds=stack.getBoundingClientRect()
        const x=(event.clientX-bounds.left)/bounds.width-.5
        const y=(event.clientY-bounds.top)/bounds.height-.5
        tiltX(gsap.utils.clamp(-6,6,-y*12));tiltY(gsap.utils.clamp(-6,6,x*12))
      }
      leave=()=>{tiltX(0);tiltY(0)}
      stack.addEventListener('pointermove',move)
      stack.addEventListener('pointerleave',leave)
      float=gsap.to(stack,{y:-6,duration:5.2,ease:'sine.inOut',repeat:-1,yoyo:true})
    }

    return ()=>{
      if(move)stack.removeEventListener('pointermove',move)
      if(leave)stack.removeEventListener('pointerleave',leave)
      tiltX?.tween?.kill();tiltY?.tween?.kill();float?.kill();context?.revert()
    }
  },[])

  return <section id="resume" ref={section} className="resume-section" aria-labelledby="resume-title">
    <div className="resume-copy">
      <h2 id="resume-title" className="profile-title" data-reveal>Résumé<em>.</em></h2>
      <p className="resume-summary">I’m studying AI and machine learning at BVCITS and looking for an internship or entry-level role. My résumé covers my education, programming skills and projects.</p>
      <div className="resume-actions">
        <a className="resume-download" href={pdf} download="Palagummi Sri Sai Vinay - Resume.pdf">Download résumé <span aria-hidden="true">↓</span></a>
        <a className="resume-open" href={pdf} target="_blank" rel="noopener noreferrer">Open PDF <span aria-hidden="true">↗</span></a>
      </div>

      <div className="resume-glance">
        <h3 className="resume-glance-title">At a glance</h3>
        <div className="resume-glance-row resume-location">
          <span className="resume-meta-label">Location</span><span>Amalapuram, Andhra Pradesh</span>
        </div>
        <h4 className="resume-meta-label resume-education-label">Education</h4>
        <div className="resume-education">
          {education.map(item=><div className="resume-glance-row resume-education-row" key={item.school}>
            <div className="resume-education-main"><strong>{item.school}</strong><span>{item.program}</span></div>
            <div className="resume-education-aside"><time>{item.dates}</time>{item.score!==undefined&&<span className="resume-score" data-score={item.score} aria-label={item.score+' percent'}>{item.score.toFixed(1)}%</span>}</div>
          </div>)}
        </div>
        <h4 className="resume-meta-label resume-skills-label">Skills</h4>
        <ul className="resume-skills">
          {resumeSkills.map(skill=><li className="resume-skill-chip" key={skill}>{skill}</li>)}
        </ul>
      </div>
    </div>

    <div className="resume-document">
      <div className="resume-card-reveal">
        <div className="resume-card-stack" ref={card}>
          <div className="resume-page-back" aria-hidden="true"/>
          <figure className="resume-paper">
            <img src="/profile/resume-preview.jpg" alt="First page of Vinay’s résumé" loading="lazy" decoding="async" />
          </figure>
        </div>
      </div>
    </div>
  </section>
}
