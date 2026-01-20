import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { UserPlus, AlertCircle } from 'lucide-react';

interface SignUpProps {
  onSwitchToLogin: () => void;
}

const ALLOWED_DOMAIN = 'raicommerce.bg';

export function SignUp({ onSwitchToLogin }: SignUpProps) {
  const { signUp } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    companyName: '',
    contactName: '',
    phone: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });

    if (e.target.name === 'email') {
      setError('');
    }
  }

  function validateEmailDomain(email: string): boolean {
    const domain = email.split('@')[1]?.toLowerCase();
    return domain === ALLOWED_DOMAIN;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.email.trim()) {
      setError('Имейл адресът е задължителен');
      return;
    }

    if (!validateEmailDomain(formData.email)) {
      setError(`Регистрацията е разрешена само за имейли с домейн @${ALLOWED_DOMAIN}`);
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Паролите не съвпадат');
      return;
    }

    if (formData.password.length < 6) {
      setError('Паролата трябва да е поне 6 символа');
      return;
    }

    setLoading(true);

    try {
      const profileData = {
        company_name: formData.companyName,
        contact_name: formData.contactName,
        phone: formData.phone,
        email: formData.email.trim().toLowerCase(),
      };

      const { error: signUpError } = await signUp(
        formData.email.trim().toLowerCase(),
        formData.password,
        profileData
      );

      if (signUpError) {
        setError(signUpError.message || 'Грешка при регистрация. Моля опитайте отново');
        setLoading(false);
        return;
      }

      setSuccess('Регистрацията е успешна! Ако е необходимо, проверете имейла си за потвърждение. Пренасочване към вход...');

      setTimeout(() => {
        onSwitchToLogin();
      }, 2000);

    } catch (error: any) {
      console.error('Registration error:', error);
      setError('Грешка при регистрация. Моля опитайте отново');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-8">
        <div className="flex flex-col items-center justify-center mb-8">
          <div className="bg-white rounded-lg px-4 py-2 mb-4">
            <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '60px', width: 'auto' }} className="object-contain" />
          </div>
          <div className="bg-accent p-3 rounded-xl shadow-lg">
            <UserPlus className="w-8 h-8 text-white" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center text-primary mb-2">
          Регистрация
        </h1>
        <p className="text-center text-gray-600 mb-8">
          Създайте профил за достъп до нашия каталог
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

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="companyName" className="block text-sm font-medium text-gray-700 mb-2">
                Име на фирма *
              </label>
              <input
                id="companyName"
                name="companyName"
                type="text"
                value={formData.companyName}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="ЕООД / ООД"
              />
            </div>

            <div>
              <label htmlFor="contactName" className="block text-sm font-medium text-gray-700 mb-2">
                Име на контакт *
              </label>
              <input
                id="contactName"
                name="contactName"
                type="text"
                value={formData.contactName}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Иван Иванов"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
                Телефон *
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="+359 888 123 456"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                Имейл адрес *
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder={`user@${ALLOWED_DOMAIN}`}
              />
              <div className="mt-2 flex items-start gap-2 text-sm text-blue-600 bg-blue-50 border border-blue-200 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>
                  Регистрацията е разрешена само за имейли с домейн <span className="font-semibold">@{ALLOWED_DOMAIN}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Парола *
              </label>
              <input
                id="password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="••••••••"
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
                Потвърди парола *
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-accent text-white py-3 px-4 rounded-lg font-semibold hover:bg-accent-dark disabled:bg-accent/50 disabled:cursor-not-allowed transition transform hover:scale-[1.02] active:scale-[0.98] shadow-md"
          >
            {loading ? 'Регистрация...' : 'Регистрирай се'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-gray-600">
            Вече имате профил?{' '}
            <button
              onClick={onSwitchToLogin}
              className="text-accent font-semibold hover:text-accent-dark transition"
            >
              Влезте тук
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}