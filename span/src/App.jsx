import { useCallback, useEffect, useRef, useState } from 'react';
import { mountEffects } from './lib/controllers.js';
import { LinkContext } from './components/ui.jsx';
import { IntroDialog, Loader, Customizer } from './components/Customization.jsx';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import { ClientLogos, Problem, Solution } from './components/Story.jsx';
import { HowItWorks, ProductVideo, VideoDialog } from './components/Product.jsx';
import Features from './components/Features.jsx';
import { Integrations, Metrics, Results } from './components/Proof.jsx';
import { Faq, FinalCta, Footer } from './components/Closing.jsx';

export default function App() {
  const [look, setLook] = useState({ background: 'horizon', stats: 'glass' });
  const [preview, setPreview] = useState({});
  const [customizing, setCustomizing] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const timer = useRef();

  useEffect(() => mountEffects(), []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const explainMissingPage = useCallback((label) => {
    clearTimeout(timer.current);
    setNotice(`${label} is a separate page and is not part of this preview.`);
    timer.current = setTimeout(() => setNotice(''), 4000);
  }, []);
  const closeCustomizer = useCallback(() => { setCustomizing(false); setPreview({}); }, []);
  const openVideo = () => setVideoOpen(true);

  return (
    <LinkContext.Provider value={explainMissingPage}>
      <a className="skip-link" href="#main">Skip to content</a>
      <Loader />
      <IntroDialog onCustomize={() => setCustomizing(true)} />
      <Header onCustomize={() => setCustomizing(true)} />
      <Customizer open={customizing} look={look} onOpen={() => setCustomizing(true)} onClose={closeCustomizer} onChange={setLook} onPreview={setPreview} />
      <main id="main" tabIndex={-1}>
        <Hero look={{ ...look, ...preview }} onWatch={openVideo} />
        <ClientLogos />
        <Problem />
        <Solution />
        <HowItWorks />
        <ProductVideo onWatch={openVideo} />
        <Features />
        <Results />
        <Metrics />
        <Integrations />
        <Faq />
        <FinalCta onWatch={openVideo} />
      </main>
      <Footer />
      <VideoDialog open={videoOpen} onClose={() => setVideoOpen(false)} />
      <p className={`notice${notice ? ' show' : ''}`} role="status">{notice}</p>
    </LinkContext.Provider>
  );
}
