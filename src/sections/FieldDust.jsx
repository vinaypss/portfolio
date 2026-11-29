import React, { useEffect, useRef } from 'react'

const vertex = `
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uScale;
  varying float vBlur;
  varying float vAlpha;
  void main() {
    float depth = aSeed.z;
    float seed = aSeed.x * 13.43;
    vBlur = smoothstep(.08,.48,abs(depth - .51));
    vAlpha = (.27 + .14 * sin(seed + uTime * .23)) * (1. - .56 * vBlur);
    vec2 position = aSeed.xy + vec2(sin(uTime*.11+seed)*.03, uTime*(.002+depth*.002));
    position = mod(position + 1., 2.) - 1.;
    gl_Position = vec4(position,0.,1.);
    gl_PointSize = max(1.2,(1.6 + vBlur * 5.3 + depth*.8)*uScale);
  }`
const fragment = `
  precision mediump float;
  varying float vBlur;
  varying float vAlpha;
  void main(){
    float r = length(gl_PointCoord-.5)*2.;
    float intensity = 1.-smoothstep(mix(.38,.02,vBlur),1.,r);
    gl_FragColor = vec4(.83,.55,.36,vAlpha*intensity);
  }`

function paintDust(canvas) {
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: false, depth: false, stencil: false,
    powerPreference: 'low-power', premultipliedAlpha: false,
  })
  if (!gl) return
  const program = gl.createProgram()
  const shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, source]) => {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    return shader
  })
  gl.linkProgram(program)
  shaders.forEach(shader => gl.deleteShader(shader))
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return }
  gl.useProgram(program)
  const seeds = new Float32Array(48 * 3)
  for (let i = 0; i < seeds.length; i += 3) {
    seeds[i] = Math.random() * 2 - 1
    seeds[i + 1] = Math.random() * 2 - 1
    seeds[i + 2] = Math.random()
  }
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW)
  const attribute = gl.getAttribLocation(program, 'aSeed')
  gl.enableVertexAttribArray(attribute)
  gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 0, 0)
  const time = gl.getUniformLocation(program, 'uTime')
  const scale = gl.getUniformLocation(program, 'uScale')
  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.clearColor(0,0,0,0)
  const resize = new ResizeObserver(([entry]) => {
    const ratio = Math.min(devicePixelRatio, 1)
    canvas.width = Math.max(1, Math.round(entry.contentRect.width * ratio))
    canvas.height = Math.max(1, Math.round(entry.contentRect.height * ratio))
    gl.viewport(0,0,canvas.width,canvas.height)
    gl.uniform1f(scale,ratio)
  })
  resize.observe(canvas)
  let frame = 0, visible = false, previous = -100
  function render(now) {
    if (now - previous >= 1000 / 30) {
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(time, now * .001)
      gl.drawArrays(gl.POINTS, 0, 48)
      previous = now
    }
    frame = requestAnimationFrame(render)
  }
  function sync() {
    cancelAnimationFrame(frame)
    if (visible && !document.hidden && !gl.isContextLost()) frame = requestAnimationFrame(render)
  }
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
  observer.observe(canvas)
  canvas.addEventListener('webglcontextlost', sync)
  document.addEventListener('visibilitychange', sync)
  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    observer.disconnect()
    document.removeEventListener('visibilitychange', sync)
    canvas.removeEventListener('webglcontextlost', sync)
    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }
}

export default function FieldDust({ paused }) {
  const canvas = useRef(null)
  useEffect(() => {
    if (paused) return
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    let dispose
    function sync() {
      dispose?.()
      dispose = preference.matches ? undefined : paintDust(canvas.current)
    }
    sync()
    preference.addEventListener('change',sync)
    return () => { dispose?.(); preference.removeEventListener('change',sync) }
  },[paused])
  return <canvas ref={canvas} className="hs-dust" aria-hidden="true" />
}
