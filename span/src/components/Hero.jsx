import { useEffect, useRef } from 'react';
import { HERO, MEDIA } from '../data.js';
import { mountHeroCanvas } from '../lib/controllers.js';
import { Art, Icon } from './ui.jsx';

export default function Hero({ look, onWatch }) {
  const canvas = useRef(null);
  const scene = useRef(look.background);
  scene.current = look.background;
  useEffect(() => mountHeroCanvas(canvas.current, () => scene.current), []);

  return (
    <section className="hero" id="top" data-variant={look.background} aria-labelledby="hero-title">
      <div className="hero-backdrop" aria-hidden="true">
        <Art className="hero-gradient" src={MEDIA.heroGradient} />
        <Art className="hero-lines" src={MEDIA.heroLines} />
        <canvas ref={canvas} />
      </div>
      <div className="hero-copy">
        <a className="release-pill" href="#features"><span>New</span>Human handoff<Icon name="right" size={14} /></a>
        <h1 id="hero-title" aria-label={HERO.title}>
          {HERO.title.split(' ').map((word, i) => <span key={i} aria-hidden="true"><i style={{ '--i': i }}>{word}</i>{' '}</span>)}
        </h1>
        <p>{HERO.text}</p>
        <div className="hero-actions">
          <a className="button" href="#contact" data-magnetic>Get started</a>
          <button type="button" className="button secondary" onClick={onWatch}><Icon name="play" size={16} />Watch demo</button>
        </div>
        <dl className="hero-stats" data-variant={look.stats}>
          {HERO.stats.map((s) => <div key={s.label}><dt><Icon name={s.icon} size={16} /><span>{s.label}</span></dt><dd>{s.value}</dd></div>)}
        </dl>
      </div>
      <div className="hero-dashboard">
        <Art className="hero-lower" src={MEDIA.heroLower} />
        <div className="dashboard-frame" data-spotlight data-tilt>
          <Art src={MEDIA.dashboard} alt="Span dashboard with pipeline figures, active agents, recent activity and an AI assistant" width="1581" height="995" fetchPriority="high" />
        </div>
        <Art className="hero-highlight" src={MEDIA.heroHighlight} />
      </div>
    </section>
  );
}
