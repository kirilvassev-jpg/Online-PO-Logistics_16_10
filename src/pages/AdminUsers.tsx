import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type ProfileRow = {
  id: string;
  company_name: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  role: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export function AdminUsers({ onNavigateBack }: { onNavigateBack: () => void }) {
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteStatus, setInviteStatus] = useState("");
  const [inviteError, setInviteError] = useState("");

  async function handleInvite() {
    const email = inviteEmail.trim().toLowerCase();
    setInviteError("");
    setInviteStatus("");

    if (!email) {
      setInviteError("Въведете имейл адрес");
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      setInviteError("Няма активна сесия. Влез отново.");
      return;
    }

    try {
      const res = await fetch("https://wcsdjfsohqanxcppcvvk.supabase.co/functions/v1/smart-endpoint", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ email })
      });

      if (res.ok) {
        setInviteStatus(`Поканата е изпратена към ${email}`);
        setInviteEmail("");
      } else {
        const json = await res.json().catch(() => ({}));
        setInviteError(json.error || `Грешка (${res.status})`);
      }
    } catch (err: any) {
      setInviteError(err.message || "Грешка при изпращане");
    }
  }

  async function loadUsers() {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("profiles")
      .select("id, company_name, contact_name, phone, email, role, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message || "Грешка при зареждане на потребители");
      setUsers([]);
    } else {
      setUsers((data as ProfileRow[]) || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadUsers();
  }, []);

  return (
    <div className="min-h-screen bg-primary">
      <div className="bg-primary-dark text-white shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center gap-3">
          <button
            onClick={onNavigateBack}
            className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15"
            title="Назад"
          >
            ←
          </button>
          <h1 className="text-xl font-semibold">Потребители</h1>
          <div className="flex-1" />
          <input
            type="email"
            placeholder="email@raicommerce.bg"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white/10 text-white placeholder-white/50 border border-white/20 focus:outline-none focus:border-white/40"
          />
          <button
            onClick={handleInvite}
            className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15"
          >
            Покани
          </button>
          <button
            onClick={loadUsers}
            className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15"
          >
            Обнови
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {inviteError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
            {inviteError}
          </div>
        )}

        {inviteStatus && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-4">
            {inviteStatus}
          </div>
        )}

        {loading && (
          <div className="text-white/90">Зареждане...</div>
        )}

        {!loading && error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="px-4 py-3 border-b font-semibold">
              Общо: {users.length}
            </div>

            <div className="overflow-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-gray-700">
                  <tr>
                    <th className="text-left px-4 py-3">Име</th>
                    <th className="text-left px-4 py-3">Имейл</th>
                    <th className="text-left px-4 py-3">Фирма</th>
                    <th className="text-left px-4 py-3">Телефон</th>
                    <th className="text-left px-4 py-3">Роля</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-t">
                      <td className="px-4 py-3">{u.contact_name || "—"}</td>
                      <td className="px-4 py-3">{u.email || "—"}</td>
                      <td className="px-4 py-3">{u.company_name || "—"}</td>
                      <td className="px-4 py-3">{u.phone || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2 py-1 rounded-full text-xs ${
                          (u.role || "").toLowerCase() === "admin"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-gray-50 text-gray-700 border border-gray-200"
                        }`}>
                          {u.role || "user"}
                        </span>
                      </td>
                    </tr>
                  ))}

                  {users.length === 0 && (
                    <tr className="border-t">
                      <td className="px-4 py-6 text-gray-500" colSpan={5}>
                        Няма намерени профили.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t text-xs text-gray-500">
              * Тази страница ще работи само ако RLS policy за admin е активна (което вече направи).
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
