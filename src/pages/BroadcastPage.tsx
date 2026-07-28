import { useEffect, useState } from "react";
import { Megaphone, Send, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

type Audience = "all" | "city" | "society";

interface SocietyOption {
  _id: string;
  name: string;
  city: string;
}

export default function BroadcastPage() {
  const { session } = useAuth();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<Audience>("all");
  const [city, setCity] = useState("");
  const [societyId, setSocietyId] = useState("");
  const [societies, setSocieties] = useState<SocietyOption[]>([]);

  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Load approved communities for the society-audience dropdown.
  useEffect(() => {
    if (!session?.token) return;
    (async () => {
      try {
        const res = await fetch(
          `${SITE_URL}/admin/society-verifications?sessionToken=${encodeURIComponent(
            session.token
          )}&status=approved`
        );
        const data = await res.json();
        if (res.ok && Array.isArray(data.societies)) setSocieties(data.societies);
      } catch {
        // non-fatal — dropdown just stays empty
      }
    })();
  }, [session?.token]);

  const canSend =
    title.trim().length > 0 &&
    body.trim().length > 0 &&
    (audience !== "city" || city.trim().length > 0) &&
    (audience !== "society" || societyId.length > 0) &&
    !sending;

  async function handleSend() {
    if (!canSend || !session?.token) return;
    setSending(true);
    setResult(null);
    try {
      const res = await fetch(`${SITE_URL}/admin/broadcast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken: session.token,
          title: title.trim(),
          body: body.trim(),
          audienceKind: audience,
          city: audience === "city" ? city.trim() : undefined,
          societyId: audience === "society" ? societyId : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to send");
      setResult({ ok: true, msg: "Broadcast queued and delivering to recipients." });
      setTitle("");
      setBody("");
      setCity("");
      setSocietyId("");
      setAudience("all");
    } catch (e) {
      setResult({ ok: false, msg: (e as Error).message });
    } finally {
      setSending(false);
    }
  }

  const audienceOptions: { value: Audience; label: string; hint: string }[] = [
    { value: "all", label: "All users", hint: "Everyone on the platform" },
    { value: "city", label: "By city", hint: "Users whose profile city matches" },
    { value: "society", label: "By community", hint: "Active members of one community" },
  ];

  return (
    <div className="p-8 max-w-2xl">
      <div className="flex items-center gap-3 mb-1">
        <Megaphone size={24} className="text-[#1B2B4A]" />
        <h1 className="text-2xl font-bold text-[#1B2B4A]">Promotional Broadcast</h1>
      </div>
      <p className="text-sm text-gray-500 mb-6">
        Send a promotional notification into users&apos; in-app notification feed.
      </p>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        {/* Title */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder="e.g. Refer a friend, earn ₹100"
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
          />
          <p className="text-xs text-gray-400 mt-1">{title.length}/80</p>
        </div>

        {/* Body */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">Message</label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={300}
            rows={4}
            placeholder="Write the notification message…"
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518] resize-none"
          />
          <p className="text-xs text-gray-400 mt-1">{body.length}/300</p>
        </div>

        {/* Audience */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Audience</label>
          <div className="space-y-2">
            {audienceOptions.map((opt) => (
              <label
                key={opt.value}
                className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${
                  audience === opt.value
                    ? "border-[#F5C518] bg-[#FFFBEB]"
                    : "border-gray-200 hover:border-gray-300"
                }`}
              >
                <input
                  type="radio"
                  name="audience"
                  checked={audience === opt.value}
                  onChange={() => setAudience(opt.value)}
                  className="mt-1 accent-[#1B2B4A]"
                />
                <div>
                  <p className="text-sm font-medium text-gray-800">{opt.label}</p>
                  <p className="text-xs text-gray-500">{opt.hint}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Conditional audience inputs */}
        {audience === "city" && (
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Gurgaon"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
            />
          </div>
        )}

        {audience === "society" && (
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Community</label>
            <select
              value={societyId}
              onChange={(e) => setSocietyId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518] bg-white"
            >
              <option value="">Select a community…</option>
              {societies.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} — {s.city}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Result banner */}
        {result && (
          <div
            className={`rounded-lg px-3 py-2.5 text-sm ${
              result.ok
                ? "bg-green-50 text-green-700 border border-green-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {result.msg}
          </div>
        )}

        {/* Send */}
        <button
          onClick={handleSend}
          disabled={!canSend}
          className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
            canSend
              ? "bg-[#1B2B4A] text-white hover:bg-[#243a63]"
              : "bg-gray-200 text-gray-400 cursor-not-allowed"
          }`}
        >
          {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          {sending ? "Sending…" : "Send Broadcast"}
        </button>
      </div>
    </div>
  );
}
