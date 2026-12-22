import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Building2, PlusCircle, Loader2, Inbox, Check, X, Search, MapPin, Camera, Save, ArrowLeft, Pencil, Trash2, ChevronLeft, ChevronRight, Download, Upload } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

export type Kind = "society" | "organization" | "institute";

export const KIND_LABEL: Record<Kind, string> = {
  society: "Society",
  organization: "Organization",
  institute: "Institute",
};

const TYPE_TABS: { key: Kind; label: string }[] = [
  { key: "society", label: "Societies" },
  { key: "organization", label: "Organizations" },
  { key: "institute", label: "Institutes" },
];

type PageTab = Kind | "requests";

interface PlacePrediction {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

interface FounderPendingRequest {
  membershipId: string;
  kind: Kind;
  communityId: string;
  communityName: string;
  communityCity: string;
  requesterName: string;
  requesterPhone?: string;
  detail?: string;
  submittedAt: number;
  // true: this community has no real signed-in admin yet — accepting hands
  // admin rights straight to this requester. false: a real admin already
  // exists (societies only, currently) — the panel is just a backstop, same
  // effect as that admin tapping Accept in the app.
  isFounderHandoff: boolean;
}

export interface CommunityListItem {
  _id: string;
  kind: Kind;
  name: string;
  address: string;
  city: string;
  country: string;
  pincode: string | null;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  membersCount: number;
  verificationStatus: "pending" | "approved" | "rejected";
  addedBy: "admin" | "user";
  handoffPending: boolean;
  imageUrl: string | null;
  createdAt: number;
  pendingRequestsCount: number;
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// image_name matches a pending upload already sitting in Community Folder by
// its filename (case-insensitive) — the photo must be bulk-uploaded there
// first. It's optional, so CSVs without images continue to import as before.
const CSV_HEADERS = ["name", "address", "city", "country", "pincode", "landmark", "latitude", "longitude", "image_name"] as const;

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Minimal RFC4180 CSV parser — quoted fields, escaped quotes ("") and
// CRLF/LF line endings, so values exported here (or edited in Excel/Sheets)
// round-trip cleanly back through import.
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

// Passed via router state from CommunityVerificationPage's Edit action.
export interface EditCommunityState {
  kind: Kind;
  id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  pincode: string | null;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  imageUrl: string | null;
}

// Wrapper that forces a remount whenever navigation targets this route with
// a new `location.key` — including navigating here from itself (e.g. the
// Edit button in a community list). Without this, React Router only swaps
// `location.state` on an in-place re-render, so the `useState` initializers
// below (which read `editState` once, on mount) would never pick up the new
// record and the form would keep showing stale/blank data.
export default function AddCommunityPage() {
  const location = useLocation();
  return <AddCommunityPageInner key={location.key} />;
}

function AddCommunityPageInner() {
  const { session } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const editState = (location.state as { edit?: EditCommunityState } | null)?.edit ?? null;
  const isEditMode = !!editState;

  // Creating a new community via the "+" button on a type tab — locked to
  // whichever type's tab it was opened from, unlike isEditMode this is pure
  // local state (no route change) since there's nothing to deep-link to.
  const [creatingKind, setCreatingKind] = useState<Kind | null>(null);
  const isCreating = creatingKind !== null;
  const showForm = isEditMode || isCreating;
  const kind: Kind = editState?.kind ?? creatingKind ?? "society";

  const [name, setName] = useState(editState?.name ?? "");
  const [address, setAddress] = useState(editState?.address ?? "");
  const [city, setCity] = useState(editState?.city ?? "");
  const [country, setCountry] = useState(editState?.country ?? "India");
  const [pincode, setPincode] = useState(editState?.pincode ?? "");
  const [landmark, setLandmark] = useState(editState?.landmark ?? "");
  const [latitude, setLatitude] = useState<number | undefined>(editState?.latitude ?? undefined);
  const [longitude, setLongitude] = useState<number | undefined>(editState?.longitude ?? undefined);

  // Community image — a newly picked file takes priority for upload/preview;
  // otherwise fall back to the existing image when editing.
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(editState?.imageUrl ?? null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  }

  // Location search (Google Places), mirroring AddCommunityScreen.tsx in the
  // mobile app — proxied through the backend since Google's Places Web
  // Service doesn't support CORS for direct browser calls.
  const [searchText, setSearchText] = useState("");
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingEdit, setDeletingEdit] = useState(false);

  const importInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);

  const [pendingRequests, setPendingRequests] = useState<FounderPendingRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [actingOnId, setActingOnId] = useState<string | null>(null);

  // Societies / Organizations / Institutes / Requests tabs — only shown
  // outside the create/edit form.
  const [pageTab, setPageTab] = useState<PageTab>("society");
  const [communities, setCommunities] = useState<CommunityListItem[]>([]);
  const [loadingCommunities, setLoadingCommunities] = useState(false);
  const [communitySearch, setCommunitySearch] = useState("");

  // List filters (per the active type tab)
  const [filterCountry, setFilterCountry] = useState<string>("all");
  const [filterCity, setFilterCity] = useState<string>("all");
  const [filterAddedBy, setFilterAddedBy] = useState<"all" | "admin" | "user">("all");

  const countsByKind = useMemo(() => {
    const counts: Record<Kind, number> = { society: 0, organization: 0, institute: 0 };
    for (const c of communities) counts[c.kind]++;
    return counts;
  }, [communities]);

  const kindCommunities = useMemo(
    () => (pageTab === "requests" ? [] : communities.filter((c) => c.kind === pageTab)),
    [communities, pageTab]
  );
  const countryOptions = useMemo(
    () => Array.from(new Set(kindCommunities.map((c) => c.country))).sort(),
    [kindCommunities]
  );
  const cityOptions = useMemo(() => {
    const pool = filterCountry === "all" ? kindCommunities : kindCommunities.filter((c) => c.country === filterCountry);
    return Array.from(new Set(pool.map((c) => c.city))).sort();
  }, [kindCommunities, filterCountry]);
  const filteredCommunities = useMemo(() => {
    const q = communitySearch.trim().toLowerCase();
    return kindCommunities.filter(
      (c) =>
        (filterCountry === "all" || c.country === filterCountry) &&
        (filterCity === "all" || c.city === filterCity) &&
        (filterAddedBy === "all" || c.addedBy === filterAddedBy) &&
        (q === "" || c.name.toLowerCase().includes(q))
    );
  }, [kindCommunities, filterCountry, filterCity, filterAddedBy, communitySearch]);

  const COMMUNITIES_PAGE_SIZE = 20;
  const [communityPage, setCommunityPage] = useState(1);
  // Jump back to page 1 whenever the tab, a filter, or the search text
  // changes the result set — otherwise a narrower filter can strand the
  // view on a now-empty page.
  useEffect(() => {
    setCommunityPage(1);
  }, [pageTab, filterCountry, filterCity, filterAddedBy, communitySearch]);
  const communityPageCount = Math.max(1, Math.ceil(filteredCommunities.length / COMMUNITIES_PAGE_SIZE));
  const pagedCommunities = useMemo(
    () => filteredCommunities.slice((communityPage - 1) * COMMUNITIES_PAGE_SIZE, communityPage * COMMUNITIES_PAGE_SIZE),
    [filteredCommunities, communityPage]
  );

  const loadCommunities = useCallback(async () => {
    if (!session?.token || isEditMode) return;
    setLoadingCommunities(true);
    try {
      const res = await fetch(
        `${SITE_URL}/admin/all-communities?sessionToken=${encodeURIComponent(session.token)}`
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.communities)) setCommunities(data.communities);
    } catch {
      // non-fatal — list just stays as-is
    } finally {
      setLoadingCommunities(false);
    }
  }, [session?.token, isEditMode]);

  useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  function handleEditCommunity(c: CommunityListItem) {
    const edit: EditCommunityState = {
      kind: c.kind,
      id: c._id,
      name: c.name,
      address: c.address,
      city: c.city,
      country: c.country,
      pincode: c.pincode,
      landmark: c.landmark,
      latitude: c.latitude,
      longitude: c.longitude,
      imageUrl: c.imageUrl,
    };
    navigate("/communities", { state: { edit } });
  }

  async function handleDeleteCommunity(c: CommunityListItem) {
    if (!session?.token) return;
    if (!window.confirm(`Delete ${c.name} permanently? This removes it and every member from it. This can't be undone.`)) {
      return;
    }
    setResult(null);
    setDeletingId(c._id);
    try {
      const res = await fetch(`${SITE_URL}/admin/community-delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, kind: c.kind, id: c._id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to delete");
      setCommunities((prev) => prev.filter((x) => x._id !== c._id));
    } catch (e) {
      setResult({ ok: false, msg: (e as Error).message });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDeleteFromEdit() {
    if (!session?.token || !editState) return;
    if (
      !window.confirm(
        `Delete ${editState.name} permanently? This removes it and every member from it. This can't be undone.`
      )
    ) {
      return;
    }
    setResult(null);
    setDeletingEdit(true);
    try {
      const res = await fetch(`${SITE_URL}/admin/community-delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, kind: editState.kind, id: editState.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to delete");
      navigate("/communities");
    } catch (e) {
      setResult({ ok: false, msg: (e as Error).message });
      setDeletingEdit(false);
    }
  }

  const loadPendingRequests = useCallback(async () => {
    if (!session?.token || isEditMode) return;
    setLoadingRequests(true);
    try {
      const res = await fetch(
        `${SITE_URL}/admin/founder-pending-requests?sessionToken=${encodeURIComponent(session.token)}`
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.requests)) setPendingRequests(data.requests);
    } catch {
      // non-fatal — list just stays as-is
    } finally {
      setLoadingRequests(false);
    }
  }, [session?.token, isEditMode]);

  useEffect(() => {
    loadPendingRequests();
  }, [loadPendingRequests]);

  async function handleDecision(request: FounderPendingRequest, decision: "accept" | "reject") {
    if (!session?.token) return;
    setActingOnId(request.membershipId);
    try {
      const res = await fetch(`${SITE_URL}/admin/founder-${decision}-member`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken: session.token,
          kind: request.kind,
          membershipId: request.membershipId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update request");
      setPendingRequests((prev) => prev.filter((r) => r.membershipId !== request.membershipId));
    } catch (e) {
      setResult({ ok: false, msg: (e as Error).message });
    } finally {
      setActingOnId(null);
    }
  }

  function switchTab(tab: PageTab) {
    setPageTab(tab);
    setFilterCountry("all");
    setFilterCity("all");
    setFilterAddedBy("all");
    setCommunitySearch("");
  }

  function handleStartCreate(k: Kind) {
    setResult(null);
    resetForm();
    setCreatingKind(k);
  }

  function handleBackFromForm() {
    if (isEditMode) {
      navigate(-1);
      return;
    }
    setCreatingKind(null);
    setResult(null);
    resetForm();
  }

  function handleSearchChange(text: string) {
    setSearchText(text);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!text.trim() || text.length < 2) {
      setPredictions([]);
      setShowDropdown(false);
      return;
    }
    searchTimeout.current = setTimeout(async () => {
      if (!session?.token) return;
      setIsSearchLoading(true);
      try {
        const res = await fetch(
          `${SITE_URL}/admin/places-autocomplete?sessionToken=${encodeURIComponent(session.token)}&input=${encodeURIComponent(text)}`
        );
        const data = await res.json();
        if (Array.isArray(data.predictions)) {
          setPredictions(data.predictions);
          setShowDropdown(true);
        }
      } catch {
        // non-fatal — dropdown just stays empty
      } finally {
        setIsSearchLoading(false);
      }
    }, 350);
  }

  async function handleSelectPlace(placeId: string, description: string) {
    setSearchText(description);
    setShowDropdown(false);
    setPredictions([]);
    if (!session?.token) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/places-details?sessionToken=${encodeURIComponent(session.token)}&placeId=${encodeURIComponent(placeId)}`
      );
      const data = await res.json();
      if (data.result?.geometry) {
        setLatitude(data.result.geometry.location.lat);
        setLongitude(data.result.geometry.location.lng);
        const components: Array<{ types: string[]; long_name: string }> = data.result.address_components ?? [];
        for (const c of components) {
          if (c.types.includes("locality")) setCity(c.long_name);
          if (c.types.includes("country")) setCountry(c.long_name);
          if (c.types.includes("postal_code")) setPincode(c.long_name);
        }
        if (data.result.formatted_address) setAddress(data.result.formatted_address);
      }
    } catch {
      // non-fatal — admin can still fill the fields in by hand
    }
  }

  const canSubmit =
    name.trim().length > 0 &&
    city.trim().length > 0 &&
    country.trim().length > 0 &&
    (kind !== "society" || address.trim().length > 0) &&
    !submitting;

  function resetForm() {
    setName("");
    setAddress("");
    setCity("");
    setPincode("");
    setLandmark("");
    setLatitude(undefined);
    setLongitude(undefined);
    setSearchText("");
    setImageFile(null);
    setImagePreviewUrl(null);
  }

  async function uploadImage(token: string): Promise<string> {
    const urlRes = await fetch(`${SITE_URL}/admin/generate-upload-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionToken: token }),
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

  async function handleSubmit() {
    if (!canSubmit || !session?.token) return;
    setSubmitting(true);
    setResult(null);
    try {
      const imageStorageId = imageFile ? await uploadImage(session.token) : undefined;

      const res = await fetch(`${SITE_URL}/admin/${isEditMode ? "update-community" : "create-community"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken: session.token,
          kind,
          ...(isEditMode ? { id: editState!.id } : {}),
          name: name.trim(),
          address: address.trim() || undefined,
          city: city.trim(),
          country: country.trim(),
          pincode: pincode.trim() || undefined,
          landmark: landmark.trim() || undefined,
          latitude,
          longitude,
          imageStorageId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Failed to ${isEditMode ? "save" : "create"}`);

      if (data.status === "duplicate") {
        setResult({
          ok: false,
          msg: `"${data.existingName}" already exists in ${data.existingCity} — ask members to join that one instead.`,
        });
      } else if (isEditMode) {
        setResult({ ok: true, msg: `${name.trim()} was updated.` });
        loadCommunities();
      } else {
        setResult({ ok: true, msg: `${name.trim()} was created and is live. It's pre-approved and open for members to request to join.` });
        resetForm();
        loadCommunities();
      }
    } catch (e) {
      setResult({ ok: false, msg: (e as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  // Exports exactly what's currently filtered/searched on screen, for the
  // active type tab — matches CSV_HEADERS so a re-import round-trips.
  function handleExport() {
    const rows = filteredCommunities.map((c) => [
      c.name,
      c.address,
      c.city,
      c.country,
      c.pincode ?? "",
      c.landmark ?? "",
      c.latitude ?? "",
      c.longitude ?? "",
      "",
    ]);
    const csv = [CSV_HEADERS as unknown as string[], ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pageTab}s-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Looks up lat/long for an address via the same Google Places flow the
  // manual Add form uses (admin-session-authed proxy endpoints) — returns
  // null on any miss so a row never fails the import just for lacking
  // coordinates.
  async function geocodeAddress(token: string, query: string): Promise<{ lat: number; lng: number } | null> {
    try {
      const acRes = await fetch(
        `${SITE_URL}/admin/places-autocomplete?sessionToken=${encodeURIComponent(token)}&input=${encodeURIComponent(query)}`
      );
      const acData = await acRes.json();
      const placeId = acData?.predictions?.[0]?.place_id;
      if (!placeId) return null;
      const detRes = await fetch(
        `${SITE_URL}/admin/places-details?sessionToken=${encodeURIComponent(token)}&placeId=${encodeURIComponent(placeId)}`
      );
      const detData = await detRes.json();
      const loc = detData?.result?.geometry?.location;
      if (typeof loc?.lat !== "number" || typeof loc?.lng !== "number") return null;
      return { lat: loc.lat, lng: loc.lng };
    } catch {
      return null;
    }
  }

  // Bulk-creates communities of the active type tab from a CSV, one at a
  // time against the same create-community endpoint the form above uses —
  // so dedup, validation, and "pre-approved/open to join" behavior all match
  // a manual Add exactly. The optional image_name column names a photo
  // already bulk-uploaded to Community Folder (matched by filename) and
  // assigns it after the community is created.
  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !session?.token) return;
    const importKind = pageTab as Kind;

    const text = await file.text();
    const allRows = parseCsv(text);
    if (allRows.length === 0) {
      setResult({ ok: false, msg: "That CSV looks empty." });
      return;
    }
    const header = allRows[0].map((h) => h.trim().toLowerCase());
    const dataRows = allRows.slice(1);
    const colIndex = (name: string) => header.indexOf(name);
    const idx = {
      name: colIndex("name"),
      address: colIndex("address"),
      city: colIndex("city"),
      country: colIndex("country"),
      pincode: colIndex("pincode"),
      landmark: colIndex("landmark"),
      latitude: colIndex("latitude"),
      longitude: colIndex("longitude"),
      imageName:
        colIndex("image_name") !== -1
          ? colIndex("image_name")
          : colIndex("image_path") !== -1
            ? colIndex("image_path")
            : colIndex("path"),
    };
    if (idx.name === -1 || idx.city === -1 || idx.country === -1) {
      setResult({ ok: false, msg: "CSV must have at least name, city, and country columns." });
      return;
    }

    setImporting(true);
    setResult(null);
    setImportProgress({ done: 0, total: dataRows.length });
    let created = 0;
    let skipped = 0;
    let failed = 0;
    let geocoded = 0;
    const errors: string[] = [];

    for (let i = 0; i < dataRows.length; i++) {
      const r = dataRows[i];
      const cell = (col: number) => (col !== -1 ? (r[col] ?? "").trim() : "");
      const name = cell(idx.name);
      const city = cell(idx.city);
      const country = cell(idx.country);
      const address = cell(idx.address);
      const imageName = cell(idx.imageName);

      if (!name || !city || !country || (importKind === "society" && !address)) {
        failed++;
        errors.push(`Row ${i + 2}: missing name/city/country${importKind === "society" ? "/address" : ""}`);
        setImportProgress({ done: i + 1, total: dataRows.length });
        continue;
      }

      const pincode = cell(idx.pincode);
      const landmark = cell(idx.landmark);
      const latRaw = cell(idx.latitude);
      const lngRaw = cell(idx.longitude);
      let latitude = latRaw ? Number(latRaw) : undefined;
      let longitude = lngRaw ? Number(lngRaw) : undefined;

      if (latitude === undefined || longitude === undefined) {
        const geo = await geocodeAddress(session.token, [name, address, city, country].filter(Boolean).join(", "));
        if (geo) {
          latitude = geo.lat;
          longitude = geo.lng;
          geocoded++;
        }
      }

      try {
        const res = await fetch(`${SITE_URL}/admin/create-community`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionToken: session.token,
            kind: importKind,
            name,
            address: address || undefined,
            city,
            country,
            pincode: pincode || undefined,
            landmark: landmark || undefined,
            latitude,
            longitude,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to create");
        if (data.status === "duplicate") {
          skipped++;
        } else {
          created++;
          if (imageName) {
            const communityId = data.societyId ?? data.organizationId ?? data.instituteId;
            if (!communityId) throw new Error("Community was created, but its ID was missing; image was not assigned.");
            const assignRes = await fetch(`${SITE_URL}/admin/community-folder-assign-by-name`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                sessionToken: session.token,
                fileName: imageName,
                kind: importKind,
                communityId,
              }),
            });
            const assignData = await assignRes.json();
            if (!assignRes.ok) throw new Error(`Community created, but image wasn't assigned: ${assignData.error ?? "assignment failed"}`);
          }
        }
      } catch (err) {
        failed++;
        errors.push(`Row ${i + 2} (${name}): ${(err as Error).message}`);
      }
      setImportProgress({ done: i + 1, total: dataRows.length });
    }

    setImporting(false);
    setImportProgress(null);
    loadCommunities();

    const label = KIND_LABEL[importKind].toLowerCase();
    const summary =
      `Imported ${created} ${label}${created === 1 ? "" : "s"}` +
      (geocoded > 0 ? `, auto-geocoded ${geocoded}` : "") +
      (skipped > 0 ? `, skipped ${skipped} duplicate${skipped === 1 ? "" : "s"}` : "") +
      (failed > 0 ? `, ${failed} failed` : "") +
      ".";
    setResult({
      ok: failed === 0,
      msg: failed > 0 ? `${summary} ${errors.slice(0, 3).join(" ")}` : summary,
    });
  }

  return (
    <div className={`p-8 ${showForm ? "max-w-2xl" : "max-w-4xl"}`}>
      {showForm && (
        <button
          onClick={handleBackFromForm}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ArrowLeft size={16} /> Back
        </button>
      )}
      <div className="flex items-center justify-between gap-3 mb-1">
        <div className="flex items-center gap-3">
          <Building2 size={24} className="text-[#1B2B4A]" />
          <h1 className="text-2xl font-bold text-[#1B2B4A]">
            {isEditMode ? `Edit ${KIND_LABEL[kind]}` : isCreating ? `Add ${KIND_LABEL[kind]}` : "Communities"}
          </h1>
        </div>
        {isEditMode && (
          <button
            onClick={handleDeleteFromEdit}
            disabled={deletingEdit}
            className="flex items-center gap-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 px-4 py-2.5 text-sm font-semibold hover:bg-red-100 transition-colors disabled:opacity-50 flex-shrink-0"
          >
            {deletingEdit ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Delete
          </button>
        )}
      </div>
      <p className="text-sm text-gray-500 mb-6">
        {isEditMode
          ? "Update this community's details."
          : isCreating
          ? "Seed a society, organization, or institute for launch promotion. It goes live pre-approved — the first person who requests to join and gets accepted becomes its admin."
          : pageTab === "requests"
          ? "Every pending join request across every community. \"Awaiting handoff\" ones have no real admin yet — accepting hands admin rights straight to that person. Others already have a real admin; accepting here is just a backstop, same as that admin tapping Accept in the app."
          : `Every ${KIND_LABEL[pageTab].toLowerCase()} on the platform, tagged with whether it was seeded from this panel or created by a real member.`}
      </p>

      {!showForm && (
        <div className="border-b border-gray-200 mb-6">
          <nav className="flex gap-1">
            {TYPE_TABS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => switchTab(key)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  pageTab === key
                    ? "border-[#1B2B4A] text-[#1B2B4A]"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                {label} ({countsByKind[key]})
              </button>
            ))}
            <button
              onClick={() => switchTab("requests")}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                pageTab === "requests"
                  ? "border-[#1B2B4A] text-[#1B2B4A]"
                  : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
              }`}
            >
              <Inbox size={15} /> Requests ({pendingRequests.length})
            </button>
          </nav>
        </div>
      )}

      {showForm ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
          {/* Kind */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Type</label>
            <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5">
              {KIND_LABEL[kind]} <span className="text-gray-400">(can't be changed)</span>
            </p>
          </div>

          {/* Image */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              {KIND_LABEL[kind]} Image <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full h-32 rounded-lg border-2 border-dashed border-gray-300 hover:border-[#F5C518] transition-colors flex items-center justify-center overflow-hidden"
            >
              {imagePreviewUrl ? (
                <img src={imagePreviewUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-gray-400">
                  <Camera size={22} />
                  <span className="text-xs">Click to upload an image</span>
                </div>
              )}
            </button>
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === "society" ? "e.g. Springfield Apartments" : kind === "organization" ? "e.g. Acme Corp" : "e.g. MIT"}
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
            />
          </div>

          {/* Location search */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">Search for the location</label>
            <div className="relative">
              <div className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2.5 focus-within:ring-2 focus-within:ring-[#F5C518]">
                <Search size={16} className="text-gray-400 flex-shrink-0" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => predictions.length > 0 && setShowDropdown(true)}
                  placeholder="Type an address or place name…"
                  className="w-full text-sm outline-none"
                />
                {isSearchLoading && <Loader2 size={16} className="animate-spin text-gray-400 flex-shrink-0" />}
              </div>
              {showDropdown && predictions.length > 0 && (
                <div className="absolute z-10 mt-1 w-full bg-white rounded-lg border border-gray-200 shadow-lg max-h-64 overflow-y-auto">
                  {predictions.map((p) => (
                    <button
                      key={p.place_id}
                      type="button"
                      onClick={() => handleSelectPlace(p.place_id, p.description)}
                      className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                    >
                      <MapPin size={16} className="text-[#1B2B4A] flex-shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          {p.structured_formatting?.main_text ?? p.description}
                        </p>
                        {p.structured_formatting?.secondary_text && (
                          <p className="text-xs text-gray-500 truncate">{p.structured_formatting.secondary_text}</p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-1">Selecting a result fills in the address, city, country, and pincode below — review and adjust if needed.</p>
          </div>

          {/* Address */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Address {kind !== "society" && <span className="font-normal text-gray-400">(optional)</span>}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. Lane 4, Viman Nagar"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
            />
          </div>

          {/* City / Country */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Pune"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
              />
            </div>
          </div>

          {/* Pincode / Landmark */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Pincode <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="e.g. 411014"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                Landmark <span className="font-normal text-gray-400">(optional)</span>
              </label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Opposite Phoenix Mall"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
              />
            </div>
          </div>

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

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
              canSubmit
                ? "bg-[#1B2B4A] text-white hover:bg-[#243a63]"
                : "bg-gray-200 text-gray-400 cursor-not-allowed"
            }`}
          >
            {submitting
              ? <Loader2 size={18} className="animate-spin" />
              : isEditMode ? <Save size={18} /> : <PlusCircle size={18} />
            }
            {submitting ? (isEditMode ? "Saving…" : "Creating…") : isEditMode ? "Save Changes" : "Create Community"}
          </button>
        </div>
      ) : pageTab === "requests" ? (
        <div>
          {loadingRequests ? (
            <div className="flex items-center gap-2 text-sm text-gray-500 py-10 justify-center">
              <Loader2 size={16} className="animate-spin" /> Loading…
            </div>
          ) : pendingRequests.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-6 text-sm text-gray-500 text-center">
              No pending requests right now.
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {pendingRequests.map((req) => (
                <div key={req.membershipId} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-semibold text-gray-800 truncate">
                      <span className="truncate">
                        {req.requesterName}
                        <span className="font-normal text-gray-400"> wants to join </span>
                        {req.communityName}
                      </span>
                      <span
                        className={`flex-shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${
                          req.isFounderHandoff ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {req.isFounderHandoff ? "Awaiting handoff" : "Has an admin"}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {KIND_LABEL[req.kind]} · {req.communityCity}
                      {req.detail ? ` · ${req.detail}` : ""}
                      {req.requesterPhone ? ` · ${req.requesterPhone}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleDecision(req, "accept")}
                      disabled={actingOnId === req.membershipId}
                      className="flex items-center gap-1.5 rounded-lg bg-green-50 text-green-700 border border-green-200 px-3 py-2 text-xs font-semibold hover:bg-green-100 transition-colors disabled:opacity-50"
                    >
                      <Check size={14} /> Accept
                    </button>
                    <button
                      onClick={() => handleDecision(req, "reject")}
                      disabled={actingOnId === req.membershipId}
                      className="flex items-center gap-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 px-3 py-2 text-xs font-semibold hover:bg-red-100 transition-colors disabled:opacity-50"
                    >
                      <X size={14} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 mb-4">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={communitySearch}
                onChange={(e) => setCommunitySearch(e.target.value)}
                placeholder={`Search ${KIND_LABEL[pageTab].toLowerCase()}s by name…`}
                className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
              />
            </div>
            <button
              onClick={handleExport}
              disabled={filteredCommunities.length === 0}
              title="Export the communities currently shown to a CSV file"
              className="flex items-center gap-1.5 rounded-lg border border-gray-300 text-gray-600 px-3.5 py-2.5 text-sm font-semibold hover:border-gray-400 hover:text-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              <Download size={16} /> Export
            </button>
            <input ref={importInputRef} type="file" accept=".csv,text/csv" onChange={handleImportFile} className="hidden" />
            <button
              onClick={() => importInputRef.current?.click()}
              disabled={importing}
              title="Bulk-create communities from a CSV file (no pictures — fill those in afterwards)"
              className="flex items-center gap-1.5 rounded-lg border border-gray-300 text-gray-600 px-3.5 py-2.5 text-sm font-semibold hover:border-gray-400 hover:text-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              {importing ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
              {importing && importProgress ? `Importing ${importProgress.done}/${importProgress.total}…` : "Import"}
            </button>
            <button
              onClick={() => handleStartCreate(pageTab)}
              className="flex items-center gap-1.5 rounded-lg bg-[#1B2B4A] text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#243a63] transition-colors flex-shrink-0"
            >
              <PlusCircle size={16} /> Add {KIND_LABEL[pageTab]}
            </button>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-3 flex flex-wrap items-center gap-2 mb-4">
            <select
              value={filterCountry}
              onChange={(e) => { setFilterCountry(e.target.value); setFilterCity("all"); }}
              className="rounded-full text-sm font-medium border border-gray-300 pl-3 pr-2 py-1.5 text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
            >
              <option value="all">All Countries</option>
              {countryOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={filterCity}
              onChange={(e) => setFilterCity(e.target.value)}
              className="rounded-full text-sm font-medium border border-gray-300 pl-3 pr-2 py-1.5 text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#F5C518]"
            >
              <option value="all">All Cities</option>
              {cityOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {([
              { key: "admin", label: "Added by Admin" },
              { key: "user", label: "Added by User" },
            ] as const).map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFilterAddedBy((prev) => (prev === key ? "all" : key))}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors border ${
                  filterAddedBy === key
                    ? "bg-[#1B2B4A] text-white border-[#1B2B4A]"
                    : "text-gray-600 border-gray-300 hover:border-gray-400"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {result && (
            <div
              className={`mb-4 rounded-lg px-3 py-2.5 text-sm ${
                result.ok
                  ? "bg-green-50 text-green-700 border border-green-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {result.msg}
            </div>
          )}

          {!loadingCommunities && (
            <p className="text-xs text-gray-500 mb-2">
              {filteredCommunities.length === 0
                ? `Showing 0 of ${kindCommunities.length} ${KIND_LABEL[pageTab].toLowerCase()}${kindCommunities.length === 1 ? "" : "s"}`
                : `Showing ${(communityPage - 1) * COMMUNITIES_PAGE_SIZE + 1}–${Math.min(communityPage * COMMUNITIES_PAGE_SIZE, filteredCommunities.length)} of ${filteredCommunities.length} ${KIND_LABEL[pageTab].toLowerCase()}${filteredCommunities.length === 1 ? "" : "s"}`}
            </p>
          )}

          <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {loadingCommunities ? (
              <div className="flex items-center gap-2 text-sm text-gray-500 py-10 justify-center">
                <Loader2 size={16} className="animate-spin" /> Loading…
              </div>
            ) : filteredCommunities.length === 0 ? (
              <div className="p-6 text-sm text-gray-500 text-center">
                {kindCommunities.length === 0 ? `No ${KIND_LABEL[pageTab].toLowerCase()}s yet.` : "No matches for these filters."}
              </div>
            ) : (
              pagedCommunities.map((c) => (
                <div key={c._id} className="flex items-center gap-3 px-5 py-4">
                  <Link
                    to={`/community-details?kind=${c.kind}&id=${c._id}`}
                    state={{ community: c }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    {c.imageUrl ? (
                      <img src={c.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[#1B2B4A]/10 flex items-center justify-center flex-shrink-0 text-[#1B2B4A] text-xs font-bold">
                        {c.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold text-gray-800 truncate hover:text-[#1B2B4A] transition-colors">
                        <span className="truncate">{c.name}</span>
                        {c.pendingRequestsCount > 0 && (
                          <span className="flex-shrink-0 text-xs font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                            {c.pendingRequestsCount} pending
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {c.city}, {c.country} · {c.membersCount} member{c.membersCount === 1 ? "" : "s"} · Created {formatDate(c.createdAt)}
                      </p>
                    </div>
                  </Link>
                  <span
                    className={`flex-shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${
                      c.addedBy === "admin"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {c.addedBy === "admin" ? "Added by Admin" : "Added by User"}
                  </span>
                  {c.addedBy === "admin" && (
                    <span
                      className={`flex-shrink-0 text-xs font-medium px-2.5 py-1 rounded-full ${
                        c.handoffPending
                          ? "bg-amber-100 text-amber-700"
                          : "bg-green-100 text-green-700"
                      }`}
                    >
                      {c.handoffPending ? "Awaiting handoff" : "Live"}
                    </span>
                  )}
                  <button
                    title="Edit"
                    onClick={() => handleEditCommunity(c)}
                    className="flex-shrink-0 p-1.5 rounded-md text-gray-400 hover:text-[#1B2B4A] hover:bg-gray-100 transition-colors"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    title="Delete"
                    onClick={() => handleDeleteCommunity(c)}
                    disabled={deletingId === c._id}
                    className="flex-shrink-0 p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                  >
                    {deletingId === c._id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  </button>
                </div>
              ))
            )}
          </div>

          {!loadingCommunities && filteredCommunities.length > COMMUNITIES_PAGE_SIZE && (
            <div className="flex items-center justify-between gap-3 mt-4">
              <button
                onClick={() => setCommunityPage((p) => Math.max(1, p - 1))}
                disabled={communityPage === 1}
                className="flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-600 hover:border-gray-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={15} /> Prev
              </button>
              <span className="text-sm text-gray-500">
                Page {communityPage} of {communityPageCount}
              </span>
              <button
                onClick={() => setCommunityPage((p) => Math.min(communityPageCount, p + 1))}
                disabled={communityPage === communityPageCount}
                className="flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-600 hover:border-gray-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Next <ChevronRight size={15} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
