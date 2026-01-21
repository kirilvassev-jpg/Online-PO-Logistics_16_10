import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { KeyRound, AlertCircle, CheckCircle } from 'lucide-react';

export function ResetPassword() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    if (window.location.hash.includes('access_token=')) {
      window.history.replaceState({}, document.title, window.location.pathname + '#');
    }
    checkRecoverySession();
  }, []);

  async function checkRecoverySession() {
  try {
    // 1) Ако Supabase е върнал токени в hash-а, извади ги
    const hash = window.location.hash || '';
    const params = new URLSearchParams(hash.replace(/^#/, '')); // маха първото '#'

    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    const type = params.get('type');

    // 2) Ако това е recovery линк и имаме токени – сетни сесията ръчно
    if (type === 'recovery' && access_token && refresh_token) {
      await supabase.auth.setSession({ access_token, refresh_token });

      // по желание: изчисти hash-а, за да не стои токена в URL
      window.history.replaceState({}, document.title, window.location.pathname + window.location.search + '#/reset-password');
    }

    // 3) Вземи сесията след setSession / или ако вече е имало сесия
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error('getSession error:', error);
      setHasSession(false);
      return;
    }

    setHasSession(!!data.session);
  } catch (error) {
    console.error('Error checking recovery session:', error);
    setHasSession(false);
  }
}

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) {
      setError('Паролата трябва да е поне 6 символа');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Паролите не съвпадат');
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) {
        setError(updateError.message || 'Грешка при промяна на паролата');
        setLoading(false);
        return;
      }

      setSuccess('Паролата е променена успешно! Пренасочване...');

      setTimeout(() => {
        window.location.href = '/';
      }, 2000);

    } catch (error: any) {
      console.error('Password reset error:', error);
      setError('Грешка при промяна на паролата. Моля опитайте отново');
      setLoading(false);
    }
  }

  if (hasSession === null) {
    return (
      <div className="min-h-screen bg-primary flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-16 w-16 border-b-2 border-accent mb-4"></div>
          <p className="text-white text-lg">Зареждане...</p>
        </div>
      </div>
    );
  }

  if (hasSession === false) {
    return (
      <div className="min-h-screen bg-primary flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
          <div className="flex flex-col items-center justify-center mb-8">
            <div className="bg-white rounded-lg px-4 py-2 mb-4">
              <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '60px', width: 'auto' }} className="object-contain" />
            </div>
            <div className="bg-red-500 p-3 rounded-xl shadow-lg">
              <AlertCircle className="w-8 h-8 text-white" />
            </div>
          </div>

          <h1 className="text-3xl font-bold text-center text-primary mb-2">
            Невалиден линк
          </h1>
          <p className="text-center text-gray-600 mb-8">
            Линкът за възстановяване на парола е невалиден или изтекъл. Моля, заявете нов линк за възстановяване.
          </p>

          <button
            onClick={() => {
              window.location.href = '/';
            }}
            className="w-full bg-accent text-white py-3 px-4 rounded-lg font-semibold hover:bg-accent-dark transition transform hover:scale-[1.02] active:scale-[0.98] shadow-md"
          >
            Обратно към вход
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
          <div className="bg-accent p-3 rounded-xl shadow-lg">
            <KeyRound className="w-8 h-8 text-white" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center text-primary mb-2">
          Нова парола
        </h1>
        <p className="text-center text-gray-600 mb-8">
          Въведете вашата нова парола
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 flex items-start gap-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-6 flex items-start gap-2">
            <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 mb-2">
              Нова парола
            </label>
            <input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
              placeholder="••••••••"
            />
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
              Потвърди парола
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-accent text-white py-3 px-4 rounded-lg font-semibold hover:bg-accent-dark disabled:bg-accent/50 disabled:cursor-not-allowed transition transform hover:scale-[1.02] active:scale-[0.98] shadow-md"
          >
            {loading ? 'Промяна...' : 'Промени паролата'}
          </button>
        </form>
      </div>
    </div>
  );
}
