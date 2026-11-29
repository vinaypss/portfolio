import React, { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import './sculpture.css'

const LiveSculpture = lazy(() => import('./SculptureScene'))

class GraphicsBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFailure() }
  render() { return this.state.failed ? null : this.props.children }
}

export default function Sculpture() {
  const element = useRef(null)
  const progress = useRef(0)
  const pointer = useRef({ x: 0, y: 0 })
  const [live, setLive] = useState(false)
  const [ready, setReady] = useState(false)
  const [active, setActive] = useState(true)
  const [compact, setCompact] = useState(false)
  const usePoster = useCallback(() => { setReady(false); setLive(false) }, [])
  const markReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const stage = element.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const small = window.matchMedia('(max-width: 760px), (pointer: coarse)')
    let visible = true
    let scheduled = 0
    const onVisibility = () => setActive(visible && !document.hidden)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      onVisibility()
    }, { rootMargin: '100px' })
    observer.observe(stage)
    const onMove = (event) => {
      pointer.current.x = event.clientX / window.innerWidth * 2 - 1
      pointer.current.y = event.clientY / window.innerHeight * 2 - 1
    }
    const onScroll = () => {
      if (scheduled) return
      scheduled = requestAnimationFrame(() => {
        scheduled = 0
        const value = reduced.matches ? 0 : Math.min(1, Math.max(0, window.scrollY / window.innerHeight))
        progress.current = value
        stage.style.setProperty('--sculpture-y', (value * window.innerHeight * (small.matches ? .16 : .53)) + 'px')
        stage.style.setProperty('--sculpture-scale', String(1 - value * .42))
      })
    }
    const updateQuality = () => {
      setCompact(small.matches)
      setReady(false)
      setLive(!reduced.matches && !navigator.connection?.saveData && !!window.WebGL2RenderingContext)
      onScroll()
    }
    updateQuality()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    small.addEventListener('change', updateQuality)
    reduced.addEventListener('change', updateQuality)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(scheduled)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVisibility)
      small.removeEventListener('change', updateQuality)
      reduced.removeEventListener('change', updateQuality)
    }
  }, [])

  return (
    <div ref={element} className="metal-study" aria-hidden="true">
      <img className={'metal-study__poster' + (ready ? ' is-hidden' : '')}
        src={import.meta.env.BASE_URL + 'art/titanium-knot.webp'} width="1280" height="1280" alt="" fetchpriority="high" />
      {live && (
        <div className={'metal-study__live' + (ready ? ' is-ready' : '')}>
          <GraphicsBoundary onFailure={usePoster}>
            <Suspense fallback={null}>
              <LiveSculpture compact={compact} active={active} pointer={pointer} progress={progress}
                onReady={markReady} onSlow={usePoster} />
            </Suspense>
          </GraphicsBoundary>
        </div>
      )}
    </div>
  )
}
