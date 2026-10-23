import { useState, useEffect, useCallback } from "react";
import { Loader2, CheckCircle, XCircle, AlertTriangle, MessageSquare } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

interface Review {
  requestId: string;
  rideId: string;
  driverId: string | null;
  driverName: string;
  passengerId: string;
  passengerName: string;
  destinationName: string;
  farePerSeat: number | null;
  seatsRequired: number;
  selfConfirmedArrivalAt: number | null;
  driverConfirmedPaymentReceived: boolean | null;
  driverConfirmedPaymentAt: number | null;
  paymentProofStatus: "pending_review" | "approved" | "rejected" | null;
  paymentProofUrl: string | null;
  paymentProofSubmittedAt: number | null;
  paymentProofRejectionReason: string | null;
  createdAt: number;
}

type Tab = "all" | "pending" | "stuck" | "rejected" | "disputed";

function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// A driver who said "no" while the passenger has already uploaded a
// screenshot is the "obviously lying" case the user described — flag it
// distinctly from a driver who just hasn't answered yet.
function isDisputed(r: Review) {
  return r.driverConfirmedPaymentReceived === false && !!r.paymentProofUrl;
}

export default function DirectPayReviewsPage() {
  const { session, logout } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("all");
  const [selected, setSelected] = useState<Review | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [warnMessage, setWarnMessage] = useState("");
  const [warnSent, setWarnSent] = useState(false);

  const fetchReviews = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/payment-proof-reviews?sessionToken=${encodeURIComponent(session.token)}&view=all`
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
      setReviews(data.reviews ?? []);
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, logout]);

  useEffect(() => {
    setLoading(true);
    fetchReviews();
  }, [fetchReviews]);

  useEffect(() => {
    const id = setInterval(fetchReviews, 15_000);
    return () => clearInterval(id);
  }, [fetchReviews]);

  async function handleReview(requestId: string, approve: boolean, rejectionReason?: string) {
    setActionLoading(requestId);
    try {
      const res = await fetch(`${SITE_URL}/admin/review-payment-proof`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, requestId, approve, rejectionReason }),
      });
      const body = await res.json();
      if (!res.ok) {
        alert(body.error ?? "Review failed");
        return;
      }
      setSelected(null);
      setRejectReason("");
      await fetchReviews();
    } finally {
      setActionLoading(null);
    }
  }

  async function handleWarnDriver() {
    if (!selected?.driverId || !warnMessage.trim()) return;
    setActionLoading(`warn-${selected.requestId}`);
    try {
      await fetch(`${SITE_URL}/admin/send-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken: session?.token,
          userId: selected.driverId,
          message: warnMessage.trim(),
        }),
      });
      setWarnSent(true);
      setWarnMessage("");
      setTimeout(() => setWarnSent(false), 2500);
    } finally {
      setActionLoading(null);
    }
  }

  const counts = {
    all: reviews.length,
    pending: reviews.filter((r) => r.paymentProofStatus === "pending_review").length,
    stuck: reviews.filter((r) => !r.paymentProofStatus).length,
    rejected: reviews.filter((r) => r.paymentProofStatus === "rejected").length,
    disputed: reviews.filter(isDisputed).length,
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: "all", label: `All in progress (${counts.all})` },
    { key: "pending", label: `Pending review (${counts.pending})` },
    { key: "stuck", label: `Stuck — no proof (${counts.stuck})` },
    { key: "rejected", label: `Rejected (${counts.rejected})` },
    { key: "disputed", label: `Disputed (${counts.disputed})` },
  ];

  const filtered = reviews.filter((r) => {
    if (tab === "all") return true;
    if (tab === "pending") return r.paymentProofStatus === "pending_review";
    if (tab === "stuck") return !r.paymentProofStatus;
    if (tab === "rejected") return r.paymentProofStatus === "rejected";
    if (tab === "disputed") return isDisputed(r);
    return true;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Direct-Pay Reviews</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Rides paid directly driver-to-passenger (no Razorpay) — review each passenger's payment
          screenshot before their ride completes.
        </p>
      </div>

      {fetchError && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {fetchError}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-3 flex gap-2 flex-wrap mb-4">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors border ${
              tab === key
                ? "bg-[#1B2B4A] text-white border-[#1B2B4A]"
                : "text-gray-600 border-gray-300 hover:border-gray-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Passenger / Driver
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Ride
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Fare
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Driver said
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                Proof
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
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-16 text-center text-gray-400 text-sm">
                  Nothing here right now.
                </td>
              </tr>
            ) : (
              filtered.map((r) => (
                <tr key={r.requestId} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{r.passengerName}</div>
                    <div className="text-gray-400 text-xs">Driver: {r.driverName}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div>{r.destinationName}</div>
                    <div className="text-gray-400 text-xs">
                      {r.selfConfirmedArrivalAt
                        ? `Arrived ${formatDateTime(r.selfConfirmedArrivalAt)}`
                        : "Arrival not confirmed yet"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-700">
                    {r.farePerSeat != null ? `₹${r.farePerSeat * r.seatsRequired}` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {r.driverConfirmedPaymentReceived === true ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-green-100 text-green-700">
                        Yes, received
                      </span>
                    ) : r.driverConfirmedPaymentReceived === false ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-red-100 text-red-700">
                        <AlertTriangle size={12} /> Says no
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">Not answered</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {r.paymentProofStatus === "pending_review" ? (
                      <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                        Pending review
                      </span>
                    ) : r.paymentProofStatus === "rejected" ? (
                      <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-red-100 text-red-700">
                        Rejected — re-upload pending
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">No proof yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setSelected(r)}
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between bg-[#1B2B4A] px-5 py-4">
              <h2 className="text-white font-semibold">
                {selected.passengerName} → {selected.driverName}
              </h2>
              <button
                onClick={() => {
                  setSelected(null);
                  setRejectReason("");
                }}
                className="text-white/70 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="text-sm text-gray-600">
                <div>
                  Ride to <span className="font-medium text-gray-900">{selected.destinationName}</span>
                </div>
                <div>
                  Fare:{" "}
                  <span className="font-medium text-gray-900">
                    {selected.farePerSeat != null
                      ? `₹${selected.farePerSeat * selected.seatsRequired}`
                      : "—"}
                  </span>
                </div>
                <div>
                  Driver's answer:{" "}
                  <span className="font-medium text-gray-900">
                    {selected.driverConfirmedPaymentReceived === true
                      ? "Received"
                      : selected.driverConfirmedPaymentReceived === false
                      ? "Says not received"
                      : "Not answered yet"}
                  </span>
                </div>
                {isDisputed(selected) && (
                  <div className="mt-2 flex items-center gap-1.5 text-red-600 text-xs font-medium bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    <AlertTriangle size={14} />
                    Driver says they didn't receive payment, but the passenger has a screenshot.
                    Review the evidence below, approve/reject accordingly, and consider warning the
                    driver.
                  </div>
                )}
              </div>

              {selected.paymentProofUrl ? (
                <img
                  src={selected.paymentProofUrl}
                  alt="Payment proof"
                  className="w-full rounded-lg border border-gray-200"
                />
              ) : (
                <div className="text-sm text-gray-400 border border-dashed border-gray-300 rounded-lg py-8 text-center">
                  No screenshot uploaded yet — this passenger needs manual follow-up (call them,
                  warn, or take account action).
                </div>
              )}

              {selected.paymentProofStatus === "rejected" && selected.paymentProofRejectionReason && (
                <p className="text-xs text-gray-500">
                  Previously rejected: "{selected.paymentProofRejectionReason}"
                </p>
              )}

              {selected.paymentProofUrl && selected.paymentProofStatus !== "approved" && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    disabled={actionLoading === selected.requestId}
                    onClick={() => handleReview(selected.requestId, true)}
                    className="flex items-center gap-1.5 bg-green-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
                  >
                    {actionLoading === selected.requestId ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <CheckCircle size={14} />
                    )}
                    Approve
                  </button>
                  <input
                    type="text"
                    placeholder="Rejection reason (required to reject)"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                  />
                  <button
                    disabled={actionLoading === selected.requestId || !rejectReason.trim()}
                    onClick={() => handleReview(selected.requestId, false, rejectReason)}
                    className="flex items-center gap-1.5 bg-red-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50"
                  >
                    <XCircle size={14} />
                    Reject
                  </button>
                </div>
              )}

              <div className="pt-3 border-t border-gray-100 space-y-2">
                <label className="block text-xs font-medium text-gray-500">
                  Warn the driver (sends as a message from support)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="e.g. Please confirm payments honestly — a passenger's proof contradicted your answer."
                    value={warnMessage}
                    onChange={(e) => setWarnMessage(e.target.value)}
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                  />
                  <button
                    disabled={actionLoading === `warn-${selected.requestId}` || !warnMessage.trim()}
                    onClick={handleWarnDriver}
                    className="flex items-center gap-1.5 bg-amber-500 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-amber-600 disabled:opacity-50 whitespace-nowrap"
                  >
                    {actionLoading === `warn-${selected.requestId}` ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <MessageSquare size={14} />
                    )}
                    Warn driver
                  </button>
                </div>
                {warnSent && <p className="text-xs text-green-600">Message sent.</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
