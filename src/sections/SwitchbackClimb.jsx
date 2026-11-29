import React, { useLayoutEffect, useRef } from 'react'
import { elevations, positionAt, roadPath, smooth, stops, tripAt } from './climbRoute'
import './switchback.css'

const reflectors = Array.from({length:52}, (_,i) => {
  const point = positionAt((i+.5)/52)
  const radians = point.angle*Math.PI/180
  const side = i%2 ? 45 : -45
  return {x:point.x-Math.sin(radians)*side,y:point.y+Math.cos(radians)*side}
})
const dustMotes = Array.from({length:12}, (_,i)=>i)

function Road() {
  return <>
    <rect x="-1600" y="-900" width="4500" height="4550" fill="url(#climb-rock)"/>
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <use href="#climb-line" stroke="#141b19" strokeWidth="104" opacity=".55" transform="translate(1 5)"/>
      <use href="#climb-line" stroke="#786e5b" strokeWidth="94"/>
      <use href="#climb-line" stroke="#4c4940" strokeWidth="88"/>
      <use href="#climb-line" stroke="url(#climb-pavement)" strokeWidth="79"/>
      <use href="#climb-line" stroke="#a59d85" strokeWidth="71" opacity=".52"/>
      <use href="#climb-line" stroke="url(#climb-pavement)" strokeWidth="69"/>
      <use href="#climb-line" stroke="url(#climb-grit)" strokeWidth="76"/>
      <use href="#climb-line" stroke="#d7c7a3" strokeWidth="1.8" strokeDasharray="14 22" opacity=".82"/>
    </g>
    <g fill="#d5c49f" stroke="#3c413b" strokeWidth="1">{reflectors.map(({x,y},i)=><rect key={i} x={x} y={y} width="3.8" height="5.8" rx="1"/>)}</g>
    <rect x="-1500" y="-900" width="4200" height="4400" fill="#0a1c2e" className="climb-night"/>
    {elevations.map((label,i)=>{
      const point=positionAt(stops[i+1]), left=i===1
      return <g key={label} transform={`translate(${point.x+(left?-168:61)} ${point.y-18})`} className="climb-marker">
        <rect x="-2" y="1" width="112" height="35" rx="3" fill="#161d1d" stroke="#c9bc9f" strokeWidth="1.3"/>
        <rect x="4" y="7" width="3" height="23" fill="#df8059"/>
        <text x="57" y="24" textAnchor="middle">{label}</text>
      </g>
    })}
  </>
}

export default function SwitchbackClimb({journey}) {
  const scene=useRef(null), svg=useRef(null), world=useRef(null), car=useRef(null)
  const body=useRef(null), dust=useRef(null), brakeLights=useRef(null)
  useLayoutEffect(()=>{
    const element=scene.current
    let width=1,height=1,portrait=false
    function draw() {
      const t=journey.current.progress
      const {ratio,brake,moving}=tripAt(t)
      const point=positionAt(ratio), ahead=positionAt(ratio+.009)
      const bend=((ahead.angle-point.angle+540)%360)-180
      const approach=smooth((t-3.85)/.27)
      const summit=smooth((t-3.12)/.68)
      const exit=smooth((t-3.94)/.2)
      const surface=portrait ? .30 : .57
      const look=positionAt(ratio+.024*moving)
      const camX=point.x*.76+395*.24+(look.x-point.x)*.36
      const camY=point.y+(look.y-point.y)*.38
      const bank=Math.max(-2.4,Math.min(2.4,-bend*.11))*moving
      const targetX=width*(portrait ? .48 : .33+.17*summit)
      const targetY=height*(surface+(portrait ? .025 : .06)*Math.sin(t*Math.PI/4)+summit*(portrait ? .12 : 0)-approach*.08)
      const zoom=.88+.29*smooth((t-.32)/.46)-moving*.15+approach*.3
      world.current.setAttribute('transform',`translate(${targetX} ${targetY}) rotate(${bank}) scale(${zoom}) translate(${-camX} ${-camY})`)
      const angle=point.angle*Math.PI/180
      car.current.setAttribute('transform',`translate(${point.x-17*Math.sin(angle)} ${point.y+17*Math.cos(angle)+approach*35}) rotate(${point.angle}) scale(${1+approach**2*4.6})`)
      body.current.setAttribute('transform',`skewX(${Math.max(-5,Math.min(5,bend*.24))*moving}) scale(1 ${1-Math.min(.045,Math.abs(bend)*.002)*moving})`)
      brakeLights.current.style.opacity=String(.17+.83*brake)
      dust.current.style.opacity=String(.50*moving)
      Array.from(dust.current.children).forEach((particle,i)=>{
        const tail=positionAt(ratio-(i+1)*.0019)
        const radians=tail.angle*Math.PI/180, spread=17+(i%2 ? 1 : -1)*(9+i*.78)
        particle.setAttribute('cx',tail.x-18*Math.cos(radians)-spread*Math.sin(radians))
        particle.setAttribute('cy',tail.y-18*Math.sin(radians)+spread*Math.cos(radians))
      })
      element.style.setProperty('--night',(.14+.62*smooth((t-.55)/2.3))*(1-summit))
      element.style.setProperty('--mist',.10+.2*smooth(t/3)*(1-summit))
      element.style.setProperty('--dawn',summit)
      element.style.setProperty('--flare',exit)
      element.style.setProperty('--lift',((1-smooth((t-.31)/.42))*20)+'deg')
    }
    function resize(){
      const box=element.getBoundingClientRect()
      if(!box.width || !box.height)return
      portrait=box.width<=720 && box.height>box.width
      width=portrait ? 650 : Math.max(970,Math.min(1720,box.width*1.1))
      height=width*box.height/box.width
      svg.current.setAttribute('viewBox',`0 0 ${width} ${height}`)
      draw()
    }
    const observer=new ResizeObserver(resize)
    observer.observe(element)
    journey.current.draw=draw
    resize()
    return ()=>{observer.disconnect();journey.current.draw=null}
  },[journey])
  return <div ref={scene} className="switchback-climb" aria-hidden="true">
    <svg ref={svg} className="climb-camera" focusable="false">
      <defs>
        <path id="climb-line" d={roadPath}/>
        <pattern id="climb-rock" patternUnits="userSpaceOnUse" x="-385" y="-460" width="3340" height="3340">
          <image id="climb-bedrock" href="/art/climb-terrain.webp" width="1670" height="3340"/>
          <use href="#climb-bedrock" transform="translate(3340) scale(-1 1)"/>
        </pattern>
        <pattern id="climb-grit" patternUnits="userSpaceOnUse" width="14" height="15">
          <path d="M2 2h1m6 4h.6m-5 5h1" stroke="#d1c8ae" strokeWidth=".7" opacity=".22"/>
          <path d="M11 2h1m-8 4h.5m5 8h1" stroke="#171e1a" strokeWidth=".85" opacity=".25"/>
        </pattern>
        <linearGradient id="climb-pavement" x1="0" y1="1" x2=".85" y2="0">
          <stop stopColor="#716c5e"/><stop offset=".5" stopColor="#555751"/><stop offset="1" stopColor="#3c4242"/>
        </linearGradient>
        <linearGradient id="climb-beam"><stop stopColor="#ffe6a4" stopOpacity=".55"/><stop offset=".48" stopColor="#edcc8c" stopOpacity=".21"/><stop offset="1" stopColor="#e4c797" stopOpacity="0"/></linearGradient>
        <filter id="climb-soft-light" x="-20%" y="-55%" width="140%" height="210%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation="4.5"/></filter>
        <radialGradient id="climb-stop-glow"><stop stopColor="#ffb19a"/><stop offset=".22" stopColor="#fa482d" stopOpacity=".96"/><stop offset="1" stopColor="#ec502b" stopOpacity="0"/></radialGradient>
        <radialGradient id="climb-dust"><stop stopColor="#c8b899" stopOpacity=".6"/><stop offset="1" stopColor="#c8b899" stopOpacity="0"/></radialGradient>
      </defs>
      <g ref={world}>
        <Road/>
        <g ref={dust} fill="url(#climb-dust)">{dustMotes.map(i=><circle key={i} r={4+i*.92}/>)}</g>
        <g ref={car} className="climb-car">
          <g filter="url(#climb-soft-light)">{[-10,10].map(y=><path key={y} d={`M 24 ${y-2.5} Q 104 ${y-19} 167 ${y-32} L 167 ${y+32} Q 102 ${y+16} 24 ${y+2.5} Z`} fill="url(#climb-beam)"/>)}</g>
          <ellipse cx="-2" cy="3" rx="34" ry="15" fill="#111614" opacity=".67"/>
          <g ref={body}><image href="/art/climb-coupe.webp" x="-33" y="-15" width="66" height="30" preserveAspectRatio="none"/>
            <g ref={brakeLights} className="climb-brakes">{[-9,9].map(y=><g key={y}>
              <ellipse cx="-31" cy={y} rx="10" ry="6" fill="url(#climb-stop-glow)"/>
              <rect x="-32" y={y-2} width="2.4" height="4" rx="1" fill="#ff8065"/>
            </g>)}</g>
          </g>
        </g>
      </g>
    </svg>
    <div className="climb-haze"/><div className="climb-sunrise"/>
  </div>
}
