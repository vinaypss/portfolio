import React, { useEffect, useRef } from 'react'
import './profile-sections.css'

export default function About() {
  const portrait = useRef(null)

  useEffect(() => {
    const frame = portrait.current
    if (!('IntersectionObserver' in window)) return

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        frame.classList.add('is-in-view')
        observer.disconnect()
      }
    }, { threshold: 0.12 })

    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  return (
    <section className="profile-about" id="about" aria-labelledby="profile-about-title">
      <div className="profile-shell">
        <span className="profile-eyebrow"><i aria-hidden="true" /> About</span>
        <div className="profile-about-layout">
          <div className="profile-about-copy">
            <h2 id="profile-about-title" className="profile-title" data-reveal>
              Hi, I’m <em>Vinay.</em>
            </h2>
            <p className="profile-introduction">
              I’m a full-stack and Python developer studying AI and machine learning at BVCITS.
              I like building tools that help people make sense of unfamiliar information.
            </p>
            <p className="profile-story">
              In JobShield AI, that means showing a job seeker which parts of a listing deserve a closer look.
              For SatQuery AI, my hackathon team took a different kind of question — what can you learn from
              a satellite image? — and built a workspace that connects each answer to the pixels behind it.
            </p>
            <a className="profile-text-link" href="#projects">
              Explore my projects <span aria-hidden="true">↓</span>
            </a>
          </div>
          <figure className="profile-portrait" ref={portrait}>
            <div className="profile-photo-frame">
              <img src="/profile/vinay.jpeg" loading="lazy" decoding="async"
                width="1600" height="1200" alt="Vinay standing by the sea" />
            </div>
            <figcaption>Palagummi Sri Sai Vinay <span>B.Tech · AI &amp; ML</span></figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
