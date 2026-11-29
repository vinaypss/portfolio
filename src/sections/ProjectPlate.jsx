import React, { useEffect, useRef } from 'react'

const vertex = `
  attribute vec2 position;
  varying vec2 uv;
  void main() {
    uv = .5 + .5 * position;
    gl_Position = vec4(position, 0., 1.);
  }
`

const fragment = `
  precision mediump float;
  varying vec2 uv;
  uniform sampler2D plate;
  uniform vec2 focus;
  uniform float time;
  uniform float strength;
  void main() {
    vec2 delta = uv - focus;
    float radius = length(delta * vec2(1.56, 1.));
    float wave = sin(radius*42. - time*6.) * exp(-radius*6.5);
    vec2 offset = normalize(delta + .0001) * wave * .034 * strength;
    gl_FragColor = texture2D(plate, clamp(uv + offset, .001, .999));
  }
`

function createLens(canvas, plate) {
  const gl = canvas.getContext('webgl', {antialias:false, alpha:false, depth:false})
  if (!gl || gl.isContextLost()) return null
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,quad)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program,'position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plate)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  const uniforms = Object.fromEntries(['time','focus','strength'].map(name => [name,gl.getUniformLocation(program,name)]))
  gl.viewport(0,0,canvas.width,canvas.height)
  return {
    render(time,x,y,strength) {
      gl.uniform1f(uniforms.time,time)
      gl.uniform2f(uniforms.focus,x,y)
      gl.uniform1f(uniforms.strength,strength)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    },
    dispose() {
      gl.deleteTexture(texture)
      gl.deleteBuffer(quad)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}

export default function ProjectPlate({ art, interactive = false, preload = false }) {
  const frame = useRef(null)
  const screen = useRef(null)
  const lensCanvas = useRef(null)

  useEffect(() => {
    if (!interactive) return
    const element = frame.current
    const media = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)')
    let lens, raf = 0, strength = 0, target = 0, x = .5, y = .5
    function draw(time) {
      strength += (target - strength) * .12
      lens.render(time * .001, x, y, strength)
      if (target || strength > .01) raf = requestAnimationFrame(draw)
      else stop()
    }
    function move(event) {
      if (!media.matches || event.pointerType === 'touch' || !screen.current?.naturalWidth) return
      const r = screen.current.getBoundingClientRect()
      const w = screen.current.naturalWidth, h = screen.current.naturalHeight
      const cover = Math.max(r.width/w, r.height/h)
      x = .5 + (event.clientX-r.left-r.width/2)/(cover*w)
      y = .5 - (event.clientY-r.top-r.height/2)/(cover*h)
      if (!lens) {
        lensCanvas.current.height = Math.round(lensCanvas.current.width*h/w)
      }
      lens ||= createLens(lensCanvas.current,screen.current)
      if (lens && !raf) { target = 1; lensCanvas.current.style.opacity = '1'; raf=requestAnimationFrame(draw) }
      target = 1
    }
    function leave() { target = 0 }
    function stop() {
      cancelAnimationFrame(raf); raf=0; strength=target=0
      if (lensCanvas.current) lensCanvas.current.style.opacity='0'
    }
    const observer=new IntersectionObserver(([entry])=>{if(!entry.isIntersecting) stop()})
    observer.observe(element)
    element.addEventListener('pointermove',move)
    element.addEventListener('pointerleave',leave)
    media.addEventListener('change',stop)
    return ()=>{stop();lens?.dispose();observer.disconnect();element.removeEventListener('pointermove',move);element.removeEventListener('pointerleave',leave);media.removeEventListener('change',stop)}
  }, [interactive,art])
  return <div ref={frame} className="project-art">
    <img ref={screen} src={art.src} srcSet={art.src.replace('.webp','-900.webp')+' 900w, '+art.src+' 1672w'}
      sizes={preload?'(max-width: 760px) 90vw, 55vw':'100vw'} alt={art.alt} loading={preload?'eager':'lazy'} decoding="async"/>
    {interactive && <canvas ref={lensCanvas} className="work-lens" width="960" height="600" aria-hidden="true"/>}
  </div>
}
