import { AlertCircle } from 'lucide-react';

interface SignUpProps {
  onSwitchToLogin: () => void;
}

export function SignUp({ onSwitchToLogin }: SignUpProps) {
  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="flex flex-col items-center justify-center mb-8">
          <div className="bg-white rounded-lg px-4 py-2 mb-4">
            <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '60px', width: 'auto' }} className="object-contain" />
          </div>
          <div className="bg-accent p-3 rounded-xl shadow-lg">
            <AlertCircle className="w-8 h-8 text-white" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center text-primary mb-2">
          Регистрация ограничена
        </h1>

        <div className="bg-blue-50 border border-blue-200 text-blue-800 px-6 py-5 rounded-lg mb-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-2">Регистрацията е достъпна само с покана от администратор.</p>
              <p className="text-sm">За достъп до системата се свържете с администратор.</p>
            </div>
          </div>
        </div>

        <button
          onClick={onSwitchToLogin}
          className="w-full bg-accent text-white py-3 px-4 rounded-lg font-semibold hover:bg-accent-dark transition transform hover:scale-[1.02] active:scale-[0.98] shadow-md"
        >
          Назад към вход
        </button>
      </div>
    </div>
  );
}