import { useState, useEffect, useCallback } from "react";
import { MessageSquare, XCircle, CheckCircle, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import VerificationModal from "../components/VerificationModal";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

type StatusFilter = "all" | "pending" | "verified" | "rejected";

interface VerificationUser {
  _id: string;
  name: string;
  email: string;
  phone: string | null;
  photoURL: string | null;
  idDocType: string | null;
  idDocMimeType: string | null;
  idVerificationStatus: "pending" | "verified" | "rejected" | null;
  idDocSubmittedAt: number;
  createdAt: number;
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  verified: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function IdentityVerificationPage() {
  const { session, logout } = useAuth();
  const [users, setUsers] = useState<VerificationUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [selectedUser, setSelectedUser] = useState<VerificationUser | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!session) return;
    try {
      const statusParam = filter === "all" ? "" : `&status=${filter}`;
      const res = await fetch(
        `${SITE_URL}/admin/verifications?sessionToken=${encodeURIComponent(session.token)}${statusParam}`
      );
      if (res.status === 401) {
        await logout();
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        setFetchError(`Server error (${res.status}). Please refresh.`);
        return;
      }
      const data = await res.json();
      setFetchError(null);
      setUsers(data.users ?? []);
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, filter, logout]);

  // Initial load + re-fetch when filter changes
  useEffect(() => {
    setLoading(true);
    fetchUsers();
  }, [fetchUsers]);

  // Poll every 15 seconds
  useEffect(() => {
    const id = setInterval(fetchUsers, 15_000);
    return () => clearInterval(id);
  }, [fetchUsers]);

  async function handleApprove(userId: string) {
    setActionLoading(userId);
    try {
      await fetch(`${SITE_URL}/admin/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, userId }),
      });
      await fetchUsers();
    } finally {
      setActionLoading(null);
    }
  }

  async function handleReject(userId: string) {
    setActionLoading(userId);
    try {
      await fetch(`${SITE_URL}/admin/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, userId }),
      });
      await fetchUsers();
    } finally {
      setActionLoading(null);
    }
  }

  // Counts from all-users data (when showing "all" we always have everything)
  const allUsers = users;
  const counts = {
    all: allUsers.length,
    pending: allUsers.filter((u) => u.idVerificationStatus === "pending").length,
    verified: allUsers.filter((u) => u.idVerificationStatus === "verified").length,
    rejected: allUsers.filter((u) => u.idVerificationStatus === "rejected").length,
  };

  const tabs: { key: StatusFilter; label: string }[] = [
    { key: "all", label: `All Requests (${counts.all})` },
    { key: "verified", label: `Accepted (${counts.verified})` },
    { key: "pending", label: `Pending (${counts.pending})` },
    { key: "rejected", label: `Rejected (${counts.rejected})` },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Error banner */}
      {fetchError && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 flex items-center gap-2">
          <span className="font-semibold">Error:</span> {fetchError}
        </div>
      )}

      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Identity Verification</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Manage and verify user submitted identification documents.
        </p>
      </div>

      {/* Filter tabs */}
      <div className="bg-white rounded-xl border border-gray-200 p-3 flex gap-2 flex-wrap mb-4">
        <span className="text-sm font-medium text-gray-500 self-center mr-1">FILTERS:</span>
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors border ${
              filter === key
                ? "bg-[#1B2B4A] text-white border-[#1B2B4A]"
                : "text-gray-600 border-gray-300 hover:border-gray-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Member Name
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Contact Info
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Document Type
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Submitted On
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Status
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-16 text-center">
                  <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-16 text-center text-gray-400 text-sm">
                  No verification requests found.
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user._id} className="hover:bg-gray-50 transition-colors">
                  {/* Member name */}
                  <td className="px-4 py-3">
                    <button
                      className="flex items-center gap-3 text-left"
                      onClick={() => setSelectedUser(user)}
                    >
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.name}
                          className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#1B2B4A] flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                          {user.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span className="font-medium text-gray-900 hover:text-blue-600 transition-colors">
                        {user.name}
                      </span>
                    </button>
                  </td>

                  {/* Contact info */}
                  <td className="px-4 py-3 text-gray-600">
                    <div>{user.phone ?? "—"}</div>
                    <div className="text-gray-400 text-xs">{user.email}</div>
                  </td>

                  {/* Doc type */}
                  <td className="px-4 py-3 text-blue-600 font-medium">
                    {user.idDocType ?? "—"}
                  </td>

                  {/* Submitted on */}
                  <td className="px-4 py-3 text-gray-600">
                    {formatDateTime(user.idDocSubmittedAt)}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3">
                    {user.idVerificationStatus && (
                      <span
                        className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_BADGE[user.idVerificationStatus]}`}
                      >
                        {user.idVerificationStatus.charAt(0).toUpperCase() +
                          user.idVerificationStatus.slice(1)}
                      </span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {/* Message */}
                      <button
                        title="Send Message"
                        onClick={() => setSelectedUser(user)}
                        className="p-1.5 rounded-md text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      >
                        <MessageSquare size={16} />
                      </button>

                      {/* Reject */}
                      <button
                        title="Reject"
                        disabled={actionLoading === user._id}
                        onClick={() => handleReject(user._id)}
                        className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                      >
                        {actionLoading === user._id ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <XCircle size={16} />
                        )}
                      </button>

                      {/* Approve */}
                      <button
                        title="Accept"
                        disabled={actionLoading === user._id}
                        onClick={() => handleApprove(user._id)}
                        className="p-1.5 rounded-md text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors disabled:opacity-40"
                      >
                        <CheckCircle size={16} />
                      </button>

                      {/* Review (open modal) */}
                      <button
                        onClick={() => setSelectedUser(user)}
                        className="text-xs font-medium text-blue-600 hover:underline ml-1"
                      >
                        Review
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {selectedUser && session && (
        <VerificationModal
          user={selectedUser}
          sessionToken={session.token}
          onClose={() => setSelectedUser(null)}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  );
}
