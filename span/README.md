# Span homepage

React and Vite. One page, with authored CSS and JavaScript.

    npm install
    npm run dev       # local development
    npm run build     # writes dist/, with the page prerendered into index.html
    npm run preview   # serves dist/

- `src/data.js`: all text, links and media URLs. A link with `href: null` shows a short "separate page" message; give it an address once that page exists.
- `src/components/`: the sections, in page order in `App.jsx`.
- `src/lib/controllers.js`: reveal, count-up, scroll-lit text, pointer effects and the hero canvas.

The quotes and figures are sample content. The contact form checks its fields but does not send anything.
