import React, { useState } from 'react'
import './style.css'
import './cinema.css'
import Header from './components/Header'
import Hero from './sections/Hero'
import About from './sections/About'
import Work from './sections/Work'
import Skills from './sections/Skills'
import Contact from './sections/Contact'
import Motion from './components/Motion'
import Resume from './sections/Resume'
import CaseStudy from './sections/CaseStudy'
import './edition.css'
import './chrome.css'

export default function Portfolio() {
  const [overlay, setOverlay] = useState(null)
  return (
    <>
      <a className="skip" href="#projects">Skip to projects</a>
      <Header />
      <main>
        <Hero covered={Boolean(overlay)} />
        <About />
        <Work covered={Boolean(overlay)} onStudy={(project, origin, artIndex) => setOverlay({ type: 'study', project, origin, artIndex })} />
        <Skills />
        <Resume />
        <Contact />
      </main>
      {overlay?.type === 'study' && <CaseStudy key={overlay.project.slug} project={overlay.project} origin={overlay.origin} artIndex={overlay.artIndex}
        onNext={project => setOverlay({ ...overlay, project, origin: null, artIndex: 0 })}
        onClose={() => setOverlay(null)} />}
      <Motion />
    </>
  )
}

