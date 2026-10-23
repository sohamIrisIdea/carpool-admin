import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Building2, PlusCircle, Loader2, Inbox, Check, X, Search, MapPin, Camera, Save, ArrowLeft } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

type Kind = "society" | "organization" | "institute";

const KIND_OPTIONS: { value: Kind; label: string; hint: string }[] = [
  { value: "society", label: "Society", hint: "A residential apartment complex or gated community" },
  { value: "organization", label: "Organization", hint: "A company / employer" },
  { value: "institute", label: "Institute", hint: "A college or university" },
];

const KIND_LABEL: Record<Kind, string> = {
  society: "Society",
  organization: "Organization",
  institute: "Institute",
};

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

export default function AddCommunityPage() {
  const { session } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const editState = (location.state as { edit?: EditCommunityState } | null)?.edit ?? null;
  const isEditMode = !!editState;

  const [kind, setKind] = useState<Kind>(editState?.kind ?? "society");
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

  const [pendingRequests, setPendingRequests] = useState<FounderPendingRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [actingOnId, setActingOnId] = useState<string | null>(null);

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
  }, [session?.token]);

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
      } else {
        setResult({ ok: true, msg: `${name.trim()} was created and is live. It's pre-approved and open for members to request to join.` });
        resetForm();
      }
    } catch (e) {
      setResult({ ok: false, msg: (e as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="p-8 max-w-2xl">
      {isEditMode && (
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ArrowLeft size={16} /> Back
        </button>
      )}
      <div className="flex items-center gap-3 mb-1">
        <Building2 size={24} className="text-[#1B2B4A]" />
        <h1 className="text-2xl font-bold text-[#1B2B4A]">{isEditMode ? `Edit ${KIND_LABEL[kind]}` : "Add Community"}</h1>
      </div>
      <p className="text-sm text-gray-500 mb-6">
        {isEditMode
          ? "Update this community's details."
          : "Seed a society, organization, or institute for launch promotion. It goes live pre-approved — the first person who requests to join and gets accepted becomes its admin."}
      </p>

      <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
        {/* Kind */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">Type</label>
          {isEditMode ? (
            <p className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2.5">
              {KIND_LABEL[kind]} <span className="text-gray-400">(can't be changed)</span>
            </p>
          ) : (
            <div className="space-y-2">
              {KIND_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${
                    kind === opt.value
                      ? "border-[#F5C518] bg-[#FFFBEB]"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="kind"
                    checked={kind === opt.value}
                    onChange={() => setKind(opt.value)}
                    className="mt-1 accent-[#1B2B4A]"
                  />
                  <div>
                    <p className="text-sm font-medium text-gray-800">{opt.label}</p>
                    <p className="text-xs text-gray-500">{opt.hint}</p>
                  </div>
                </label>
              ))}
            </div>
          )}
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

      {/* Founder-handoff pending requests */}
      {!isEditMode && (
      <div className="mt-10">
        <div className="flex items-center gap-3 mb-1">
          <Inbox size={22} className="text-[#1B2B4A]" />
          <h2 className="text-xl font-bold text-[#1B2B4A]">Pending Join Requests</h2>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          Requests to join a community this panel seeded. Accepting one hands admin rights straight
          to that person — there's no real account signed in to approve these from the app.
        </p>

        {loadingRequests ? (
          <div className="flex items-center gap-2 text-sm text-gray-500 py-6">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : pendingRequests.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-6 text-sm text-gray-500">
            No pending requests right now.
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {pendingRequests.map((req) => (
              <div key={req.membershipId} className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-800 truncate">
                    {req.requesterName}
                    <span className="font-normal text-gray-400"> wants to join </span>
                    {req.communityName}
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
      )}
    </div>
  );
}
