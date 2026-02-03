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

  const cooldownMs = 60_000;
  const [inviteCooldownUntil, setInviteCooldownUntil] = useState(0);

  const cooldownLeftMs = Math.max(0, inviteCooldownUntil - Date.now());
  const cooldownLeftSec = Math.ceil(cooldownLeftMs / 1000);
  const isInviteLocked = cooldownLeftMs > 0;

  async function handleInvite() {
    const email = inviteEmail.trim().toLowerCase();
    setInviteError("");
    setInviteStatus("");

    if (!email) {
      setInviteError("Въведете имейл адрес");
      return;
    }

    if (isInviteLocked) {
      setInviteError(`Изчакай ${cooldownLeftSec} сек. преди нова покана.`);
      return;
    }

    // 🔒 заключваме веднага (anti-spam)
    setInviteCooldownUntil(Date.now() + cooldownMs);

    try {
      const { data, error } = await supabase.functions.invoke("invite-user", {
        body: { email, role: "user" },
      });

      if (error) {
        const msg = (error.message || "").toLowerCase();

        if (
          msg.includes("rate limit") ||
          msg.includes("too many") ||
          msg.includes("email rate")
        ) {
          setInviteError(
            "Достигнат е лимитът за изпращане. Изчакай 1 минута и опитай отново."
          );
          return;
        }

        // при други грешки отключваме
        setInviteCooldownUntil(0);
        setInviteError(error.message);
        return;
      }

      setInviteStatus(`Поканата е изпратена към ${email}`);
      setInviteEmail("");
    } catch (err: any) {
      setInviteCooldownUntil(0);
      setInviteError(err?.message || "Грешка при изпращане");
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
      setError(error.message || "Грешка при зареждане");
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
            className="px-3 py-2 rounded-lg bg-white/10 text-white border border-white/20"
          />

          <button
            onClick={handleInvite}
            disabled={isInviteLocked}
            className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isInviteLocked ? `Изчакай (${cooldownLeftSec}s)` : "Покани"}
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

        {loading && <div className="text-white/90">Зареждане...</div>}

        {!loading && !error && (
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="px-4 py-3 border-b font-semibold">
              Общо: {users.length}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
