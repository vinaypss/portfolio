import React, { useLayoutEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import 'lenis/dist/lenis.css'

gsap.registerPlugin(ScrollTrigger, SplitText)

const reduce = '(prefers-reduced-motion: reduce)'
const destinations = ['#top', '#about', '#projects', '#skills', '#contact']

export default function Motion() {
  const curtain = useRef(null)
  const loader = useRef(null)
  const counter = useRef(null)
  const [intro, setIntro] = useState(() => !matchMedia(reduce).matches && !sessionStorage.getItem('vinay-intro'))
  const [ready, setReady] = useState(!intro)

  useLayoutEffect(() => {
    if (!intro) return
    const progress = { value: 0 }
    document.querySelector('main').inert = true
    document.querySelector('.masthead').inert = true
    const skip = () => { sessionStorage.setItem('vinay-intro','1'); setReady(true); setIntro(false) }
    const escape = e => { if (e.key === 'Escape') skip() }
    document.addEventListener('keydown', escape)
    const seq = gsap.timeline({ onComplete: () => {
      sessionStorage.setItem('vinay-intro', '1')
      setIntro(false)
    } })
    seq.to(progress, { value: 100, duration: 1.25, ease: 'power4.inOut',
        onUpdate: () => { counter.current.textContent = Math.round(progress.value).toString().padStart(3, '0') }
      }, 0)
      .call(()=>setReady(true))
      .to('.intro-copy, .opening-count, .intro-skip', { opacity: 0, duration: .8, ease:'expo.out' },1.25)
      .to('.intro-half', { xPercent: i => i ? 101 : -101, duration: 1.05, ease: 'power4.inOut' },1.25)
    const preference=matchMedia(reduce)
    preference.addEventListener('change',skip)
    return () => { seq.kill(); document.removeEventListener('keydown', escape);preference.removeEventListener('change',skip);document.querySelector('main')?.removeAttribute('inert');document.querySelector('.masthead')?.removeAttribute('inert') }
  }, [intro])

  useLayoutEffect(() => {
    if (!ready) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const lenis = new Lenis({ duration: 1, smoothWheel: true })
      const flash=()=>{
        const film=document.querySelector('.film-layer')
        film?.animate([{boxShadow:'inset 4px 0 0 #b5624066,inset -4px 0 0 #bcc4aa55'},{boxShadow:'inset 0 0 0 transparent'}],{duration:120})
        document.querySelectorAll('.hs-copy h1,section h2,footer h2').forEach(title=>{
          title.animate([{textShadow:'2px 0 #e4572e99,-2px 0 #b0bb9e88'},{textShadow:'0 0 transparent'}],{duration:120})
        })
      }
      let marquee
      const getMarquee=()=>document.querySelector('.profile-marquee-track')?.getAnimations()[0]
      window.portfolioLenis = lenis
      const tick = seconds => lenis.raf(seconds * 1000)
      lenis.on('scroll', state => {
        ScrollTrigger.update()
        document.documentElement.style.setProperty('--reading', state.progress)
        marquee ||= getMarquee()
        if (marquee) marquee.playbackRate = 1 + Math.min(3, Math.abs(state.velocity) / 18)
      })
      gsap.ticker.add(tick)

      gsap.fromTo('.cover-photo', {scale:1.08,opacity:0,y:16}, {scale:1,opacity:1,y:0,duration:1.4,ease:'expo.out'})
      gsap.from('.name-letter', {yPercent:115,duration:1,stagger:.04,ease:'power4.out'})
      gsap.from('.mast-inner, .cover-intro, .cover-actions, .cover-edition, .hs-figure-label', {
        delay: .48, y: 14, opacity: 0, duration: .85, stagger: .04, ease: 'expo.out',
      })
      const splits = []
      for (const el of document.querySelectorAll('main h2, [data-reveal]')) {
        if ((el.id==='profile-skills-title' && document.querySelector('.explorer-route')) || el.closest('#projects') || el.parentElement.closest('[data-reveal]')) continue
        const trigger = { trigger: el, start: 'top 94%', once: true }
        if (el.tagName === 'H2' && !el.querySelector('a,button')) {
          const split = SplitText.create(el, { type: 'lines', mask: 'lines', autoSplit: false, aria: 'auto' })
          splits.push(split)
          gsap.from(split.lines, { yPercent: 108, stagger: .065, duration: .95, ease: 'power4.out', scrollTrigger: trigger })
        } else {
          gsap.from(el, { clipPath: 'inset(0 0 100% 0)', y: 16, duration: .95, ease: 'power4.out', scrollTrigger: trigger })
        }
      }

      // The sheet travels with the section boundary and retracts as it enters view.
      for (const selector of ['#about', '#projects', '#skills', '#resume', '#contact']) {
        const section = document.querySelector(selector)
        if (!section || (['#projects','#skills'].includes(selector) && document.querySelector('.explorer-route'))) continue
        const sheet = document.createElement('div')
        sheet.className = 'section-sheet'
        sheet.setAttribute('aria-hidden', 'true')
        section.prepend(sheet)
        gsap.fromTo(sheet, { clipPath: 'inset(0% 0 0 0)' }, {
          clipPath: 'inset(100% 0 0 0)', ease: 'power2.inOut',
          scrollTrigger: { trigger: section, start: 'top bottom', end: 'top 56%', scrub: true, onEnter:flash,onEnterBack:flash },
        })
      }

      let transition
      const onAnchor = e => {
        const link = e.target.closest('a[href^="#"]')
        if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !destinations.includes(link.hash)) return
        const target = document.querySelector(link.hash)
        if (!target) return
        e.preventDefault()
        transition?.kill()
        const back = link.hash === '#top'
        const navSheet = curtain.current
        const explorerRect = document.querySelector('#projects')?.getBoundingClientRect()
        const fromExplorer = explorerRect && explorerRect.top < innerHeight * .7 && explorerRect.bottom > 0
        // Projects owns its own scene entrance, while Contact has no need for
        // the generic cover sheet. When leaving Projects for a neighbour,
        // keep visible content beneath the section-owned handoff as well.
        if (link.hash === '#projects' || link.hash === '#contact' || (back && link.matches('.profile-to-top')) ||
          (fromExplorer && ['#top','#about','#skills'].includes(link.hash))) {
          gsap.set(navSheet, {visibility:'hidden'})
          gsap.set(navSheet, {scaleY:0})
          target.setAttribute('tabindex', '-1')
          document.documentElement.classList.remove('contact-return')
          lenis.scrollTo(back ? 0 : target, {
            duration: back ? 1.4 : 1,
            easing: gsap.parseEase('expo.out'),
            force: true,
            offset: link.hash === '#projects' ? 0 : -66,
            onComplete: () => {
              document.documentElement.classList.remove('contact-return')
              history.replaceState(null, '', link.hash)
              target.focus({preventScroll:true})
            },
          })
          return
        }
        document.documentElement.classList.remove('contact-return')
        transition = gsap.timeline({ onComplete: () => {
          navSheet.style.visibility = 'hidden'
          target.focus({ preventScroll: true })
        } })
        target.setAttribute('tabindex', '-1')
        gsap.set(navSheet, { visibility: 'visible', scaleY: 0, transformOrigin: back ? 'top' : 'bottom' })
        transition.to(navSheet, { scaleY: 1, duration: .8, ease: 'power4.inOut' })
          .call(() => {
            const pin=ScrollTrigger.getAll().find(st=>st.pin===target)
            lenis.scrollTo(back ? 0 : pin ? pin.start : target, { immediate: true, force: true, offset: link.hash === '#projects' ? 0 : -66 })
            flash()
            history.replaceState(null, '', link.hash)
            gsap.set(navSheet, { transformOrigin: back ? 'bottom' : 'top' })
          })
          .to(navSheet, { scaleY: 0, duration: .8, ease: 'power4.inOut' })
      }
      document.addEventListener('click', onAnchor)
      let active = true
      document.fonts.ready.then(() => { if (active) ScrollTrigger.refresh() })
      return () => {
        active = false
        document.documentElement.classList.remove('contact-return')
        transition?.kill()
        document.removeEventListener('click', onAnchor)
        gsap.ticker.remove(tick)
        lenis.destroy()
        delete window.portfolioLenis
        splits.forEach(split => split.revert())
        document.querySelectorAll('.section-sheet').forEach(sheet => sheet.remove())
        curtain.current.style.visibility = 'hidden'
      }
    })
    return () => media.revert()
  }, [ready])

  return <>
    {intro && <div ref={loader} className="opening-sheet" role="dialog" aria-label="Portfolio introduction">
      <div className="intro-half"/><div className="intro-half"/>
      <button autoFocus className="intro-skip" onClick={() => {sessionStorage.setItem('vinay-intro','1');setReady(true);setIntro(false)}}>Skip intro ↗</button>
      <div className="intro-copy"><img src="/mark.svg" alt="" width="50" height="50"/></div>
      <span className="opening-count" ref={counter}>000</span>
    </div>}
    <div className="travel-sheet" ref={curtain} aria-hidden="true"><img alt="" src="/mark.svg" /></div>
    <div className="film-layer" aria-hidden="true"/><div className="reading-line" aria-hidden="true"/>
  </>
}
