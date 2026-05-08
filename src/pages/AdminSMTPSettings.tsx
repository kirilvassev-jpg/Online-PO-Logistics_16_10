import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Save, Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-react';

interface SMTPSettings {
  id: string;
  smtp_host: string;
  smtp_port: string;
  smtp_user: string;
  smtp_pass: string;
  is_active: boolean;
}

export default function AdminSMTPSettings() {
  const [settings, setSettings] = useState<SMTPSettings>({
    id: '',
    smtp_host: '',
    smtp_port: '587',
    smtp_user: '',
    smtp_pass: '',
    is_active: true,
  });
  // Дали потребителят е въвел нова парола — не зареждаме старата от DB
  const [passChanged, setPassChanged] = useState(false);
  const [hasExistingPass, setHasExistingPass] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      // Зареждаме без smtp_pass — паролата не трябва да напуска сървъра към браузъра
      const { data, error } = await supabase
        .from('smtp_settings')
        .select('id, smtp_host, smtp_port, smtp_user, is_active')
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSettings(prev => ({ ...prev, ...data, smtp_pass: '' }));
        setHasExistingPass(true);
        setPassChanged(false);
      }
    } catch (error: any) {
      console.error('Error loading SMTP settings:', error);
      setMessage({ type: 'error', text: 'Грешка при зареждане на настройките' });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setMessage(null);

      // Паролата е задължителна само при нов запис или ако е сменена
      const requirePass = !settings.id || passChanged;
      if (!settings.smtp_host || !settings.smtp_user || (requirePass && !settings.smtp_pass)) {
        setMessage({ type: 'error', text: 'Моля, попълнете всички задължителни полета' });
        return;
      }

      if (settings.id) {
        const updatePayload: Record<string, string> = {
          smtp_host: settings.smtp_host,
          smtp_port: settings.smtp_port,
          smtp_user: settings.smtp_user,
          updated_at: new Date().toISOString(),
        };
        // Включваме паролата само ако е сменена
        if (passChanged && settings.smtp_pass) {
          updatePayload.smtp_pass = settings.smtp_pass;
        }

        const { error } = await supabase
          .from('smtp_settings')
          .update(updatePayload)
          .eq('id', settings.id);

        if (error) throw error;
        setPassChanged(false);
        setHasExistingPass(true);
        setSettings(prev => ({ ...prev, smtp_pass: '' }));
      } else {
        await supabase.from('smtp_settings').update({ is_active: false }).eq('is_active', true);

        const { data, error } = await supabase
          .from('smtp_settings')
          .insert({
            smtp_host: settings.smtp_host,
            smtp_port: settings.smtp_port,
            smtp_user: settings.smtp_user,
            smtp_pass: settings.smtp_pass,
            is_active: true,
          })
          .select('id, smtp_host, smtp_port, smtp_user, is_active')
          .single();

        if (error) throw error;
        if (data) {
          setSettings(prev => ({ ...prev, ...data, smtp_pass: '' }));
          setHasExistingPass(true);
          setPassChanged(false);
        }
      }

      setMessage({ type: 'success', text: 'SMTP настройките са запазени успешно!' });
    } catch (error: any) {
      console.error('Error saving SMTP settings:', error);
      setMessage({ type: 'error', text: 'Грешка при запазване на настройките' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-page-bg flex items-center justify-center">
        <div className="text-gray-600">Зареждане...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-page-bg">
      <div className="bg-primary py-4 mb-8 shadow-lg">
        <div className="max-w-2xl mx-auto px-4 flex items-center gap-4">
          <div className="bg-white rounded-lg px-3 py-1 flex items-center justify-center" style={{ height: '50px' }}>
            <img src="/raicommerce-logo.webp" alt="Raicommerce Construction" style={{ height: '40px', width: 'auto' }} className="object-contain" />
          </div>
          <h1 className="text-2xl font-bold text-white">SMTP Настройки</h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-md p-6">

          {message && (
            <div
              className={`mb-6 p-4 rounded-lg flex items-start gap-3 ${
                message.type === 'success'
                  ? 'bg-green-50 text-green-800 border border-green-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                SMTP Host <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={settings.smtp_host}
                onChange={(e) => setSettings({ ...settings, smtp_host: e.target.value })}
                placeholder="smtp.gmail.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="mt-1 text-sm text-gray-500">Например: smtp.gmail.com, smtp.office365.com</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                SMTP Port <span className="text-red-500">*</span>
              </label>
              <select
                value={settings.smtp_port}
                onChange={(e) => setSettings({ ...settings, smtp_port: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="587">587 (TLS/STARTTLS)</option>
                <option value="465">465 (SSL)</option>
                <option value="25">25 (Plain)</option>
              </select>
              <p className="mt-1 text-sm text-gray-500">Препоръчва се 587 за повечето SMTP сървъри</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                SMTP User (Email) <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={settings.smtp_user}
                onChange={(e) => setSettings({ ...settings, smtp_user: e.target.value })}
                placeholder="your-email@example.com"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="mt-1 text-sm text-gray-500">Email адресът, който ще изпраща имейлите</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                SMTP Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={settings.smtp_pass}
                  onChange={(e) => {
                    setSettings({ ...settings, smtp_pass: e.target.value });
                    setPassChanged(true);
                  }}
                  placeholder={hasExistingPass && !passChanged ? '(непроменена)' : '••••••••'}
                  className="w-full px-4 py-2 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                За Office 365: Използвайте вашата Office 365 парола (или App Password ако имате 2FA)
              </p>
            </div>

            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-blue-900 mb-2">За Office 365 / Outlook:</h3>
                <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
                  <li>Host: <strong>smtp.office365.com</strong></li>
                  <li>Port: <strong>587</strong> (TLS/STARTTLS)</li>
                  <li>Username: Вашият пълен email адрес</li>
                  <li>Password: Вашата Office 365 парола</li>
                  <li>Ако имате Multi-Factor Authentication, използвайте App Password</li>
                </ol>
              </div>

              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-green-900 mb-2">За Gmail потребители:</h3>
                <ol className="text-sm text-green-800 space-y-1 list-decimal list-inside">
                  <li>Host: <strong>smtp.gmail.com</strong></li>
                  <li>Port: <strong>587</strong> (TLS/STARTTLS)</li>
                  <li>Отидете на Google Account Settings</li>
                  <li>Security → 2-Step Verification (трябва да е включено)</li>
                  <li>App passwords → Select app: Mail → Select device: Other</li>
                  <li>Копирайте генерираната 16-символна парола</li>
                  <li>Използвайте тази парола тук</li>
                </ol>
              </div>
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Save className="w-5 h-5" />
              {saving ? 'Запазване...' : 'Запази Настройките'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
