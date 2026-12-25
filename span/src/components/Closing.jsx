import { useState } from 'react';
import { DEMO, FAQS, FOOTER, MEDIA } from '../data.js';
import { Art, Heading, Icon, SmartLink } from './ui.jsx';

function ContactCard() {
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const next = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.value.trim())) next.email = 'Enter an email address, like you@company.com.';
    if (form.message.value.trim().length < 10) next.message = 'Write at least 10 characters.';
    setErrors(next);
    setDone(!Object.keys(next).length);
    if (next.email) form.email.focus();
    else if (next.message) form.message.focus();
  };
  return (
    <form className="contact-card" id="contact" noValidate onSubmit={submit} onChange={() => setDone(false)}>
      <h3>Still have a question?</h3>
      <p className="muted">Tell us what slows your team down and we will suggest a first workflow.</p>
      <label htmlFor="email">Work email</label>
      <input id="email" name="email" type="email" autoComplete="email" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} />
      {errors.email && <p className="field-error" id="email-error">{errors.email}</p>}
      <label htmlFor="message">Question</label>
      <textarea id="message" name="message" rows="3" aria-invalid={!!errors.message} aria-describedby={errors.message ? 'message-error' : undefined} />
      {errors.message && <p className="field-error" id="message-error">{errors.message}</p>}
      <button className="button">Check message</button>
      <p className="form-note" role="status">{done ? 'Looks good. This is a preview, so nothing was sent.' : 'Preview form: it checks your message but does not send it.'}</p>
    </form>
  );
}

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="section shell" id="faq" aria-labelledby="faq-title">
      <Heading id="faq-title" tag="FAQ" title="Questions, answered" />
      <div className="faq-grid">
        <ContactCard />
        <div className="accordion">
          {FAQS.map((f, i) => (
            <div className="accordion-item" key={f.q}>
              <h3><button type="button" className="accordion-trigger" id={`faq-${i}`} aria-expanded={open === i} aria-controls={`faq-panel-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>{f.q}<Icon name="plus" /></button></h3>
              <div className="accordion-panel" id={`faq-panel-${i}`} role="region" aria-labelledby={`faq-${i}`} hidden={open !== i}>{f.a}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export const FinalCta = ({ onWatch }) => (
  <section className="final-cta" id="start" aria-labelledby="cta-title">
    <div className="cta-art" aria-hidden="true"><Art className="cta-gradient" src={MEDIA.ctaGradient} loading="lazy" /><Art className="cta-lines" src={MEDIA.ctaLines} loading="lazy" /></div>
    <div className="shell reveal">
      <h2 id="cta-title">Give your team its time back</h2>
      <p className="muted">Start with one workflow. Add the rest when you are ready.</p>
      <div className="hero-actions"><a className="button" href="#contact" data-magnetic>Get started</a><button type="button" className="button secondary" onClick={onWatch}>Watch demo</button></div>
    </div>
  </section>
);

export const Footer = () => (
  <footer className="site-footer">
    <div className="shell">
      <div className="footer-brand">
        <a href="#top" aria-label="Span, back to top"><Art src={MEDIA.logoWide} width="512" height="183" loading="lazy" /></a>
        <p className="muted">The infrastructure layer for AI agents.</p>
        <a className="icon-button" href={DEMO.url} target="_blank" rel="noreferrer" aria-label="Span demo on YouTube"><Icon name="play" size={18} /></a>
      </div>
      {FOOTER.map((c) => <nav key={c.title} aria-label={c.title}><h2>{c.title}</h2><ul>{c.links.map((l) => <li key={l.label}><SmartLink link={l} /></li>)}</ul></nav>)}
    </div>
    <div className="shell footer-base"><p>© 2026 Span</p><p>Quotes and figures on this page are sample content.</p></div>
  </footer>
);
