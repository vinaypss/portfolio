import React, { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

function Scramble({name}) {
  const letters=useRef(null)
  useEffect(()=>{
    const node=letters.current,link=node.closest('a')
    const glyphs='ACDEFGHKMNPRSTUVWXYZ'
    let tween
    const restore=()=>{tween?.kill();node.textContent=name}
    const scramble=()=>{
      if(matchMedia('(prefers-reduced-motion:reduce)').matches)return
      restore()
      const state={t:0}
      tween=gsap.to(state,{t:1,duration:.85,ease:'expo.out',onUpdate:()=>{
        const resolved=Math.floor(state.t*name.length)
        node.textContent=name.slice(0,resolved)+Array.from(name.slice(resolved),(_,i)=>glyphs[(i*7+Math.floor(state.t*48))%glyphs.length]).join('')
      },onComplete:restore})
    }
    link.addEventListener('pointerenter',scramble);link.addEventListener('pointerleave',restore)
    link.addEventListener('focus',scramble);link.addEventListener('blur',restore)
    return ()=>{restore();link.removeEventListener('pointerenter',scramble);link.removeEventListener('pointerleave',restore);link.removeEventListener('focus',scramble);link.removeEventListener('blur',restore)}
  },[name])
  return <span className="nav-roll" aria-hidden="true"><span>{name}</span><span ref={letters}>{name}</span></span>
}

const links = [['Index', 'top'], ['About', 'about'], ['Projects', 'projects'], ['Skills', 'skills']]

export function Arrow({ diagonal = false }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none">
      <g transform={diagonal ? 'rotate(-45 10 10)' : undefined} stroke="currentColor" strokeWidth="1.5">
        <path d="M3 10h13m-6-6 6 6-6 6" />
      </g>
    </svg>
  )
}

export default function Header() {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('top')
  const menu = useRef(null)
  useEffect(() => {
    const ids = [...links.map(([, id]) => id), 'contact']
    const activeAtCenter = new Map(ids.map(id => [id, false]))
    const priority = ['projects', 'contact', 'skills', 'about', 'top']
    const sections = ids.map(id => document.getElementById(id)).filter(Boolean)
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => activeAtCenter.set(entry.target.id, entry.isIntersecting))
      const current = priority.find(id => activeAtCenter.get(id))
      if (current) setActive(previous => previous === current ? previous : current)
    }, { rootMargin: '-50% 0px -50% 0px', threshold: 0 })
    sections.forEach(section => observer.observe(section))
    function escape(e) {
      if (e.key === 'Escape' && menu.current?.getAttribute('aria-expanded') === 'true') {
        setOpen(false)
        menu.current.focus()
      }
    }
    addEventListener('keydown', escape)
    return () => {
      observer.disconnect()
      removeEventListener('keydown', escape)
    }
  }, [])
  return (
    <header className="masthead">
      <div className="mast-inner">
        <a href="#top" className="brand" aria-label="Vinay Palagummi, home" onClick={() => setOpen(false)}>
          <img src="/mark.svg" width="35" height="35" alt="" />
          <span>Vinay Palagummi<span className="brand-dot">.</span></span>
        </a>
        <nav id="site-nav" aria-label="Main" className={open ? 'main-nav is-open' : 'main-nav'}>
          {links.map(([name, id]) => <a key={id} href={'#' + id} aria-label={name} aria-current={active === id ? 'location' : undefined} onClick={() => setOpen(false)}><Scramble name={name}/></a>)}
        </nav>
        <a className="talk" href="#contact" data-magnetic onClick={() => setOpen(false)}>Let’s talk <Arrow diagonal /></a>
        <button className="menu-switch" ref={menu} aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      </div>
    </header>
  )
}
