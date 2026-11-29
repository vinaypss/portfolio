import React, { useLayoutEffect, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Arrow } from '../components/Header'
import FieldDust from './FieldDust'
import './hero-stage.css'

gsap.registerPlugin(ScrollTrigger)

function NameLine({ text, serif = false }) {
  return (
    <span className={serif ? 'hs-line hs-signature' : 'hs-line hs-surname'} aria-hidden="true">
      <span className="hs-tracking"><span className="hs-mask">
        {Array.from(text).map((letter, i) => (
          <span className="name-letter" key={i}>{letter === ' ' ? '\u00a0' : letter}</span>
        ))}
        {serif && <span className="name-letter terminal">.</span>}
      </span></span>
    </span>
  )
}

const indiaTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false,
})

function LocalTime() {
  const [time, setTime] = useState(() => indiaTime.format(Date.now()))
  useEffect(() => {
    const id = setInterval(() => setTime(indiaTime.format(Date.now())), 15000)
    return () => clearInterval(id)
  }, [])
  return <span className="hero-time"><i />India <span className="slash">/</span> {time} IST</span>
}

function bindParallax(area) {
  const layers = [
    [area.querySelector('.hs-air'), 6],
    [area.querySelector('.hs-sitter-depth'), 14],
    ...Array.from(area.querySelectorAll('.hs-line'), line => [line, -22]),
  ].map(([node, strength]) => ({
    x: gsap.quickSetter(node, 'x', 'px'),
    y: gsap.quickSetter(node, 'y', 'px'),
    strength,
  }))
  const bounds = () => area.getBoundingClientRect()
  let rect = bounds()
  let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0
  function render() {
    x += (targetX - x) * .08
    y += (targetY - y) * .08
    layers.forEach(layer => { layer.x(layer.strength * x); layer.y(layer.strength * y) })
    frame = Math.abs(targetX-x) + Math.abs(targetY-y) > .001 ? requestAnimationFrame(render) : 0
  }
  function start() { if (!frame) frame = requestAnimationFrame(render) }
  function move(e) {
    if (e.pointerType === 'touch') return
    targetX = gsap.utils.clamp(-1, 1, (e.clientX - rect.left) * 2 / rect.width - 1)
    targetY = gsap.utils.clamp(-1, 1, (e.clientY - rect.top) * 2 / rect.height - 1)
    start()
  }
  function reset() { targetX = targetY = 0; start() }
  function measure() { rect = bounds() }
  area.addEventListener('pointerenter', measure)
  area.addEventListener('pointermove', move)
  area.addEventListener('pointerleave', reset)
  window.addEventListener('resize', measure)
  window.addEventListener('scroll', measure, { passive: true })
  return () => {
    cancelAnimationFrame(frame)
    area.removeEventListener('pointerenter', measure)
    area.removeEventListener('pointermove', move)
    area.removeEventListener('pointerleave', reset)
    window.removeEventListener('resize', measure)
    window.removeEventListener('scroll', measure)
    layers.forEach(layer => {layer.x(0); layer.y(0)})
  }
}

export default function Hero({ covered }) {
  const cover = useRef(null)
  useLayoutEffect(() => {
    const area = cover.current
    const media = gsap.matchMedia()
    media.add('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)', () => bindParallax(area))
    media.add('(prefers-reduced-motion:no-preference)', () => {
      const sequence = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: area, start: 'top top', end: 'bottom top', scrub: .8 },
      })
      sequence.to('.hs-sitter-travel', { scale: .86, xPercent: -12, duration: 1 }, 0)
        .to('.hs-tracking', { scaleX: 1.045, duration: 1 }, 0)
        .to('.hs-scene', { clipPath: 'polygon(0 0, 100% 0, 100% 42%, 0 27%)', duration: .55, ease: 'power2.in' }, .45)
    }, area)
    const observer = new IntersectionObserver(([entry]) => {
      area.classList.toggle('hs-asleep', !entry.isIntersecting)
    })
    observer.observe(area)
    return () => { media.revert(); observer.disconnect() }
  }, [])
  return (
    <section id="top" className="hero-stage" ref={cover} aria-labelledby="cover-name">
      <div className="hs-scene">
        <div className="hs-air" aria-hidden="true">
          <div className="hs-light" /><div className="hs-floor"><div /></div>
          <FieldDust paused={covered} />
        </div>
        <figure className="hs-figure">
          <div className="hs-sitter-travel"><div className="hs-sitter-depth"><div className="hs-breath">
            <img className="cover-photo" src="/profile/vinay-portrait-cutout.png" width="1254" height="1254"
              alt="Palagummi Sri Sai Vinay wearing sunglasses" fetchpriority="high" />
          </div></div></div>
          <figcaption className="hs-figure-label"><span>FIG. 01</span><i />Vinay Palagummi</figcaption>
        </figure>
        <div className="hs-copy">
          <div className="cover-edition"><span className="short-rule" />Developer portfolio <span>/</span> 2026</div>
          <h1 id="cover-name" aria-label="Palagummi Sri Sai Vinay">
            <NameLine text="PALAGUMMI" />
            <NameLine text="SRI SAI VINAY" serif />
          </h1>
          <div className="cover-intro">
            <p>Full-Stack Developer / Python Developer</p>
            <span>B.Tech in Artificial Intelligence &amp; Machine Learning · BVCITS</span>
          </div>
          <div className="cover-actions">
            <a href="#projects" className="about-cta">Explore my projects <Arrow diagonal /></a>
          </div>
        </div>
        <div className="cover-end">
          <a className="scroll-cue" href="#about"><span className="scroll-icon">↓</span> Scroll to explore</a>
          <div className="folio-progress" aria-hidden="true"><b/><i/><i/><i/><i/></div>
          <LocalTime />
        </div>
      </div>
    </section>
  )
}
