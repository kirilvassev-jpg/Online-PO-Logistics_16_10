import { useState, useRef } from 'react';
import { PublicClientApplication } from '@azure/msal-browser';
import { supabase } from '../lib/supabase';

const msalConfig = {
  auth: {
    clientId: '8cb8b044-d527-41c2-9675-d13593dcece7',
    authority: 'https://login.microsoftonline.com/0b822811-c53c-4f5e-9444-350c2fb3f935',
    redirectUri: 'https://online-po-raicommerce-logistics.netlify.app',
  },
  cache: {
    cacheLocation: 'sessionStorage' as const,
    storeAuthStateInCookie: false,
  },
};

const msalInstance = new PublicClientApplication(msalConfig);

export function Login() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const loginInProgress = useRef(false);

  async function handleMicrosoftSignIn() {
    if (loginInProgress.current) return;
    loginInProgress.current = true;
    setLoading(true);
    setError('');
    try {
      const result = await msalInstance.loginPopup({
        scopes: ['openid', 'profile', 'email', 'User.Read'],
        prompt: 'select_account',
      });

      if (result?.idToken) {
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'azure',
          token: result.idToken,
        });
        if (error) {
          setError(error.message || 'Грешка при вход');
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('MSAL error:', err);
      if (!message.includes('user_cancelled') && !message.includes('popup_window_error') && !message.includes('BrowserAuthError: interaction_in_progress')) {
        setError(message || 'Грешка при вход с Microsoft');
      }
    } finally {
      loginInProgress.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="flex flex-col items-center justify-center mb-8">
          <div className="bg-white rounded-lg px-4 py-2 mb-4">
            <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '60px', width: 'auto' }} className="object-contain" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center text-primary mb-2">Вход</h1>
        <p className="text-center text-gray-600 mb-8">
          Влезте в профила си за достъп до каталога
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleMicrosoftSignIn}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 border border-gray-300 bg-white text-gray-700 py-3 px-4 rounded-lg font-semibold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
        >
          <svg width="20" height="20" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg">
            <rect x="1" y="1" width="9" height="9" fill="#f25022"/>
            <rect x="11" y="1" width="9" height="9" fill="#7fba00"/>
            <rect x="1" y="11" width="9" height="9" fill="#00a4ef"/>
            <rect x="11" y="11" width="9" height="9" fill="#ffb900"/>
          </svg>
          {loading ? 'Влизане...' : 'Влез с Microsoft'}
        </button>
      </div>
    </div>
  );
}


  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="flex flex-col items-center justify-center mb-8">
          <div className="bg-white rounded-lg px-4 py-2 mb-4">
            <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '60px', width: 'auto' }} className="object-contain" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center text-primary mb-2">Вход</h1>
        <p className="text-center text-gray-600 mb-8">
          Влезте в профила си за достъп до каталога
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleMicrosoftSignIn}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 border border-gray-300 bg-white text-gray-700 py-3 px-4 rounded-lg font-semibold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
        >
          <svg width="20" height="20" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg">
            <rect x="1" y="1" width="9" height="9" fill="#f25022"/>
            <rect x="11" y="1" width="9" height="9" fill="#7fba00"/>
            <rect x="1" y="11" width="9" height="9" fill="#00a4ef"/>
            <rect x="11" y="11" width="9" height="9" fill="#ffb900"/>
          </svg>
          {loading ? 'Влизане...' : 'Влез с Microsoft'}
        </button>
      </div>
    </div>
  );
}
