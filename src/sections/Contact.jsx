import React, {useEffect, useRef, useState} from 'react'
import './profile-sections.css'

const email = 'vinaypalagummi@gmail.com'
const compose = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + email + '&su=Hello%20Vinay'

export default function Contact() {
  const [copyLabel, setCopyLabel] = useState('Copy email')
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email)
      setCopyLabel('Copied')
    } catch {
      setCopyLabel('Copy unavailable')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopyLabel('Copy email'), 2000)
  }
  return (
    <footer className="profile-contact" id="contact" aria-labelledby="profile-contact-title">
      <div className="profile-shell">
        <span className="profile-eyebrow"><i aria-hidden="true" /> Contact</span>
        <div className="profile-contact-intro">
          <h2 id="profile-contact-title"><a className="talk-display" href={compose} target="_blank" rel="noopener noreferrer" data-magnetic>LET’S TALK<span aria-hidden="true">↗</span></a></h2>
          <p>I’d love to hear about AI/ML and full-stack roles, or a project we could build together.</p>
        </div>
        <a data-magnetic className="profile-email" href={compose} target="_blank" rel="noopener noreferrer" aria-label="Compose an email to Vinay in Gmail">
          <span>vinaypalagummi<wbr />@gmail.com</span><b aria-hidden="true">↗</b>
        </a>
        <button type="button" className="contact-copy" data-magnetic onClick={copyEmail} aria-live="polite">{copyLabel}</button>
        <div className="profile-contact-bottom">
          <nav aria-label="Professional profiles and résumé">
            <a data-magnetic href="https://github.com/vinaypss" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>
            <a data-magnetic href="https://www.linkedin.com/in/vinay-palagummi-a43b2734b/" target="_blank" rel="noopener noreferrer">LinkedIn <span aria-hidden="true">↗</span></a>
            <a href="tel:+918886279789">+91 88862 79789</a>
            <a href="https://wa.me/918886279789" target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>
            <a href="/resume.pdf" download>Résumé ↓</a>
          </nav>
          <a className="profile-to-top" href="#top" data-magnetic>Back to top <span aria-hidden="true">↑</span></a>
        </div>
      </div>
    </footer>
  )
}
