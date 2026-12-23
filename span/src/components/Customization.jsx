import { useEffect, useRef, useState } from 'react';
import { BACKGROUNDS, MEDIA, STAT_STYLES } from '../data.js';
import { Art, Icon, Modal } from './ui.jsx';

// CSS fades this out by itself, so it can never stay over the page.
export const Loader = () => (
  <div className="intro-loader" aria-hidden="true"><Art src={MEDIA.logo} height="36" /><span /></div>
);

const KEY = 'span-intro-seen';
export function IntroDialog({ onCustomize }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(KEY) === '1'; } catch { /* storage blocked: show it once per load */ }
    if (seen) return undefined;
    const timer = setTimeout(() => setOpen(true), 1900);
    return () => clearTimeout(timer);
  }, []);
  const dismiss = () => {
    setOpen(false);
    try { sessionStorage.setItem(KEY, '1'); } catch { /* nothing to remember */ }
  };
  return (
    <Modal open={open} onClose={dismiss} className="intro-dialog" label="Customize this page">
      <div className="intro-art" aria-hidden="true">{BACKGROUNDS.map((b) => <i key={b.id} className={`swatch bg-${b.id}`} />)}</div>
      <h2>Make the hero yours</h2>
      <p>Pick a background and a style for the figures. The page updates as you choose.</p>
      <div className="row">
        <button type="button" className="button" onClick={() => { dismiss(); onCustomize(); }}>Customize</button>
        <button type="button" className="button secondary" onClick={dismiss}>Not now</button>
      </div>
    </Modal>
  );
}

function Picker({ title, name, options, value, onPick, onPreview }) {
  return (
    <fieldset className="variant-picker">
      <legend>{title}</legend>
      <div className="variant-options">
        {options.map((o) => (
          <button key={o.id} type="button" className="variant-option" aria-pressed={value === o.id} onClick={() => onPick(o.id)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onPreview({ [name]: o.id })} onPointerLeave={() => onPreview({})}>
            <i className={`swatch ${name === 'background' ? 'bg' : 'stat'}-${o.id}`} aria-hidden="true" />{o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Customizer({ open, look, onOpen, onClose, onChange, onPreview }) {
  const panel = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    scrollTo({ top: 0 });
    panel.current.querySelector('button').focus({ preventScroll: true });
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, [open, onClose]);
  return (
    <>
      <button type="button" className="customization-trigger" aria-expanded={open} aria-controls="customizer" onClick={open ? onClose : onOpen}><Icon name="sliders" size={16} />Customize</button>
      <div className="customization-panel" id="customizer" role="group" aria-label="Customize the hero" hidden={!open} ref={panel}>
        <button type="button" className="icon-button" aria-label="Close customizer" onClick={onClose}><Icon name="close" size={18} /></button>
        <Picker title="Background" name="background" options={BACKGROUNDS} value={look.background} onPreview={onPreview} onPick={(id) => onChange({ ...look, background: id })} />
        <Picker title="Figures" name="stats" options={STAT_STYLES} value={look.stats} onPreview={onPreview} onPick={(id) => onChange({ ...look, stats: id })} />
      </div>
    </>
  );
}
