import { useEffect, useState } from "react";
import {
  X, Mail, Phone, Calendar, CheckCircle, XCircle, MessageSquare,
  Loader2, Send, Trash2, MapPin, Eye,
} from "lucide-react";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

export interface SocietyRecord {
  _id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  verificationStatus: "pending" | "approved" | "rejected";
  submittedAt: number;
  addressProofMimeType: string | null;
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
  society: SocietyRecord;
  sessionToken: string;
  onClose: () => void;
  onApprove: (societyId: string) => Promise<void>;
  onReject: (societyId: string) => Promise<void>;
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
  society, sessionToken, onClose, onApprove, onReject,
}: Props) {
  const [docUrl, setDocUrl] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<"approve" | "reject" | null>(null);
  const [showMessageCompose, setShowMessageCompose] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [messageSending, setMessageSending] = useState(false);
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setDocLoading(true);
    fetch(
      `${SITE_URL}/admin/society-document-url?sessionToken=${encodeURIComponent(sessionToken)}&societyId=${encodeURIComponent(society._id)}`
    )
      .then((r) => r.json())
      .then((data) => setDocUrl(data.url ?? null))
      .catch(() => setDocUrl(null))
      .finally(() => setDocLoading(false));
  }, [society._id, sessionToken]);

  useEffect(() => {
    fetchMessages();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [society._id, sessionToken]);

  async function fetchMessages() {
    try {
      const res = await fetch(
        `${SITE_URL}/admin/society-messages?sessionToken=${encodeURIComponent(sessionToken)}&societyId=${encodeURIComponent(society._id)}`
      );
      const data = await res.json();
      setMessages(data.messages ?? []);
    } catch {
      setMessages([]);
    }
  }

  async function handleApprove() {
    setActionLoading("approve");
    try { await onApprove(society._id); onClose(); }
    finally { setActionLoading(null); }
  }

  async function handleReject() {
    setActionLoading("reject");
    try { await onReject(society._id); onClose(); }
    finally { setActionLoading(null); }
  }

  async function handleSendMessage() {
    if (!messageText.trim()) return;
    setMessageSending(true);
    try {
      await fetch(`${SITE_URL}/admin/society-send-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken, societyId: society._id, message: messageText.trim() }),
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
      await fetch(`${SITE_URL}/admin/society-delete-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken, messageId }),
      });
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    } finally {
      setDeletingId(null);
    }
  }

  const status = society.verificationStatus;
  const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
  const isImage = society.addressProofMimeType?.startsWith("image/");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1B2B4A] rounded-t-2xl">
          <h2 className="text-white font-semibold text-base">Society Verification Details</h2>
          <button onClick={onClose} className="text-white/70 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Society info card */}
          <div className="border border-gray-200 rounded-xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {society.imageUrl ? (
                  <img
                    src={society.imageUrl}
                    alt={society.name}
                    className="w-14 h-14 rounded-xl object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#1B2B4A]/10 flex items-center justify-center flex-shrink-0">
                    <MapPin size={24} className="text-[#1B2B4A]" />
                  </div>
                )}
                <div>
                  <p className="font-semibold text-gray-900 text-base">{society.name}</p>
                  <p className="text-sm text-gray-500 mt-0.5">{society.address}, {society.city}</p>
                  <span className={`inline-block mt-1 text-xs font-medium px-2.5 py-0.5 rounded-full ${STATUS_BADGE[status]}`}>
                    {statusLabel}
                  </span>
                </div>
              </div>
              <div className="text-right text-xs text-gray-500 flex-shrink-0">
                <p className="font-medium text-gray-600 mb-0.5">SUBMITTED ON</p>
                <p>{formatDate(society.submittedAt)}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600 border-t border-gray-100 pt-4">
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-semibold text-gray-600 flex-shrink-0">
                  {society.adminName.slice(0, 1).toUpperCase()}
                </div>
                <span className="font-medium text-gray-700">{society.adminName}</span>
                <span className="text-gray-400 text-xs">(Society Admin)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mail size={14} className="text-gray-400" />
                {society.adminEmail}
              </div>
              {society.adminPhone && (
                <div className="flex items-center gap-1.5">
                  <Phone size={14} className="text-gray-400" />
                  {society.adminPhone}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Calendar size={14} className="text-gray-400" />
                {society.country}
              </div>
            </div>
          </div>

          {/* Address Proof */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Address Proof
            </p>
            <div className="border border-gray-200 rounded-xl overflow-hidden bg-gray-50 flex items-center justify-center min-h-48">
              {docLoading ? (
                <Loader2 size={28} className="text-gray-400 animate-spin" />
              ) : docUrl ? (
                isImage ? (
                  <img src={docUrl} alt="Address Proof" className="w-full object-contain max-h-72" />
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
                <p className="text-gray-400 text-sm">No address proof uploaded</p>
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
                  placeholder="Type feedback for the society admin..."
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
        </div>
      </div>
    </div>
  );
}
