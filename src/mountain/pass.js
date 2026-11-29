import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const waypoints=[[0,38],[2,7],[-5,-28],[-42,-49],[-65,-65],[-58,-85],[-22,-94],[31,-100],[64,-121],[48,-141],[6,-148],[-47,-163],[-61,-183],[-42,-203],[0,-208],[44,-228],[53,-255],[32,-276],[10,-299],[-18,-318],[-43,-329],[-47,-347],[-24,-367],[25,-393],[75,-425],[90,-472]]
const height=z=>-z*.135
export const route=new T.CatmullRomCurve3(waypoints.map(([x,z])=>new T.Vector3(x,height(z),z)))
route.arcLengthDivisions=1200
// Arc-length stations stay on the first three bends. The road continues over
// the crest so the drone can see a continuous pass beyond the parked coupe.
const originalLength=new T.CatmullRomCurve3(route.points.slice(0,19)).getLength()
export const summitRatio=.972*originalLength/route.getLength()
export const markers=[.275,.54,.773].map(t=>t*originalLength/route.getLength())
export const clamp=T.MathUtils.clamp
export function smooth(n){n=clamp(n,0,1);return n*n*(3-2*n)}
const samples=route.getSpacedPoints(190)
function terrainHeight(x,z){
  let distance=Infinity
  for(const p of samples)distance=Math.min(distance,(x-p.x)**2+(z-p.z)**2)
  const away=smooth((Math.sqrt(distance)-5)/27)
  const ridge=8*Math.sin(x*.047+z*.021)+5*Math.cos(z*.078-x*.023)+2.1*Math.sin(x*.21+Math.sin(z*.095))+1.4*Math.cos(z*.27+x*.07)
  return height(z)-.45-52*smooth((Math.abs(x)-177)/83)-62*smooth((Math.abs(z+157)-325)/72)+away*(ridge+4+Math.max(0,Math.abs(x)-75)*.20)
}
function canvasTexture(size,draw,height=size){
  const c=document.createElement('canvas');c.width=size;c.height=height
  draw(c.getContext('2d'),size,height)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
  return tex
}
function ribbon(width,offset,mat,y=.02){
  const pos=[],uv=[],indices=[],steps=500
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=route.getPointAt(t),dir=route.getTangentAt(t),side=new T.Vector3(dir.z,0,-dir.x).normalize()
    for(const edge of [-1,1]){
      const v=p.clone().addScaledVector(side,offset+edge*width/2)
      pos.push(v.x,v.y+y,v.z);uv.push((edge+1)/2,t*route.getLength()/9)
    }
    const a=i*2
    if(i<steps)indices.push(a,a+2,a+1,a+1,a+2,a+3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals()
  return new T.Mesh(geo,mat)
}

export function buildPass(scene,mobile){
  let seed=8453
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const rock=new T.TextureLoader().load('/art/climb-terrain.webp')
  rock.colorSpace=T.SRGBColorSpace;rock.wrapS=rock.wrapT=T.RepeatWrapping;rock.repeat.set(15,10)
  const terrain=new T.PlaneGeometry(560,820,mobile?120:200,mobile?150:250)
  terrain.rotateX(-Math.PI/2);terrain.translate(0,0,-177)
  const positions=terrain.attributes.position
  for(let i=0;i<positions.count;i++)positions.setY(i,terrainHeight(positions.getX(i),positions.getZ(i)))
  terrain.computeVertexNormals()
  const ground=new T.Mesh(terrain,new T.MeshStandardMaterial({map:rock,color:0x898b86,roughness:.98}))
  scene.add(ground)
  const ridges=[]
  for(let layer=0;layer<3;layer++){
    const vertices=[],idx=[],uv=[],radius=290+layer*100
    const steps=540,rows=18
    for(let i=0;i<=steps;i++){
      const angle=i*2*Math.PI/steps
      const peak=60+layer*30+17*Math.sin(angle*7+layer)+9*Math.sin(angle*17-layer)+4*Math.sin(angle*41)+2*Math.sin(angle*89)
      for(let j=0;j<=rows;j++){
        const h=j/rows,fold=11*Math.sin(angle*27+layer)+6*Math.sin(angle*62+h*2)
        const r=radius+fold*(1-h*.3)+72*h+5*Math.sin(h*9+angle*23)
        vertices.push(Math.cos(angle)*r,-36+(peak+36)*h,-130+Math.sin(angle)*r)
        uv.push(i/steps*5,h*.21)
        if(i<steps&&j<rows){const n=i*(rows+1)+j;idx.push(n,n+1,n+rows+1,n+1,n+rows+2,n+rows+1)}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
    const haze=new T.Color([0x797e78,0x899698,0xa8b6bd][layer])
    const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{rock:{value:rock},air:{value:haze},distanceHaze:{value:.26+.13*layer},night:{value:0},dawn:{value:0}},
      vertexShader:'varying vec3 n;varying vec2 st;void main(){n=normal;st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 n;varying vec2 st;uniform sampler2D rock;uniform vec3 air;uniform float distanceHaze,night,dawn;
        void main(){float light=.28+.62*abs(dot(normalize(n),normalize(vec3(-.8,.43,-.2))));
        vec3 shale=texture2D(rock,st*vec2(4.,3.)).rgb*.56+air*.16;
        vec3 c=mix(shale*light,air*(.67+.33*light),distanceHaze);c*=mix(vec3(1.),vec3(.31,.41,.51),night);
        c+=dawn*light*vec3(.115,.060,.018);gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`})
    const ridge=new T.Mesh(g,mat);scene.add(ridge);ridges.push(ridge)
  }
  const asphalt=canvasTexture(512,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const grain=52+random()*29+4*Math.sin(x/26)+2*Math.sin(y*.052+x*.02)
      const i=(y*w+x)*4;pixels.data.set([grain,grain-1,grain-3,255],i)
    }
    ctx.putImageData(pixels,0,0)
    for(const [x,width] of [[17,3],[256,4],[494,3]]){
      ctx.fillStyle=x===256?'#c4ac79':'#aea99a';ctx.fillRect(x,0,width,x===256?h*.52:h)
      for(let j=0;j<330;j++){ctx.fillStyle='#55534c';ctx.fillRect(x+random()*width,random()*h,1,1+random()*3)}
    }
  })
  asphalt.wrapT=T.RepeatWrapping;asphalt.anisotropy=4
  const roughness=canvasTexture(96,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h)
    for(let i=0;i<pixels.data.length;i+=4){const n=200+random()*45;pixels.data.set([n,n,n,255],i)}
    ctx.putImageData(pixels,0,0)
  })
  roughness.colorSpace=T.NoColorSpace;roughness.wrapT=T.RepeatWrapping
  const pavement=ribbon(8,0,new T.MeshStandardMaterial({map:asphalt,roughness:.94,roughnessMap:roughness,metalness:.06}))
  pavement.receiveShadow=true
  scene.add(pavement,ribbon(9.1,0,new T.MeshStandardMaterial({map:rock,color:0x79756a,roughness:1}),-.04))
  // Weathered crash barrier follows the outside edge through the bends.
  const railCurve=new T.CatmullRomCurve3(samples.map((p,i)=>{
    const d=route.getTangentAt(i/190);return p.clone().add(new T.Vector3(d.z*4.45,.67,-d.x*4.45))
  }))
  const metal=new T.MeshStandardMaterial({color:0x8a8576,metalness:.5,roughness:.54})
  scene.add(new T.Mesh(new T.TubeGeometry(railCurve,340,.079,5,false),metal))
  const post=new T.InstancedMesh(new T.BoxGeometry(.11,.76,.12),metal,110),dummy=new T.Object3D()
  for(let i=0;i<110;i++){dummy.position.copy(railCurve.getPointAt(i/109));dummy.position.y-=.38;dummy.updateMatrix();post.setMatrixAt(i,dummy.matrix)}
  scene.add(post)
  const stone=rock.clone();stone.repeat.set(.16,.12);stone.offset.set(.33,.62);stone.needsUpdate=true
  const rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({map:stone,color:0x8b8980,roughness:1}),mobile?170:440)
  // One shared tree mesh with a tapered trunk and irregular, layered branch clusters.
  const pieces=[]
  function branch(geometry,color){
    geometry.deleteAttribute('uv')
    if(!geometry.index)geometry=geometry.clone()
    else geometry=geometry.toNonIndexed()
    const c=new T.Color(color),colors=[]
    for(let i=0;i<geometry.attributes.position.count;i++)colors.push(c.r,c.g,c.b)
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));pieces.push(geometry)
  }
  branch(new T.CylinderGeometry(.045,.13,4.55,6).translate(0,-.04,0),0x594c3f)
  for(let tier=0;tier<6;tier++){
    const spread=(6-tier)/6
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3+tier*1.89
      const foliage=new T.IcosahedronGeometry(1,0).scale(.24*spread+.09,.29+spread*.13,.65*spread+.12)
      foliage.rotateX(.28);foliage.translate(0,0,spread*.46);foliage.rotateY(a)
      foliage.translate(0,-1.45+tier*.63+random()*.19,0)
      branch(foliage,[0x324339,0x465144,0x37493d,0x505848][(k+tier)%4])
    }
  }
  const crown=mergeGeometries(pieces);pieces.forEach(p=>p.dispose())
  const trees=new T.InstancedMesh(crown,new T.MeshStandardMaterial({vertexColors:true,roughness:.96}),mobile?220:510)
  for(const batch of [rocks,trees]){
    for(let i=0;i<batch.count;){
      const x=random()*300-150,z=random()*430-335
      if(samples.some(p=>(p.x-x)**2+(p.z-z)**2<92))continue
      const tree=batch===trees,scale=.45+random()*(tree?1.25:1.7)
      dummy.position.set(x,terrainHeight(x,z)+(tree?2.0*scale:-.3*scale),z)
      dummy.rotation.set(tree?0:random(),random()*6.28,tree?.08*random():random())
      dummy.scale.set(scale,scale*(tree?1:.42),scale*.89);dummy.updateMatrix();batch.setMatrixAt(i++,dummy.matrix)
    }
    scene.add(batch)
  }
  const signs=[]
  markers.forEach((t,i)=>{
    const approach=t-11/route.getLength(),p=route.getPointAt(approach),d=route.getTangentAt(approach),sign=new T.Group()
    const parked=route.getPointAt(t),facing=route.getTangentAt(t)
    const tex=canvasTexture(512,(ctx,w,h)=>{
      ctx.fillStyle='#293632';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#d4c8ab';ctx.lineWidth=5;ctx.strokeRect(7,7,w-14,h-14)
      ctx.fillStyle='#db8153';ctx.fillRect(23,24,6,h-48);ctx.fillStyle='#eee7d7';ctx.textAlign='center'
      ctx.font='bold 57px monospace';ctx.fillText(['1,200 M','2,400 M','3,600 M'][i],w/2+5,89)
    },138)
    const board=new T.Mesh(new T.BoxGeometry(2.65,.74,.055),new T.MeshStandardMaterial({map:tex,roughness:.7,emissiveMap:tex,emissive:0x55534c}))
    board.position.y=2.35;sign.add(board)
    for(const k of [-.9,.9]){const pole=new T.Mesh(new T.BoxGeometry(.055,2.35,.055),metal);pole.position.set(k,1.16,0);sign.add(pole)}
    sign.position.copy(p).add(new T.Vector3(d.z*4.95,0,-d.x*4.95));sign.lookAt(parked.x+facing.x*8,sign.position.y,parked.z+facing.z*8);scene.add(sign);signs.push(sign)
  })
  return {signs,random,ground,pavement,ridges}
}
