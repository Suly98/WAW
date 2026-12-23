// Writes the rendered page into dist/index.html, so all content is readable before (or without) JavaScript.
import { readFile, writeFile, rm } from 'node:fs/promises';
import { render } from '../.ssr/entry-server.js';

const file = new URL('../dist/index.html', import.meta.url);
const html = await readFile(file, 'utf8');
await writeFile(file, html.replace('<!--app-->', () => render()));
await rm(new URL('../.ssr', import.meta.url), { recursive: true });
