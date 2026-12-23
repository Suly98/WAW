import { CLIENT_LOGOS, MEDIA, PROBLEM, SOLUTIONS } from '../data.js';
import { Art, Heading, Icon } from './ui.jsx';

export const ClientLogos = () => (
  <section className="clients shell" aria-label="Trusted by">
    <p className="muted">Trusted by teams who run on agents</p>
    <div className="marquee" data-loop>
      <div className="marquee-track">
        {[0, 1].map((copy) => (
          <div className="marquee-group" key={copy} aria-hidden={copy ? true : undefined}>
            {CLIENT_LOGOS.map((src, i) => <Art key={src} src={src} alt={copy ? '' : `Client logo ${i + 1}`} />)}
          </div>
        ))}
      </div>
    </div>
  </section>
);

export function Problem() {
  const words = PROBLEM.split(' ');
  return (
    <section className="section shell problem" id="problem" aria-labelledby="problem-title">
      <h2 className="tag" id="problem-title">The problem</h2>
      <p data-scroll-lit style={{ '--n': words.length }} aria-label={PROBLEM}>
        {words.map((w, i) => <span key={i} aria-hidden="true" style={{ '--i': i }}>{w} </span>)}
      </p>
    </section>
  );
}

const VISUALS = {
  route: <><i className="chip-icon center"><Icon name="layers" size={30} /></i><svg viewBox="0 0 340 230" aria-hidden="true"><path className="wire" d="M170 115H60V50M170 115H280V50M170 115H60V180M170 115H280V180" /><path className="wire live" pathLength="100" d="M60 50V115H280V180" /></svg>{['tl', 'tr', 'bl', 'br'].map((p, i) => <i key={p} className={`chip-icon ${p}`}><Icon name={['bolt', 'pulse', 'chart', 'key'][i]} /></i>)}</>,
  trace: <div className="trace">{[['trigger', 0, 22], ['plan', 18, 14], ['action', 30, 52], ['review', 78, 22]].map(([n, x, w]) => <div key={n}><span>{n}</span><i style={{ '--x0': `${x}%`, '--w': `${w}%` }} /></div>)}</div>,
  guard: <><i className="guard-rings" /><i className="chip-icon center large"><Icon name="shield" size={40} /></i><span className="float-pill a"><Icon name="check" size={14} />Approval on</span><span className="float-pill b"><Icon name="check" size={14} />Limit set</span></>,
};

export const Solution = () => (
  <section className="section shell" id="solution" aria-labelledby="solution-title">
    <Heading id="solution-title" tag="The solution" title="One home for every agent and workflow" text="Everything you need to put AI to work, without building the plumbing first." />
    <div className="grid grid-3">
      {SOLUTIONS.map((s) => (
        <article className="solution-card reveal" key={s.title} data-spotlight>
          <div className="solution-visual" aria-hidden="true" data-loop><Art className="texture" src={MEDIA.solutionTexture} />{VISUALS[s.visual]}</div>
          <div className="feature-copy"><h3>{s.title}</h3><p>{s.text}</p></div>
        </article>
      ))}
    </div>
  </section>
);
