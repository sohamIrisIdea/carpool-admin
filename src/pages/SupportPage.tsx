import { useState, useEffect, useCallback, useRef } from "react";
import { Loader2, ChevronLeft, Send, CheckCircle2, RotateCcw, Copy, Check, Star, Phone } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

interface TicketRow {
  _id: string;
  userName: string;
  userEmail: string;
  category: string;
  ride: { originName: string; destinationName: string } | null;
  lastMessagePreview: string;
  lastMessageAt: number;
  createdAt: number;
  resolvedAt: number | null;
  satisfactionRating: number | null;
  escalated: boolean;
  needsReply: boolean;
}

interface TicketMessage {
  _id: string;
  senderType: "user" | "admin";
  senderName: string;
  message: string;
  createdAt: number;
}

interface TicketDetailData {
  _id: string;
  status: "open" | "resolved";
  category: string;
  userName: string;
  userEmail: string;
  userPhone: string | null;
  ride: { originName: string; destinationName: string } | null;
  createdAt: number;
  resolvedAt: number | null;
  satisfactionRating: number | null;
  escalated: boolean;
  messages: TicketMessage[];
}

const CATEGORY_LABELS: Record<string, string> = {
  payments: "Payments",
  payout: "Payout",
  society: "Society",
  behaviour: "Behaviour",
  other: "Other",
};

function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** Short, human-quotable reference code derived from the ticket's own id —
 * same derivation as the mobile app, so both sides show the identical code
 * for the same ticket with no separate stored field. */
function getTicketRefCode(ticketId: string): string {
  return `RP-${ticketId.slice(-6).toUpperCase()}`;
}

function TicketRefBadge({ ticketId }: { ticketId: string }) {
  const [copied, setCopied] = useState(false);
  const code = getTicketRefCode(ticketId);

  return (
    <button
      type="button"
      title="Copy ticket reference"
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex items-center gap-1 font-mono text-xs text-gray-600 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 rounded px-1.5 py-0.5 transition-colors"
    >
      {code}
      {copied ? <Check size={11} className="text-green-600" /> : <Copy size={11} />}
    </button>
  );
}

function RatingStars({ rating }: { rating: number | null }) {
  if (rating === null) {
    return <span className="text-xs text-gray-300">Not rated</span>;
  }
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={12}
          className={star <= rating ? "fill-amber-400 text-amber-400" : "text-gray-200"}
        />
      ))}
    </span>
  );
}

export default function SupportPage() {
  const { session, logout } = useAuth();
  const [view, setView] = useState<"open" | "history">("open");
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const fetchTickets = useCallback(
    async (status: "open" | "resolved") => {
      if (!session) return;
      try {
        const res = await fetch(
          `${SITE_URL}/admin/support-tickets?sessionToken=${encodeURIComponent(session.token)}&status=${status}`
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
        const rows: TicketRow[] = data.tickets ?? [];
        // Escalated ("not satisfied — talk to a human") tickets jump to the
        // top of the open queue so they don't get buried by activity order.
        if (status === "open") {
          rows.sort((a, b) => Number(b.escalated) - Number(a.escalated));
        }
        setTickets(rows);
      } catch {
        setFetchError("Could not connect to server.");
      } finally {
        setLoading(false);
      }
    },
    [session, logout]
  );

  useEffect(() => {
    setLoading(true);
    fetchTickets(view === "open" ? "open" : "resolved");
  }, [view, fetchTickets]);

  useEffect(() => {
    if (selectedTicketId) return; // pause the list poll while looking at a detail
    const id = setInterval(() => fetchTickets(view === "open" ? "open" : "resolved"), 15_000);
    return () => clearInterval(id);
  }, [view, fetchTickets, selectedTicketId]);

  if (selectedTicketId) {
    return (
      <TicketDetail
        ticketId={selectedTicketId}
        onBack={() => {
          setSelectedTicketId(null);
          fetchTickets(view === "open" ? "open" : "resolved");
        }}
      />
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Help & Support</h1>
        <p className="text-gray-500 text-sm mt-0.5">User-raised tickets — reply and resolve from here.</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-3 flex gap-2 mb-4 w-fit">
        {(["open", "history"] as const).map((key) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors border ${
              view === key
                ? "bg-[#1B2B4A] text-white border-[#1B2B4A]"
                : "text-gray-600 border-gray-300 hover:border-gray-400"
            }`}
          >
            {key === "open" ? "Open Tickets" : "History"}
          </button>
        ))}
      </div>

      {fetchError && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {fetchError}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Ticket</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">User</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Category</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Ride</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Last message</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">
                {view === "open" ? "Last activity" : "Resolved"}
              </th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={7} className="py-16 text-center"><Loader2 size={28} className="text-gray-400 animate-spin mx-auto" /></td></tr>
            ) : tickets.length === 0 ? (
              <tr><td colSpan={7} className="py-16 text-center text-gray-400 text-sm">No tickets.</td></tr>
            ) : (
              tickets.map((t) => (
                <tr
                  key={t._id}
                  className={`hover:bg-gray-50 transition-colors cursor-pointer ${t.escalated ? "bg-red-50/60" : ""}`}
                  onClick={() => setSelectedTicketId(t._id)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {t.needsReply && <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />}
                      <TicketRefBadge ticketId={t._id} />
                      {t.escalated && (
                        <span className="text-[10px] font-semibold text-red-700 bg-red-100 rounded px-1.5 py-0.5">
                          Escalated
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{t.userName}</div>
                    <div className="text-gray-400 text-xs">{t.userEmail}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{CATEGORY_LABELS[t.category] ?? t.category}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {t.ride ? `${t.ride.originName} → ${t.ride.destinationName}` : "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{t.lastMessagePreview}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {formatDateTime(view === "open" ? t.lastMessageAt : t.resolvedAt ?? t.lastMessageAt)}
                    {view === "history" && (
                      <div className="mt-1">
                        <RatingStars rating={t.satisfactionRating} />
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-medium text-blue-600">View &rarr;</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TicketDetail({ ticketId, onBack }: { ticketId: string; onBack: () => void }) {
  const { session, logout } = useAuth();
  const [ticket, setTicket] = useState<TicketDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchTicket = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/support-messages?sessionToken=${encodeURIComponent(session.token)}&ticketId=${ticketId}`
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
      setTicket(data.ticket ?? null);
    } catch {
      setFetchError("Could not connect to server.");
    } finally {
      setLoading(false);
    }
  }, [session, logout, ticketId]);

  useEffect(() => {
    setLoading(true);
    fetchTicket();
  }, [fetchTicket]);

  useEffect(() => {
    if (!ticket || ticket.status !== "open") return;
    const id = setInterval(fetchTicket, 5_000);
    return () => clearInterval(id);
  }, [ticket, fetchTicket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [ticket?.messages.length]);

  async function handleSend() {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    setSending(true);
    try {
      const res = await fetch(`${SITE_URL}/admin/support-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, ticketId, message: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFetchError(data.error ?? "Failed to send reply");
        return;
      }
      setReplyText("");
      await fetchTicket();
    } catch {
      setFetchError("Could not connect to server.");
    } finally {
      setSending(false);
    }
  }

  async function handleResolve() {
    setResolving(true);
    try {
      const res = await fetch(`${SITE_URL}/admin/support-resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, ticketId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFetchError(data.error ?? "Failed to resolve ticket");
        return;
      }
      await fetchTicket();
    } catch {
      setFetchError("Could not connect to server.");
    } finally {
      setResolving(false);
    }
  }

  async function handleReopen() {
    setReopening(true);
    try {
      const res = await fetch(`${SITE_URL}/admin/support-reopen`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, ticketId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFetchError(data.error ?? "Failed to reopen ticket");
        return;
      }
      await fetchTicket();
    } catch {
      setFetchError("Could not connect to server.");
    } finally {
      setReopening(false);
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-800 mb-4"
      >
        <ChevronLeft size={16} /> Back to tickets
      </button>

      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 py-16 text-center">
          <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
        </div>
      ) : !ticket ? (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          Ticket not found.
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-gray-900">{CATEGORY_LABELS[ticket.category] ?? ticket.category}</h1>
                <TicketRefBadge ticketId={ticket._id} />
                <span
                  className={`text-xs font-medium px-2.5 py-1 rounded-full ${
                    ticket.status === "open" ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
                  }`}
                >
                  {ticket.status === "open" ? "Open" : "Resolved"}
                </span>
                {ticket.escalated && (
                  <span className="text-xs font-semibold text-red-700 bg-red-100 px-2.5 py-1 rounded-full">
                    Not satisfied — wants a human / callback
                  </span>
                )}
                {ticket.status === "resolved" && <RatingStars rating={ticket.satisfactionRating} />}
              </div>
              <p className="text-gray-500 text-sm mt-0.5">
                {ticket.userName} ({ticket.userEmail})
                {ticket.ride && ` · ${ticket.ride.originName} → ${ticket.ride.destinationName}`}
              </p>
              <div className="mt-1">
                {ticket.userPhone ? (
                  <a
                    href={`tel:${ticket.userPhone}`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-800"
                  >
                    <Phone size={14} />
                    {ticket.userPhone}
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm text-gray-400">
                    <Phone size={14} />
                    No phone on file
                  </span>
                )}
              </div>
            </div>
            {ticket.status === "open" ? (
              <button
                onClick={handleResolve}
                disabled={resolving}
                className="flex items-center gap-1.5 bg-green-600 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                <CheckCircle2 size={15} />
                {resolving ? "Resolving…" : "Mark Resolved"}
              </button>
            ) : (
              <button
                onClick={handleReopen}
                disabled={reopening}
                className="flex items-center gap-1.5 bg-[#1B2B4A] text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-[#243a63] transition-colors disabled:opacity-50"
              >
                <RotateCcw size={15} />
                {reopening ? "Reopening…" : "Reopen Ticket"}
              </button>
            )}
          </div>

          {fetchError && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
              {fetchError}
            </div>
          )}

          <div className="bg-white rounded-xl border border-gray-200 flex flex-col h-[520px]">
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {ticket.messages.map((m) => (
                <div key={m._id} className={`flex ${m.senderType === "admin" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                      m.senderType === "admin"
                        ? "bg-[#1B2B4A] text-white rounded-tr-sm"
                        : "bg-gray-100 text-gray-900 rounded-tl-sm"
                    }`}
                  >
                    {m.senderType === "user" && (
                      <div className="text-xs font-semibold text-gray-500 mb-0.5">{m.senderName}</div>
                    )}
                    <div>{m.message}</div>
                    <div className={`text-[10px] mt-1 ${m.senderType === "admin" ? "text-white/60" : "text-gray-400"}`}>
                      {formatDateTime(m.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {ticket.status === "open" ? (
              <div className="border-t border-gray-200 p-3 flex gap-2">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type a reply…"
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
                <button
                  onClick={handleSend}
                  disabled={sending || !replyText.trim()}
                  className="flex items-center gap-1.5 bg-[#1B2B4A] text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-[#243a63] transition-colors disabled:opacity-50"
                >
                  <Send size={14} />
                  {sending ? "Sending…" : "Send"}
                </button>
              </div>
            ) : (
              <div className="border-t border-gray-200 px-4 py-3 text-xs text-gray-400 text-center">
                This ticket is resolved and read-only.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
