import React, {useEffect,useRef} from 'react'
import './opening-film.css'

const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))

export default function OpeningFilm({journey,covered}) {
  const scene=useRef(null)
  useEffect(()=>{
    const node=scene.current, region=node.closest('.car-shot')
    const motion=matchMedia('(prefers-reduced-motion:no-preference)')
    let visible=false,frame=0,last=0,lastScroll=0,previousY=scrollY,speed=0,travel=0
    let mx=0,my=0,tx=0,ty=0
    const set=(name,value)=>node.style.setProperty(name,value)
    function update(time){
      frame=0
      const dt=clamp(time-last,1,48);last=time
      const progress=clamp(journey.current.progress/.53,0,1)
      const moving=motion.matches
      const exit=moving?progress**2.55:0
      if(time-lastScroll>60)speed*=Math.exp(-dt/135)
      const smooth=1-Math.exp(-dt/86)
      mx+=(tx-mx)*smooth;my+=(ty-my)*smooth
      travel=(travel+speed*dt*.67)%240
      set('--far-x',(moving?mx*5:0)+'px');set('--far-y',(moving?my*5:0)+'px')
      set('--near-x',(moving?mx*18:0)+'px');set('--near-y',(moving?my*18:0)+'px')
      set('--exit',exit*142+'cqw');set('--tilt',exit*7+'cqh');set('--tilt-scale',1+exit*.16)
      set('--blur',exit*6+'px');set('--dusk',.08+exit*.62)
      set('--road-speed',moving?speed:0);set('--dash',travel+'px')
      const shake=moving?clamp((speed-.45)*3,0,1.7):0
      set('--shake-x',Math.sin(time*.062)*shake+'px');set('--shake-y',Math.cos(time*.051)*shake+'px')
      if(speed>.002 || Math.abs(mx-tx)+Math.abs(my-ty)>.002)wake()
    }
    function wake(){
      const live=visible&&!covered&&!document.hidden&&journey.current.progress<.72
      node.dataset.live=String(live)
      if(live&&!frame)frame=requestAnimationFrame(update)
    }
    function scroll(){
      const now=performance.now(),y=scrollY
      speed=clamp(Math.abs(y-previousY)/Math.max(12,now-lastScroll)/2.1,0,1)
      lastScroll=now;previousY=y;wake()
    }
    function point(e){
      if(!motion.matches||e.pointerType==='touch')return
      const r=node.getBoundingClientRect()
      tx=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);ty=clamp(2*(e.clientY-r.top)/r.height-1,-1,1);wake()
    }
    function reset(){tx=ty=0;wake()}
    const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake()})
    observer.observe(region);journey.current.drawOpening=wake
    window.addEventListener('scroll',scroll,{passive:true});region.addEventListener('pointermove',point)
    region.addEventListener('pointerleave',reset);document.addEventListener('visibilitychange',wake);motion.addEventListener('change',reset)
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);journey.current.drawOpening=null
      window.removeEventListener('scroll',scroll);region.removeEventListener('pointermove',point);region.removeEventListener('pointerleave',reset)
      document.removeEventListener('visibilitychange',wake);motion.removeEventListener('change',reset)}
  },[journey,covered])
  return <div ref={scene} className="opening-film" role="img" aria-label="A graphite rally coupe on a mountain road at dusk">
    <svg width="0" height="0" aria-hidden="true"><defs>
      <clipPath id="opening-coupe-wide" clipPathUnits="objectBoundingBox"><path transform="scale(.000598086 .001062699)" d="M192 493 Q192 461 217 447 Q301 401 457 394 L601 385 L721 283 Q749 252 860 247 Q1045 237 1142 262 Q1255 288 1378 369 L1404 385 Q1464 401 1469 432 Q1478 478 1457 515 L1432 550 Q1437 610 1414 653 Q1401 679 1378 678 L1335 678 Q1296 675 1278 615 L1188 627 L951 661 Q942 712 912 740 Q891 759 851 756 L797 750 Q746 747 727 678 L469 659 Q452 708 422 721 Q405 729 362 725 Q301 728 283 690 Q268 657 265 614 L220 558 Q192 529 192 493Z"/></clipPath>
      <clipPath id="opening-coupe-tall" clipPathUnits="objectBoundingBox"><path transform="scale(.001062699 .000598086)" d="M102 891 Q100 871 123 861 Q190 834 336 827 L402 768 Q426 745 518 744 Q622 738 673 755 Q757 786 802 820 Q836 831 840 851 Q844 877 820 922 Q822 964 804 986 Q794 997 770 996 Q742 996 729 961 L535 986 Q526 1033 494 1038 L460 1037 Q425 1036 411 996 L259 985 Q247 1018 221 1020 L196 1019 Q152 1022 144 964 L115 926 Q101 909 102 891Z"/></clipPath>
    </defs></svg>
    <div className="film-push"><div className="film-camera"><div className="film-frame">
      <div className="film-hills"/><div className="film-road"/>
      <div className="film-asphalt"><i/><b/></div>
      <div className="film-vehicle"><div className="film-body"/><i/><b/></div>
    </div></div></div><div className="film-grade"/>
  </div>
}
