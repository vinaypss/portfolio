import React, { useId, useState } from 'react'
import './profile-sections.css'

const skills = [
  { name: 'Python', note: 'I use Python to connect data, models and the applications that use them.', link: 'https://github.com/vinaypss/Satquery-AI', label: 'Explore SatQuery AI' },
  { name: 'Full-stack', note: 'I work across the interface and backend, from React views to Python services.', link: 'https://github.com/vinaypss', label: 'Explore my GitHub' },
  {
    name: 'C programming',
    note: 'I use C to work through program flow, input handling and data structures. Building our ATM simulation gave those fundamentals a practical use.',
    link: 'https://www.sololearn.com/certificates/CC-VR5D6JXG',
    label: 'Sololearn certificate',
  },
  {
    name: 'Problem solving',
    note: 'I break a problem into smaller cases, test my assumptions and look for a simpler solution. I’ve practiced those skills through HackerRank’s basic and intermediate assessments.',
    link: 'https://www.hackerrank.com/certificates/57008a7abd34',
    label: 'HackerRank certificate',
  },
  {
    name: 'AI / ML',
    note: 'My B.Tech focuses on artificial intelligence and machine learning. I’m exploring how models can interpret images, answer questions and support clearer decisions.',
    link: 'https://github.com/vinaypss/Satquery-AI',
    label: 'SatQuery AI repository',
  },
  {
    name: 'Git',
    note: 'I use Git and GitHub to track the changes I make while learning and to share work with collaborators.',
    link: 'https://github.com/vinaypss',
    label: 'GitHub profile',
  },
]

export default function Skills() {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const current = skills[active]
  const detailsId = useId()

  return (
    <section id="skills" className="profile-skills" aria-labelledby="profile-skills-title">
      <div className="profile-shell">
        <span className="profile-eyebrow"><i aria-hidden="true" /> Skills &amp; tech</span>
        <div className="profile-skills-head">
          <h2 id="profile-skills-title" className="profile-title" data-reveal>My <em>toolkit.</em></h2>
          <button type="button" className="profile-motion-toggle" data-magnetic
            aria-label={paused ? 'Play skills marquee' : 'Pause skills marquee'}
            onClick={() => setPaused(value => !value)}>
            <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span>
          </button>
        </div>
      </div>
      <div className="profile-marquee" aria-hidden="true">
        <div className="profile-marquee-track" style={{ animationPlayState: paused ? 'paused' : 'running' }}>
          {[0, 1].map(copy => (
            <div className="profile-marquee-group" key={copy}>
              {skills.map(skill => <span key={skill.name}>{skill.name}<i>✳</i></span>)}
            </div>
          ))}
        </div>
      </div>
      <div className="profile-shell profile-skill-details">
        <div className="profile-skill-picker" aria-label="Explore skills" role="group">
          {skills.map((skill, index) => (
            <button type="button" key={skill.name} aria-pressed={index === active}
              aria-controls={detailsId} onClick={() => setActive(index)}>
              {skill.name}
            </button>
          ))}
        </div>
        <div id={detailsId} className="profile-skill-note" aria-live="polite">
          <p key={current.name}>{current.note}</p>
          <a href={current.link} className="profile-text-link" target="_blank" rel="noreferrer">
            {current.label} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </section>
  )
}
