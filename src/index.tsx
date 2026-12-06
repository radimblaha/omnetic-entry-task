import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {AppProviders, createApp} from './AppProviders';
import './i18n/i18n';
import './index.css';

const {queryClient, router} = createApp();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders queryClient={queryClient} router={router} />
  </StrictMode>
);
