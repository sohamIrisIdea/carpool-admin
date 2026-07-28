import { useState, useEffect, useCallback } from "react";
import { MessageSquare, XCircle, CheckCircle, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import SocietyVerificationModal, { SocietyRecord } from "../components/SocietyVerificationModal";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

type StatusFilter = "all" | "pending" | "approved" | "rejected";
type CommunityTab = "societies" | "organizations" | "institutes" | "groups";

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

export default function CommunityVerificationPage() {
  const { session, logout } = useAuth();
  const [communityTab, setCommunityTab] = useState<CommunityTab>("societies");
  const [societies, setSocieties] = useState<SocietyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [selectedSociety, setSelectedSociety] = useState<SocietyRecord | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchSocieties = useCallback(async () => {
    if (!session) return;
    try {
      const statusParam = filter === "all" ? "" : `&status=${filter}`;
      const res = await fetch(
        `${SITE_URL}/admin/society-verifications?sessionToken=${encodeURIComponent(session.token)}${statusParam}`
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
      setSocieties(data.societies ?? []);
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, filter, logout]);

  useEffect(() => {
    if (communityTab !== "societies") return;
    setLoading(true);
    fetchSocieties();
  }, [fetchSocieties, communityTab]);

  useEffect(() => {
    if (communityTab !== "societies") return;
    const id = setInterval(fetchSocieties, 15_000);
    return () => clearInterval(id);
  }, [fetchSocieties, communityTab]);

  async function handleApprove(societyId: string) {
    setActionLoading(societyId);
    try {
      await fetch(`${SITE_URL}/admin/society-approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, societyId }),
      });
      await fetchSocieties();
    } finally {
      setActionLoading(null);
    }
  }

  async function handleReject(societyId: string) {
    setActionLoading(societyId);
    try {
      await fetch(`${SITE_URL}/admin/society-reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, societyId }),
      });
      await fetchSocieties();
    } finally {
      setActionLoading(null);
    }
  }

  const counts = {
    all: societies.length,
    pending: societies.filter((s) => s.verificationStatus === "pending").length,
    approved: societies.filter((s) => s.verificationStatus === "approved").length,
    rejected: societies.filter((s) => s.verificationStatus === "rejected").length,
  };

  const filterTabs: { key: StatusFilter; label: string }[] = [
    { key: "all", label: `All Requests (${counts.all})` },
    { key: "approved", label: `Verified (${counts.approved})` },
    { key: "pending", label: `Pending (${counts.pending})` },
    { key: "rejected", label: `Rejected (${counts.rejected})` },
  ];

  const communityTabs: { key: CommunityTab; label: string }[] = [
    { key: "societies", label: "Societies" },
    { key: "organizations", label: "Organizations" },
    { key: "institutes", label: "Institutes" },
    { key: "groups", label: "Groups" },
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
        <h1 className="text-2xl font-bold text-gray-900">Community Verification</h1>
        <p className="text-gray-500 text-sm mt-0.5">Review and manage organizational trust networks.</p>
      </div>

      {/* Community type tabs */}
      <div className="border-b border-gray-200 mb-5">
        <nav className="flex gap-1">
          {communityTabs.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setCommunityTab(key)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                communityTab === key
                  ? "border-[#1B2B4A] text-[#1B2B4A]"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Non-societies tabs: coming soon */}
      {communityTab !== "societies" ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-7 h-7 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
          <p className="text-gray-500 text-sm">Coming soon</p>
        </div>
      ) : (
        <>
          {/* Filter tabs */}
          <div className="bg-white rounded-xl border border-gray-200 p-3 flex gap-2 flex-wrap mb-4">
            <span className="text-sm font-medium text-gray-500 self-center mr-1">FILTERS:</span>
            {filterTabs.map(({ key, label }) => (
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
                    Society Name
                  </th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                    Address
                  </th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                    Society Admin
                  </th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                    Admin Email
                  </th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                    Admin Phone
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
                    <td colSpan={8} className="py-16 text-center">
                      <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
                    </td>
                  </tr>
                ) : societies.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-gray-400 text-sm">
                      No society verification requests found.
                    </td>
                  </tr>
                ) : (
                  societies.map((society) => (
                    <tr key={society._id} className="hover:bg-gray-50 transition-colors">
                      {/* Society name */}
                      <td className="px-4 py-3">
                        <button
                          className="flex items-center gap-2 text-left"
                          onClick={() => setSelectedSociety(society)}
                        >
                          {society.imageUrl ? (
                            <img
                              src={society.imageUrl}
                              alt={society.name}
                              className="w-8 h-8 rounded-lg object-cover flex-shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-[#1B2B4A]/10 flex items-center justify-center flex-shrink-0 text-[#1B2B4A] text-xs font-bold">
                              {society.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span className="font-medium text-gray-900 hover:text-blue-600 transition-colors">
                            {society.name}
                          </span>
                        </button>
                      </td>

                      {/* Address */}
                      <td className="px-4 py-3 text-gray-600 max-w-[180px]">
                        <p className="line-clamp-2 text-sm">{society.address}</p>
                        <p className="text-xs text-gray-400">{society.city}, {society.country}</p>
                      </td>

                      {/* Society Admin */}
                      <td className="px-4 py-3 font-medium text-gray-700">{society.adminName}</td>

                      {/* Admin Email */}
                      <td className="px-4 py-3 text-gray-500 text-xs">{society.adminEmail}</td>

                      {/* Admin Phone */}
                      <td className="px-4 py-3 text-gray-500 text-xs">{society.adminPhone ?? "—"}</td>

                      {/* Submitted on */}
                      <td className="px-4 py-3 text-gray-600">{formatDateTime(society.submittedAt)}</td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_BADGE[society.verificationStatus]}`}>
                          {society.verificationStatus.charAt(0).toUpperCase() + society.verificationStatus.slice(1)}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            title="Send Message"
                            onClick={() => setSelectedSociety(society)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <MessageSquare size={16} />
                          </button>
                          <button
                            title="Reject"
                            disabled={actionLoading === society._id}
                            onClick={() => handleReject(society._id)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                          >
                            {actionLoading === society._id
                              ? <Loader2 size={16} className="animate-spin" />
                              : <XCircle size={16} />
                            }
                          </button>
                          <button
                            title="Accept"
                            disabled={actionLoading === society._id}
                            onClick={() => handleApprove(society._id)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors disabled:opacity-40"
                          >
                            <CheckCircle size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modal */}
      {selectedSociety && session && (
        <SocietyVerificationModal
          society={selectedSociety}
          sessionToken={session.token}
          onClose={() => setSelectedSociety(null)}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  );
}
