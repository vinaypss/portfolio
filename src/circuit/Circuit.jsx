import React, { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { workProjects } from '../sections/workProjects'
import { stations } from './track'
import './circuit.css'

const DriveScene = lazy(() => import('./DriveScene'))
const keymap = { KeyW: 'forward', ArrowUp: 'forward', KeyS: 'reverse', ArrowDown: 'reverse',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' }
const projects = stations.map(station => workProjects.find(project => project.slug === station.slug))
const directions = [['left','←','Steer left'], ['right','→','Steer right'],
  ['reverse','↓','Reverse'], ['forward','↑','Accelerate']]

let webglAvailable
function supportsRenderer() {
  if (webglAvailable !== undefined) return webglAvailable
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { powerPreference: 'low-power' })
  webglAvailable = Boolean(context)
  context?.getExtension('WEBGL_lose_context')?.loseContext()
  return webglAvailable
}

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onLost() }
  render() { return this.state.failed ? null : this.props.children }
}

export default function Circuit({ parked, onExit, onStudy }) {
  const dialog = useRef(null), exit = useRef(null), speedLabel = useRef(null)
  const controls = useRef({ keys: new Set(), wake: null, visit: null, reset: null })
  const held = useRef(new Map())
  const [mode, setMode] = useState('checking')
  const [near, setNear] = useState(-1)
  const [destination, setDestination] = useState(null)
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion:reduce)').matches)
  const ready = useCallback(() => setMode('ready'), [])
  const lost = useCallback(() => setMode('static'), [])
  useEffect(() => { setMode(supportsRenderer() ? 'loading' : 'static') }, [])

  useLayoutEffect(() => {
    const d = dialog.current, overflow = document.body.style.overflow
    const lenis = window.portfolioLenis
    lenis?.stop(); document.body.style.overflow = 'hidden'
    d.showModal(); exit.current.focus({ preventScroll: true })
    const media = matchMedia('(prefers-reduced-motion:reduce)')
    const preference = () => setReduced(media.matches)
    media.addEventListener('change',preference)
    return () => {
      media.removeEventListener('change',preference)
      d.close(); document.body.style.overflow = overflow; lenis?.start()
    }
  }, [])

  function clearInput() {
    held.current.clear(); controls.current.keys.clear(); controls.current.wake?.()
  }
  function press(id, direction) {
    held.current.set(id, direction); controls.current.keys.add(direction)
    setDestination(null); controls.current.wake?.()
  }
  function release(id) {
    const direction = held.current.get(id)
    held.current.delete(id)
    if (![...held.current.values()].includes(direction)) controls.current.keys.delete(direction)
    controls.current.wake?.()
  }
  useEffect(() => {
    const blur = () => clearInput()
    window.addEventListener('blur',blur); document.addEventListener('visibilitychange',blur)
    return () => { window.removeEventListener('blur',blur); document.removeEventListener('visibilitychange',blur) }
  }, [])
  function choose(index) {
    if (mode === 'static') { onStudy(projects[index]); return }
    clearInput(); setDestination(index); controls.current.visit?.(index)
  }
  const loading = mode === 'checking' || mode === 'loading'
  const status = loading ? 'Assembling the circuit…' : mode === 'static' ? 'Select a station to read its case study.'
    : near !== -1 ? 'Parked at ' + stations[near].label.toLowerCase()
    : destination !== null ? 'Driving to ' + stations[destination].label.toLowerCase() : 'Free drive'

  return createPortal(<dialog ref={dialog} className="circuit" aria-labelledby="circuit-heading" data-lenis-prevent
    onCancel={e => { e.preventDefault(); onExit() }}
    onKeyDown={e => {
      if(e.ctrlKey||e.metaKey||e.altKey||mode!=='ready')return
      const dir = keymap[e.code]
      if(dir){ e.preventDefault(); if(!e.repeat) press(e.code,dir) }
      if(e.code==='KeyE' && near>=0 && !e.repeat){ e.preventDefault(); onStudy(projects[near]) }
    }}
    onKeyUp={e => { if(keymap[e.code]){ e.preventDefault(); release(e.code) } }}>
    <div className="circuit-shell">
      <header className="circuit-header">
        <div><img src="/mark.svg" alt="" />Vinay Palagummi <i>/</i> <span>Projects</span></div>
        <button type="button" ref={exit} onClick={onExit}>Exit circuit <b aria-hidden="true">×</b></button>
      </header>
      <div className="circuit-floor">
        <div className="circuit-caption"><h2 id="circuit-heading">Project <em>circuit.</em></h2>
          <p>Drive to a station or choose one below.</p></div>
        <div className="circuit-telemetry" aria-hidden="true"><span ref={speedLabel}>00</span> KM/H</div>
        <div className="circuit-viewport" aria-hidden="true">
          {mode === 'static' ? <img className="circuit-poster" src="/art/project-circuit.webp" alt="" /> : mode !== 'checking' &&
            <SceneBoundary onLost={lost}><Suspense fallback={null}><DriveScene controls={controls} parked={parked}
              reduced={reduced} onPark={setNear} onReady={ready} onLost={lost} speedLabel={speedLabel} /></Suspense></SceneBoundary>}
        </div>
        <div className="circuit-readout">
          <div className="circuit-status" role="status"><i />{status}</div>
          {near >= 0 && mode==='ready' && <button className="circuit-read" type="button"
            onClick={() => onStudy(projects[near])}>Read {projects[near].name} <span>↗</span></button>}
        </div>
        {mode==='ready' && <div className="circuit-input">
          <div className="circuit-pad" role="group" aria-label="Driving controls">
            {directions.map(([dir, symbol, label]) => <button key={dir} type="button" aria-label={label}
              onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); press(e.pointerId,dir) }}
              onPointerUp={e => release(e.pointerId)} onLostPointerCapture={e => release(e.pointerId)}
              onPointerCancel={e => release(e.pointerId)}>{symbol}</button>)}
          </div>
          <span className="circuit-keys"><kbd>W A S D</kbd> or <kbd>↑ ← ↓ →</kbd> to drive</span>
          <button className="circuit-reset" type="button" onClick={() => {clearInput();setDestination(null);controls.current.reset?.()}}>Reset car</button>
        </div>}
      </div>
      <nav className="circuit-stations" aria-label="Project stations">
        {projects.map((project,i) => <button key={project.slug} type="button"
          disabled={loading} onClick={() => choose(i)} aria-current={near===i?'location':undefined}
          aria-label={(mode==='static'?'Read ':'Drive to ')+project.name}>
          <span className="circuit-index">0{i+1}</span>
          <span className="circuit-project"><small>{stations[i].label}</small><strong>{project.name}</strong></span>
          <span className="circuit-station-arrow" aria-hidden="true">↗</span>
        </button>)}
      </nav>
    </div>
  </dialog>, document.body)
}
