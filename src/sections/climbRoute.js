import gsap from 'gsap'
import { MotionPathPlugin } from 'gsap/MotionPathPlugin'

gsap.registerPlugin(MotionPathPlugin)

// The first three endpoints are the marked bends. The last two are the summit
// and its run-out. Camera and car share the same arc-length measurements.
const legs = [
  ['478 2500', 'C 482 2310 661 2240 576 2145 S 162 2025 148 1910'],
  ['148 1910', 'C 134 1795 284 1810 463 1770 S 710 1670 692 1560'],
  ['692 1560', 'C 674 1450 492 1478 324 1410 S 115 1303 133 1228'],
  ['133 1228', 'C 151 1153 292 1150 461 1052 S 645 874 545 766 S 400 620 420 410'],
  ['420 410', 'C 433 279 565 251 603 326 S 611 497 629 548'],
]

const curves = legs.map(leg=>leg[1]).join(' ')
const route = 'M '+legs[0][0]+' '+curves
export const roadPath = 'M 200 3120 C 185 2800 474 2690 478 2500 '+curves+' C 700 735 909 655 1120 728 S 1540 958 1810 902'
const raw = MotionPathPlugin.cacheRawPathMeasurements(MotionPathPlugin.getRawPath(route), 32)
const lengths = legs.map(([start, curves]) => MotionPathPlugin.cacheRawPathMeasurements(MotionPathPlugin.getRawPath('M '+start+' '+curves), 32).totalLength)
let distance = 0
export const stops = [0, ...lengths.map(length=>(distance+=length)/raw.totalLength)]
export const positionAt = ratio => MotionPathPlugin.getPositionOnPath(raw, gsap.utils.clamp(0,1,ratio), true)
export const elevations = ['1,200 M','2,400 M','3,600 M']
export const summitTime = 3.86
export const climbEnd = 4.16
export const smooth = value => {
  const t = gsap.utils.clamp(0,1,value)
  return t*t*(3-2*t)
}

export function tripAt(time) {
  if(time>=summitTime){
    const launch=gsap.utils.clamp(0,1,(time-summitTime)/(climbEnd-summitTime))
    return {ratio:stops[4]+(1-stops[4])*launch**2,brake:0,moving:launch}
  }
  const leg = Math.min(3,Math.floor(time))
  const local = gsap.utils.clamp(0,1,(time-leg-(leg ? .12 : .32))/(leg===3 ? .74 : leg ? .76 : .56))
  const travel = smooth(local)
  const ratio = stops[leg]+(stops[leg+1]-stops[leg])*travel
  const brake = leg < 3 ? smooth((local-.68)/.28) : 0
  const release = leg ? 1-smooth((time-leg-.09)/.14) : 0
  return {ratio, brake:Math.max(brake,release), moving:4*local*(1-local)}
}
