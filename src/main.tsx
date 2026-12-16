import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initBackend } from './data/backend';
import './styles.css';

const root = createRoot(document.getElementById('root')!);

initBackend()
  .then(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch((e) => {
    console.error(e);
    root.render(
      <div className="wizard">
        <h1>No se pudo iniciar la app</h1>
        <p className="muted">Revisa la configuración de Firebase (archivo .env.local) y vuelve a cargar la página.</p>
      </div>,
    );
  });
