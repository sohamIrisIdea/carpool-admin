import { useEffect, useState } from "react";
import { X, Phone, Mail, Calendar, CheckCircle, XCircle, MessageSquare, Loader2, Send, Trash2 } from "lucide-react";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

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

interface AdminMessage {
  _id: string;
  message: string;
  sentAt: number;
}

interface Props {
  user: VerificationUser;
  sessionToken: string;
  onClose: () => void;
  onApprove: (userId: string) => Promise<void>;
  onReject: (userId: string) => Promise<void>;
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  verified: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatShort(ts: number) {
  return new Date(ts).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function VerificationModal({ user, sessionToken, onClose, onApprove, onReject }: Props) {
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
      `${SITE_URL}/admin/document-url?sessionToken=${encodeURIComponent(sessionToken)}&userId=${encodeURIComponent(user._id)}`
    )
      .then((r) => r.json())
      .then((data) => setDocUrl(data.url ?? null))
      .catch(() => setDocUrl(null))
      .finally(() => setDocLoading(false));
  }, [user._id, sessionToken]);

  useEffect(() => {
    fetchMessages();
  }, [user._id, sessionToken]);

  async function fetchMessages() {
    try {
      const res = await fetch(
        `${SITE_URL}/admin/messages?sessionToken=${encodeURIComponent(sessionToken)}&userId=${encodeURIComponent(user._id)}`
      );
      const data = await res.json();
      setMessages(data.messages ?? []);
    } catch {
      setMessages([]);
    }
  }

  async function handleApprove() {
    setActionLoading("approve");
    try {
      await onApprove(user._id);
      onClose();
    } finally {
      setActionLoading(null);
    }
  }

  async function handleReject() {
    setActionLoading("reject");
    try {
      await onReject(user._id);
      onClose();
    } finally {
      setActionLoading(null);
    }
  }

  async function handleSendMessage() {
    if (!messageText.trim()) return;
    setMessageSending(true);
    try {
      await fetch(`${SITE_URL}/admin/send-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken, userId: user._id, message: messageText.trim() }),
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
      await fetch(`${SITE_URL}/admin/delete-message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken, messageId }),
      });
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    } finally {
      setDeletingId(null);
    }
  }

  const status = user.idVerificationStatus ?? "pending";
  const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#1B2B4A] rounded-t-2xl">
          <h2 className="text-white font-semibold text-base">User Verification Details</h2>
          <button onClick={onClose} className="text-white/70 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* User info card */}
          <div className="border border-gray-200 rounded-xl p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.name}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[#1B2B4A] flex items-center justify-center text-white font-semibold text-base">
                    {user.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-gray-900">{user.name}</p>
                  <span
                    className={`inline-block mt-0.5 text-xs font-medium px-2.5 py-0.5 rounded-full ${STATUS_BADGE[status]}`}
                  >
                    {statusLabel}
                  </span>
                </div>
              </div>
              <div className="text-right text-xs text-gray-500">
                <p className="font-medium text-gray-600 mb-0.5">SUBMITTED ON</p>
                <p>{formatDate(user.idDocSubmittedAt)}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600">
              {user.phone && (
                <div className="flex items-center gap-1.5">
                  <Phone size={14} className="text-gray-400" />
                  {user.phone}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Mail size={14} className="text-gray-400" />
                {user.email}
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar size={14} className="text-gray-400" />
                Joined: {new Date(user.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
              </div>
            </div>
          </div>

          {/* Document */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              Uploaded Document
              {user.idDocType && (
                <span className="ml-2 normal-case text-blue-600 font-medium">
                  — {user.idDocType}
                </span>
              )}
            </p>

            <div className="border border-gray-200 rounded-xl overflow-hidden bg-gray-50 flex items-center justify-center min-h-48">
              {docLoading ? (
                <Loader2 size={28} className="text-gray-400 animate-spin" />
              ) : docUrl ? (
                user.idDocMimeType?.startsWith("image/") ? (
                  <img
                    src={docUrl}
                    alt="ID Document"
                    className="w-full object-contain max-h-72"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 py-8">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-14 h-14 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-sm text-gray-500">{user.idDocType ?? "Document"}</p>
                    <a
                      href={docUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-sm font-medium text-blue-600 border border-blue-200 px-4 py-2 rounded-lg hover:bg-blue-50 transition-colors"
                    >
                      Open document
                    </a>
                  </div>
                )
              ) : (
                <p className="text-gray-400 text-sm">Document not available</p>
              )}
            </div>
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

            {/* Compose */}
            {showMessageCompose && (
              <div className="mb-3 bg-blue-50 border border-blue-200 rounded-xl p-3">
                <textarea
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Type your message to the user..."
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

            {/* History */}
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
                      {deletingId === msg._id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-gray-200 bg-white rounded-b-2xl">
          <div className="flex gap-3">
            <button
              onClick={handleReject}
              disabled={!!actionLoading}
              className="flex items-center gap-2 text-sm font-medium text-red-600 border border-red-300 px-4 py-2 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
            >
              {actionLoading === "reject" ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <XCircle size={15} />
              )}
              Reject
            </button>
            <button
              onClick={handleApprove}
              disabled={!!actionLoading}
              className="flex items-center gap-2 text-sm font-medium text-white bg-green-600 px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              {actionLoading === "approve" ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <CheckCircle size={15} />
              )}
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
