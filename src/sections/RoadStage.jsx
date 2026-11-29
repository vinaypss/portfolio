import React, {useEffect,useRef} from 'react'
import {stations,trackPoint} from '../circuit/track'
import {roadPose} from '../circuit/roadTrip'

// The plan view uses the same coordinates as the detailed scene. It stays
// drivable while the renderer loads and on devices without WebGL.
export default function RoadStage({journey,covered}) {
  const stage=useRef(null),mapCar=useRef(null)
  const obscured=useRef(covered)
  useEffect(()=>{obscured.current=covered;if(!covered)journey.current.draw?.()},[covered,journey])
  useEffect(()=>{
    const host=stage.current
    let renderer,alive=true,requested=false,near=false
    const draw=()=>{
      const p=roadPose(journey.current.progress)
      mapCar.current?.setAttribute('transform','translate('+p.x*10+' '+p.z*10+') rotate('+(-p.yaw*180/Math.PI)+')')
      if(near && !document.hidden && !obscured.current)renderer?.draw(p)
    }
    function lost(){host.removeAttribute('data-rendered')}
    const observer=new IntersectionObserver(async ([entry])=>{
      near=entry.isIntersecting
      if(!near)return
      draw()
      if(requested)return
      requested=true
      try{
        const {renderRoad}=await import('../circuit/renderRoad')
        if(!alive)return
        renderer=renderRoad(host)
        if(renderer){renderer.canvas.addEventListener('webglcontextlost',lost);draw();host.dataset.rendered='true'}
      }catch{lost()}
    },{rootMargin:'450px'})
    observer.observe(host)
    const measure=new ResizeObserver(draw);measure.observe(host)
    journey.current.draw=draw;draw()
    document.addEventListener('visibilitychange',draw)
    return ()=>{
      alive=false;observer.disconnect();measure.disconnect()
      document.removeEventListener('visibilitychange',draw)
      renderer?.canvas.removeEventListener('webglcontextlost',lost);renderer?.dispose()
      delete host.dataset.rendered;journey.current.draw=null
    }
  },[journey])
  return <div className="road-stage" ref={stage} aria-hidden="true">
    <svg viewBox="-125 -88 250 176" className="road-plan">
      <ellipse rx="94.5" ry="55.5" fill="none" stroke="#9a8a75" strokeWidth="20"/>
      <ellipse rx="94.5" ry="55.5" fill="none" stroke="#48443f" strokeWidth="18"/>
      <ellipse rx="94.5" ry="55.5" fill="none" stroke="#d1c4ac" strokeWidth=".8" strokeDasharray="4 5"/>
      {stations.map((s,i)=>{const p=trackPoint(s.angle);return <text key={s.slug} x={p.x*7.4} y={p.z*6.7} fill="#e6bd93" textAnchor="middle" fontSize="7">0{i+1}</text>})}
      <g ref={mapCar}><rect x="-5" y="-9" width="10" height="18" rx="2" fill="#e5d8c2"/><rect x="-4" y="2" width="8" height="6" fill="#e4572e"/><rect x="-4" y="-3" width="8" height="4" fill="#48443f"/></g>
    </svg>
  </div>
}
