import * as T from 'three'

// Side profiles are drawn nose-first along local +Z, then extruded across the axle.
export function touringCar(environment){
  const car=new T.Group(),wheels=[],geometries=new Set(),materials=new Map()
  function paint(color,metal=.15){
    const key=color+metal
    if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,metalness:metal,roughness:metal>.3?.28:.73,envMap:metal>.3?environment:null}))
    return materials.get(key)
  }
  function part(parent,geometry,color,x,y,z,metal){
    geometries.add(geometry)
    const m=new T.Mesh(geometry,paint(color,metal));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m
  }
  function profile(points,width,color,metal,bevel=.035){
    const s=new T.Shape();points.forEach(([z,y],i)=>i?s.lineTo(z,y):s.moveTo(z,y));s.closePath()
    const g=new T.ExtrudeGeometry(s,{depth:width,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,steps:1})
    g.translate(0,0,-width/2);g.rotateY(-Math.PI/2)
    return part(car,g,color,0,0,0,metal)
  }
  function box(x,y,z,w,h,d,color,metal){return part(car,new T.BoxGeometry(w,h,d),color,x,y,z,metal)}
  profile([[-1.81,.43],[-1.86,.71],[-1.58,.86],[-.91,.95],[.54,.87],[1.45,.78],[1.81,.66],[1.83,.45],[1.52,.36],[-1.56,.36]],1.48,'#494746',.42,.07)
  profile([[-1.42,.88],[-.75,1.29],[-.48,1.36],[.05,1.36],[.68,.88]],1.19,'#273135',.33)
  profile([[-.81,1.28],[-.51,1.385],[.07,1.38],[.18,1.31]],1.22,'#55534e',.45)
  for(const side of [-1,1]){
    box(side*.812,.62,-.02,.015,.055,3.35,'#e4572e')
    box(side*.626,1.10,-.35,.038,.48,.062,'#494746',.4)
    box(side*.76,.84,-.47,.04,.035,.17,'#a89d8a',.55)
    box(side*.77,.96,.44,.22,.11,.17,'#494746',.42)
    for(const z of [-1.12,1.12]){
      const wheel=new T.Group();wheel.position.set(side*.78,.393,z);car.add(wheel);wheels.push(wheel)
      const tyre=new T.CylinderGeometry(.39,.39,.25,32);tyre.rotateZ(Math.PI/2)
      part(wheel,tyre,'#252521',0,0,0)
      const rim=new T.TorusGeometry(.235,.03,7,32);rim.rotateY(Math.PI/2)
      part(wheel,rim,'#b1afa1',side*.14,0,0,.55)
      for(let i=0;i<5;i++){
        const spoke=part(wheel,new T.BoxGeometry(.035,.44,.04),'#9e998c',side*.14,0,0,.45)
        spoke.rotation.x=i*Math.PI/5
      }
    }
    for(const x of [.48,.67]){
      const lamp=part(car,new T.CylinderGeometry(.083,.083,.055,18),'#eedfc5',side*x,.626,1.897,.16)
      lamp.rotation.x=Math.PI/2
    }
    box(side*.55,.64,-1.857,.31,.1,.035,'#b44c36')
  }
  box(0,.505,1.90,1.34,.105,.04,'#272826');box(0,.425,1.90,1.47,.045,.07,'#ada597',.5)
  box(0,.86,-1.62,1.48,.055,.18,'#423f39',.35)
  return {car,wheels,dispose(){geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())}}
}
