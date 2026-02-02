import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

function getInviteParamsFromHash() {
  // Example URL:
  // https://domain/#/invite#access_token=...&refresh_token=...&type=invite
  const h = window.location.hash || "";

  // Find the second '#'
  const secondHashIndex = h.indexOf("#", 1);
  const paramString = secondHashIndex >= 0 ? h.slice(secondHashIndex + 1) : "";

  const params = new URLSearchParams(paramString);
  return {
    access_token: params.get("access_token") || "",
    refresh_token: params.get("refresh_token") || "",
    type: params.get("type") || "",
    error: params.get("error") || "",
    error_description: params.get("error_description") || "",
  };
}

export function Invite() {
  const [loading, setLoading] = useState(true);

  const [email, setEmail] = useState<string>("");
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const inviteParams = useMemo(() => getInviteParamsFromHash(), []);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError("");

        if (inviteParams.error) {
          setError(inviteParams.error_description || inviteParams.error);
          return;
        }

        // We expect type=invite (but we won't hard fail if missing)
        if (!inviteParams.access_token || !inviteParams.refresh_token) {
          setError("Невалиден линк за покана (липсва token). Помоли админа да изпрати нова покана.");
          return;
        }

        // Establish session from URL tokens
        const { error: sessErr } = await supabase.auth.setSession({
          access_token: inviteParams.access_token,
          refresh_token: inviteParams.refresh_token,
        });

        if (sessErr) {
          setError(sessErr.message || "Грешка при валидиране на поканата.");
          return;
        }

        const { data, error: userErr } = await supabase.auth.getUser();
        if (userErr || !data?.user) {
          setError(userErr?.message || "Невалидна сесия. Отвори линка отново.");
          return;
        }

        setEmail(data.user.email || "");
        // Optional: prefill from metadata if you store it
        // const meta = (data.user.user_metadata || {}) as any;
        // setContactName(meta.full_name || "");

      } finally {
        setLoading(false);
      }
    })();
  }, [inviteParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!password || password.length < 6) {
      setError("Паролата трябва да е поне 6 символа.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Паролите не съвпадат.");
      return;
    }
    if (!companyName.trim() || !contactName.trim()) {
      setError("Моля попълни Фирма/Отдел и Име.");
      return;
    }

    setLoading(true);
    try {
      // 1) Set password (finalizes invite)
      const { error: updErr } = await supabase.auth.updateUser({ password });
      if (updErr) {
        setError(updErr.message || "Грешка при запис на парола.");
        return;
      }

      // 2) Get user id/email
      const { data: u, error: uErr } = await supabase.auth.getUser();
      if (uErr || !u?.user) {
        setError(uErr?.message || "Неуспешно зареждане на потребител след регистрация.");
        return;
      }

      const nowIso = new Date().toISOString();

      // 3) Upsert profile
      const { error: profErr } = await supabase
        .from("profiles")
        .upsert(
          {
            id: u.user.id,
            email: u.user.email,
            company_name: companyName.trim(),
            contact_name: contactName.trim(),
            phone: phone.trim() || null,
            updated_at: nowIso,
          },
          { onConflict: "id" }
        );

      if (profErr) {
        setError(profErr.message || "Грешка при запис на профил.");
        return;
      }

      setSuccess("Регистрацията е завършена успешно. Пренасочване...");

// ✅ НЕ signOut — оставяме сесията активна
// Пращаме директно към приложението
window.location.hash = "#/"; // или "#/catalog" ако имаш такъв hash

    } catch (err: any) {
      setError(err?.message || "Грешка при регистрация.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="flex flex-col items-center justify-center mb-8">
          <div className="bg-white rounded-lg px-4 py-2 mb-4">
            <img
              src="/raicommerce-logo.webp"
              alt="Raicommerce Construction"
              style={{ height: "60px", width: "auto" }}
              className="object-contain"
            />
          </div>
          <div className="bg-accent p-3 rounded-xl shadow-lg">
            <span className="text-white text-xl">✉️</span>
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center text-primary mb-2">
          Регистрация по покана
        </h1>
        <p className="text-center text-gray-600 mb-8">
          Завърши регистрацията си, за да получиш достъп до системата.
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

        {loading ? (
          <div className="text-center text-gray-600">Зареждане...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Имейл (поканен)
              </label>
              <input
                value={email}
                readOnly
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Фирма / Отдел
              </label>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Напр. Райкомерс Логистика"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Име
              </label>
              <input
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Име и фамилия"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Телефон
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="+359..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Нова парола
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="••••••••"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Потвърди парола
              </label>
              <input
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
              Завърши регистрацията
            </button>

            <button
              type="button"
              onClick={() => (window.location.hash = "#/login")}
              className="w-full text-center text-gray-600 hover:text-gray-800 transition"
            >
              Назад към вход
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
