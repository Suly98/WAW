import { useRef, useState } from 'react';
import { INTEGRATIONS, MEDIA, METRICS, REVIEWS } from '../data.js';
import { prefersReduced } from '../lib/controllers.js';
import { Art, Heading, Icon } from './ui.jsx';

const Review = ({ r, copy }) => (
  <figure className={`review${copy ? ' copy' : ''}`} aria-hidden={copy || undefined}>
    <blockquote>{r.text}</blockquote>
    <figcaption><Art src={r.src} alt={copy ? '' : r.alt} width="28" height="28" loading="lazy" /><span>{r.who}<small>{r.at}</small></span></figcaption>
  </figure>
);
const COLUMNS = [REVIEWS.slice(0, 4), REVIEWS.slice(4, 7), REVIEWS.slice(7)];

export function Results() {
  const [paused, setPaused] = useState(false);
  const rail = useRef(null);
  const move = (dir) => rail.current.scrollBy({ left: dir * (rail.current.querySelector('.review').offsetWidth + 16), behavior: prefersReduced() ? 'instant' : 'smooth' });
  return (
    <section className="section shell" id="results" aria-labelledby="results-title">
      <Heading id="results-title" tag="Results" title="What teams say after the switch" />
      <div className="review-wall reveal" ref={rail} data-loop data-paused={paused || undefined} tabIndex={0} role="region" aria-label="Customer quotes">
        {COLUMNS.map((column, i) => (
          <div className="review-column" key={i} style={{ '--duration': `${column.length * 22}s` }}>
            {column.map((r) => <Review key={r.src} r={r} />)}
            {[1, 2, 3].flatMap((n) => column.map((r) => <Review key={r.src + n} r={r} copy />))}
          </div>
        ))}
      </div>
      <div className="review-controls">
        <button type="button" className="icon-button pause" aria-label={paused ? 'Resume quotes' : 'Pause quotes'} onClick={() => setPaused(!paused)}><Icon name={paused ? 'play' : 'pause'} size={18} /></button>
        <button type="button" className="icon-button step-control" aria-label="Previous quote" onClick={() => move(-1)}><Icon name="left" /></button>
        <button type="button" className="icon-button step-control" aria-label="Next quote" onClick={() => move(1)}><Icon name="right" /></button>
      </div>
    </section>
  );
}

export const Metrics = () => (
  <section className="shell metrics" aria-label="Span in numbers">
    {METRICS.map((m) => {
      const final = m.value.toFixed(m.decimals || 0) + m.suffix;
      return <div className="reveal" key={m.label}><strong><span className="sr-only">{final}</span><span aria-hidden="true" data-count={m.value} data-decimals={m.decimals} data-suffix={m.suffix}>{final}</span></strong><p>{m.label}</p></div>;
    })}
  </section>
);

const Ring = ({ icons, inner }) => (
  <div className={`orbit-ring${inner ? ' inner' : ''}`}>
    {icons.map((src, i) => <span className="orbit-arm" key={src} style={{ '--a': `${i * 120 + (inner ? 60 : 0)}deg` }}><span className="orbit-icon"><Art src={src} alt="" /></span></span>)}
  </div>
);
export const Integrations = () => (
  <section className="section integrations" id="integrations" aria-labelledby="integrations-title">
    <div className="shell">
      <Heading id="integrations-title" tag="Integrations" title="Fits the tools you already use" text="Connect your stack and let agents work where your team already does." />
      <div className="integration-orbit" data-loop role="img" aria-label="Six integrations circling the Span logo">
        <Art className="planet" src={MEDIA.planet} loading="lazy" />
        <Ring icons={INTEGRATIONS.outer} /><Ring icons={INTEGRATIONS.inner} inner />
        <span className="orbit-center"><Art src={MEDIA.integrationCenter} /></span>
      </div>
    </div>
  </section>
);
