import { createContext, useContext, useEffect, useRef } from 'react';

export const LinkContext = createContext(() => {});

const PATHS = {
  arrow: 'M5 12h14M13 6l6 6-6 6', play: 'M8 5.5v13l11-6.5z', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18', menu: 'M4 8h16M4 16h16',
  pulse: 'M3 12h4l3-8 4 16 3-8h4', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', check: 'M5 12.5l4.5 4.5L19 7.5', key: 'M14.5 9.5a4 4 0 1 1-1.2-2.8M13 12l7 7M17 16l2-2', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6', pause: 'M9 5v14M15 5v14', refresh: 'M20 11a8 8 0 1 0-2.3 6M20 5v6h-6', external: 'M8 6h10v10M18 6L6 18',
};
export const Icon = ({ name, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

// An anchor when the destination exists, otherwise a button that says the page is not in this build.
export function SmartLink({ link, children, ...rest }) {
  const explain = useContext(LinkContext);
  return link.href
    ? <a href={link.href} {...rest}>{children || link.label}</a>
    : <button type="button" {...rest} className={`link-button ${rest.className || ''}`} onClick={() => explain(link.label)}>{children || link.label}</button>;
}

export const Heading = ({ id, title, text, tag }) => (
  <div className="section-heading reveal">
    {tag && <span className="tag">{tag}</span>}
    <h2 id={id}>{title}</h2>
    {text && <p>{text}</p>}
  </div>
);

export const Art = ({ src, alt = '', ...rest }) => <img src={src} alt={alt} decoding="async" draggable="false" {...rest} />;

// Native modal dialog driven by a prop: focus trap and Escape come from the browser.
export function Modal({ open, onClose, className, label, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  const onBackdrop = (e) => {
    if (e.target !== ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) ref.current.close();
  };
  return <dialog ref={ref} className={className} aria-label={label} onCancel={onClose} onClose={onClose} onClick={onBackdrop}>{children}</dialog>;
}
