import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {RouterProvider} from './lib/router';
import './index.css';

// Only restore scroll manually on the cinematic root film stage.
if ('scrollRestoration' in history && window.location.pathname === '/') {
  history.scrollRestoration = 'manual';
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider>
      <App />
    </RouterProvider>
  </StrictMode>,
);
