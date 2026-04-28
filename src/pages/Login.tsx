import { useState, useRef, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export function Login() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const inProgress = useRef(false);

  useEffect(() => {
    // Clear stale MSAL state from previous testing
    Object.keys(sessionStorage)
      .filter(k => k.startsWith('msal.') || k.startsWith('msal|'))
      .forEach(k => sessionStorage.removeItem(k));
    Object.keys(localStorage)
      .filter(k => k.startsWith('msal.') || k.startsWith('msal|'))
      .forEach(k => localStorage.removeItem(k));
  }, []);

  async function handleMicrosoftSignIn() {
    if (inProgress.current) return;
    inProgress.current = true;
    setLoading(true);
    setError('');

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'azure',
      options: {
        scopes: 'email profile User.Read',
        redirectTo: 'https://online-po-raicommerce-logistics.netlify.app',
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      setError(error.message || 'Грешка при вход с Microsoft');
      setLoading(false);
      inProgress.current = false;
      return;
    }

    if (data.url) {
      window.location.href = data.url;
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
          {loading ? 'Пренасочване...' : 'Влез с Microsoft'}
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
