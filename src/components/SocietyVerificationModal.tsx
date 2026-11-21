import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  X, Mail, Phone, Calendar, CheckCircle, XCircle, MessageSquare,
  Loader2, Send, Trash2, MapPin, Eye, Pencil,
} from "lucide-react";
import type { EditCommunityState } from "../pages/AddCommunityPage";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

export type CommunityKind = "society" | "organization" | "institute";

// Normalized shape shared by both /admin/society-verifications and
// /admin/organization-verifications so this one component can render either.
export interface CommunityRecord {
  _id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  pincode: string | null;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  verificationStatus: "pending" | "approved" | "rejected";
  hiddenFromCreator?: boolean;
  submittedAt: number;
  documentMimeType: string | null;
  documentType: string | null;
  imageUrl: string | null;
  adminName: string;
  adminEmail: string;
  adminPhone: string | null;
  adminId: string;
}

interface AdminMessage {
  _id: string;
  message: string;
  sentAt: number;
}

interface Props {
  kind: CommunityKind;
  record: CommunityRecord;
  sessionToken: string;
  onClose: () => void;
  onApprove: (id: string) => Promise<void>;
  onReject: (id: string) => Promise<void>;
  onDismiss: (id: string) => Promise<void>;
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function formatShort(ts: number) {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

export default function SocietyVerificationModal({
  kind, record, sessionToken, onClose, onApprove, onReject, onDismiss,
}: Props) {
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<"approve" | "reject" | "dismiss" | null>(null);
  const [showMessageCompose, setShowMessageCompose] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [messageSending, setMessageSending] = useState(false);
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const navigate = useNavigate();

  const prefix = kind === "society" ? "society" : kind === "institute" ? "institute" : "organization";
  const idParam = kind === "society" ? "societyId" : kind === "institute" ? "instituteId" : "organizationId";
  const entityLabel = kind === "society" ? "Society" : kind === "institute" ? "Institute" : "Organization";
  const documentLabel = kind === "society" ? "Address Proof" : "Verification Document";

  function handleEdit() {
    const edit: EditCommunityState = {
      kind,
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

  useEffect(() => {
    setDocLoading(true);
    fetch(
      `${SITE_URL}/admin/${prefix}-document-url?sessionToken=${encodeURIComponent(sessionToken)}&${idParam}=${encodeURIComponent(record._id)}`
    )
      .then((r) => r.json())
      .then((data) => setDocUrl(data.url ?? null))
      .catch(() => setDocUrl(null))
      .finally(() => setDocLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record._id, sessionToken, prefix]);

  useEffect(() => {
    fetchMessages();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record._id, sessionToken]);

  async function fetchMessages() {
    try {
      const res = await fetch(
        `${SITE_URL}/admin/${prefix}-messages?sessionToken=${encodeURIComponent(sessionToken)}&${idParam}=${encodeURIComponent(record._id)}`
      );
      const data = await res.json();
      setMessages(data.messages ?? []);
    } catch {
      setMessages([]);
    }
  }

  async function handleApprove() {
    setActionLoading("approve");
    try { await onApprove(record._id); onClose(); }
    finally { setActionLoading(null); }
  }

  async function handleReject() {
    setActionLoading("reject");
    try { await onReject(record._id); onClose(); }
    finally { setActionLoading(null); }
  }

  async function handleDismiss() {
    setActionLoading("dismiss");
    try { await onDismiss(record._id); onClose(); }
    finally { setActionLoading(null); }
  }

  async function handleSendMessage() {
    if (!messageText.trim()) return;
    setMessageSending(true);
    try {
      await fetch(`${SITE_URL}/admin/${prefix}-send-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken, [idParam]: record._id, message: messageText.trim() }),
      });
      setMessageText("");
      setShowMessageCompose(false);
      await fetchMessages();
    } finally {
      setMessageSending(false);
    }
  }

  async function handleDeleteMessage(messageId: string) {
    setDeletingId(messageId);
    try {
      await fetch(`${SITE_URL}/admin/${prefix}-delete-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken, messageId }),
      });
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    } finally {
      setDeletingId(null);
    }
  }

  const status = record.verificationStatus;
  const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
  const isImage = record.documentMimeType?.startsWith("image/");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1B2B4A] rounded-t-2xl">
          <h2 className="text-white font-semibold text-base">{entityLabel} Verification Details</h2>
          <div className="flex items-center gap-3">
            <button
              onClick={handleEdit}
              className="flex items-center gap-1.5 text-xs font-medium text-white/80 hover:text-white border border-white/30 hover:border-white/60 rounded-lg px-2.5 py-1.5 transition-colors"
            >
              <Pencil size={13} /> Edit
            </button>
            <button onClick={onClose} className="text-white/70 hover:text-white transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Entity info card */}
          <div className="border border-gray-200 rounded-xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {record.imageUrl ? (
                  <img
                    src={record.imageUrl}
                    alt={record.name}
                    className="w-14 h-14 rounded-xl object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#1B2B4A]/10 flex items-center justify-center flex-shrink-0">
                    <MapPin size={24} className="text-[#1B2B4A]" />
                  </div>
                )}
                <div>
                  <p className="font-semibold text-gray-900 text-base">{record.name}</p>
                  <p className="text-sm text-gray-500 mt-0.5">{record.address}, {record.city}</p>
                  <span className={`inline-block mt-1 text-xs font-medium px-2.5 py-0.5 rounded-full ${STATUS_BADGE[status]}`}>
                    {statusLabel}
                  </span>
                </div>
              </div>
              <div className="text-right text-xs text-gray-500 flex-shrink-0">
                <p className="font-medium text-gray-600 mb-0.5">SUBMITTED ON</p>
                <p>{formatDate(record.submittedAt)}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600 border-t border-gray-100 pt-4">
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-semibold text-gray-600 flex-shrink-0">
                  {record.adminName.slice(0, 1).toUpperCase()}
                </div>
                <span className="font-medium text-gray-700">{record.adminName}</span>
                <span className="text-gray-400 text-xs">({entityLabel} Admin)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mail size={14} className="text-gray-400" />
                {record.adminEmail}
              </div>
              {record.adminPhone && (
                <div className="flex items-center gap-1.5">
                  <Phone size={14} className="text-gray-400" />
                  {record.adminPhone}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Calendar size={14} className="text-gray-400" />
                {record.country}
              </div>
            </div>
          </div>

          {/* Document */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              {documentLabel}
              {record.documentType && (
                <span className="ml-2 normal-case font-medium text-gray-700">— {record.documentType}</span>
              )}
            </p>
            <div className="border border-gray-200 rounded-xl overflow-hidden bg-gray-50 flex items-center justify-center min-h-48">
              {docLoading ? (
                <Loader2 size={28} className="text-gray-400 animate-spin" />
              ) : docUrl ? (
                isImage ? (
                  <img src={docUrl} alt={documentLabel} className="w-full object-contain max-h-72" />
                ) : (
                  <div className="flex flex-col items-center gap-3 py-8">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-14 h-14 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-sm text-gray-500">PDF Document</p>
                    <a
                      href={docUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-sm font-medium text-blue-600 border border-blue-200 px-4 py-2 rounded-lg hover:bg-blue-50 transition-colors"
                    >
                      <Eye size={15} />
                      Preview document
                    </a>
                  </div>
                )
              ) : (
                <p className="text-gray-400 text-sm">No document uploaded</p>
              )}
            </div>
            {/* Preview link for images too */}
            {docUrl && isImage && (
              <div className="mt-2 flex justify-end">
                <a
                  href={docUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline"
                >
                  <Eye size={13} />
                  Open full size
                </a>
              </div>
            )}
          </div>

          {/* Message history */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Messages ({messages.length})
              </p>
              <button
                onClick={() => setShowMessageCompose((v) => !v)}
                className="flex items-center gap-1.5 text-xs font-medium text-blue-600 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <MessageSquare size={13} />
                {showMessageCompose ? "Cancel" : "New Message"}
              </button>
            </div>

            {showMessageCompose && (
              <div className="mb-3 bg-blue-50 border border-blue-200 rounded-xl p-3">
                <textarea
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder={`Type feedback for the ${entityLabel.toLowerCase()} admin...`}
                  rows={3}
                  className="w-full text-sm bg-white border border-blue-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <div className="flex justify-end mt-2">
                  <button
                    onClick={handleSendMessage}
                    disabled={messageSending || !messageText.trim()}
                    className="flex items-center gap-1.5 text-sm font-medium text-white bg-blue-600 px-4 py-1.5 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    {messageSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    Send
                  </button>
                </div>
              </div>
            )}

            {messages.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">No messages sent yet.</p>
            ) : (
              <div className="space-y-2">
                {messages.map((msg) => (
                  <div key={msg._id} className="flex items-start gap-2 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800">{msg.message}</p>
                      <p className="text-xs text-gray-400 mt-1">{formatShort(msg.sentAt)}</p>
                    </div>
                    <button
                      title="Delete message"
                      onClick={() => handleDeleteMessage(msg._id)}
                      disabled={deletingId === msg._id}
                      className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0 disabled:opacity-40"
                    >
                      {deletingId === msg._id
                        ? <Loader2 size={14} className="animate-spin" />
                        : <Trash2 size={14} />
                      }
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-gray-200 bg-white rounded-b-2xl gap-3">
          {status === "pending" ? (
            <>
              <button
                onClick={handleReject}
                disabled={!!actionLoading}
                className="flex items-center gap-2 text-sm font-medium text-red-600 border border-red-300 px-4 py-2 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                {actionLoading === "reject"
                  ? <Loader2 size={15} className="animate-spin" />
                  : <XCircle size={15} />
                }
                Reject
              </button>
              <button
                onClick={handleApprove}
                disabled={!!actionLoading}
                className="flex items-center gap-2 text-sm font-medium text-white bg-green-600 px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                {actionLoading === "approve"
                  ? <Loader2 size={15} className="animate-spin" />
                  : <CheckCircle size={15} />
                }
                Accept
              </button>
            </>
          ) : status === "rejected" ? (
            record.hiddenFromCreator ? (
              <p className="text-sm text-gray-400">Hidden from the user's app.</p>
            ) : (
              <button
                onClick={handleDismiss}
                disabled={!!actionLoading}
                className="flex items-center gap-2 text-sm font-medium text-red-600 border border-red-300 px-4 py-2 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
              >
                {actionLoading === "dismiss"
                  ? <Loader2 size={15} className="animate-spin" />
                  : <Trash2 size={15} />
                }
                Delete Request
              </button>
            )
          ) : (
            <p className="text-sm text-gray-400">
              Already {status} — no action needed.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
