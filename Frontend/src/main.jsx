import { createRoot } from 'react-dom/client';
import { RecoilRoot } from 'recoil';
import { BrowserRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Toaster } from 'sonner';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <RecoilRoot>
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}>
      <BrowserRouter>
        <App />
        <Toaster position="bottom-center" richColors closeButton />
      </BrowserRouter>
    </GoogleOAuthProvider>
  </RecoilRoot>
);
