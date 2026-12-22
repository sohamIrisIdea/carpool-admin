import { useCallback, useEffect, useRef, useState } from "react";
import { FolderKanban, Upload, Loader2, Trash2, Search, X, ImageOff, Copy, Check } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Kind, KIND_LABEL, CommunityListItem } from "./AddCommunityPage";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

const TYPE_TABS: { key: Kind; label: string }[] = [
  { key: "society", label: "Societies" },
  { key: "organization", label: "Organizations" },
  { key: "institute", label: "Institutes" },
];

interface FolderUpload {
  _id: string;
  fileName: string | null;
  uploadedAt: number;
  imageUrl: string | null;
}

// Retries a flaky network call (iPhone photos can be several MB, and bulk
// uploads hit the network far more than a single manual upload does, so one
// dropped connection shouldn't fail that whole row).
async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw lastErr;
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function CommunityFolderPage() {
  const { session } = useAuth();
  const [activeKind, setActiveKind] = useState<Kind>("society");

  const [uploads, setUploads] = useState<FolderUpload[]>([]);
  const [loadingUploads, setLoadingUploads] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);

  const [communities, setCommunities] = useState<CommunityListItem[]>([]);

  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [assignBusyId, setAssignBusyId] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCopyFileName(upload: FolderUpload) {
    if (!upload.fileName) return;
    try {
      await navigator.clipboard.writeText(upload.fileName);
      setCopiedId(upload._id);
      setTimeout(() => setCopiedId((prev) => (prev === upload._id ? null : prev)), 1500);
    } catch {
      // clipboard permissions can be denied — nothing useful to do about it
    }
  }

  const loadUploads = useCallback(async () => {
    if (!session?.token) return;
    setLoadingUploads(true);
    try {
      const res = await fetch(
        `${SITE_URL}/admin/community-folder-list?sessionToken=${encodeURIComponent(session.token)}&kind=${activeKind}`
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.uploads)) setUploads(data.uploads);
    } catch {
      // non-fatal — list just stays as-is
    } finally {
      setLoadingUploads(false);
    }
  }, [session?.token, activeKind]);

  const loadCommunities = useCallback(async () => {
    if (!session?.token) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/all-communities?sessionToken=${encodeURIComponent(session.token)}`
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.communities)) setCommunities(data.communities);
    } catch {
      // non-fatal — picker just stays stale until the next load
    }
  }, [session?.token]);

  useEffect(() => {
    loadUploads();
  }, [loadUploads]);

  useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  function switchKind(k: Kind) {
    setActiveKind(k);
    setAssigningId(null);
    setPickerSearch("");
    setResult(null);
  }

  async function handleFilesPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0 || !session?.token) return;

    setUploading(true);
    setResult(null);
    setUploadProgress({ done: 0, total: files.length });
    let uploaded = 0;
    const errors: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const urlData = await withRetry(async () => {
          const res = await fetch(`${SITE_URL}/admin/generate-upload-url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionToken: session.token }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Failed to get an upload URL");
          return data;
        });

        const storageId = await withRetry(async () => {
          const res = await fetch(urlData.uploadUrl, {
            method: "POST",
            headers: { "Content-Type": file.type || "image/jpeg" },
            body: file,
          });
          if (!res.ok) throw new Error("Image upload failed");
          return (await res.json()).storageId as string;
        });

        await withRetry(async () => {
          const res = await fetch(`${SITE_URL}/admin/community-folder-upload`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionToken: session.token, kind: activeKind, storageId, fileName: file.name }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error ?? "Failed to save");
        });

        uploaded++;
      } catch (err) {
        errors.push(`${file.name}: ${(err as Error).message}`);
      }
      setUploadProgress({ done: i + 1, total: files.length });
    }

    setUploading(false);
    setUploadProgress(null);
    loadUploads();

    const summary = `Uploaded ${uploaded} image${uploaded === 1 ? "" : "s"}` + (errors.length > 0 ? `, ${errors.length} failed` : "") + ".";
    setResult({ ok: errors.length === 0, msg: errors.length > 0 ? `${summary} ${errors.slice(0, 3).join(" ")}` : summary });
  }

  async function handleDelete(upload: FolderUpload) {
    if (!session?.token) return;
    if (!window.confirm("Delete this uploaded image? It hasn't been attached to any community.")) return;
    setDeletingId(upload._id);
    try {
      const res = await fetch(`${SITE_URL}/admin/community-folder-delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, id: upload._id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to delete");
      setUploads((prev) => prev.filter((u) => u._id !== upload._id));
    } catch (e) {
      setResult({ ok: false, msg: (e as Error).message });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAssign(upload: FolderUpload, community: CommunityListItem) {
    if (!session?.token) return;
    if (community.imageUrl) {
      if (!window.confirm(`${community.name} already has a photo. Replace it with this image?`)) return;
    }
    setAssignBusyId(upload._id);
    try {
      const res = await fetch(`${SITE_URL}/admin/community-folder-assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken: session.token,
          uploadId: upload._id,
          kind: activeKind,
          communityId: community._id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to assign");
      setUploads((prev) => prev.filter((u) => u._id !== upload._id));
      setAssigningId(null);
      setPickerSearch("");
      setResult({ ok: true, msg: `Assigned to ${community.name}.` });
      loadCommunities();
    } catch (e) {
      setResult({ ok: false, msg: (e as Error).message });
    } finally {
      setAssignBusyId(null);
    }
  }

  const pickerResults = communities
    .filter((c) => c.kind === activeKind)
    .filter((c) => pickerSearch.trim() === "" || c.name.toLowerCase().includes(pickerSearch.trim().toLowerCase()))
    .slice(0, 30);

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center gap-3 mb-1">
        <FolderKanban size={24} className="text-[#1B2B4A]" />
        <h1 className="text-2xl font-bold text-[#1B2B4A]">Community Folder</h1>
      </div>
      <p className="text-sm text-gray-500 mb-6">
        Bulk-upload photos here, then attach each one to whichever society, organization, or institute it belongs
        to — recently added or old, your call.
      </p>

      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-1">
          {TYPE_TABS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => switchKind(key)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                activeKind === key
                  ? "border-[#1B2B4A] text-[#1B2B4A]"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      <div className="flex items-center justify-between gap-3 mb-4">
        <p className="text-sm text-gray-500">
          {loadingUploads ? "Loading…" : `${uploads.length} image${uploads.length === 1 ? "" : "s"} waiting to be assigned`}
        </p>
        <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFilesPicked} className="hidden" />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-1.5 rounded-lg bg-[#1B2B4A] text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#243a63] transition-colors disabled:opacity-50 flex-shrink-0"
        >
          {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          {uploading && uploadProgress ? `Uploading ${uploadProgress.done}/${uploadProgress.total}…` : `Upload ${KIND_LABEL[activeKind]} Images`}
        </button>
      </div>

      {result && (
        <div
          className={`mb-4 rounded-lg px-3 py-2.5 text-sm ${
            result.ok ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {result.msg}
        </div>
      )}

      {loadingUploads ? (
        <div className="flex items-center gap-2 text-sm text-gray-500 py-10 justify-center">
          <Loader2 size={16} className="animate-spin" /> Loading…
        </div>
      ) : uploads.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
          <ImageOff size={28} className="mx-auto text-gray-300 mb-2" />
          <p className="text-sm text-gray-500">
            No {KIND_LABEL[activeKind].toLowerCase()} images waiting to be assigned. Upload some to get started.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {uploads.map((u) => (
            <div key={u._id} className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col">
              <div className="w-full aspect-square bg-gray-100">
                {u.imageUrl ? (
                  <img src={u.imageUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-300">
                    <ImageOff size={24} />
                  </div>
                )}
              </div>
              <div className="p-3 flex-1 flex flex-col gap-2">
                <p className="text-xs text-gray-500 truncate" title={u.fileName ?? ""}>
                  {u.fileName ?? "Untitled"} · {formatDate(u.uploadedAt)}
                </p>
                <button
                  type="button"
                  onClick={() => handleCopyFileName(u)}
                  disabled={!u.fileName}
                  title="Copy this filename for the community CSV's image_name column"
                  className="flex items-center justify-center gap-1 rounded-lg border border-gray-200 px-2 py-1.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                >
                  {copiedId === u._id ? <Check size={13} /> : <Copy size={13} />}
                  {copiedId === u._id ? "Copied name" : "Copy name"}
                </button>

                {assigningId === u._id ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-2 py-1.5">
                      <Search size={14} className="text-gray-400 flex-shrink-0" />
                      <input
                        autoFocus
                        type="text"
                        value={pickerSearch}
                        onChange={(e) => setPickerSearch(e.target.value)}
                        placeholder={`Find ${KIND_LABEL[activeKind].toLowerCase()}…`}
                        className="w-full text-xs outline-none"
                      />
                      <button onClick={() => { setAssigningId(null); setPickerSearch(""); }} className="flex-shrink-0 text-gray-400 hover:text-gray-600">
                        <X size={14} />
                      </button>
                    </div>
                    <div className="max-h-40 overflow-y-auto rounded-lg border border-gray-100 divide-y divide-gray-100">
                      {pickerResults.length === 0 ? (
                        <p className="text-xs text-gray-400 px-2 py-2">No matches.</p>
                      ) : (
                        pickerResults.map((c) => (
                          <button
                            key={c._id}
                            onClick={() => handleAssign(u, c)}
                            disabled={assignBusyId === u._id}
                            className="w-full flex items-center gap-2 px-2 py-1.5 text-left hover:bg-gray-50 disabled:opacity-50"
                          >
                            {c.imageUrl ? (
                              <img src={c.imageUrl} alt="" className="w-6 h-6 rounded object-cover flex-shrink-0" />
                            ) : (
                              <div className="w-6 h-6 rounded bg-[#1B2B4A]/10 flex-shrink-0" />
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-medium text-gray-800 truncate">{c.name}</span>
                              <span className="block text-[11px] text-gray-400 truncate">{c.city}</span>
                            </span>
                            {assignBusyId === u._id && <Loader2 size={12} className="animate-spin flex-shrink-0" />}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 mt-auto">
                    <button
                      onClick={() => { setAssigningId(u._id); setPickerSearch(""); }}
                      className="flex-1 rounded-lg bg-[#1B2B4A] text-white px-2.5 py-1.5 text-xs font-semibold hover:bg-[#243a63] transition-colors"
                    >
                      Assign
                    </button>
                    <button
                      title="Delete"
                      onClick={() => handleDelete(u)}
                      disabled={deletingId === u._id}
                      className="flex-shrink-0 p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                    >
                      {deletingId === u._id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
