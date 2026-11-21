import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Pencil, Users, Info, Crown, UserX, Loader2, Trash2, Check, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { KIND_LABEL, type CommunityListItem, type EditCommunityState } from "./AddCommunityPage";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

type DetailsTab = "details" | "members";

interface CommunityMember {
  membershipId: string;
  userId: string;
  name: string;
  phone?: string;
  photoURL?: string;
  role: "admin" | "member";
  status: "pending" | "active" | "rejected";
  detail?: string;
  joinedAt: number;
}

const STATUS_BADGE: Record<CommunityMember["status"], string> = {
  active: "bg-green-100 text-green-700",
  pending: "bg-amber-100 text-amber-700",
  rejected: "bg-red-100 text-red-700",
};

const VERIFICATION_BADGE: Record<CommunityListItem["verificationStatus"], string> = {
  approved: "bg-green-100 text-green-700",
  pending: "bg-amber-100 text-amber-700",
  rejected: "bg-red-100 text-red-700",
};

function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function CommunityDetailsPage() {
  const { session } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const stateCommunity = (location.state as { community?: CommunityListItem } | null)?.community ?? null;
  const urlId = searchParams.get("id");

  const [tab, setTab] = useState<DetailsTab>("details");
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [actingOnId, setActingOnId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // A row's link carries `state` for the instant same-tab path, but a
  // fresh tab/window (right-click → open in new tab, or a bookmark) has no
  // `state` at all — fall back to fetching the full list and picking this
  // one out by id.
  const [fetchedCommunity, setFetchedCommunity] = useState<CommunityListItem | null>(null);
  const [loadingCommunity, setLoadingCommunity] = useState(false);
  const community = stateCommunity ?? fetchedCommunity;

  useEffect(() => {
    if (stateCommunity || !session?.token || !urlId) return;
    setLoadingCommunity(true);
    fetch(`${SITE_URL}/admin/all-communities?sessionToken=${encodeURIComponent(session.token)}`)
      .then((res) => res.json())
      .then((data) => {
        const match = Array.isArray(data.communities)
          ? data.communities.find((c: CommunityListItem) => c._id === urlId)
          : null;
        if (match) setFetchedCommunity(match);
      })
      .catch(() => {
        // non-fatal — falls through to the "not found" state below
      })
      .finally(() => setLoadingCommunity(false));
  }, [stateCommunity, session?.token, urlId]);

  const loadMembers = useCallback(async () => {
    if (!session?.token || !community) return;
    setLoadingMembers(true);
    try {
      const res = await fetch(
        `${SITE_URL}/admin/community-members?sessionToken=${encodeURIComponent(session.token)}&kind=${community.kind}&id=${community._id}`
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.members)) setMembers(data.members);
    } catch {
      // non-fatal — list just stays as-is
    } finally {
      setLoadingMembers(false);
    }
  }, [session?.token, community]);

  useEffect(() => {
    if (tab === "members") loadMembers();
  }, [tab, loadMembers]);

  const pendingMembersCount = useMemo(
    () => members.filter((m) => m.status === "pending").length,
    [members]
  );

  function handleEdit() {
    if (!community) return;
    const edit: EditCommunityState = {
      kind: community.kind,
      id: community._id,
      name: community.name,
      address: community.address,
      city: community.city,
      country: community.country,
      pincode: community.pincode,
      landmark: community.landmark,
      latitude: community.latitude,
      longitude: community.longitude,
      imageUrl: community.imageUrl,
    };
    navigate("/communities", { state: { edit } });
  }

  async function handleMakeAdmin(member: CommunityMember) {
    if (!session?.token || !community) return;
    if (
      !window.confirm(
        `Make ${member.name} the admin of ${community.name}? This removes admin rights from whoever currently has them.`
      )
    ) {
      return;
    }
    setError(null);
    setActingOnId(member.membershipId);
    try {
      const res = await fetch(`${SITE_URL}/admin/community-member-make-admin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, kind: community.kind, membershipId: member.membershipId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update member");
      await loadMembers();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActingOnId(null);
    }
  }

  // Societies' backend accept/reject now works for any pending request, not
  // just a founder-handoff-pending one — this reuses that endpoint as a
  // backstop even once the society already has a real admin. Organizations/
  // institutes still gate it to founder-handoff only, so this stays
  // society-only for now (see societies.ts adminAcceptFounderPendingMember).
  async function handleDecision(member: CommunityMember, decision: "accept" | "reject") {
    if (!session?.token || !community) return;
    setError(null);
    setActingOnId(member.membershipId);
    try {
      const res = await fetch(`${SITE_URL}/admin/founder-${decision}-member`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, kind: community.kind, membershipId: member.membershipId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update request");
      await loadMembers();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActingOnId(null);
    }
  }

  async function handleDelete() {
    if (!session?.token || !community) return;
    if (
      !window.confirm(
        `Delete ${community.name} permanently? This removes it and every member from it. This can't be undone.`
      )
    ) {
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      const res = await fetch(`${SITE_URL}/admin/community-delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, kind: community.kind, id: community._id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to delete");
      navigate("/communities");
    } catch (e) {
      setError((e as Error).message);
      setDeleting(false);
    }
  }

  async function handleRemove(member: CommunityMember) {
    if (!session?.token || !community) return;
    const extra =
      member.role === "admin"
        ? " Since they're the admin, this may leave the community without one, or delete it entirely if they're the only member."
        : "";
    if (!window.confirm(`Remove ${member.name} from ${community.name}? This can't be undone.${extra}`)) return;
    setError(null);
    setActingOnId(member.membershipId);
    try {
      const res = await fetch(`${SITE_URL}/admin/community-member-remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session.token, kind: community.kind, membershipId: member.membershipId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to remove member");
      await loadMembers();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setActingOnId(null);
    }
  }

  if (!community) {
    return (
      <div className="p-8 max-w-2xl">
        <button
          onClick={() => navigate("/communities")}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ArrowLeft size={16} /> Back to Communities
        </button>
        {loadingCommunity ? (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : (
          <p className="text-sm text-gray-500">No community selected. Go back and pick one from the list.</p>
        )}
      </div>
    );
  }

  return (
    <div className="p-8 max-w-3xl">
      <button
        onClick={() => (stateCommunity ? navigate(-1) : navigate("/communities"))}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4"
      >
        <ArrowLeft size={16} /> Back
      </button>

      <div className="flex items-start justify-between gap-4 mb-1">
        <div className="flex items-center gap-3">
          {community.imageUrl ? (
            <img src={community.imageUrl} alt="" className="w-14 h-14 rounded-xl object-cover flex-shrink-0" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-[#1B2B4A]/10 flex items-center justify-center flex-shrink-0 text-[#1B2B4A] text-lg font-bold">
              {community.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-[#1B2B4A]">{community.name}</h1>
            <p className="text-sm text-gray-500">{KIND_LABEL[community.kind]} · {community.city}, {community.country}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleEdit}
            className="flex items-center gap-1.5 rounded-lg bg-[#1B2B4A] text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#243a63] transition-colors"
          >
            <Pencil size={15} /> Edit
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex items-center gap-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 px-4 py-2.5 text-sm font-semibold hover:bg-red-100 transition-colors disabled:opacity-50"
          >
            {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Delete
          </button>
        </div>
      </div>

      {error && tab === "details" && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-3 mb-6">
        <span
          className={`text-xs font-medium px-2.5 py-1 rounded-full ${
            community.addedBy === "admin" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-600"
          }`}
        >
          {community.addedBy === "admin" ? "Added by Admin" : "Added by User"}
        </span>
        {community.addedBy === "admin" && (
          <span
            className={`text-xs font-medium px-2.5 py-1 rounded-full ${
              community.handoffPending ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
            }`}
            title={
              community.handoffPending
                ? "No real member has claimed admin yet — the placeholder founder account still owns this community."
                : "A real member has claimed admin ownership from the placeholder founder account."
            }
          >
            {community.handoffPending ? "Awaiting Owner Handoff" : "Owner Handed Off"}
          </span>
        )}
        <span
          className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${
            VERIFICATION_BADGE[community.verificationStatus] ?? "bg-gray-100 text-gray-600"
          }`}
          title="Platform review status of the submitted address/ID proof."
        >
          {community.verificationStatus === "approved" ? "Verified" : community.verificationStatus}
        </span>
      </div>

      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-1">
          <button
            onClick={() => setTab("details")}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === "details"
                ? "border-[#1B2B4A] text-[#1B2B4A]"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            <Info size={15} /> Details
          </button>
          <button
            onClick={() => setTab("members")}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === "members"
                ? "border-[#1B2B4A] text-[#1B2B4A]"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            <Users size={15} /> Members ({community.membersCount})
            {pendingMembersCount > 0 && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                {pendingMembersCount} pending
              </span>
            )}
          </button>
        </nav>
      </div>

      {tab === "details" ? (
        <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
          {[
            ["Type", KIND_LABEL[community.kind]],
            ["Address", community.address || "—"],
            ["City", community.city],
            ["Country", community.country],
            ["Pincode", community.pincode || "—"],
            ["Landmark", community.landmark || "—"],
            ["Members", String(community.membersCount)],
            ["Verification status", community.verificationStatus],
            ["Created", formatDate(community.createdAt)],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 px-5 py-3">
              <span className="text-sm text-gray-500">{label}</span>
              <span className="text-sm font-medium text-gray-800 text-right capitalize">{value}</span>
            </div>
          ))}
        </div>
      ) : (
        <div>
          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
              {error}
            </div>
          )}
          {loadingMembers ? (
            <div className="flex items-center gap-2 text-sm text-gray-500 py-10 justify-center">
              <Loader2 size={16} className="animate-spin" /> Loading…
            </div>
          ) : members.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-6 text-sm text-gray-500 text-center">
              No members yet.
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {members.map((m) => (
                <div key={m.membershipId} className="flex items-center gap-3 px-5 py-4">
                  {m.photoURL ? (
                    <img src={m.photoURL} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#1B2B4A]/10 flex items-center justify-center flex-shrink-0 text-[#1B2B4A] text-xs font-bold">
                      {m.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-800 truncate">
                      {m.name}
                      {m.role === "admin" && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-[#1B2B4A]">
                          <Crown size={12} /> Admin
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {[m.phone, m.detail].filter(Boolean).join(" · ") || "—"} · Joined {formatDate(m.joinedAt)}
                    </p>
                  </div>
                  <span className={`flex-shrink-0 text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_BADGE[m.status]}`}>
                    {m.status}
                  </span>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {m.status === "pending" && community.kind === "society" && (
                      <>
                        <button
                          onClick={() => handleDecision(m, "accept")}
                          disabled={actingOnId === m.membershipId}
                          title="Accept"
                          className="flex items-center gap-1.5 rounded-lg bg-green-50 text-green-700 border border-green-200 px-3 py-2 text-xs font-semibold hover:bg-green-100 transition-colors disabled:opacity-50"
                        >
                          <Check size={13} /> Accept
                        </button>
                        <button
                          onClick={() => handleDecision(m, "reject")}
                          disabled={actingOnId === m.membershipId}
                          title="Reject"
                          className="flex items-center gap-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 px-3 py-2 text-xs font-semibold hover:bg-red-100 transition-colors disabled:opacity-50"
                        >
                          <X size={13} /> Reject
                        </button>
                      </>
                    )}
                    {m.status === "active" && m.role !== "admin" && (
                      <button
                        onClick={() => handleMakeAdmin(m)}
                        disabled={actingOnId === m.membershipId}
                        title="Make admin"
                        className="flex items-center gap-1.5 rounded-lg bg-gray-50 text-gray-700 border border-gray-200 px-3 py-2 text-xs font-semibold hover:bg-gray-100 transition-colors disabled:opacity-50"
                      >
                        <Crown size={13} /> Make Admin
                      </button>
                    )}
                    <button
                      onClick={() => handleRemove(m)}
                      disabled={actingOnId === m.membershipId}
                      title="Remove"
                      className="flex items-center gap-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 px-3 py-2 text-xs font-semibold hover:bg-red-100 transition-colors disabled:opacity-50"
                    >
                      <UserX size={13} /> Remove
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
