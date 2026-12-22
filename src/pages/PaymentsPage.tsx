import { useState, useEffect, useCallback } from "react";
import { Loader2, CheckCircle2, Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

type Tab = "settings" | "transactions" | "subscriptions";

interface PlatformSettings {
  commissionPercent: number;
  maxFarePerKm: number;
  promoActive: boolean;
  promoFare: number;
  promoRideLimitPerCrewMember: number;
  paymentsEnabled: boolean;
  subscriptionsEnabled: boolean;
  ridesNearMeRadiusKm: number;
}

export default function PaymentsPage() {
  const { session, logout } = useAuth();
  const [tab, setTab] = useState<Tab>("settings");

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Commission, fare cap, promo pricing, and payment history.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-3 flex gap-2 mb-4 w-fit">
        {(["settings", "transactions", "subscriptions"] as Tab[]).map((key) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors border capitalize ${
              tab === key
                ? "bg-[#1B2B4A] text-white border-[#1B2B4A]"
                : "text-gray-600 border-gray-300 hover:border-gray-400"
            }`}
          >
            {key}
          </button>
        ))}
      </div>

      {tab === "settings" ? (
        <SettingsTab session={session} logout={logout} />
      ) : tab === "transactions" ? (
        <TransactionsTab />
      ) : (
        <SubscriptionsTab session={session} logout={logout} />
      )}
    </div>
  );
}

function SettingsTab({
  session,
  logout,
}: {
  session: { token: string } | null;
  logout: () => Promise<void>;
}) {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const fetchSettings = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/payment-settings?sessionToken=${encodeURIComponent(session.token)}`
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
      setSettings(data.settings);
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, logout]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const res = await fetch(`${SITE_URL}/admin/payment-settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, ...settings }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error ?? "Save failed");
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

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 py-16 text-center">
        <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
      </div>
    );
  }

  if (fetchError || !settings) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
        {fetchError ?? "Could not load settings."}
      </div>
    );
  }

  function handleTogglePayments(checked: boolean) {
    if (!settings) return;
    if (!checked) {
      const confirmed = window.confirm(
        "Turning off payments makes every NEW ride post free (captains can no longer set a fare), " +
          "and hides Wallet and Refer & Earn in the app. Already-posted paid rides and in-flight " +
          "payments/referral rewards are left untouched — a captain's existing wallet balance stays " +
          "withdrawable until it reaches zero. Continue?"
      );
      if (!confirmed) return;
    }
    setSettings({ ...settings, paymentsEnabled: checked });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 max-w-2xl space-y-6">

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center gap-2 mb-3">
          <input
            type="checkbox"
            id="paymentsEnabled"
            checked={settings.paymentsEnabled}
            onChange={(e) => handleTogglePayments(e.target.checked)}
            className="w-4 h-4"
          />
          <label htmlFor="paymentsEnabled" className="text-sm font-semibold text-gray-900">
            Payments enabled
          </label>
        </div>
        <p className="text-xs text-gray-500">
          When off, the app is free for everyone going forward: new rides can only post free (the
          fare toggle is hidden in Post Ride), and Wallet / Refer & Earn are hidden. Already-posted
          paid rides, in-flight payments, and an existing wallet balance are left alone — nothing
          already owed to a captain gets stranded.
        </p>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <h2 className="text-sm font-semibold text-gray-900 mb-3">Commission</h2>
        <label className="block text-sm text-gray-600 mb-1">
          Platform commission (%) — added on top of the captain's fare
        </label>
        <input
          type="number"
          min={0}
          max={100}
          step={0.1}
          value={settings.commissionPercent}
          onChange={(e) =>
            setSettings({ ...settings, commissionPercent: Number(e.target.value) })
          }
          className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
        />
      </div>

      <div>
        <h2 className="text-sm font-semibold text-gray-900 mb-3">Fare cap</h2>
        <label className="block text-sm text-gray-600 mb-1">
          Maximum fare per km (₹) — enforced when a captain posts a ride
        </label>
        <input
          type="number"
          min={0.1}
          step={0.5}
          value={settings.maxFarePerKm}
          onChange={(e) => setSettings({ ...settings, maxFarePerKm: Number(e.target.value) })}
          className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
        />
      </div>

      <div>
        <div className="flex items-center gap-2 mb-3">
          <input
            type="checkbox"
            id="promoActive"
            checked={settings.promoActive}
            onChange={(e) => setSettings({ ...settings, promoActive: e.target.checked })}
            className="w-4 h-4"
          />
          <label htmlFor="promoActive" className="text-sm font-semibold text-gray-900">
            Launch promo active
          </label>
        </div>
        <p className="text-xs text-gray-500 mb-3">
          When active, a crew member's first N rides are charged the promo fare instead of
          the normal fare + commission. The captain still receives their full posted fare —
          the difference is subsidized from the platform's own Razorpay balance.
        </p>
        <div className="flex gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Promo fare (₹)</label>
            <input
              type="number"
              min={0}
              step={1}
              disabled={!settings.promoActive}
              value={settings.promoFare}
              onChange={(e) => setSettings({ ...settings, promoFare: Number(e.target.value) })}
              className="w-32 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20 disabled:bg-gray-50 disabled:text-gray-400"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Rides per new crew member</label>
            <input
              type="number"
              min={0}
              step={1}
              disabled={!settings.promoActive}
              value={settings.promoRideLimitPerCrewMember}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  promoRideLimitPerCrewMember: Number(e.target.value),
                })
              }
              className="w-32 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20 disabled:bg-gray-50 disabled:text-gray-400"
            />
          </div>
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <h2 className="text-sm font-semibold text-gray-900 mb-3">Rides near me</h2>
        <label className="block text-sm text-gray-600 mb-1">
          Search radius (km) — how far from the user's location the Home screen's "Rides near
          me" / "Ride needs near me" list searches
        </label>
        <input
          type="number"
          min={0.5}
          step={0.5}
          value={settings.ridesNearMeRadiusKm}
          onChange={(e) =>
            setSettings({ ...settings, ridesNearMeRadiusKm: Number(e.target.value) })
          }
          className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
        />
      </div>

      {saveError && <p className="text-sm text-red-600">{saveError}</p>}

      <div className="flex items-center gap-3 pt-2 border-t border-gray-100">
        <button
          onClick={handleSave}
          disabled={saving}
          className="bg-[#1B2B4A] text-white text-sm font-medium px-5 py-2 rounded-lg hover:bg-[#243a63] transition-colors disabled:opacity-50 flex items-center gap-2"
        >
          {saving && <Loader2 size={14} className="animate-spin" />}
          Save settings
        </button>
        {saved && (
          <span className="text-sm text-green-600 flex items-center gap-1">
            <CheckCircle2 size={14} /> Saved
          </span>
        )}
      </div>
    </div>
  );
}

function TransactionsTab() {
  return (
    <div className="bg-white rounded-xl border border-gray-200 py-16 text-center text-gray-400 text-sm">
      Payment history will appear here once ride payments go live.
    </div>
  );
}

// ─── Subscriptions (feature flag placeholder — flow TBD) ───────────────────

function ToggleSwitch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
        checked ? "bg-[#1B2B4A]" : "bg-gray-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

function SubscriptionsTab({
  session,
  logout,
}: {
  session: { token: string } | null;
  logout: () => Promise<void>;
}) {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/payment-settings?sessionToken=${encodeURIComponent(session.token)}`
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
      setSettings(data.settings);
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, logout]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  async function handleToggle(checked: boolean) {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, subscriptionsEnabled: checked });
    setSaving(true);
    setFetchError(null);
    try {
      const res = await fetch(`${SITE_URL}/admin/payment-settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken: session?.token,
          ...previous,
          subscriptionsEnabled: checked,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSettings(previous);
        setFetchError(data.error ?? "Failed to save");
      }
    } catch {
      setSettings(previous);
      setFetchError("Could not connect to server.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 py-16 text-center">
        <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
        {fetchError ?? "Could not load settings."}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Subscriptions enabled</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Master switch for the subscriptions feature. The subscription flow itself hasn't
            been designed yet — this just reserves the on/off flag for when it is.
          </p>
        </div>
        <ToggleSwitch
          checked={settings.subscriptionsEnabled}
          onChange={handleToggle}
          disabled={saving}
        />
      </div>

      {fetchError && <p className="text-sm text-red-600">{fetchError}</p>}

      <div className="pt-6 border-t border-gray-100">
        <PlansEditor session={session} logout={logout} />
      </div>
    </div>
  );
}

// ─── Subscription plans editor ──────────────────────────────────────────────

interface Plan {
  id?: string;
  name: string;
  priceRupees: number;
  billingInterval?: "monthly" | "yearly";
  rideCount: number;
  isFreeTier: boolean;
  isActive: boolean;
}

function PlansEditor({
  session,
  logout,
}: {
  session: { token: string } | null;
  logout: () => Promise<void>;
}) {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const fetchPlans = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/subscription-plans?sessionToken=${encodeURIComponent(session.token)}`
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
      setDeletedIds([]);
      setPlans(
        (body.plans ?? [])
          .slice()
          .sort((a: { sortOrder: number }, b: { sortOrder: number }) => a.sortOrder - b.sortOrder)
          .map((p: Plan & { _id: string }) => ({
            id: p._id,
            name: p.name,
            priceRupees: p.priceRupees,
            billingInterval: p.billingInterval,
            rideCount: p.rideCount,
            isFreeTier: p.isFreeTier,
            isActive: p.isActive,
          }))
      );
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, logout]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  async function handleSeedDefaults() {
    setSeeding(true);
    setSaveError(null);
    try {
      const res = await fetch(`${SITE_URL}/admin/subscription-plans/seed-defaults`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token }),
      });
      const body = await res.json();
      if (!res.ok) {
        setSaveError(body.error ?? "Could not seed default plans");
        return;
      }
      await fetchPlans();
    } catch {
      setSaveError("Could not connect to server.");
    } finally {
      setSeeding(false);
    }
  }

  async function handleSave() {
    if (!plans) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const res = await fetch(`${SITE_URL}/admin/subscription-plans`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken: session?.token,
          plans: plans.map((p, i) => ({ ...p, sortOrder: i })),
          deletedIds,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setSaveError(body.error ?? "Save failed");
        return;
      }
      setDeletedIds([]);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      await fetchPlans();
    } catch {
      setSaveError("Could not connect to server.");
    } finally {
      setSaving(false);
    }
  }

  function movePlan(index: number, direction: -1 | 1) {
    if (!plans) return;
    const target = index + direction;
    if (target < 0 || target >= plans.length) return;
    const next = [...plans];
    [next[index], next[target]] = [next[target], next[index]];
    setPlans(next);
  }

  function updatePlan(index: number, patch: Partial<Plan>) {
    if (!plans) return;
    const next = [...plans];
    next[index] = { ...next[index], ...patch };
    setPlans(next);
  }

  function setFreeTier(index: number) {
    if (!plans) return;
    setPlans(
      plans.map((p, i) =>
        i === index
          ? { ...p, isFreeTier: true, priceRupees: 0, billingInterval: undefined, isActive: true }
          : { ...p, isFreeTier: false }
      )
    );
  }

  function removePlan(index: number) {
    if (!plans) return;
    const plan = plans[index];
    if (plan.isFreeTier) return; // the free-tier plan can't be removed
    if (plan.id) setDeletedIds([...deletedIds, plan.id]);
    setPlans(plans.filter((_, i) => i !== index));
  }

  function addPlan() {
    if (!plans) return;
    setPlans([
      ...plans,
      { name: "", priceRupees: 0, billingInterval: "monthly", rideCount: 1, isFreeTier: false, isActive: true },
    ]);
  }

  if (loading) {
    return (
      <div className="py-10 text-center">
        <Loader2 size={24} className="text-gray-400 animate-spin mx-auto" />
      </div>
    );
  }

  if (fetchError || !plans) {
    return (
      <p className="text-sm text-red-600 py-6">{fetchError ?? "Could not load plans."}</p>
    );
  }

  return (
    <div className="space-y-4 pt-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Subscription plans</h2>
          <p className="text-gray-500 text-xs mt-0.5">
            Name, price, billing interval, and ride count are all editable. Exactly one plan must
            be the ₹0 free tier — every new user starts there, and anyone whose paid plan expires
            is moved back onto it.
          </p>
        </div>
        <button
          onClick={addPlan}
          className="flex items-center gap-1 text-xs font-medium text-[#1B2B4A] hover:underline shrink-0"
        >
          <Plus size={14} /> Add plan
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="text-center py-8 border border-dashed border-gray-300 rounded-lg">
          <p className="text-sm text-gray-400 mb-3">No plans configured yet.</p>
          <button
            onClick={handleSeedDefaults}
            disabled={seeding}
            className="bg-[#1B2B4A] text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-[#243a63] transition-colors disabled:opacity-50 inline-flex items-center gap-2"
          >
            {seeding && <Loader2 size={14} className="animate-spin" />}
            Seed default plans
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {plans.map((plan, i) => (
            <div key={plan.id ?? `new-${i}`} className="border border-gray-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-400">
                  #{i + 1} {plan.isFreeTier && "· Free tier"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => movePlan(i, -1)}
                    disabled={i === 0}
                    className="text-gray-400 hover:text-gray-700 disabled:opacity-30"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    onClick={() => movePlan(i, 1)}
                    disabled={i === plans.length - 1}
                    className="text-gray-400 hover:text-gray-700 disabled:opacity-30"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    onClick={() => removePlan(i)}
                    disabled={plan.isFreeTier}
                    className="text-red-500 hover:text-red-700 disabled:opacity-30 disabled:text-gray-300"
                    title={plan.isFreeTier ? "The free-tier plan can't be removed" : "Remove plan"}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Name</label>
                  <input
                    type="text"
                    value={plan.name}
                    onChange={(e) => updatePlan(i, { name: e.target.value })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={plan.priceRupees}
                    disabled={plan.isFreeTier}
                    onChange={(e) => updatePlan(i, { priceRupees: Number(e.target.value) })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20 disabled:bg-gray-50 disabled:text-gray-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Ride count</label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={plan.rideCount}
                    onChange={(e) => updatePlan(i, { rideCount: Number(e.target.value) })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Billing</label>
                  <select
                    value={plan.billingInterval ?? ""}
                    disabled={plan.isFreeTier}
                    onChange={(e) =>
                      updatePlan(i, {
                        billingInterval: (e.target.value || undefined) as Plan["billingInterval"],
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20 disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  <input
                    type="radio"
                    name="free-tier"
                    checked={plan.isFreeTier}
                    onChange={() => setFreeTier(i)}
                  />
                  Free tier (₹0, default plan)
                </label>
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  <input
                    type="checkbox"
                    checked={plan.isActive}
                    disabled={plan.isFreeTier}
                    onChange={(e) => updatePlan(i, { isActive: e.target.checked })}
                  />
                  Active (shown to users)
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {saveError && <p className="text-sm text-red-600">{saveError}</p>}

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving || plans.length === 0}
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
  );
}

