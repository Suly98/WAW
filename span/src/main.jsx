import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/fonts.css';
import './styles/base.css';
import './styles/span.css';

const root = document.getElementById('root');
if (root.firstElementChild) hydrateRoot(root, <App />);
else createRoot(root).render(<App />);
