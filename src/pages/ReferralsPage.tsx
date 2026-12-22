import { useState, useEffect, useCallback } from "react";
import { Loader2, CheckCircle2, Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

interface Faq {
  question: string;
  answer: string;
}

interface ReferralData {
  rewardAmount: number;
  rideThreshold: number;
  inviteMessageTemplate: string;
  societyInviteMessageTemplate: string;
  organizationInviteMessageTemplate: string;
  instituteInviteMessageTemplate: string;
  groupInviteMessageTemplate: string;
  inviteSentReward: number;
  signupReward: number;
  maxPaidInvitesPerDay: number;
  faqs: Faq[];
}

export default function ReferralsPage() {
  const { session, logout } = useAuth();
  const [data, setData] = useState<ReferralData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const fetchData = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/referral-settings?sessionToken=${encodeURIComponent(session.token)}`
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
      const body = await res.json();
      setFetchError(null);
      setData({
        rewardAmount: body.settings.rewardAmount,
        rideThreshold: body.settings.rideThreshold,
        inviteMessageTemplate: body.settings.inviteMessageTemplate,
        societyInviteMessageTemplate: body.settings.societyInviteMessageTemplate,
        organizationInviteMessageTemplate: body.settings.organizationInviteMessageTemplate,
        instituteInviteMessageTemplate: body.settings.instituteInviteMessageTemplate,
        groupInviteMessageTemplate: body.settings.groupInviteMessageTemplate,
        inviteSentReward: body.settings.inviteSentReward,
        signupReward: body.settings.signupReward,
        maxPaidInvitesPerDay: body.settings.maxPaidInvitesPerDay,
        faqs: (body.faqs ?? []).map((f: Faq) => ({ question: f.question, answer: f.answer })),
      });
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, logout]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleSave() {
    if (!data) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const res = await fetch(`${SITE_URL}/admin/referral-settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, ...data }),
      });
      const body = await res.json();
      if (!res.ok) {
        setSaveError(body.error ?? "Save failed");
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      setSaveError("Could not connect to server.");
    } finally {
      setSaving(false);
    }
  }

  function moveFaq(index: number, direction: -1 | 1) {
    if (!data) return;
    const target = index + direction;
    if (target < 0 || target >= data.faqs.length) return;
    const faqs = [...data.faqs];
    [faqs[index], faqs[target]] = [faqs[target], faqs[index]];
    setData({ ...data, faqs });
  }

  function updateFaq(index: number, field: keyof Faq, value: string) {
    if (!data) return;
    const faqs = [...data.faqs];
    faqs[index] = { ...faqs[index], [field]: value };
    setData({ ...data, faqs });
  }

  function removeFaq(index: number) {
    if (!data) return;
    setData({ ...data, faqs: data.faqs.filter((_, i) => i !== index) });
  }

  function addFaq() {
    if (!data) return;
    setData({ ...data, faqs: [...data.faqs, { question: "", answer: "" }] });
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Referrals</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Refer &amp; Earn reward amount, ride threshold, invite message, and FAQs shown in the app.
        </p>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 py-16 text-center">
          <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
        </div>
      ) : fetchError || !data ? (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {fetchError ?? "Could not load referral settings."}
        </div>
      ) : (
        <div className="space-y-6 max-w-2xl">
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
            <h2 className="text-sm font-semibold text-gray-900">Referral rewards</h2>

            <div className="flex gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Reward amount (₹, each side)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={data.rewardAmount}
                  onChange={(e) => setData({ ...data, rewardAmount: Number(e.target.value) })}
                  className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Rides required to unlock</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={data.rideThreshold}
                  onChange={(e) => setData({ ...data, rideThreshold: Number(e.target.value) })}
                  className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">
                Invite message (general referral) — use{" "}
                <code className="text-xs bg-gray-100 px-1 py-0.5 rounded">{"{code}"}</code>{" "}
                where the referral code should appear
              </label>
              <textarea
                rows={3}
                value={data.inviteMessageTemplate}
                onChange={(e) => setData({ ...data, inviteMessageTemplate: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
              />
            </div>

            <div>
              <h3 className="text-sm font-semibold text-gray-900">Community invite messages</h3>
              <p className="text-gray-500 text-xs mt-0.5">
                Used for both the email invite and the in-app share/SMS text when inviting someone
                to a society, organization, institute, or group. Use{" "}
                <code className="text-xs bg-gray-100 px-1 py-0.5 rounded">{"{name}"}</code> for the
                community's name and <code className="text-xs bg-gray-100 px-1 py-0.5 rounded">{"{code}"}</code>{" "}
                for the invite code.
              </p>
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">Society invite message</label>
              <textarea
                rows={6}
                value={data.societyInviteMessageTemplate}
                onChange={(e) => setData({ ...data, societyInviteMessageTemplate: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">Organization invite message</label>
              <textarea
                rows={6}
                value={data.organizationInviteMessageTemplate}
                onChange={(e) => setData({ ...data, organizationInviteMessageTemplate: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">Institute invite message</label>
              <textarea
                rows={6}
                value={data.instituteInviteMessageTemplate}
                onChange={(e) => setData({ ...data, instituteInviteMessageTemplate: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-600 mb-1">Group invite message</label>
              <textarea
                rows={6}
                value={data.groupInviteMessageTemplate}
                onChange={(e) => setData({ ...data, groupInviteMessageTemplate: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Contact invite rewards</h2>
              <p className="text-gray-500 text-xs mt-0.5">
                Paid separately from the reward above — invite-sent pays immediately when someone
                taps Invite (no confirmation the SMS was sent, so it's capped per day); signup
                pays the referrer the moment someone joins with their code, before any rides.
              </p>
            </div>

            <div className="flex gap-4">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Per invite sent (₹)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={data.inviteSentReward}
                  onChange={(e) => setData({ ...data, inviteSentReward: Number(e.target.value) })}
                  className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Per signup via code (₹)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={data.signupReward}
                  onChange={(e) => setData({ ...data, signupReward: Number(e.target.value) })}
                  className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">Max paid invites / day</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={data.maxPaidInvitesPerDay}
                  onChange={(e) => setData({ ...data, maxPaidInvitesPerDay: Number(e.target.value) })}
                  className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">FAQs</h2>
              <button
                onClick={addFaq}
                className="flex items-center gap-1 text-xs font-medium text-[#1B2B4A] hover:underline"
              >
                <Plus size={14} /> Add question
              </button>
            </div>

            {data.faqs.length === 0 ? (
              <p className="text-sm text-gray-400">No FAQs yet — add one above.</p>
            ) : (
              <div className="space-y-4">
                {data.faqs.map((faq, i) => (
                  <div key={i} className="border border-gray-200 rounded-lg p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-gray-400">#{i + 1}</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => moveFaq(i, -1)}
                          disabled={i === 0}
                          className="text-gray-400 hover:text-gray-700 disabled:opacity-30"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          onClick={() => moveFaq(i, 1)}
                          disabled={i === data.faqs.length - 1}
                          className="text-gray-400 hover:text-gray-700 disabled:opacity-30"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          onClick={() => removeFaq(i)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      placeholder="Question"
                      value={faq.question}
                      onChange={(e) => updateFaq(i, "question", e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                    />
                    <textarea
                      placeholder="Answer"
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => updateFaq(i, "answer", e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {saveError && <p className="text-sm text-red-600">{saveError}</p>}

          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-[#1B2B4A] text-white text-sm font-medium px-5 py-2 rounded-lg hover:bg-[#243a63] transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              Save changes
            </button>
            {saved && (
              <span className="text-sm text-green-600 flex items-center gap-1">
                <CheckCircle2 size={14} /> Saved
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
