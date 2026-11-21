import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare, XCircle, CheckCircle, Loader2, Pencil, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import SocietyVerificationModal, { CommunityKind, CommunityRecord } from "../components/SocietyVerificationModal";
import type { EditCommunityState } from "./AddCommunityPage";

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

// Tabs backed by a real, wired-up entity type. Groups remains a
// "Coming soon" placeholder until that entity exists too.
const KIND_BY_TAB: Partial<Record<CommunityTab, CommunityKind>> = {
  societies: "society",
  organizations: "organization",
  institutes: "institute",
};

export default function CommunityVerificationPage() {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const [communityTab, setCommunityTab] = useState<CommunityTab>("societies");
  const [records, setRecords] = useState<CommunityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [selectedRecord, setSelectedRecord] = useState<CommunityRecord | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const activeKind = KIND_BY_TAB[communityTab] ?? null;
  const prefix = activeKind === "society" ? "society" : activeKind === "institute" ? "institute" : "organization";
  const idParam = activeKind === "society" ? "societyId" : activeKind === "institute" ? "instituteId" : "organizationId";
  const entityLabel = activeKind === "society" ? "Society" : activeKind === "institute" ? "Institute" : "Organization";
  const listKey = activeKind === "society" ? "societies" : activeKind === "institute" ? "institutes" : "organizations";

  const fetchRecords = useCallback(async () => {
    if (!session || !activeKind) return;
    try {
      const statusParam = filter === "all" ? "" : `&status=${filter}`;
      const res = await fetch(
        `${SITE_URL}/admin/${prefix}-verifications?sessionToken=${encodeURIComponent(session.token)}${statusParam}`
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
      setRecords(data[listKey] ?? []);
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, filter, logout, activeKind, prefix, listKey]);

  useEffect(() => {
    if (!activeKind) return;
    setLoading(true);
    fetchRecords();
  }, [fetchRecords, activeKind]);

  useEffect(() => {
    if (!activeKind) return;
    const id = setInterval(fetchRecords, 15_000);
    return () => clearInterval(id);
  }, [fetchRecords, activeKind]);

  function handleEdit(record: CommunityRecord) {
    if (!activeKind) return;
    const edit: EditCommunityState = {
      kind: activeKind,
      id: record._id,
      name: record.name,
      address: record.address,
      city: record.city,
      country: record.country,
      pincode: record.pincode,
      landmark: record.landmark,
      latitude: record.latitude,
      longitude: record.longitude,
      imageUrl: record.imageUrl,
    };
    navigate("/communities", { state: { edit } });
  }

  async function handleApprove(id: string) {
    setActionLoading(id);
    try {
      await fetch(`${SITE_URL}/admin/${prefix}-approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, [idParam]: id }),
      });
      await fetchRecords();
    } finally {
      setActionLoading(null);
    }
  }

  async function handleReject(id: string) {
    setActionLoading(id);
    try {
      await fetch(`${SITE_URL}/admin/${prefix}-reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, [idParam]: id }),
      });
      await fetchRecords();
    } finally {
      setActionLoading(null);
    }
  }

  async function handleDismiss(id: string) {
    setActionLoading(id);
    try {
      await fetch(`${SITE_URL}/admin/${prefix}-dismiss`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, [idParam]: id }),
      });
      await fetchRecords();
    } finally {
      setActionLoading(null);
    }
  }

  const counts = {
    all: records.length,
    pending: records.filter((r) => r.verificationStatus === "pending").length,
    approved: records.filter((r) => r.verificationStatus === "approved").length,
    rejected: records.filter((r) => r.verificationStatus === "rejected").length,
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

      {/* Tabs without a wired-up entity yet: coming soon */}
      {!activeKind ? (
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
                    {entityLabel} Name
                  </th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                    Address
                  </th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                    {entityLabel} Admin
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
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-gray-400 text-sm">
                      No {entityLabel.toLowerCase()} verification requests found.
                    </td>
                  </tr>
                ) : (
                  records.map((record) => (
                    <tr key={record._id} className="hover:bg-gray-50 transition-colors">
                      {/* Name */}
                      <td className="px-4 py-3">
                        <button
                          className="flex items-center gap-2 text-left"
                          onClick={() => setSelectedRecord(record)}
                        >
                          {record.imageUrl ? (
                            <img
                              src={record.imageUrl}
                              alt={record.name}
                              className="w-8 h-8 rounded-lg object-cover flex-shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-[#1B2B4A]/10 flex items-center justify-center flex-shrink-0 text-[#1B2B4A] text-xs font-bold">
                              {record.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span className="font-medium text-gray-900 hover:text-blue-600 transition-colors">
                            {record.name}
                          </span>
                        </button>
                      </td>

                      {/* Address */}
                      <td className="px-4 py-3 text-gray-600 max-w-[180px]">
                        <p className="line-clamp-2 text-sm">{record.address}</p>
                        <p className="text-xs text-gray-400">{record.city}, {record.country}</p>
                      </td>

                      {/* Admin */}
                      <td className="px-4 py-3 font-medium text-gray-700">{record.adminName}</td>

                      {/* Admin Email */}
                      <td className="px-4 py-3 text-gray-500 text-xs">{record.adminEmail}</td>

                      {/* Admin Phone */}
                      <td className="px-4 py-3 text-gray-500 text-xs">{record.adminPhone ?? "—"}</td>

                      {/* Submitted on */}
                      <td className="px-4 py-3 text-gray-600">{formatDateTime(record.submittedAt)}</td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_BADGE[record.verificationStatus]}`}>
                          {record.verificationStatus.charAt(0).toUpperCase() + record.verificationStatus.slice(1)}
                        </span>
                        {record.hiddenFromCreator && (
                          <span className="ml-1.5 inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">
                            Hidden
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            title="Edit"
                            onClick={() => handleEdit(record)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-[#1B2B4A] hover:bg-gray-100 transition-colors"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            title="Send Message"
                            onClick={() => setSelectedRecord(record)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <MessageSquare size={16} />
                          </button>
                          {record.verificationStatus === "pending" && (
                          <>
                          <button
                            title="Reject"
                            disabled={actionLoading === record._id}
                            onClick={() => handleReject(record._id)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                          >
                            {actionLoading === record._id
                              ? <Loader2 size={16} className="animate-spin" />
                              : <XCircle size={16} />
                            }
                          </button>
                          <button
                            title="Accept"
                            disabled={actionLoading === record._id}
                            onClick={() => handleApprove(record._id)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-green-600 hover:bg-green-50 transition-colors disabled:opacity-40"
                          >
                            <CheckCircle size={16} />
                          </button>
                          </>
                          )}
                          {record.verificationStatus === "rejected" && !record.hiddenFromCreator && (
                          <button
                            title="Delete Request (hides it from the user's app)"
                            disabled={actionLoading === record._id}
                            onClick={() => handleDismiss(record._id)}
                            className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                          >
                            {actionLoading === record._id
                              ? <Loader2 size={16} className="animate-spin" />
                              : <Trash2 size={16} />
                            }
                          </button>
                          )}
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
      {selectedRecord && session && activeKind && (
        <SocietyVerificationModal
          kind={activeKind}
          record={selectedRecord}
          sessionToken={session.token}
          onClose={() => setSelectedRecord(null)}
          onApprove={handleApprove}
          onReject={handleReject}
          onDismiss={handleDismiss}
        />
      )}
    </div>
  );
}
