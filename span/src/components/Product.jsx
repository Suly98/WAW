import { useEffect, useRef, useState } from 'react';
import { DEMO, MEDIA, STEPS } from '../data.js';
import { prefersReduced } from '../lib/controllers.js';
import { Art, Heading, Icon, Modal } from './ui.jsx';

const PROVIDERS = ['CRM', 'Shared inbox', 'Help desk'];
const GOALS = { Leads: [94, 41, 58], Tickets: [36, 96, 52], Reports: [48, 39, 92] };

function ConnectDemo() {
  const [on, setOn] = useState([true, true, false]);
  return <div className="demo"><h4>Your tools</h4>{PROVIDERS.map((p, i) => (
    <button key={p} type="button" role="switch" aria-checked={on[i]} className="demo-row" onClick={() => setOn(on.map((v, k) => (k === i ? !v : v)))}><Icon name={['chart', 'bell', 'shield'][i]} size={18} /><span>{p}</span><small>{on[i] ? 'Connected' : 'Off'}</small><i className="switch" /></button>
  ))}</div>;
}
function RulesDemo() {
  const [goal, setGoal] = useState('Leads');
  return <div className="demo"><h4>Kind of work</h4>
    <div className="segmented">{Object.keys(GOALS).map((g) => <button key={g} type="button" aria-pressed={g === goal} onClick={() => setGoal(g)}>{g}</button>)}</div>
    {['Qualifier', 'Support', 'Reporting'].map((m, i) => { const v = GOALS[goal][i], best = v === Math.max(...GOALS[goal]); return <div className={`demo-bar${best ? ' best' : ''}`} key={m}><span>{m}{best && <small>Best match</small>}</span><i style={{ '--w': `${v}%` }} /></div>; })}</div>;
}
function WatchDemo() {
  const [run, setRun] = useState(0);
  return <div className="demo"><h4>Tasks per hour <button type="button" className="icon-button" aria-label="Replay chart" onClick={() => setRun(run + 1)}><Icon name="refresh" size={16} /></button></h4>
    <svg className="demo-chart" key={run} viewBox="0 0 400 170" role="img" aria-label="Sample chart: tasks rise through the day">
      <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#416dff" stopOpacity=".5" /><stop offset="1" stopColor="#416dff" stopOpacity="0" /></linearGradient></defs>
      {[30, 75, 120, 165].map((y) => <path key={y} d={`M0 ${y}H400`} stroke="#ffffff14" />)}
      <path className="area" fill="url(#area)" d="M0 140C40 130 60 95 100 100S160 135 200 95S270 40 310 60S370 40 400 22V170H0Z" />
      <path className="line" pathLength="1" d="M0 140C40 130 60 95 100 100S160 135 200 95S270 40 310 60S370 40 400 22" fill="none" stroke="#91b1ff" strokeWidth="2.5" />
    </svg><p className="demo-note"><i />All agents running</p></div>;
}
const DEMOS = [ConnectDemo, RulesDemo, WatchDemo];

export function HowItWorks() {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(false);
  const box = useRef(null);
  const tabs = useRef([]);

  // Steps advance on their own only while visible, and stop for good at the first touch.
  useEffect(() => {
    if (prefersReduced()) return undefined;
    const seen = new IntersectionObserver(([e]) => { if (!box.current?.dataset.touched) setAuto(e.isIntersecting); }, { threshold: 0.4 });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    if (!auto) return undefined;
    const timer = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), 5000);
    return () => clearTimeout(timer);
  }, [auto, step]);

  const stop = () => { box.current.dataset.touched = '1'; setAuto(false); };
  const onKey = (e) => {
    const n = STEPS.length;
    const next = { ArrowDown: (step + 1) % n, ArrowRight: (step + 1) % n, ArrowUp: (step + n - 1) % n, ArrowLeft: (step + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault(); stop(); setStep(next); tabs.current[next].focus();
  };
  return (
    <section className="section shell" id="how" aria-labelledby="how-title">
      <Heading id="how-title" tag="How it works" title="Live in three steps" text="No long project. Keep your tools and add the agents they were missing." />
      <div className="process reveal" ref={box} onPointerDown={stop} onFocus={stop}>
        <div className="steps" role="tablist" aria-label="Steps" aria-orientation="vertical" onKeyDown={onKey}>
          {STEPS.map((s, i) => (
            <button key={s.title} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`step-${i}`} aria-controls={`step-panel-${i}`} aria-selected={i === step} tabIndex={i === step ? 0 : -1} className={`step${auto ? ' timed' : ''}`} onClick={() => setStep(i)}>
              <b>{i + 1}</b><span><strong>{s.title}</strong><span className="step-text">{s.text}</span></span>
            </button>
          ))}
        </div>
        <div className="step-stage">
          <Art className="steps-blur" src={MEDIA.stepsBlur} />
          {DEMOS.map((Demo, i) => <div key={i} role="tabpanel" id={`step-panel-${i}`} aria-labelledby={`step-${i}`} hidden={i !== step}><Demo /></div>)}
        </div>
      </div>
    </section>
  );
}

export const ProductVideo = ({ onWatch }) => (
  <section className="section shell" id="product" aria-labelledby="product-title">
    <Heading id="product-title" tag="Inside the product" title="See Span in action" text="A short tour of the dashboard, the agents and the work they do." />
    <button type="button" className="video-preview reveal" onClick={onWatch} aria-label="Play the product video">
      <Art src={MEDIA.videoPoster} loading="lazy" width="1692" height="961" />
      <span className="play"><Icon name="play" size={30} /></span>
    </button>
  </section>
);

export const VideoDialog = ({ open, onClose }) => (
  <Modal open={open} onClose={onClose} className="lightbox" label="Product video">
    <div className="lightbox-bar"><a href={DEMO.url} target="_blank" rel="noreferrer">Open on YouTube <Icon name="external" size={14} /></a><button type="button" className="icon-button" aria-label="Close video" onClick={onClose}><Icon name="close" /></button></div>
    {open && <iframe src={`https://www.youtube-nocookie.com/embed/${DEMO.id}?autoplay=1&rel=0`} title="Span product video" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" />}
  </Modal>
);
