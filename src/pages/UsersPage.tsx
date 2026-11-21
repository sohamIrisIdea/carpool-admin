import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, CheckCircle2, Loader2, Search, Trash2, UserCog } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

interface UserListItem {
  _id: string;
  name: string;
  email: string;
  phone: string | null;
  photoURL: string | null;
  createdAt: number;
  suspendedAt: number | null;
  suspendedReason: string | null;
  deletedAt: number | null;
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function UsersPage() {
  const { session } = useAuth();
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [actingOnId, setActingOnId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      const res = await fetch(`${SITE_URL}/admin/users?sessionToken=${encodeURIComponent(session.token)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.users)) setUsers(data.users);
    } catch {
      // non-fatal — list just stays as-is
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone ?? "").toLowerCase().includes(q)
    );
  }, [users, search]);

  async function handleSuspend(user: UserListItem) {
    if (!session?.token) return;
    const reason = window.prompt(`Why is ${user.name} being suspended? (optional)`);
    if (reason === null) return;
    setActingOnId(user._id);
    setError(null);
    try {
      const res = await fetch(`${SITE_URL}/admin/suspend-user`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, userId: user._id, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to suspend user");
      setUsers((prev) =>
        prev.map((u) =>
          u._id === user._id ? { ...u, suspendedAt: Date.now(), suspendedReason: reason || null } : u
        )
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActingOnId(null);
    }
  }

  async function handleUnsuspend(user: UserListItem) {
    if (!session?.token) return;
    setActingOnId(user._id);
    setError(null);
    try {
      const res = await fetch(`${SITE_URL}/admin/unsuspend-user`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, userId: user._id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to unsuspend user");
      setUsers((prev) =>
        prev.map((u) => (u._id === user._id ? { ...u, suspendedAt: null, suspendedReason: null } : u))
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActingOnId(null);
    }
  }

  async function handleDelete(user: UserListItem) {
    if (!session?.token) return;
    const confirmed = window.confirm(
      `Delete ${user.name}'s account? This cancels their rides, removes them from their communities, ` +
        `and anonymizes their profile. It can't be undone. Their Firebase login will still technically ` +
        `work afterward, but their data will be gone. Continue?`
    );
    if (!confirmed) return;
    setActingOnId(user._id);
    setError(null);
    try {
      const res = await fetch(`${SITE_URL}/admin/delete-user`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, userId: user._id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to delete user");
      setUsers((prev) => prev.map((u) => (u._id === user._id ? { ...u, deletedAt: Date.now() } : u)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActingOnId(null);
    }
  }

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center gap-3 mb-1">
        <UserCog size={24} className="text-[#1B2B4A]" />
        <h1 className="text-2xl font-bold text-[#1B2B4A]">Users</h1>
      </div>
      <p className="text-sm text-gray-500 mb-6">
        Every user on the platform. Suspending blocks posting and requesting rides; deleting runs the
        same cleanup as a user deleting their own account.
      </p>

      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, or phone…"
          className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
        />
      </div>

      {error && (
        <div className="rounded-lg px-3 py-2.5 text-sm bg-red-50 text-red-700 border border-red-200 mb-4">
          {error}
        </div>
      )}

      {!loading && (
        <p className="text-xs text-gray-500 mb-2">
          Showing {filteredUsers.length} of {users.length} user{users.length === 1 ? "" : "s"}
        </p>
      )}

      <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-gray-500 py-10 justify-center">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-6 text-sm text-gray-500 text-center">
            {users.length === 0 ? "No users yet." : "No matches for this search."}
          </div>
        ) : (
          filteredUsers.map((u) => (
            <div key={u._id} className="flex items-center gap-3 px-5 py-4">
              {u.photoURL ? (
                <img src={u.photoURL} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#1B2B4A]/10 flex items-center justify-center flex-shrink-0 text-[#1B2B4A] text-xs font-bold">
                  {u.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-800 truncate">{u.name}</p>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {u.email}
                  {u.phone ? ` · ${u.phone}` : ""} · Joined {formatDate(u.createdAt)}
                </p>
              </div>

              {u.deletedAt ? (
                <span className="flex-shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">
                  Deleted
                </span>
              ) : u.suspendedAt ? (
                <span
                  title={u.suspendedReason ?? undefined}
                  className="flex-shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-700"
                >
                  Suspended
                </span>
              ) : null}

              {!u.deletedAt && (
                <button
                  title={u.suspendedAt ? "Unsuspend" : "Suspend"}
                  onClick={() => (u.suspendedAt ? handleUnsuspend(u) : handleSuspend(u))}
                  disabled={actingOnId === u._id}
                  className={`flex-shrink-0 p-1.5 rounded-md transition-colors disabled:opacity-50 ${
                    u.suspendedAt ? "text-green-600 hover:bg-green-50" : "text-amber-600 hover:bg-amber-50"
                  }`}
                >
                  {u.suspendedAt ? <CheckCircle2 size={16} /> : <Ban size={16} />}
                </button>
              )}
              {!u.deletedAt && (
                <button
                  title="Delete"
                  onClick={() => handleDelete(u)}
                  disabled={actingOnId === u._id}
                  className="flex-shrink-0 p-1.5 rounded-md text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
