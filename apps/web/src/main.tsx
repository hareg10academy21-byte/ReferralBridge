import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DemoRoleProvider } from './hooks/useDemoRole';
import { AppRouter } from './routes/AppRouter';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DemoRoleProvider>
      <AppRouter />
    </DemoRoleProvider>
  </StrictMode>,
);
