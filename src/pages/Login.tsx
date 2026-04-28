import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LogIn } from 'lucide-react';
import { supabase } from '../lib/supabase';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [microsoftLoading, setMicrosoftLoading] = useState(false);
  const { signIn } = useAuth();

  async function handleMicrosoftSignIn() {
    setMicrosoftLoading(true);
    setError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'azure',
      options: {
        scopes: 'email profile User.Read',
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (error) {
      setError(error.message || 'Грешка при вход с Microsoft');
      setMicrosoftLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { error } = await signIn(email, password);

    if (error) {
      const errorMessage = error.message.toLowerCase();

      if (errorMessage.includes('email not confirmed')) {
        setError('Имейлът не е потвърден. Проверете пощата си за линк за потвърждение.');
      } else if (errorMessage.includes('invalid login credentials')) {
        setError('Грешен имейл або парола');
      } else {
        setError(error.message || 'Грешка при вход');
      }
    }
    setLoading(false);
  }

  async function handlePasswordReset(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email.trim()) {
      setError('Моля, въведете имейл адрес');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: `${window.location.origin}/#type=recovery` }
    );

    setLoading(false);

    if (error) {
      setError(error.message || 'Грешка при изпращане на линк');
    } else {
      setSuccess('Изпратихме линк за смяна на парола. Проверете пощата си.');
    }
  }

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="flex flex-col items-center justify-center mb-8">
          <div className="bg-white rounded-lg px-4 py-2 mb-4">
            <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '60px', width: 'auto' }} className="object-contain" />
          </div>
          <div className="bg-accent p-3 rounded-xl shadow-lg">
            <LogIn className="w-8 h-8 text-white" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center text-primary mb-2">
          {isRecoveryMode ? 'Забравена парола' : 'Вход'}
        </h1>
        <p className="text-center text-gray-600 mb-8">
          {isRecoveryMode
            ? 'Въведете имейл адреса си за получаване на линк за смяна на парола'
            : 'Влезте в профила си за достъп до каталога'
          }
        </p>

                {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-6">
            {success}
          </div>
        )}

        <form onSubmit={isRecoveryMode ? handlePasswordReset : handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              Имейл адрес
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
              placeholder="company@example.com"
            />
          </div>

          {!isRecoveryMode && (
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Парола
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => {
                  setIsRecoveryMode(true);
                  setError('');
                  setSuccess('');
                }}
                className="text-sm text-accent hover:text-accent-dark transition mt-2"
              >
                Забравена парола?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-accent text-white py-3 px-4 rounded-lg font-semibold hover:bg-accent-dark disabled:bg-accent/50 disabled:cursor-not-allowed transition transform hover:scale-[1.02] active:scale-[0.98] shadow-md"
          >
            {loading
              ? (isRecoveryMode ? 'Изпращане...' : 'Влизане...')
              : (isRecoveryMode ? 'Изпрати линк за смяна на парола' : 'Вход')
            }
          </button>

          {isRecoveryMode && (
            <button
              type="button"
              onClick={() => {
                setIsRecoveryMode(false);
                setError('');
                setSuccess('');
              }}
              className="w-full text-center text-gray-600 hover:text-gray-800 transition"
            >
              Назад към вход
            </button>
          )}
        </form>

        {!isRecoveryMode && (
          <>
            <div className="flex items-center my-6">
              <div className="flex-1 border-t border-gray-200" />
              <span className="mx-4 text-sm text-gray-400">или</span>
              <div className="flex-1 border-t border-gray-200" />
            </div>
            <button
              type="button"
              onClick={handleMicrosoftSignIn}
              disabled={microsoftLoading}
              className="w-full flex items-center justify-center gap-3 border border-gray-300 bg-white text-gray-700 py-3 px-4 rounded-lg font-semibold hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm"
            >
              <svg width="20" height="20" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg">
                <rect x="1" y="1" width="9" height="9" fill="#f25022"/>
                <rect x="11" y="1" width="9" height="9" fill="#7fba00"/>
                <rect x="1" y="11" width="9" height="9" fill="#00a4ef"/>
                <rect x="11" y="11" width="9" height="9" fill="#ffb900"/>
              </svg>
              {microsoftLoading ? 'Пренасочване...' : 'Влез с Microsoft'}
            </button>
          </>
        )}

      </div>
    </div>
  );
}
