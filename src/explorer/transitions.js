import gsap from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import {SplitText} from 'gsap/SplitText'

// Scroll distance belongs to the explorer's existing camera travel, not its
// time-based section handoffs.
export function drivingDistance(section){
  const stage=section.firstElementChild
  // Match the travel range to the actual sticky lifetime. A longer range
  // leaves the final stop frozen while the stage continues occupying space.
  return Math.max(0,section.clientHeight-stage.clientHeight)
}

// These are discrete, time-based handoffs. The explorer's travel remains
// scroll-linked; only its transitions are played by ScrollTrigger callbacks.
export function transitions(section,intro,opening,veil,setRendering){
  const skills=document.querySelector('#skills')
  const about=document.querySelector('#about')
  const stage=section.firstElementChild
  const counter=opening.querySelector('.pass-count')
  const fade=opening.querySelector('.pass-fade')
  const blend=stage.querySelector('.pass-entry-blend')
  const curtains=opening.querySelectorAll('.pass-curtain')
  const lockup=opening.querySelector('.pass-lockup')
  const word=opening.querySelector('.pass-word em')
  const ring=stage.querySelector('.explorer-ring circle')
  const controls=stage.querySelector('.explorer-modes')
  const heading=section.parentElement.querySelector('#explorer-heading')
  const introLines=SplitText.create(word,{type:'lines',mask:'lines',aria:'auto'})
  const context=gsap.context(()=>{
    const count={value:0}
    gsap.set([heading,controls],{autoAlpha:0})
    gsap.set(blend,{opacity:about?.getBoundingClientRect().bottom>0?1:0})
    // The artwork texture and first screen are already visible in the dark
    // canvas before the entrance overlay starts.
    gsap.set(intro,{path:1,screen:1,landing:0,labels:0,exit:0})

    const shrinkTarget=()=>{
      const source=lockup.getBoundingClientRect(),target=heading.getBoundingClientRect()
      return {x:target.left-source.left,y:target.top-source.top,scale:target.height/source.height}
    }

    const entrance=gsap.timeline({paused:true,defaults:{overwrite:'auto'}})
      .set(opening,{autoAlpha:1},0)
      .set(fade,{autoAlpha:1,opacity:0},0)
      .set(curtains,{autoAlpha:0,xPercent:0},0)
      // First cover the departing About section, then open the scene with a
      // horizontal split. The already-rendered canvas is underneath it.
      .to(fade,{opacity:.72,duration:.5,ease:'power2.inOut'},0)
      .set(curtains,{autoAlpha:1,xPercent:0},.42)
      .to(fade,{opacity:0,duration:.36,ease:'power2.out'},.42)
      .to(curtains[0],{xPercent:-101,duration:.60,ease:'power4.inOut'},.42)
      .to(curtains[1],{xPercent:101,duration:.60,ease:'power4.inOut'},.42)
      .fromTo(introLines.lines,{yPercent:110},{yPercent:0,duration:.55,stagger:.04,ease:'power4.out'},.06)
      .fromTo(count,{value:0},{value:3,duration:.78,ease:'power2.out',onUpdate:()=>{
        counter.textContent=String(Math.round(count.value)).padStart(2,'0')+' / 03'
      }},.06)
      .fromTo(ring,{strokeDashoffset:1},{strokeDashoffset:0,duration:.58,ease:'power2.inOut'},.08)
      .fromTo(intro,{landing:0},{landing:1,duration:.65,ease:'expo.out'},.35)
      .to(lockup,{scale:()=>shrinkTarget().scale,x:()=>shrinkTarget().x,y:()=>shrinkTarget().y,duration:.30,ease:'power4.inOut'},.73)
      .to(lockup,{autoAlpha:0,duration:.10},1.03)
      .to(intro,{labels:1,duration:.10,ease:'power2.out'},.98)
      .to([heading,controls],{autoAlpha:1,duration:.18,ease:'power2.out'},1.03)
      .set(opening,{autoAlpha:0})

    let seen=false
    try{seen=sessionStorage.getItem('projects-entrance')==='1'}catch{}
    function playEntrance(){
      if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        gsap.set([heading,controls],{autoAlpha:1});gsap.set(intro,{screen:1,landing:1,labels:1});return
      }
      entrance.timeScale(seen?1.5:1).restart()
      seen=true
      try{sessionStorage.setItem('projects-entrance','1')}catch{}
    }
    function settleEntrance(){
      entrance.progress(1).pause()
      gsap.set(opening,{autoAlpha:0})
      gsap.set(intro,{path:1,screen:1,landing:1,labels:1,exit:0})
      gsap.set([heading,controls],{autoAlpha:1})
    }
    const circle=veil.firstElementChild
    const midpoint=.45
    let canvasEnabled=true
    function syncCanvas(){
      // Keep Skills visible behind the first half of a reverse wipe. Reveal
      // the canvas only once the circle is covering the handoff.
      const enabled=exit.time()<midpoint
      if(enabled===canvasEnabled)return
      canvasEnabled=enabled
      setRendering(enabled)
    }
    const exit=gsap.timeline({paused:true,onUpdate:syncCanvas,onReverseComplete:()=>gsap.set(veil,{autoAlpha:0})})
      .to(intro,{exit:1,duration:.9,ease:'power2.inOut'},0)
      .set(veil,{autoAlpha:1},0)
      // A centered circle reaches the viewport corners at roughly 70.7%.
      // Retreat immediately after reaching them and keep the content visible through the tint.
      .fromTo(circle,{clipPath:'circle(0% at 50% 50%)'},
        {clipPath:'circle(72% at 50% 50%)',duration:midpoint,ease:'power1.inOut'},0)
      .to(circle,{clipPath:'circle(0% at 50% 50%)',duration:midpoint,ease:'power1.inOut'},midpoint)
      .set(veil,{autoAlpha:0},.9)

    const handoff=ScrollTrigger.create({
      trigger:section,
      start:'top 70%',
      end:'bottom 130%',
      invalidateOnRefresh:true,
      onEnter:()=>{
        exit.pause(0)
        setRendering(true)
        playEntrance()
      },
      onLeave:()=>{
        settleEntrance()
        // A jump past the sticky stage must not leave a delayed orange wipe
        // playing over later sections.
        if(stage.getBoundingClientRect().bottom<innerHeight*.25){
          exit.progress(1).pause()
          gsap.set(veil,{autoAlpha:0})
          setRendering(false)
          return
        }
        exit.restart()
      },
      onEnterBack:()=>{
        // Pausing at time zero resets the camera to its dark overhead intro.
        // Restore the settled scene before reversing the outgoing wipe.
        settleEntrance()
        if(skills?.getBoundingClientRect().top>=innerHeight){
          exit.pause(0)
          gsap.set(veil,{autoAlpha:0})
          setRendering(true)
          return
        }
        exit.progress(1).pause().reverse()
      },
      onLeaveBack:()=>{
        exit.pause(0)
        entrance.progress(1).pause().reverse()
        setRendering(true)
      }
    })
    const seam=about&&ScrollTrigger.create({
      trigger:about,start:'bottom bottom',end:'bottom top',invalidateOnRefresh:true,
      onEnter:()=>gsap.set(blend,{opacity:1}),
      onLeave:()=>gsap.to(blend,{opacity:0,duration:.5,ease:'power2.out',overwrite:true}),
      onEnterBack:()=>gsap.set(blend,{opacity:1}),
      onLeaveBack:()=>gsap.set(blend,{opacity:1})
    })
    if(handoff.progress===1){
      settleEntrance()
      exit.progress(1).pause()
      setRendering(false)
    }else if(handoff.progress>0){
      settleEntrance()
      setRendering(true)
    }
    return ()=>{handoff.kill();seam?.kill();entrance.kill();exit.kill()}
  },section)

  return ()=>{
    context.revert()
    introLines.revert()
  }
}
