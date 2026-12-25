// DOM effects that React does not need to know about. Each mount function returns its cleanup.
export const prefersReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountEffects(root = document) {
  const clean = [];
  const all = (selector) => [...root.querySelectorAll(selector)];
  const reduced = prefersReduced();
  const on = (el, event, fn, options) => {
    el.addEventListener(event, fn, options);
    clean.push(() => el.removeEventListener(event, fn, options));
  };

  // Reveal: content is visible by default and only hidden once an observer exists to show it again.
  if (!reduced) {
    const reveal = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      target.removeAttribute('data-pending');
      reveal.unobserve(target);
    }), { threshold: 0.08 });
    all('.reveal').forEach((el) => {
      if (el.getBoundingClientRect().top <= innerHeight) return;
      el.setAttribute('data-pending', '');
      reveal.observe(el);
    });
    document.documentElement.classList.add('js-ready');
    clean.push(() => {
      reveal.disconnect();
      all('[data-pending]').forEach((el) => el.removeAttribute('data-pending'));
      document.documentElement.classList.remove('js-ready');
    });

    // Count-up: the final figure is already in the markup, so it is right even if this never runs.
    const frames = new Set();
    const counter = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      counter.unobserve(target);
      const end = Number(target.dataset.count);
      const digits = Number(target.dataset.decimals || 0);
      const start = performance.now();
      const draw = (now) => {
        const t = Math.max(0, Math.min(1, (now - start) / 1200));
        target.textContent = (end * (1 - (1 - t) ** 3)).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + (target.dataset.suffix || '');
        if (t < 1) frames.add(requestAnimationFrame(draw));
      };
      draw(start);
    }), { threshold: 0.4 });
    all('[data-count]').forEach((el) => counter.observe(el));
    clean.push(() => { counter.disconnect(); frames.forEach(cancelAnimationFrame); });

    // Text that lights up as it is read.
    const progress = () => all('[data-scroll-lit]').forEach((el) => {
      const box = el.getBoundingClientRect();
      const p = (innerHeight * 0.85 - box.top) / (innerHeight * 0.4 + box.height);
      el.style.setProperty('--read-progress', Math.max(0, Math.min(1, p)));
    });
    on(window, 'scroll', progress, { passive: true });
    on(window, 'resize', progress);
    progress();
  }

  // Loops run only while on screen.
  const loops = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => target.toggleAttribute('data-offscreen', !isIntersecting)), { rootMargin: '80px' });
  all('[data-loop]').forEach((el) => loops.observe(el));
  clean.push(() => loops.disconnect());

  // Pointer light on cards, and a slight tilt on the dashboard.
  if (matchMedia('(pointer: fine)').matches) {
    all('[data-spotlight]').forEach((el) => on(el, 'pointermove', (e) => {
      const box = el.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width;
      const y = (e.clientY - box.top) / box.height;
      el.style.setProperty('--x', `${x * 100}%`);
      el.style.setProperty('--y', `${y * 100}%`);
      if (!reduced && el.hasAttribute('data-tilt')) {
        el.style.setProperty('--tilt-x', `${(0.5 - y) * 3}deg`);
        el.style.setProperty('--tilt-y', `${(x - 0.5) * 4}deg`);
      }
    }));
    all('[data-tilt]').forEach((el) => on(el, 'pointerleave', () => { el.style.setProperty('--tilt-x', '0deg'); el.style.setProperty('--tilt-y', '0deg'); }));
    if (!reduced) all('[data-magnetic]').forEach((el) => {
      on(el, 'pointermove', (e) => {
        const box = el.getBoundingClientRect();
        el.style.translate = `${(e.clientX - box.left - box.width / 2) * 0.12}px ${(e.clientY - box.top - box.height / 2) * 0.12}px`;
      });
      on(el, 'pointerleave', () => { el.style.translate = '0 0'; });
    });
  }

  return () => clean.reverse().forEach((fn) => fn());
}

// Animated layer behind the hero. Draws one of four scenes and sleeps when off screen or in a hidden tab.
export function mountHeroCanvas(canvas, getScene) {
  const g = canvas.getContext('2d');
  if (!g) return () => {};
  const reduced = prefersReduced();
  const seeds = Array.from({ length: 110 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: (i * 0.7548776) % 1, s: 0.4 + ((i * 0.5698402) % 1) }));
  let raf = 0, w = 0, h = 0, visible = true, last = '';

  const scenes = {
    horizon(t) { // sparks lifting off the lit horizon
      seeds.slice(0, 60).forEach(({ x, y, s }) => {
        const life = (y + t * 0.03 * s) % 1;
        g.fillStyle = `rgba(170,205,255,${Math.sin(life * Math.PI) * 0.55 * s})`;
        g.beginPath(); g.arc(x * w + Math.sin(t * 0.4 + x * 9) * 12, h * (0.95 - life * 0.75), 1.3 * s, 0, 7); g.fill();
      });
    },
    arcs(t) { // rings travelling outward from above the headline
      for (let i = 0; i < 7; i++) {
        const p = (i / 7 + t * 0.035) % 1;
        g.strokeStyle = `rgba(110,155,255,${(1 - p) * p * 1.5})`;
        g.lineWidth = 1.5; g.beginPath(); g.ellipse(w / 2, 0, w * (0.15 + p * 0.7), h * (0.1 + p * 0.85), 0, 0, Math.PI); g.stroke();
      }
    },
    grid(t) { // signals running along a grid
      const step = 64, off = (w / 2) % step;
      g.strokeStyle = 'rgba(120,160,255,.09)'; g.lineWidth = 1; g.beginPath();
      for (let x = off; x < w; x += step) { g.moveTo(x, 0); g.lineTo(x, h); }
      for (let y = 0; y < h; y += step) { g.moveTo(0, y); g.lineTo(w, y); }
      g.stroke();
      seeds.slice(0, 14).forEach(({ x, y, s }) => {
        const col = off + Math.floor(x * w / step) * step, head = ((y + t * 0.09 * s) % 1.2) * h;
        const trail = g.createLinearGradient(0, head - 110, 0, head);
        trail.addColorStop(0, 'rgba(90,140,255,0)'); trail.addColorStop(1, 'rgba(160,200,255,.8)');
        g.strokeStyle = trail; g.lineWidth = 1.5; g.beginPath(); g.moveTo(col, head - 110); g.lineTo(col, head); g.stroke();
      });
    },
    stars(t) {
      seeds.forEach(({ x, y, s }) => {
        g.fillStyle = `rgba(210,225,255,${0.2 + 0.5 * Math.abs(Math.sin(t * 0.5 * s + x * 20))})`;
        g.beginPath(); g.arc(((x + t * 0.002 * s) % 1) * w, y * h, 1.2 * s, 0, 7); g.fill();
      });
    },
  };

  const paint = (now) => {
    g.clearRect(0, 0, w, h);
    (scenes[getScene()] || scenes.horizon)(reduced ? 6 : now / 1000);
  };
  const loop = (now) => {
    raf = 0;
    if (!visible || document.hidden) return;
    if (!reduced || last !== getScene()) { paint(now); last = getScene(); }
    raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const size = new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    last = ''; wake();
  });
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
  size.observe(canvas); seen.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  return () => { cancelAnimationFrame(raf); size.disconnect(); seen.disconnect(); document.removeEventListener('visibilitychange', wake); };
}
