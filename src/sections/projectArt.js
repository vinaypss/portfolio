// Each plate is drawn once in print coordinates. The same plate supplies the
// static image and the texture for the interactive lens.
const width = 1120
const height = 720
const paper = '#e7dec7'
const ink = '#23231d'
const orange = '#e4572e'
const TAU = Math.PI * 2
const plates = new Map()

function line(ctx, points, color, weight = 1) {
  ctx.beginPath()
  points.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y))
  ctx.lineWidth = weight
  ctx.strokeStyle = color
  ctx.stroke()
}

function grid(ctx, step, color) {
  for (let x = 0; x <= width; x += step) line(ctx, [[x, 0], [x, height]], color)
  for (let y = 0; y <= height; y += step) line(ctx, [[0, y], [width, y]], color)
}

function satellite(ctx) {
  ctx.fillStyle = '#c95836'
  ctx.fillRect(0, 0, width, height)
  grid(ctx, 54, '#8a3d2460')
  // An oblique relief map with two ridges. Back-to-front scan lines hide
  // occluded slopes, just as they would in a physical relief drawing.
  function elevation(x, z) {
    const ridge = (cx, cz, spread, high) => high * Math.exp(-((x-cx)**2 + (z-cz)**2) / spread)
    const ripples = 10 * Math.sin(13*x + 7*z) * Math.cos(5*z - 6*x)
    return ridge(-.2,-.14,.19,240) + ridge(.38,.18,.13,138)
      + ridge(-.52,.31,.085,74) + ridge(.28,-.46,.07,96)
      + ripples * Math.exp(-(x*x+z*z))
  }
  function project(x, z) {
    return [560 + 301*x + 169*z, 472 - 87*x + 148*z - elevation(x,z)]
  }
  const rows = 94, cols = 100
  for (let j = 0; j <= rows; j++) {
    const z = -1 + 2*j/rows
    const row = Array.from({length: cols+1}, (_, i) => project(-1+2*i/cols, z))
    ctx.beginPath()
    row.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y))
    ctx.lineTo(row[cols][0], row[cols][1] + 5)
    for (let i = cols-1; i >= 0; i--) ctx.lineTo(row[i][0], row[i][1] + 5)
    ctx.closePath()
    ctx.fillStyle = '#252721'
    ctx.fill()
    line(ctx, row, j % 5 === 0 ? '#efe4c5' : '#b1a48b', j % 5 === 0 ? 1.7 : .9)
  }
  for (const [x,y] of [[80,85],[1040,85],[80,635],[1040,635]]) {
    line(ctx,[[x-10,y],[x+10,y]],ink,2)
    line(ctx,[[x,y-10],[x,y+10]],ink,2)
  }
}

function guilloche(ctx, cx, cy, wide, tall, phase, color) {
  const points = []
  for (let i = 0; i <= 900; i++) {
    const a = TAU*i/900
    const wave = 1 + .19*Math.sin(17*a+phase) + .055*Math.sin(31*a-phase)
    points.push([cx + wide*wave*Math.cos(a), cy+tall*wave*Math.sin(a)])
  }
  line(ctx, points, color, .85)
}

function jobShield(ctx) {
  ctx.fillStyle = '#2c2d27'
  ctx.fillRect(0, 0, width, height)
  grid(ctx, 40, '#a3a08718')
  ctx.save()
  ctx.translate(560, 362)
  ctx.rotate(-.12)
  ctx.fillStyle = '#171913'
  ctx.fillRect(-394, -187, 812, 424)
  ctx.fillStyle = paper
  ctx.fillRect(-408, -213, 812, 424)
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = i % 2 ? '#807c68' : ink
    ctx.lineWidth = i % 2 ? .8 : 2
    ctx.strokeRect(-396 + 5*i, -201 + 5*i, 788 - 10*i, 400 - 10*i)
  }
  for (let i = 0; i < 38; i++) {
    guilloche(ctx, -8, 0, 202 + i*2.25, 84 + i*1.9, i*.1, '#4e5043')
  }
  ctx.beginPath()
  ctx.moveTo(-84,-64)
  ctx.quadraticCurveTo(-38,-56,0,-89)
  ctx.quadraticCurveTo(42,-56,84,-64)
  ctx.bezierCurveTo(86,8,67,48,0,88)
  ctx.bezierCurveTo(-65,49,-84,7,-84,-64)
  ctx.fillStyle = orange
  ctx.fill()
  ctx.strokeStyle = ink
  ctx.lineWidth = 4
  ctx.stroke()
  line(ctx,[[-33,0],[-8,25],[40,-24]],ink,10)
  for (let i = 0; i < 72; i++) {
    const x = -363+i*1.18
    if (Math.sin(i*2.5) > -.2) line(ctx,[[x,132],[x,168]],ink,1.7)
  }
  ctx.font = '18px monospace'
  ctx.fillStyle = ink
  ctx.fillText('JOBSHIELD',-365,-148)
  ctx.textAlign = 'right'
  ctx.fillText('AI',359,165)
  ctx.restore()
}

function chatbot(ctx) {
  ctx.fillStyle = '#d7d1c3'
  ctx.fillRect(0, 0, width, height)
  grid(ctx, 48, '#69675b24')
  ctx.save()
  ctx.translate(560, 360)
  ctx.rotate(-.12)
  const bar = (x,t) => {
    const envelope = Math.exp(-((x+.12)**2)/.35)
    return 150*(.85*Math.sin(t+7*x)+.31*Math.sin(t*1.25+12*x))*envelope
  }
  for (let i = 0; i < 138; i++) {
    const t = i/137
    const points = Array.from({length:200},(_,j)=>{
      const x = -1 + 2*j/199
      return [x*460 + 58*t, 8 + t*125 - bar(x, t*6.1) - 52]
    })
    line(ctx, points, i < 88 ? ink : '#c24a26', 1.45)
  }
  ctx.restore()
}

function grain(ctx) {
  const frame = ctx.getImageData(0,0,width,height)
  let seed = 129247
  for (let i = 0; i < frame.data.length; i += 4) {
    seed = Math.imul(seed,1664525) + 1013904223 | 0
    const tweak = (seed >>> 24)/20 - 6
    for (let color = 0; color < 3; color++) frame.data[i+color] += tweak
  }
  ctx.putImageData(frame,0,0)
}

export function getProjectPlate(slug) {
  if (plates.has(slug)) return plates.get(slug)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', {willReadFrequently:true})
  const draw = {satquery:satellite, jobshield:jobShield, chatbot}[slug]
  draw(ctx)
  grain(ctx)
  plates.set(slug, canvas)
  return canvas
}
