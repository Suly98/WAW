// Every word, link and media URL on the page lives here.
const img = (path) => `https://framerusercontent.com/${path}`;

export const DEMO = { id: 'dFAiz3WhCGk', url: 'https://www.youtube.com/watch?v=dFAiz3WhCGk' };

export const MEDIA = {
  logo: img('assets/AkaNUFNmyu51UrpEidt9k7PbVY8.png'),
  logoWide: img('images/SolTjI9w08XPWH3a9RS8BXj4TZA.png?width=512&height=183'),
  heroGradient: img('images/e0NvWU4c2MoX6qUF6X9LJpGD4oU.png?width=1891&height=1136'),
  heroLines: img('images/5vBHKmnnWv4YbujMKyg2BKnBc.png?width=2049&height=1027'),
  dashboard: img('images/sKagWkDxQRf4BvA8z6unUgVYCkA.png?width=1581&height=995'),
  heroLower: img('images/GVpGfMQmO0bkhhLvW3Hf7wKAhg.png?width=1300&height=781'),
  heroHighlight: img('images/SErCuF2ZxVhJBfxCTxJS7WpIQJQ.png?width=1344&height=414'),
  solutionTexture: img('images/mqUaMgcxQlPzLOBiY5BWCOiz574.png?width=193&height=256'),
  stepsBlur: img('images/Mcy7WMwgjf7BXVgPjaYKQh8TR0U.png?width=939&height=548'),
  videoPoster: img('images/s9ntuhhUqOvsJ2XZXWLcq1ucOzs.png?width=1692&height=961'),
  featureHighlight: img('images/n9y3KXkGTeOPidirOU6MeADITTU.png?width=1344&height=414'),
  integrationCenter: img('assets/l31ZJR7lwRleRltlwsYqjGVUlEE.png'),
  planet: img('images/Efp54VerB1T7g200hWUbS6Jnk.png?width=896&height=896'),
  ctaLines: img('images/561QkTNJtQzA4sZEIdmmWUGQp0.png?width=2255&height=1267'),
  ctaGradient: img('images/Gj2EbgAZxFqVA39Lb2dKCVmHmG4.png?width=1833&height=1188'),
};

export const CLIENT_LOGOS = [
  'LG9SAm0bZWJJS27z5rfTu2fHaAI', '60PbO5yUlfjJSo0rcfuRzI3fTgs', '93N7HyIzidybEbZB0Fzrb1Ukj7Q', 'lUxs6zZrxhblWzWhLkwl5hpKII',
  'rt3WeChHDpM0Cu6FewK9GA4o', 'L1djsMoy0MFBXj0VtF6hX5IGMWo', 'P72NV47FbBYg1PkoKyoWFZxTB8w', 'UnrwRz3j85WERiwkl3Rktw3PQq8',
].map((id) => img(`assets/${id}.svg`));

export const INTEGRATIONS = {
  outer: ['8LFPRSWsyFtECrOxPD3DW2RCGOE', '2SA1lJ2MfwK5hweLjBAVAnZWJu0', 'oyKEWDxrJ97x7fKCQpKGLbv2Ks'].map((id) => img(`assets/${id}.svg`)),
  inner: ['SZlbZLhp7nb8ZJl2Y0Q16JwOAdk', 'zatPSui02ef2ZsHE7VSiy8tzOY', 'I38RnKhKVjGkWOnkp6crebVkvIg'].map((id) => img(`assets/${id}.svg`)),
};

// `href: null` marks a page that is not part of this build. Put its address here once it exists.
export const NAV = [
  { label: 'Features', href: '#features' },
  { label: 'How it works', href: '#how' },
  { label: 'Integrations', href: '#integrations' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Pricing', href: null },
];

export const HERO = {
  title: 'The infrastructure layer for AI agents',
  text: 'Build, run and watch the agents that handle your sales, support and operations, from one dashboard.',
  stats: [
    { value: '87%', label: 'Automated', icon: 'layers' },
    { value: '1.2s', label: 'Response', icon: 'bolt' },
    { value: '99.9%', label: 'Uptime', icon: 'pulse' },
  ],
};

export const BACKGROUNDS = [
  { id: 'horizon', label: 'Horizon' }, { id: 'arcs', label: 'Arcs' }, { id: 'grid', label: 'Grid' }, { id: 'stars', label: 'Stars' },
];
export const STAT_STYLES = [{ id: 'glass', label: 'Glass' }, { id: 'outline', label: 'Outline' }, { id: 'glow', label: 'Glow' }, { id: 'plain', label: 'Plain' }];

export const PROBLEM = 'Your team did not sign up to copy data between tabs. Leads wait, tickets pile up and every new tool adds another place to check. Span gives the repeat work to agents you can see, steer and trust.';

export const SOLUTIONS = [
  { visual: 'route', title: 'One workspace', text: 'Bring your CRM, inbox and help desk together, so agents work with the full picture.' },
  { visual: 'trace', title: 'Full visibility', text: 'Follow every task from trigger to result, and see why an agent chose each step.' },
  { visual: 'guard', title: 'Built-in control', text: 'Set limits and approvals once. Agents stop and ask when a decision is yours.' },
];

export const STEPS = [
  { title: 'Connect your tools', text: 'Link the apps your team already uses. Span reads what it needs and leaves the rest alone.' },
  { title: 'Assign your agents', text: 'Pick the kind of work and Span suggests the right agent. Add an approval step where it counts.' },
  { title: 'Watch it run', text: 'See tasks, results and problems as they happen, and pause any agent in one click.' },
];

export const FEATURES = [
  { visual: 'routing', title: 'Task routing', text: 'Send each request to the agent that handles it best.' },
  { visual: 'impact', title: 'Impact tracking', text: 'See the revenue and hours behind every workflow.' },
  { visual: 'handoff', title: 'Human handoff', text: 'Bring in a teammate when an agent is not sure.' },
  { visual: 'memory', title: 'Shared memory', text: 'Give every agent the same up-to-date context.' },
  { visual: 'access', title: 'Access control', text: 'Decide what each agent can read, change or send.' },
  { visual: 'alerts', title: 'Live alerts', text: 'Hear about a stuck workflow before a customer does.' },
];

const portrait = (path, alt) => ({ src: img(`images/${path}`), alt });
// Sample quotes: replace with real customers before launch.
export const REVIEWS = [
  { who: 'Head of platform', at: 'Logistics software', ...portrait('4wT3oPz0uWmTQlTqkbBCPERuTuU.jpg?width=1536&height=1536', 'Man portrait'), text: 'We connected our CRM in the morning and had leads qualified by lunch. Nobody had to learn a new system.' },
  { who: 'Engineering lead', at: 'Fintech', ...portrait('aBOfrKcGUHYGJArujQBoDVOyCBE.jpg?width=1536&height=1536', 'Man portrait'), text: 'The approval step is what sold our finance team. Nothing goes out without a person saying yes.' },
  { who: 'Product manager', at: 'Education', ...portrait('MkZmeNQZO4JygjPrLRJH6f68Q.jpg?width=1536&height=1536', 'Woman portrait'), text: 'I can finally show what an automation is worth without opening a spreadsheet.' },
  { who: 'Data lead', at: 'Healthcare', ...portrait('3mNKJvxLP0CO7M9cOfqYH56Dps.png?width=1024&height=1024', 'Woman portrait'), text: 'Every step an agent takes is written down. Fixing a workflow went from hours to minutes.' },
  { who: 'Founder', at: 'Design tools', ...portrait('JH6fnQ55WGDDpfibkd3wh1Eo.jpg?width=1536&height=1536', 'Woman portrait'), text: 'We started with one agent on follow-ups. Three months later it is part of how we work.' },
  { who: 'Infrastructure engineer', at: 'Media', ...portrait('L3i6ctC5jBohhxOTiyybFrFCbY.jpg?width=1024&height=1024', 'Man portrait'), text: 'It is the first AI tool our support team asked to keep.' },
  { who: 'Operations director', at: 'Retail', ...portrait('Nk2V3NlrzgSpuSikddA7Xk9CYsk.png?width=1308&height=1140', 'Woman portrait'), text: 'Handoffs between sales and operations used to get lost. Now they just happen.' },
  { who: 'Backend developer', at: 'Travel', ...portrait('UuWQ80wr4EJlJcte6ecvzNdWWY0.jpg?width=1536&height=1536', 'Man portrait'), text: 'One place to look when something is stuck, and one button to pause it.' },
  { who: 'CTO', at: 'Legal software', ...portrait('iEqfVaZXb0DUpAyQWz8TfRMlu8.png?width=1024&height=1024', 'Woman portrait'), text: 'Access rules and history were what our security review needed.' },
  { who: 'Machine learning engineer', at: 'Gaming', ...portrait('a3crNtGWm4lFR35jnIejkTwo9Q.jpg?width=1024&height=1024', 'Man portrait'), text: 'Ticket triage runs overnight, so the morning starts with the hard ones only.' },
];

export const METRICS = [
  { value: 4.2, decimals: 1, suffix: 'M', label: 'Tasks completed each month' },
  { value: 94, suffix: '%', label: 'Less time to first response' },
  { value: 87, suffix: '%', label: 'Repeat work automated' },
];

export const FAQS = [
  { q: 'How long does setup take?', a: 'Most teams have a first workflow running the same day. Connect a tool, choose an agent and test it on past work before it goes live.' },
  { q: 'Do I need to know how to code?', a: 'No. You describe the workflow in plain language and adjust it on screen. Developers can use the API when they want more.' },
  { q: 'Which tools does Span connect to?', a: 'Common CRMs, inboxes, help desks, calendars and databases. Anything with an API can be added as a custom connection.' },
  { q: 'What happens when an agent is not sure?', a: 'It stops, explains what it found and hands the task to the person you chose.' },
  { q: 'Is my data used to train models?', a: 'No. Your data is used to run your workflows, and you decide how long it is kept.' },
  { q: 'Can I pause an agent?', a: 'Yes, at any time. Work in progress is saved and picks up where it stopped.' },
];

export const FOOTER = [
  { title: 'Product', links: [{ label: 'Features', href: '#features' }, { label: 'How it works', href: '#how' }, { label: 'Integrations', href: '#integrations' }, { label: 'Pricing', href: null }] },
  { title: 'Learn', links: [{ label: 'Why Span', href: '#solution' }, { label: 'Product tour', href: '#product' }, { label: 'Results', href: '#results' }, { label: 'FAQ', href: '#faq' }] },
  { title: 'Company', links: [{ label: 'Contact', href: '#contact' }, { label: 'About', href: null }, { label: 'Privacy', href: null }, { label: 'Terms', href: null }] },
];
