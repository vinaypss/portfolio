import React, { useCallback, useEffect, useRef, useState } from 'react'

// Field recording: “Vintage Race Car Passing 1” by timothyd4y (CC0).
// https://freesound.org/people/timothyd4y/sounds/472614/
export default function EngineSound({ car, enabled, opening }) {
  const player = useRef(null)
  const muted = useRef(sessionStorage.getItem('work-engine-muted') === 'yes')
  const [playing, setPlaying] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [silent,setSilent]=useState(muted.current)
  const [blocked,setBlocked]=useState(false)
  const unlock=useRef(null)
  const play = useCallback(() => {
    const audio = player.current
    if (!audio || document.hidden) return
    audio.volume = .52
    audio.currentTime = 0
    audio.play().catch(error => {
      if (error.name === 'NotSupportedError') setUnavailable(true)
    })
  }, [])
  useEffect(() => {
    const audio = player.current
    if (!enabled) { audio.pause(); return }
    if(opening){
      let raf=0,visible=false,speed=0,level=0,last=0,lastMove=0,y=scrollY,pending=false,denied=false,alive=true
      const start=()=>{
        if(pending||denied||!audio.paused)return
        pending=true
        audio.play().catch(e=>{
          if(!alive)return
          if(e.name==='NotAllowedError'){denied=true;setBlocked(true)}
          if(e.name==='NotSupportedError')setUnavailable(true)
        }).finally(()=>{pending=false})
      }
      const tick=now=>{
        raf=0
        if(!visible||document.hidden||muted.current){audio.pause();audio.volume=level=0;return}
        const dt=Math.min(60,Math.max(1,now-last));last=now
        const target=now-lastMove<100 ? speed : 0
        level+=(target-level)*(1-Math.exp(-dt/(target>level?70:155)))
        audio.volume=level*.57
        audio.playbackRate=.8+level*.72
        if(target>.015)start()
        if(target>.008||level>.006)raf=requestAnimationFrame(tick)
        else {audio.volume=0;audio.pause()}
      }
      const wake=()=>{if(!raf)raf=requestAnimationFrame(tick)}
      const move=()=>{
        const now=performance.now()
        speed=Math.min(1,Math.abs(scrollY-y)/Math.max(10,Math.min(60,now-lastMove))/1.9)
        y=scrollY;lastMove=now;if(visible)wake()
      }
      const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting&&e.intersectionRatio>=.15;wake()},{threshold:[0,.15]})
      observer.observe(car.current)
      audio.volume=0;audio.loop=true;audio.preservesPitch=false
      unlock.current=()=>{denied=false;setBlocked(false);if(!muted.current)start();wake()}
      window.addEventListener('scroll',move,{passive:true})
      const visibility=()=>{if(document.hidden){audio.volume=level=0;audio.pause()}else wake()}
      document.addEventListener('visibilitychange',visibility)
      return ()=>{alive=false;observer.disconnect();cancelAnimationFrame(raf);window.removeEventListener('scroll',move)
        document.removeEventListener('visibilitychange',visibility);unlock.current=null;audio.pause();audio.loop=false;audio.playbackRate=1;audio.preservesPitch=true}
    }
    let visible = false
    function sync() {
      if (visible && !document.hidden && !muted.current) play()
      else audio.pause()
    }
    const observer = new IntersectionObserver(([entry]) => {
      const now = entry.intersectionRatio >= .56
      if (now !== visible) { visible = now; sync() }
    }, {threshold:[0,.56]})
    observer.observe(car.current)
    document.addEventListener('visibilitychange',sync)
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange',sync); audio.pause() }
  }, [car, enabled, opening, play])
  function toggle() {
    const audio = player.current
    muted.current = opening ? !blocked && !muted.current : !audio.paused
    setSilent(muted.current)
    sessionStorage.setItem('work-engine-muted',muted.current ? 'yes' : 'no')
    if (muted.current) audio.pause()
    else if(opening)unlock.current?.()
    else play()
  }
  return <>
    <audio ref={player} src="/audio/engine-pass.mp3" preload="none" onPlaying={()=>setPlaying(true)}
      onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>setUnavailable(true)}/>
    <button type="button" className="engine-control" data-playing={playing} onClick={toggle} disabled={unavailable}>
      <span className="engine-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span>
      {unavailable ? 'Audio unavailable' : (opening ? !silent && !blocked : playing) ? 'Mute engine sound' : 'Enable engine sound'}
    </button>
  </>
}
