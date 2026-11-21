import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, ChevronLeft, Send, Phone, Paperclip, X, MapPin, ShieldCheck, ShieldAlert, Ban, Calendar, Car } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

interface ThreadSociety {
  name: string;
  city: string | null;
}

interface ThreadRow {
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string | null;
  lastMessagePreview: string;
  lastMessageAt: number;
  createdAt: number;
  society: ThreadSociety | null;
  needsReply: boolean;
}

interface ThreadMessage {
  _id: string;
  senderType: "user" | "bot";
  message: string;
  imageUrl: string | null;
  messageType: "text" | "location";
  latitude: number | null;
  longitude: number | null;
  locationAddress: string | null;
  createdAt: number;
}

interface ThreadDetailData {
  userName: string;
  userEmail: string;
  userPhone: string | null;
  userPhoneVerified: boolean;
  userCreatedAt: number;
  userSuspended: boolean;
  userSuspendedReason: string | null;
  ridesAsDriverCount: number;
  ridesAsDriverCapped: boolean;
  ridesAsPassengerCount: number;
  ridesAsPassengerCapped: boolean;
  createdAt: number;
  messages: ThreadMessage[];
}

function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function CommuRideBotPage() {
  const { session, logout } = useAuth();
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedUserId = searchParams.get("userId");

  const fetchThreads = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(`${SITE_URL}/admin/bot-chat-threads?sessionToken=${encodeURIComponent(session.token)}`);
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
      setThreads(data.threads ?? []);
    } catch {
      setFetchError("Could not connect to server.");
    } finally {
      setLoading(false);
    }
  }, [session, logout]);

  useEffect(() => {
    setLoading(true);
    fetchThreads();
  }, [fetchThreads]);

  useEffect(() => {
    if (selectedUserId) return; // pause the list poll while looking at a thread
    const id = setInterval(fetchThreads, 15_000);
    return () => clearInterval(id);
  }, [fetchThreads, selectedUserId]);

  if (selectedUserId) {
    return (
      <ThreadDetail
        userId={selectedUserId}
        onBack={() => {
          setSearchParams({});
          fetchThreads();
        }}
      />
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">CommuRide Bot</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Messages users send to the CommuRide Bot from any community's member list — reply here as the bot.
        </p>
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
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">User</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Last message</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Last activity</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Community</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Location</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={6} className="py-16 text-center"><Loader2 size={28} className="text-gray-400 animate-spin mx-auto" /></td></tr>
            ) : threads.length === 0 ? (
              <tr><td colSpan={6} className="py-16 text-center text-gray-400 text-sm">No conversations yet.</td></tr>
            ) : (
              threads.map((t) => (
                <tr
                  key={t.userId}
                  className="hover:bg-gray-50 transition-colors cursor-pointer"
                  onClick={() => setSearchParams({ userId: t.userId })}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {t.needsReply && <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />}
                      <div className="font-medium text-gray-900">{t.userName}</div>
                    </div>
                    <div className="text-gray-400 text-xs">{t.userEmail}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600 max-w-sm truncate">{t.lastMessagePreview}</td>
                  <td className="px-4 py-3 text-gray-600">{formatDateTime(t.lastMessageAt)}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {t.society ? t.society.name : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {t.society?.city ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} className="text-gray-400" />
                        {t.society.city}
                      </span>
                    ) : (
                      <span className="text-gray-300">—</span>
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

function ThreadDetail({ userId, onBack }: { userId: string; onBack: () => void }) {
  const { session, logout } = useAuth();
  const [thread, setThread] = useState<ThreadDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    e.target.value = "";
  }

  const fetchThread = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/bot-chat-messages?sessionToken=${encodeURIComponent(session.token)}&userId=${userId}`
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
      setThread(data.thread ?? null);
    } catch {
      setFetchError("Could not connect to server.");
    } finally {
      setLoading(false);
    }
  }, [session, logout, userId]);

  useEffect(() => {
    setLoading(true);
    fetchThread();
  }, [fetchThread]);

  useEffect(() => {
    const id = setInterval(fetchThread, 5_000);
    return () => clearInterval(id);
  }, [fetchThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread?.messages.length]);

  async function uploadImage(): Promise<string> {
    const urlRes = await fetch(`${SITE_URL}/admin/generate-upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionToken: session?.token }),
    });
    const urlData = await urlRes.json();
    if (!urlRes.ok) throw new Error(urlData.error ?? "Failed to get an upload URL");

    const uploadRes = await fetch(urlData.uploadUrl, {
      method: "POST",
      headers: { "Content-Type": imageFile!.type || "image/jpeg" },
      body: imageFile!,
    });
    if (!uploadRes.ok) throw new Error("Image upload failed");
    const { storageId } = await uploadRes.json();
    return storageId as string;
  }

  async function handleSend() {
    const trimmed = replyText.trim();
    if (!trimmed && !imageFile) return;
    setSending(true);
    try {
      const imageStorageId = imageFile ? await uploadImage() : undefined;
      const res = await fetch(`${SITE_URL}/admin/bot-chat-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, userId, message: trimmed, imageStorageId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFetchError(data.error ?? "Failed to send reply");
        return;
      }
      setReplyText("");
      setImageFile(null);
      setImagePreviewUrl(null);
      await fetchThread();
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : "Could not connect to server.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-800 mb-4"
      >
        <ChevronLeft size={16} /> Back to conversations
      </button>

      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 py-16 text-center">
          <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
        </div>
      ) : !thread ? (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          Conversation not found.
        </div>
      ) : (
        <>
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900">{thread.userName}</h1>
              {thread.userSuspended && (
                <span
                  title={thread.userSuspendedReason ?? undefined}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded-full"
                >
                  <Ban size={11} /> Suspended
                </span>
              )}
            </div>
            <p className="text-gray-500 text-sm mt-0.5">{thread.userEmail}</p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2 text-sm">
              {thread.userPhone ? (
                <a
                  href={`tel:${thread.userPhone}`}
                  className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-800"
                >
                  <Phone size={14} />
                  {thread.userPhone}
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-gray-400">
                  <Phone size={14} />
                  No phone on file
                </span>
              )}

              {thread.userPhone && (
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    thread.userPhoneVerified ? "text-green-700" : "text-amber-700"
                  }`}
                >
                  {thread.userPhoneVerified ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
                  {thread.userPhoneVerified ? "Verified" : "Not verified"}
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 text-gray-500">
                <Calendar size={14} />
                Joined {formatDateTime(thread.userCreatedAt)}
              </span>

              <span className="inline-flex items-center gap-1.5 text-gray-500">
                <Car size={14} />
                {thread.ridesAsDriverCount}
                {thread.ridesAsDriverCapped ? "+" : ""} as driver · {thread.ridesAsPassengerCount}
                {thread.ridesAsPassengerCapped ? "+" : ""} as passenger
              </span>
            </div>
          </div>

          {fetchError && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
              {fetchError}
            </div>
          )}

          <div className="bg-white rounded-xl border border-gray-200 flex flex-col h-[520px]">
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {thread.messages.map((m) => (
                <div key={m._id} className={`flex ${m.senderType === "bot" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                      m.senderType === "bot"
                        ? "bg-[#1B2B4A] text-white rounded-tr-sm"
                        : "bg-gray-100 text-gray-900 rounded-tl-sm"
                    }`}
                  >
                    {m.senderType === "user" && (
                      <div className="text-xs font-semibold text-gray-500 mb-0.5">{thread.userName}</div>
                    )}
                    {m.senderType === "bot" && (
                      <div className="text-xs font-semibold text-white/70 mb-0.5">CommuRide Bot</div>
                    )}
                    {m.imageUrl && (
                      <img src={m.imageUrl} alt="" className="rounded-lg mb-1.5 max-w-full max-h-64 object-cover" />
                    )}
                    {m.messageType === "location" && m.latitude != null && m.longitude != null ? (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${m.latitude},${m.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className={`flex items-center gap-1.5 underline ${
                          m.senderType === "bot" ? "text-white" : "text-blue-700"
                        }`}
                      >
                        <MapPin size={14} />
                        {m.locationAddress || "Shared location"}
                      </a>
                    ) : (
                      m.message && <div>{m.message}</div>
                    )}
                    <div className={`text-[10px] mt-1 ${m.senderType === "bot" ? "text-white/60" : "text-gray-400"}`}>
                      {formatDateTime(m.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <div className="border-t border-gray-200 p-3">
              {imagePreviewUrl && (
                <div className="relative inline-block mb-2">
                  <img src={imagePreviewUrl} alt="" className="h-16 w-16 object-cover rounded-lg border border-gray-200" />
                  <button
                    onClick={() => {
                      setImageFile(null);
                      setImagePreviewUrl(null);
                    }}
                    className="absolute -top-1.5 -right-1.5 bg-white border border-gray-200 rounded-full p-0.5 text-gray-500 hover:text-gray-800"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach an image"
                  className="flex items-center justify-center w-9 h-9 border border-gray-300 rounded-lg text-gray-500 hover:text-gray-800 hover:border-gray-400 transition-colors flex-shrink-0"
                >
                  <Paperclip size={16} />
                </button>
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Reply as CommuRide Bot…"
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
                <button
                  onClick={handleSend}
                  disabled={sending || (!replyText.trim() && !imageFile)}
                  className="flex items-center gap-1.5 bg-[#1B2B4A] text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-[#243a63] transition-colors disabled:opacity-50"
                >
                  <Send size={14} />
                  {sending ? "Sending…" : "Send"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
