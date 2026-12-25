import { useEffect, useRef, useState } from 'react';
import { MEDIA, NAV } from '../data.js';
import { Art, Icon, SmartLink } from './ui.jsx';

export default function Header({ onCustomize }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menu = useRef(null);
  const toggle = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(scrollY > 40);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const items = () => [...menu.current.querySelectorAll('button, a[href]')];
    document.body.classList.add('menu-open');
    items()[0].focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); toggle.current.focus(); }
      if (e.key !== 'Tab') return;
      const list = items(), first = list[0], last = list.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    const wide = matchMedia('(min-width: 810px)');
    const onWide = (e) => e.matches && setOpen(false);
    document.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => { document.body.classList.remove('menu-open'); document.removeEventListener('keydown', onKey); wide.removeEventListener('change', onWide); };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <header>
      <div className={`site-nav${scrolled ? ' scrolled' : ''}`}>
        <a className="brand" href="#top" aria-label="Span, back to top"><Art src={MEDIA.logo} height="26" /><span>v2.0</span></a>
        <nav className="nav-capsule desktop-links" aria-label="Main">{NAV.map((l) => <SmartLink key={l.label} link={l} />)}</nav>
        <a className="button small" href="#contact" data-magnetic>Get started</a>
        <button type="button" ref={toggle} className="menu-toggle icon-button" aria-label="Open menu" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(true)}><Icon name="menu" size={22} /></button>
      </div>
      <div className="mobile-menu" id="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu" hidden={!open} ref={menu}>
        <button type="button" className="icon-button menu-close" aria-label="Close menu" onClick={() => { close(); toggle.current.focus(); }}><Icon name="close" size={22} /></button>
        <nav className="menu-links" aria-label="Mobile">{NAV.map((l) => <span key={l.label} onClick={close}><SmartLink link={l} /></span>)}</nav>
        <div className="stack menu-actions">
          <button type="button" className="button secondary" onClick={() => { close(); onCustomize(); }}><Icon name="sliders" size={16} />Customize hero</button>
          <a className="button" href="#contact" onClick={close}>Get started</a>
        </div>
      </div>
    </header>
  );
}
