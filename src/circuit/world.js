import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { stations, trackPoint } from './track'

const clay = '#b45b37', bone = '#ebdfc8', steel = '#676762', ink = '#292a28', orange = '#e4572e'
const up = new T.Vector3(0, 1, 0)

function groundPrint() {
  const canvas = document.createElement('canvas')
  const scale = 58
  canvas.width = 26 * scale
  canvas.height = 18 * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  ctx.translate(13, 9)
  ctx.fillStyle = '#bda78b'
  ctx.fillRect(-13, -9, 26, 18)
  let seed = 921
  function random() { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (let i = 0; i < 22000; i++) {
    ctx.fillStyle = i % 2 ? '#54452e14' : '#faf0d12b'
    const width = .012 + random() * .033
    ctx.fillRect(random() * 26 - 13, random() * 18 - 9, width, width)
  }
  function oval(width, color, dash = []) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash)
    ctx.beginPath(); ctx.ellipse(0, 0, 9.45, 5.55, 0, 0, 2 * Math.PI); ctx.stroke()
    ctx.setLineDash([])
  }
  oval(3.48, '#9c8e79'); oval(3.25, '#e0d1b7'); oval(3.04, '#484845')
  oval(.07, '#b3a895', [.55, .63])
  // Paint the timing stripe and parking bays directly onto the road surface.
  for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
    ctx.fillStyle = (i + j) % 2 ? '#383932' : '#d9cebb'
    ctx.fillRect(2.15 + j * .18, 3.94 + i * .27, .18, .27)
  }
  stations.forEach(({ angle }, i) => {
    const p = trackPoint(angle)
    const direction = Math.atan2(5.55 * Math.cos(angle), -9.45 * Math.sin(angle))
    ctx.save(); ctx.translate(p.x, p.z); ctx.rotate(Math.abs(direction) > Math.PI/2 ? direction + Math.PI : direction)
    ctx.strokeStyle = '#d98a5f'; ctx.lineWidth = .085
    ctx.strokeRect(-1.13, -.86, 2.26, 1.72)
    ctx.fillStyle = '#f2ddc0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = 'bold .90px monospace'; ctx.fillText('0' + (i + 1), 0, .04); ctx.restore()
  })
  ctx.fillStyle = '#756853'; ctx.font = 'bold .40px monospace'
  ctx.fillText('VINAY   /   PROJECT CIRCUIT', -10.9, 8.32)
  ctx.fillText('1 : 120', 9.4, 8.32)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4
  return tex
}

export function buildWorld() {
  const world = new T.Group(), rover = new T.Group(), body = new T.Group()
  const materials = new Map(), resources = new Set()
  function material(color) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .8, flatShading: true }))
    return materials.get(color)
  }
  function mesh(parent, geometry, mat, x, y, z) {
    const item = new T.Mesh(geometry, typeof mat === 'string' ? material(mat) : mat)
    item.position.set(x, y, z); item.castShadow = true; item.receiveShadow = true
    resources.add(geometry); parent.add(item); return item
  }
  const cube = new T.BoxGeometry()
  const cyl = new T.CylinderGeometry(1, 1, 1, 12)
  const rock = new T.IcosahedronGeometry(1, 0)
  function box(parent, x, y, z, w, h, d, color) { const m = mesh(parent, cube, color, x, y, z); m.scale.set(w,h,d); return m }
  function cylinder(parent, x, y, z, r, h, color) { const m = mesh(parent,cyl,color,x,y,z); m.scale.set(r,h,r); return m }
  function beam(parent, a, b, radius, color) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b), axis = end.sub(start)
    const m = cylinder(parent, start.x+axis.x/2,start.y+axis.y/2,start.z+axis.z/2,radius,axis.length(),color)
    m.quaternion.setFromUnitVectors(up,axis.normalize()); return m
  }
  function cluster(parent, x, y, z, sx, sy, sz, color, turn = 0) {
    const m = mesh(parent, rock, color, x, y, z); m.scale.set(sx,sy,sz); m.rotation.y = turn; return m
  }
  function islandShape(w, h, cut) {
    const shape = new T.Shape(), a=w/2, b=h/2
    const points=[[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut],[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut]]
    points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y)); shape.closePath(); return shape
  }
  function slab(w,h,depth,top,color) {
    const g = new T.ExtrudeGeometry(islandShape(w,h,.82),{depth,bevelEnabled:true,bevelSegments:1,bevelSize:.09,bevelThickness:.09})
    const m = mesh(world,g,color,0,top-depth,0); m.rotation.x=-Math.PI/2
  }
  slab(25.55,17.55,.33,-.71,'#423d36'); slab(25.85,17.85,.12,-.51,clay); slab(26,18,.45,-.1,'#9e876d')
  const top = new T.ShapeGeometry(islandShape(26,18,.82))
  const pos = top.attributes.position, uv = top.attributes.uv
  for(let i=0;i<pos.count;i++) uv.setXY(i,pos.getX(i)/26+.5,pos.getY(i)/18+.5)
  const print = groundPrint(), paper = new T.MeshStandardMaterial({map:print,roughness:1})
  const ground = mesh(world,top,paper,0,.004,0); ground.rotation.x=-Math.PI/2

  // Inspection pavilion with a folding roof and striped gate.
  box(world,-4.1,.12,1.85,4.5,.24,1.75,'#aa9781')
  box(world,-4.45,.86,1.82,2.32,1.45,1.16,bone)
  for (let i=0;i<3;i++) box(world,-5.17+i*.7,1.03,2.415,.62,.55,.045,'#454e4b')
  box(world,-4.45,.58,2.47,2.48,.1,.2,clay)
  box(world,-4.05,1.87,1.85,4.55,.21,2.05,orange).rotation.z=.04
  for (const z of [1.28,2.43]) cylinder(world,-2.13,.90,z,.065,1.6,steel)
  cylinder(world,-2.1,.52,3.16,.14,1.04,steel)
  box(world,-3.09,.98,3.16,2.15,.14,.13,bone)
  for(let i=0;i<4;i++) box(world,-3.96+i*.54,.99,3.16,.24,.145,.145,orange)
  // Satellite dish with a concave faceted face, truss and feed horn.
  cylinder(world,4.85,.15,-1.95,1.55,.3,'#8e8374')
  cylinder(world,4.85,.78,-1.95,.48,1.22,steel)
  const dish = new T.Group(); dish.position.set(4.85,1.68,-1.95); dish.rotation.z=-.49; dish.rotation.x=.26; world.add(dish)
  const dishSurface = new T.LatheGeometry([new T.Vector2(.01,0),new T.Vector2(.77,.13),new T.Vector2(1.32,.38),new T.Vector2(1.81,.72)],24)
  const dishMat = new T.MeshStandardMaterial({color:bone,side:T.DoubleSide,flatShading:true,roughness:.64})
  mesh(dish,dishSurface,dishMat,0,0,0)
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6, x=Math.cos(a),z=Math.sin(a)
    beam(dish,[x*.2,-.04,z*.2],[x*1.81,.71,z*1.81],.030,steel)
    if(i%4===0) beam(dish,[x*1.67,.65,z*1.67],[0,1.74,0],.028,ink)
  }
  cylinder(dish,0,1.73,0,.15,.27,orange)
  // Open lattice relay mast and a pair of horn antennas.
  const tower = new T.Group(); tower.position.set(-5.55,0,-1.9); world.add(tower)
  box(tower,0,.16,0,2.08,.32,2.08,'#a39784')
  const levels=[.28,1.76,3.20,4.62], widths=[.72,.54,.37,.21]
  for(let i=0;i<3;i++) for (let j=0;j<4;j++) {
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]], [a,b]=corners[j], [c,d]=corners[(j+1)%4]
    const lo=[a*widths[i],levels[i],b*widths[i]], hi=[a*widths[i+1],levels[i+1],b*widths[i+1]]
    beam(tower,lo,hi,.055,i===1?orange:steel)
    beam(tower,lo,[c*widths[i+1],hi[1],d*widths[i+1]],.031,steel)
    beam(tower,hi,[c*widths[i+1],hi[1],d*widths[i+1]],.035,steel)
  }
  cylinder(tower,0,4.97,0,.06,.75,ink); cylinder(tower,0,5.41,0,.105,.16,orange)
  box(tower,.3,3.86,.13,.25,.85,.21,bone); box(tower,-.27,4.12,-.1,.24,.75,.2,bone)
  // Windswept trees, stones and lane markers give the model a readable scale.
  for(const [x,z,s] of [[-9,-6,1.04],[-10.55,-4.3,.74],[1.3,-7.55,.95],[2.8,-7.8,.71],[9.2,5.65,.85],[10.6,4.7,.58]]) {
    cylinder(world,x,1.03*s,z,.1*s,2.06*s,'#625043')
    beam(world,[x,1.12*s,z],[x+.38*s,1.72*s,z+.1*s],.08*s,'#625043')
    cluster(world,x,2.13*s,z,1.04*s,1.03*s,.86*s,'#98714b',x)
    cluster(world,x+.49*s,1.87*s,z+.12*s,.76*s,.68*s,.62*s,'#b28c5e',z)
  }
  for(let i=0;i<35;i++){
    const a=i*2.399, p=trackPoint(a), f=i%3===0?.51:1.29
    const x=p.x*f,z=p.z*f
    const s=.095+(i%6)*.045
    cluster(world,x,s*.27,z,s*1.52,s*.78,s,'#9b8973',a)
  }
  for(let i=0;i<22;i++){
    const a=i*Math.PI/11,x=11.35*Math.cos(a),z=7.43*Math.sin(a)
    cylinder(world,x,.17,z,.075,.33,ink); cylinder(world,x,.35,z,.082,.09,bone)
  }
  // Batch the fixed architecture by material so scenery cost is independent of detail.
  world.updateMatrixWorld(true)
  const batches = new Map()
  world.traverse(item=>{
    if(!item.isMesh)return
    const geometry = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry.clone()
    geometry.applyMatrix4(item.matrixWorld)
    if(!batches.has(item.material)) batches.set(item.material,[])
    batches.get(item.material).push(geometry)
  })
  world.clear()
  for(const [mat,parts] of batches){
    const merged=mergeGeometries(parts); parts.forEach(g=>g.dispose()); mesh(world,merged,mat,0,0,0)
  }

  // The rover is built facing +Z. Only its suspension and wheel assemblies move.
  rover.add(body)
  box(body,0,.55,0,1.12,.24,2.18,ink)
  box(body,0,.81,-.02,1.38,.38,2.3,bone)
  box(body,0,1.04,.69,1.36,.17,.98,orange).rotation.x=.045
  box(body,0,.83,1.19,1.33,.16,.09,ink)
  box(body,0,.88,1.25,1.10,.072,.048,'#f4d7a0')
  for (const side of [-1,1]) {
    box(body,side*.7,.85,-.12,.05,.18,1.57,orange)
    beam(body,[side*.58,1.02,.46],[side*.5,1.57,.10],.048,ink)
    beam(body,[side*.5,1.57,.10],[side*.5,1.55,-.48],.05,ink)
    beam(body,[side*.5,1.55,-.48],[side*.59,1.02,-.87],.055,ink)
    for(const z of [-.77,.76]) box(body,side*.68,.87,z,.39,.13,.68,bone)
  }
  const glass=box(body,0,1.30,.28,1.02,.54,.06,'#515e5a'); glass.rotation.x=-.56
  box(body,0,1.59,-.20,1.21,.12,.77,bone)
  box(body,0,1.68,-.22,.76,.08,.46,clay)
  box(body,0,1.07,-.88,1.11,.14,.47,steel)
  for(let i=0;i<5;i++)box(body,-.45+i*.22,1.15,-.89,.08,.04,.38,ink)
  const wheels=[]
  for (const x of [-.75,.75]) for (const z of [-.76,.76]){
    const pivot=new T.Group(), wheel=new T.Group(); pivot.position.set(x,.405,z); rover.add(pivot); pivot.add(wheel)
    const tire=cylinder(wheel,0,0,0,.41,.34,'#252521'); tire.rotation.z=Math.PI/2
    const hub=cylinder(wheel,Math.sign(x)*.181,0,0,.224,.044,'#aaa392'); hub.rotation.z=Math.PI/2
    const cap=cylinder(wheel,Math.sign(x)*.21,0,0,.102,.03,clay); cap.rotation.z=Math.PI/2
    wheels.push({pivot,wheel,front:z>0})
  }
  rover.scale.setScalar(1.2)
  const props = new T.Group()
  const cones = [[3.7,5.04],[4.65,4.83],[5.54,4.62],[-9.44,1.74],[-9.5,.52]].map(([x,z])=>{
    const object = new T.Group()
    object.position.set(x,0,z); props.add(object)
    box(object,0,.043,0,.36,.086,.36,ink)
    mesh(object,new T.ConeGeometry(.145,.46,8),orange,0,.31,0)
    mesh(object,new T.CylinderGeometry(.06,.081,.067,8),bone,0,.32,0)
    return {object,x,z,vx:0,vz:0,lean:0,spin:0}
  })
  const dustMaterial=new T.MeshBasicMaterial({color:'#d2b590',transparent:true,opacity:.32,depthWrite:false})
  const dust=new T.InstancedMesh(rock,dustMaterial,20)
  dust.count=0;dust.frustumCulled=false;props.add(dust)
  return { world, rover, body, wheels, props, cones, dust, dispose(){
    resources.forEach(r=>r.dispose()); materials.forEach(m=>m.dispose()); paper.dispose(); print.dispose(); dishMat.dispose(); dustMaterial.dispose(); dust.dispose()
  } }
}
