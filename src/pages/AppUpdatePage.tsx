import { useState, useEffect, useCallback } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

interface AppUpdateData {
  latestVersion: string;
  forceUpdate: boolean;
  updateMessage: string;
  iosStoreUrl: string;
  androidStoreUrl: string;
}

export default function AppUpdatePage() {
  const { session, logout } = useAuth();
  const [data, setData] = useState<AppUpdateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const fetchData = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/app-update-settings?sessionToken=${encodeURIComponent(session.token)}`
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
        latestVersion: body.settings.latestVersion,
        forceUpdate: body.settings.forceUpdate,
        updateMessage: body.settings.updateMessage,
        iosStoreUrl: body.settings.iosStoreUrl,
        androidStoreUrl: body.settings.androidStoreUrl,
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
      const res = await fetch(`${SITE_URL}/admin/app-update-settings`, {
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
        <h1 className="text-2xl font-bold text-gray-900">App Update</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          Control what version the app nags — or blocks — users to update to.
        </p>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 py-16 text-center">
          <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
        </div>
      ) : fetchError || !data ? (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {fetchError ?? "Could not load app update settings."}
        </div>
      ) : (
        <div className="space-y-6 max-w-2xl">
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
            <h2 className="text-sm font-semibold text-gray-900">Version gate</h2>

            <div className="flex gap-4 items-end">
              <div>
                <label className="block text-sm text-gray-600 mb-1">Latest version</label>
                <input
                  type="text"
                  placeholder="1.1.0"
                  value={data.latestVersion}
                  onChange={(e) => setData({ ...data, latestVersion: e.target.value })}
                  className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
              </div>
              <label className="flex items-center gap-2 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={data.forceUpdate}
                  onChange={(e) => setData({ ...data, forceUpdate: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="text-sm text-gray-700">Force update (blocks the app, no "Later")</span>
              </label>
            </div>
            <p className="text-xs text-gray-500 -mt-4">
              Any installed version below "Latest version" is nagged. With Force update off, users
              can tap "Later" and a small banner still shows in their Profile screen. With it on,
              the app is fully blocked until they update.
            </p>

            <div>
              <label className="block text-sm text-gray-600 mb-1">Update message</label>
              <textarea
                rows={3}
                value={data.updateMessage}
                onChange={(e) => setData({ ...data, updateMessage: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
              />
            </div>

            <div className="flex gap-4">
              <div className="flex-1">
                <label className="block text-sm text-gray-600 mb-1">App Store URL</label>
                <input
                  type="text"
                  placeholder="https://apps.apple.com/..."
                  value={data.iosStoreUrl}
                  onChange={(e) => setData({ ...data, iosStoreUrl: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
              </div>
              <div className="flex-1">
                <label className="block text-sm text-gray-600 mb-1">Play Store URL</label>
                <input
                  type="text"
                  placeholder="https://play.google.com/store/apps/details?id=..."
                  value={data.androidStoreUrl}
                  onChange={(e) => setData({ ...data, androidStoreUrl: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2B4A]/20"
                />
              </div>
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
