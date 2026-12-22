import { useState, useEffect, useCallback } from "react";
import { Loader2, ChevronLeft, Copy, Check, CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const SITE_URL = import.meta.env.VITE_CONVEX_SITE_URL as string;

interface RideRow {
  _id: string;
  captainName: string;
  originName: string;
  destinationName: string;
  departureTime: number;
  status: string;
  captainEndedAt: number | null;
  completedAt: number | null;
}

interface LocationPoint {
  latitude: number;
  longitude: number;
  updatedAt: number;
}

interface PassengerDetail {
  _id: string;
  crewName: string;
  crewPhone: string | null;
  status: "accepted" | "completed";
  seatsRequired: number;
  pickupStopName: string | null;
  dropStopName: string | null;
  pickedUpAt: number | null;
  crewArrivedAt: number | null;
  requestEndedAt: number | null;
  endedBy: "crew" | "auto" | "admin" | null;
  walletCreditedAt: number | null;
  lastLocation: LocationPoint | null;
}

interface RideDetails {
  _id: string;
  status: string;
  captainName: string;
  captainPhone: string | null;
  originName: string;
  originLat: number | null;
  originLng: number | null;
  destinationName: string;
  destinationLat: number | null;
  destinationLng: number | null;
  departureTime: number;
  actualDepartureAt: number | null;
  driverArrivedAt: number | null;
  driverEndedAt: number | null;
  completedAt: number | null;
  captainLocation: LocationPoint | null;
  passengers: PassengerDetail[];
}

const STATUS_BADGE: Record<string, string> = {
  upcoming: "bg-blue-100 text-blue-700",
  active: "bg-green-100 text-green-700",
  completed: "bg-gray-100 text-gray-600",
  cancelled: "bg-red-100 text-red-700",
};

function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function mapsLink(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** A location point as a link to open it in Maps, with how long ago it was
 * last updated — or a plain "No location yet" placeholder. */
function LocationCell({ point }: { point: LocationPoint | null }) {
  if (!point) return <span className="text-gray-400">No location yet</span>;
  return (
    <a
      href={mapsLink(point.latitude, point.longitude)}
      target="_blank"
      rel="noreferrer"
      className="text-blue-600 hover:underline text-xs"
      onClick={(e) => e.stopPropagation()}
    >
      {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
      <span className="block text-gray-400">as of {formatDateTime(point.updatedAt)}</span>
    </a>
  );
}

/** Truncated, monospace, click-to-copy Convex document id — for
 * disambiguating rides/crew members that might otherwise look identical
 * (same name, same route). */
function IdBadge({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const short = id.length > 10 ? `${id.slice(0, 6)}…${id.slice(-4)}` : id;

  return (
    <button
      type="button"
      title={id}
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(id);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex items-center gap-1 font-mono text-xs text-gray-500 hover:text-gray-800 bg-gray-50 hover:bg-gray-100 rounded px-1.5 py-0.5 transition-colors"
    >
      {short}
      {copied ? <Check size={11} className="text-green-600" /> : <Copy size={11} />}
    </button>
  );
}

export default function RidesPage() {
  const { session, logout } = useAuth();
  const [rides, setRides] = useState<RideRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedRide, setSelectedRide] = useState<RideRow | null>(null);

  const fetchRides = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(`${SITE_URL}/admin/rides?sessionToken=${encodeURIComponent(session.token)}`);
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
      setRides(data.rides ?? []);
    } catch {
      setFetchError("Could not connect to server. Check your internet connection.");
    } finally {
      setLoading(false);
    }
  }, [session, logout]);

  useEffect(() => {
    setLoading(true);
    fetchRides();
  }, [fetchRides]);

  useEffect(() => {
    const id = setInterval(fetchRides, 15_000);
    return () => clearInterval(id);
  }, [fetchRides]);

  if (selectedRide) {
    return <RideDetail ride={selectedRide} onBack={() => setSelectedRide(null)} />;
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {fetchError && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          <span className="font-semibold">Error:</span> {fetchError}
        </div>
      )}

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Rides</h1>
        <p className="text-gray-500 text-sm mt-0.5">
          All rides, with per-crew-member completion status once the captain has ended the ride.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Ride ID</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Captain</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Route</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Departure</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Ended</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Status</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-16 text-center">
                  <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
                </td>
              </tr>
            ) : rides.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-16 text-center text-gray-400 text-sm">No rides found.</td>
              </tr>
            ) : (
              rides.map((r) => (
                <tr
                  key={r._id}
                  className="hover:bg-gray-50 transition-colors cursor-pointer"
                  onClick={() => setSelectedRide(r)}
                >
                  <td className="px-4 py-3"><IdBadge id={r._id} /></td>
                  <td className="px-4 py-3 font-medium text-gray-900">{r.captainName}</td>
                  <td className="px-4 py-3 text-gray-600">{r.originName} &rarr; {r.destinationName}</td>
                  <td className="px-4 py-3 text-gray-600">{formatDateTime(r.departureTime)}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.completedAt ? formatDateTime(r.completedAt) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_BADGE[r.status] ?? "bg-gray-100 text-gray-600"}`}>
                      {r.status.charAt(0).toUpperCase() + r.status.slice(1)}
                    </span>
                    {r.status === "active" && r.captainEndedAt && (
                      <span className="ml-1.5 inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                        Captain ended {formatDateTime(r.captainEndedAt)}
                      </span>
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

function RideDetail({ ride, onBack }: { ride: RideRow; onBack: () => void }) {
  const { session, logout } = useAuth();
  const [details, setDetails] = useState<RideDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [forceCompleting, setForceCompleting] = useState(false);
  const [forceCompleted, setForceCompleted] = useState(false);

  const fetchDetails = useCallback(async () => {
    if (!session) return;
    try {
      const res = await fetch(
        `${SITE_URL}/admin/ride-details?sessionToken=${encodeURIComponent(session.token)}&rideId=${ride._id}`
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
      setDetails(data.ride ?? null);
    } catch {
      setFetchError("Could not connect to server.");
    } finally {
      setLoading(false);
    }
  }, [session, logout, ride._id]);

  useEffect(() => {
    setLoading(true);
    fetchDetails();
  }, [fetchDetails]);

  useEffect(() => {
    const id = setInterval(fetchDetails, 15_000);
    return () => clearInterval(id);
  }, [fetchDetails]);

  const requests: PassengerDetail[] = details?.passengers ?? [];

  async function handleEndForCrewMember(requestId: string) {
    setActionLoading(requestId);
    setActionError(null);
    try {
      const res = await fetch(`${SITE_URL}/admin/end-ride-for-crew-member`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, requestId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "Failed to end ride for this crew member");
        return;
      }
      await fetchDetails();
    } catch {
      setActionError("Could not connect to server.");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleForceComplete() {
    setForceCompleting(true);
    setActionError(null);
    try {
      const res = await fetch(`${SITE_URL}/admin/force-complete-ride`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: session?.token, rideId: ride._id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "Failed to complete ride");
        return;
      }
      setForceCompleted(true);
      await fetchDetails();
    } catch {
      setActionError("Could not connect to server.");
    } finally {
      setForceCompleting(false);
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <button
        onClick={onBack}
        className="flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-800 mb-4"
      >
        <ChevronLeft size={16} /> Back to rides
      </button>

      <div className="mb-6">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900">
            {ride.originName} &rarr; {ride.destinationName}
          </h1>
          <IdBadge id={ride._id} />
        </div>
        <p className="text-gray-500 text-sm mt-0.5">
          Captain: {ride.captainName} · Departed {new Date(ride.departureTime).toLocaleString("en-IN")}
          {ride.completedAt && <> · Ended {new Date(ride.completedAt).toLocaleString("en-IN")}</>}
        </p>
        {!forceCompleted && ride.status === "active" && (
          <div className="mt-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 flex items-center justify-between gap-3">
            <p className="text-amber-700 text-sm">
              {ride.captainEndedAt
                ? "The captain has ended their own side of this ride, but the ride itself only completes — and the captain gets paid — once every crew member confirms their own drop-off (or the 30/60-min automatic flow resolves it). If a crew member is stuck, you can close the ride out here."
                : "The captain hasn't ended this ride yet, and nothing completes — for either side — until they do (or you force it here). If every crew member is already done and the captain is stuck (e.g. never near the destination), you can close the ride out below."}
            </p>
            <button
              onClick={handleForceComplete}
              disabled={forceCompleting}
              className="shrink-0 flex items-center gap-1.5 bg-[#1B2B4A] text-white text-xs font-medium px-3 py-2 rounded-lg hover:bg-[#243a63] transition-colors disabled:opacity-50"
            >
              <CheckCircle2 size={14} />
              {forceCompleting ? "Completing…" : "Force Complete Ride"}
            </button>
          </div>
        )}
        {forceCompleted && (
          <p className="text-green-600 text-sm mt-2 flex items-center gap-1.5">
            <CheckCircle2 size={14} /> Confirmed — payment hold cleared for manual payout.
          </p>
        )}
      </div>

      {(fetchError || actionError) && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {actionError ?? fetchError}
        </div>
      )}

      {details && (
        <div className="mb-6 bg-white rounded-xl border border-gray-200 p-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Scheduled departure</div>
            <div className="text-gray-900">{formatDateTime(details.departureTime)}</div>
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Actual departure</div>
            <div className="text-gray-900">
              {details.actualDepartureAt ? formatDateTime(details.actualDepartureAt) : <span className="text-gray-400">Not started yet</span>}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Captain arrived / ended</div>
            <div className="text-gray-900">
              {details.driverArrivedAt ? formatDateTime(details.driverArrivedAt) : "—"}
              {" / "}
              {details.driverEndedAt ? formatDateTime(details.driverEndedAt) : "—"}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Ride completed</div>
            <div className="text-gray-900">{details.completedAt ? formatDateTime(details.completedAt) : "—"}</div>
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Origin</div>
            <div className="text-gray-900">{details.originName}</div>
            {details.originLat != null && details.originLng != null && (
              <a
                href={mapsLink(details.originLat, details.originLng)}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline text-xs"
              >
                Open in Maps
              </a>
            )}
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Destination</div>
            <div className="text-gray-900">{details.destinationName}</div>
            {details.destinationLat != null && details.destinationLng != null && (
              <a
                href={mapsLink(details.destinationLat, details.destinationLng)}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline text-xs"
              >
                Open in Maps
              </a>
            )}
          </div>
          <div>
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Captain's last location</div>
            <LocationCell point={details.captainLocation} />
            {details.captainPhone && <div className="text-gray-500 text-xs mt-0.5">{details.captainPhone}</div>}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Request ID</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Crew member</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Pickup → Drop</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Picked up</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Last location</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Status</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Ended by</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Ended at</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Captain paid</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={9} className="py-16 text-center">
                  <Loader2 size={28} className="text-gray-400 animate-spin mx-auto" />
                </td>
              </tr>
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-16 text-center text-gray-400 text-sm">No confirmed crew.</td>
              </tr>
            ) : (
              requests.map((r) => (
                <tr key={r._id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3"><IdBadge id={r._id} /></td>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {r.crewName}
                    {r.crewPhone && <div className="text-gray-400 text-xs font-normal">{r.crewPhone}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-xs">
                    {r.pickupStopName ?? "—"} &rarr; {r.dropStopName ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{r.pickedUpAt ? "Yes" : "No"}</td>
                  <td className="px-4 py-3">
                    <LocationCell point={r.lastLocation} />
                    {r.crewArrivedAt && r.status !== "completed" && (
                      <div className="text-amber-600 text-xs mt-0.5">Arrived {formatDateTime(r.crewArrivedAt)}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${
                        r.status === "completed" ? "bg-gray-100 text-gray-600" : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {r.status === "completed" ? "Completed" : "Awaiting completion"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{r.endedBy ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.requestEndedAt ? formatDateTime(r.requestEndedAt) : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {r.status !== "completed" ? (
                      <span className="text-gray-400">—</span>
                    ) : r.walletCreditedAt ? (
                      <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-green-100 text-green-700">
                        Paid
                      </span>
                    ) : (
                      <span className="inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                        Held
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {r.status === "accepted" && ride.captainEndedAt && (
                      <button
                        disabled={actionLoading === r._id}
                        onClick={() => handleEndForCrewMember(r._id)}
                        className="text-xs font-medium text-blue-600 hover:underline disabled:opacity-40"
                      >
                        {actionLoading === r._id ? "Ending…" : "End ride for crew member"}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
