import { FEATURES, MEDIA } from '../data.js';
import { Art, Heading, Icon } from './ui.jsx';

const Rows = ({ rows }) => <div className="mini-rows">{rows.map(([icon, label, value, tone]) => <div key={label} className={tone}><Icon name={icon} size={16} /><span>{label}</span><b>{value}</b></div>)}</div>;
const VISUALS = {
  routing: <svg viewBox="0 0 360 220"><path className="wire" d="M40 110H130C180 110 180 45 230 45H320M130 110H320M130 110C180 110 180 175 230 175H320" /><path className="wire live" pathLength="100" d="M40 110H130C180 110 180 45 230 45H320" /><circle cx="40" cy="110" r="9" /><circle cx="320" cy="45" r="9" /><circle className="off" cx="320" cy="110" r="7" /><circle className="off" cx="320" cy="175" r="7" /></svg>,
  impact: <div className="bars">{[38, 62, 48, 84, 58, 71, 34].map((h, i) => <i key={i} style={{ '--h': `${h}%`, '--i': i }} />)}</div>,
  handoff: <Rows rows={[['bolt', 'Agent', 'Not sure', 'bad'], ['refresh', 'Teammate', 'Approved', 'good'], ['check', 'Customer', 'Answered', '']]} />,
  memory: <div className="cache"><i /><i /><i /><b><Icon name="bolt" size={30} /></b></div>,
  access: <Rows rows={[['key', 'Read contacts', 'Allowed', 'good'], ['key', 'Send email', 'Ask first', ''], ['key', 'Delete records', 'Blocked', 'bad']]} />,
  alerts: <div className="alert-stack"><span /><span /><div><Icon name="bell" size={20} /><p>Ticket triage is waiting<small>One task needs your approval</small></p></div></div>,
};

export default function Features() {
  return (
    <section className="section shell" id="features" aria-labelledby="features-title">
      <Heading id="features-title" tag="Features" title="Everything your agents need to do real work" text="Six tools that keep automation useful, visible and safe." />
      <div className="grid grid-3">
        {FEATURES.map((f) => (
          <article className="feature-card reveal" key={f.title} data-spotlight>
            <div className="feature-visual" aria-hidden="true" data-loop>{VISUALS[f.visual]}<Art className="feature-highlight" src={MEDIA.featureHighlight} loading="lazy" /></div>
            <div className="feature-copy"><h3>{f.title}</h3><p>{f.text}</p></div>
          </article>
        ))}
      </div>
    </section>
  );
}
