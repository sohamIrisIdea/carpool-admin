import { useState, useEffect, useCallback } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

interface SplashData {
  tagline: string;
}

export default function SplashSettingsPage() {
  const { session, logout } = useAuth();
  const [data, setData] = useState<SplashData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const fetchData = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/splash-settings?sessionToken=${encodeURIComponent(session.token)}`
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
      setData({ tagline: body.settings.tagline });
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
      const res = await fetch(`${SITE_URL}/admin/splash-settings`, {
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

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Splash Screen</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Control the tagline shown under the logo when the app launches.
        </p>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 py-16 text-center">
          <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
        </div>
      ) : fetchError || !data ? (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {fetchError ?? "Could not load splash screen settings."}
        </div>
      ) : (
        <div className="space-y-6 max-w-2xl">
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
            <h2 className="text-sm font-semibold text-gray-900">Tagline</h2>

            <div>
              <label className="block text-sm text-gray-600 mb-1">
                Text shown under the logo on launch
              </label>
              <input
                type="text"
                placeholder="Drive Freely, Save Fuel"
                value={data.tagline}
                onChange={(e) => setData({ ...data, tagline: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
              />
              <p className="text-xs text-gray-500 mt-2">
                Keep it short — it fades in under the app name for about a second before the splash
                screen dismisses.
              </p>
            </div>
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
